import { partyHistoryEntry, type HistoryArea, type HistoryEntry, type PartyHistoryRow } from '../rules/history';
import { loadHistoryQueue, saveHistoryQueue } from '../state/storage';
import { db, isNetworkError } from './client';

/**
 * History (supabase/migrations/…_history.sql, docs/HISTORY-PLAN.md).
 *
 * A character's entries are made on this device, kept in a queue in the device's storage, and sent up
 * a moment later, so history works offline like everything else. The newest entry is held back while
 * Undo could still take its change away: Undo drops it, so undone changes are never saved. It goes up
 * with the next change, or the next time the app starts.
 *
 * The group inventory's history is written on the server and only read here.
 */

export type HistoryStatus = 'idle' | 'loading' | 'ready' | 'offline' | 'error';

/** A list loaded from the cloud: a character's history or the party's. */
export interface HistoryList {
  status: HistoryStatus;
  entries: HistoryEntry[];
  /** There may be older entries to load. */
  more: boolean;
}

/** Entries per load; Show older loads the same again. */
const PAGE = 300;
/** Wait this long after a change before sending, so a burst of taps goes up together. */
const DEBOUNCE_MS = 2000;
const RETRY_MS = { offline: 15_000, error: 60_000 };
/** Entries per request. */
const BATCH = 200;

const AREAS: HistoryArea[] = ['combat', 'magic', 'items', 'rest', 'edit', 'journal'];

interface CharacterRow {
  id: string;
  character_id: string;
  at: string;
  area: string;
  summary: string;
  changes: unknown;
  made_by?: string;
  test?: boolean;
}

const fromRow = (r: CharacterRow): HistoryEntry => ({
  id: r.id,
  characterId: r.character_id,
  at: r.at,
  area: AREAS.includes(r.area as HistoryArea) ? (r.area as HistoryArea) : 'edit',
  summary: r.summary ?? '',
  changes: Array.isArray(r.changes) ? (r.changes as HistoryEntry['changes']) : [],
  madeBy: r.made_by ?? '',
  test: !!r.test,
});

// The owner is sent only for an admin's entry on someone else's character; otherwise the server fills in the player.
const toRow = (e: HistoryEntry) => ({
  id: e.id,
  character_id: e.characterId,
  at: e.at,
  area: e.area,
  summary: e.summary,
  changes: e.changes,
  test: !!e.test,
  ...(e.owner ? { owner: e.owner } : {}),
});

/** The key of a loaded list: a character's, or the party's, with or without test entries. */
export const historyKey = (characterId: string | null, test: boolean): string => `${characterId ? `c:${characterId}` : 'party'}${test ? ':t' : ''}`;

const EMPTY: HistoryList = { status: 'idle', entries: [], more: false };

class HistoryStore {
  /** Entries made here that haven't gone up yet (shown in the tab straight away). */
  queue = $state.raw<HistoryEntry[]>(loadHistoryQueue());
  /** Loaded from the cloud, by historyKey(). */
  lists = $state.raw<Record<string, HistoryList>>({});

  /** The newest entry's id while Undo could still take it away. */
  private held: string | null = null;
  private active = false;
  private busy = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** Signed in: send anything waiting. */
  start(): void {
    this.active = true;
    this.schedule(0);
  }

  /** Signed out or the session ended: stop sending, and forget what was loaded. */
  stop(): void {
    this.active = false;
    clearTimeout(this.timer);
    this.lists = {};
  }

  /** Signed out: the queue went with the rest of the device's data. */
  clear(): void {
    this.stop();
    this.held = null;
    this.queue = [];
  }

  list(key: string): HistoryList {
    return this.lists[key] ?? EMPTY;
  }

  /** A change was made. `hold`: Undo could still take it away, so keep it back until it can't. */
  record(e: HistoryEntry, hold: boolean): void {
    this.held = hold ? e.id : null;
    this.setQueue([...this.queue, e]);
    this.schedule(DEBOUNCE_MS);
  }

  /** Undo took the newest change away: drop its entry, unsent. */
  dropHeld(): void {
    const id = this.held;
    this.held = null;
    if (id) this.setQueue(this.queue.filter((e) => e.id !== id));
  }

  /** Undo can't take the newest change away any more: it can go up. */
  release(): void {
    if (!this.held) return;
    this.held = null;
    this.schedule(DEBOUNCE_MS);
  }

  /** Entries that haven't reached the cloud (not counting one Undo could still drop). */
  pending(): boolean {
    return this.queue.some((e) => e.id !== this.held);
  }

  /** Send what's waiting now (before signing out). Resolves when done or after a few seconds. */
  async flushNow(): Promise<void> {
    clearTimeout(this.timer);
    await Promise.race([this.send(), new Promise((r) => setTimeout(r, 4000))]);
  }

  private setQueue(q: HistoryEntry[]): void {
    this.queue = q;
    saveHistoryQueue(q);
  }

  private schedule(ms: number): void {
    if (!this.active) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.send(), ms);
  }

  private async send(): Promise<void> {
    if (this.busy || !this.active) return;
    this.busy = true;
    try {
      for (;;) {
        const batch = this.queue.filter((e) => e.id !== this.held).slice(0, BATCH);
        if (!batch.length) break;
        // A retry of an entry that already arrived is ignored, not doubled.
        const { error } = await db.from('character_history').upsert(batch.map(toRow), { onConflict: 'id', ignoreDuplicates: true });
        if (error) {
          // Data the server will never take (a bad id or an over-long entry) is dropped, so it can't block the rest.
          if (!/^2[23]/.test(error.code ?? '')) throw error;
          console.warn('History entries dropped:', error.message);
        }
        const sent = new Set(batch.map((e) => e.id));
        this.setQueue(this.queue.filter((e) => !sent.has(e.id)));
        if (!error) this.addLoaded(batch);
      }
    } catch (e) {
      this.schedule(isNetworkError(e) ? RETRY_MS.offline : RETRY_MS.error);
    } finally {
      this.busy = false;
    }
  }

  /** Sent entries join the lists already loaded, so they don't vanish from the tab. */
  private addLoaded(sent: HistoryEntry[]): void {
    const next = { ...this.lists };
    let changed = false;
    for (const [key, l] of Object.entries(next)) {
      const mine = sent.filter((e) => key === historyKey(e.characterId, true) || (key === historyKey(e.characterId, false) && !e.test));
      if (!mine.length) continue;
      next[key] = { ...l, entries: [...mine, ...l.entries] };
      changed = true;
    }
    if (changed) this.lists = next;
  }

  private set(key: string, l: HistoryList): void {
    this.lists = { ...this.lists, [key]: l };
  }

  /** Load a character's history from the cloud: the newest page, or (older) the page before the oldest loaded. Test entries only in test mode. */
  async loadCharacter(characterId: string, test: boolean, older = false): Promise<void> {
    await this.load(historyKey(characterId, test), older, async (before) => {
      let q = db.from('character_history').select('id, character_id, at, area, summary, changes, made_by, test').eq('character_id', characterId);
      if (!test) q = q.eq('test', false);
      if (before) q = q.lt('at', before);
      const { data, error } = await q.order('at', { ascending: false }).limit(PAGE);
      if (error) throw error;
      return ((data ?? []) as CharacterRow[]).map(fromRow);
    });
  }

  /** Load the party's group inventory history. */
  async loadParty(partyId: string, test: boolean, older = false): Promise<void> {
    await this.load(historyKey(null, test), older, async (before) => {
      let q = db.from('party_history').select('id, at, username, kind, item, changes, test').eq('party_id', partyId);
      if (!test) q = q.eq('test', false);
      if (before) q = q.lt('at', before);
      const { data, error } = await q.order('at', { ascending: false }).order('id', { ascending: false }).limit(PAGE);
      if (error) throw error;
      return ((data ?? []) as PartyHistoryRow[]).map(partyHistoryEntry);
    });
  }

  private async load(key: string, older: boolean, fetch: (before: string | null) => Promise<HistoryEntry[]>): Promise<void> {
    const was = this.list(key);
    if (was.status === 'loading') return;
    const before = older ? (was.entries[was.entries.length - 1]?.at ?? null) : null;
    this.set(key, { ...was, status: 'loading' });
    try {
      const got = await fetch(before);
      this.set(key, { status: 'ready', entries: older ? [...was.entries, ...got] : got, more: got.length === PAGE });
    } catch (e) {
      this.set(key, { ...was, status: isNetworkError(e) ? 'offline' : 'error' });
    }
  }
}

export const history = new HistoryStore();
