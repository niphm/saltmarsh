import { normalize } from '../model/character';
import type { Character } from '../model/types';
import { loadSyncState, saveSyncState, type SyncState } from '../state/storage';
import { db, isNetworkError } from './client';
import { planSync } from './merge';
import { portraits } from './portraits.svelte';

export type CloudStatus = 'connecting' | 'saving' | 'cloud' | 'offline' | 'error';

/** What cloud save needs from app state. */
export interface SyncHost {
  characters(): Character[];
  /** Characters loaded from the cloud, and ids to remove from this device. Not a change to save. */
  applyRemote(take: Character[], remove: string[]): void;
  /** A picture was uploaded: swap its data URL for its Storage path. Not a change to save. */
  swapPortrait(characterId: string, from: string, to: string): void;
  status(s: CloudStatus): void;
}

/** Wait this long after a change before saving, so a burst of taps is one save (as the prototype did). */
const DEBOUNCE_MS = 700;
const RETRY_MS = { offline: 15_000, error: 30_000 };

/** Pictures on a character that are still data URLs, with who they belong to ('pc' or a companion id). */
export function inlinePortraits(c: Character): { target: string; src: string }[] {
  const out: { target: string; src: string }[] = [];
  if (c.portrait.startsWith('data:')) out.push({ target: 'pc', src: c.portrait });
  for (const p of c.companions) if (p.portrait.startsWith('data:')) out.push({ target: p.id, src: p.portrait });
  return out;
}

/**
 * Cloud save for one signed-in player. Saves are debounced and never overlap; loading and saving take
 * turns, so a load can't overwrite a save in flight. See merge.ts for how copies are reconciled.
 */
export class CloudSync {
  private state: SyncState = loadSyncState();
  /** Bumped on every change, so a save that finishes after a newer change leaves the character unsaved. */
  private rev = new Map<string, number>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private busy = false;
  private wantPull = false;
  private wantPush = false;
  private first = true;
  private stopped = false;
  /** Talks to the server only once a session is confirmed; until then it just records changes. */
  private active = false;
  /** The last attempt couldn't reach the server: changes say "Offline", not "Saving", until one does. */
  private offline = false;

  constructor(
    private readonly userId: string,
    private readonly host: SyncHost,
  ) {}

  /** A character changed on this device. */
  changed(id: string): void {
    this.state.meta[id] = { syncedAt: this.state.meta[id]?.syncedAt ?? null, dirty: true };
    this.rev.set(id, (this.rev.get(id) ?? 0) + 1);
    this.persist();
    this.showSaving();
    this.schedule();
  }

  /** A character was deleted on this device. */
  deleted(id: string): void {
    delete this.state.meta[id];
    if (!this.state.deletes.includes(id)) this.state.deletes.push(id);
    this.persist();
    this.showSaving();
    this.schedule();
  }

  private showSaving(): void {
    if (this.active && !this.offline) this.host.status('saving');
  }

  /** Changes that haven't reached the cloud yet. */
  pending(): boolean {
    return this.state.deletes.length > 0 || Object.values(this.state.meta).some((m) => m.dirty);
  }

  /** The session is confirmed: start loading and saving. */
  start(): void {
    this.active = true;
    this.refresh();
  }

  /** Compare with the cloud and save anything waiting (on start, coming online, coming back to the app). */
  refresh(): void {
    this.wantPull = true;
    this.wantPush = true;
    void this.work();
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.timer);
    clearTimeout(this.retryTimer);
  }

  private schedule(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.wantPush = true;
      void this.work();
    }, DEBOUNCE_MS);
  }

  private persist(): void {
    saveSyncState(this.state);
  }

  private async work(): Promise<void> {
    if (this.busy || this.stopped || !this.active) return;
    this.busy = true;
    clearTimeout(this.retryTimer);
    try {
      while ((this.wantPull || this.wantPush) && !this.stopped) {
        if (this.wantPull) {
          this.wantPull = false;
          if (this.first) this.host.status('connecting');
          await this.pull();
          this.first = false;
        }
        this.wantPush = false;
        await this.push();
      }
      this.offline = false;
      if (!this.stopped) this.host.status(this.pending() ? 'saving' : 'cloud');
    } catch (e) {
      if (!this.stopped) {
        this.offline = isNetworkError(e);
        this.host.status(this.offline ? 'offline' : 'error');
        this.retryTimer = setTimeout(() => this.refresh(), this.offline ? RETRY_MS.offline : RETRY_MS.error);
      }
    } finally {
      this.busy = false;
    }
  }

  private async pull(): Promise<void> {
    // Only this player's own: an admin can read every character, but only their own are synced here.
    const { data: rows, error } = await db.from('characters').select('id, updated_at').eq('owner', this.userId);
    if (error) throw error;
    const local = this.host.characters().map((c) => ({ id: c.id, example: c.example, meta: this.state.meta[c.id] }));
    const plan = planSync(local, rows ?? [], this.state.deletes);

    let taken: Character[] = [];
    if (plan.take.length) {
      const { data, error: e2 } = await db.from('characters').select('id, updated_at, data').eq('owner', this.userId).in('id', plan.take);
      if (e2) throw e2;
      // Anything changed here while the download ran keeps its change.
      const fresh = (data ?? []).filter((r) => !this.state.meta[r.id]?.dirty);
      taken = fresh.map((r) => ({ ...normalize(r.data), id: r.id }));
      for (const r of fresh) this.state.meta[r.id] = { dirty: false, syncedAt: r.updated_at };
    }
    const remove = plan.remove.filter((id) => !this.state.meta[id]?.dirty);
    for (const id of remove) delete this.state.meta[id];
    for (const id of plan.push) this.state.meta[id] = { syncedAt: this.state.meta[id]?.syncedAt ?? null, dirty: true };
    this.persist();
    if (taken.length || remove.length) this.host.applyRemote(taken, remove);
  }

  private async push(): Promise<void> {
    if (this.state.deletes.length) {
      const ids = [...this.state.deletes];
      const { error } = await db.from('characters').delete().in('id', ids);
      if (error) throw error;
      for (const id of ids) await portraits.removeFolder(this.userId, id).catch(() => undefined);
      this.state.deletes = this.state.deletes.filter((x) => !ids.includes(x));
      this.persist();
    }
    for (const [id, m] of Object.entries(this.state.meta)) {
      if (m.dirty) await this.pushOne(id);
    }
  }

  private async pushOne(id: string): Promise<void> {
    const find = () => this.host.characters().find((x) => x.id === id);
    if (!find()) {
      delete this.state.meta[id];
      this.persist();
      return;
    }
    // Pictures go to Storage first, so the saved document holds paths, not image data.
    for (const { target, src } of inlinePortraits(find() as Character)) {
      const path = await portraits.upload(this.userId, id, target, src);
      this.host.swapPortrait(id, src, path);
    }
    const c = find();
    if (!c) return;
    const rev = this.rev.get(id) ?? 0;
    const { data, error } = await db.from('characters').upsert({ id, name: c.name, data: c }).select('updated_at').single();
    if (error) throw error;
    this.state.meta[id] = { dirty: (this.rev.get(id) ?? 0) !== rev, syncedAt: (data as { updated_at: string }).updated_at };
    this.persist();
  }
}
