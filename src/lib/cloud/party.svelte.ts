import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Cost, GroupItem, Party } from '../model/types';
import type { GroupItemFields } from '../rules/group';
import { matchGroupItem } from '../rules/group';
import { loadGroupCache, saveGroupCache } from '../state/storage';
import { db, isNetworkError } from './client';

/**
 * The group inventory, shared by a party's members (supabase/migrations/…_party_inventory.sql). Unlike
 * characters it isn't kept offline-first: changes go straight to the server (counts and the purse change
 * by an amount there, so two players at once both count), and other players' changes arrive live.
 * The last copy seen is kept on the device to show, read only, while offline.
 */

export type PartyStatus = 'idle' | 'loading' | 'ready' | 'none' | 'offline' | 'error';
/** What a change returned: ok, or the problem in the app's words. */
export type PartyResult<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const COSTS: Cost[] = ['action', 'bonus', 'reaction', 'free', 'long'];

interface ItemRow {
  id: string;
  name: string;
  qty: number;
  consumable: boolean;
  cost: string;
  description: string;
  changed_by: string;
  updated_at: string;
}

const fromRow = (r: ItemRow): GroupItem => ({
  id: r.id,
  name: r.name,
  qty: Math.max(0, Math.trunc(r.qty)),
  consumable: !!r.consumable,
  cost: COSTS.includes(r.cost as Cost) ? (r.cost as Cost) : 'action',
  desc: r.description ?? '',
  changedBy: r.changed_by ?? '',
  updatedAt: r.updated_at ?? '',
});

const toRow = (f: Partial<GroupItemFields>) => ({
  ...(f.name !== undefined ? { name: f.name } : {}),
  ...(f.qty !== undefined ? { qty: f.qty } : {}),
  ...(f.consumable !== undefined ? { consumable: f.consumable } : {}),
  ...(f.cost !== undefined ? { cost: f.cost } : {}),
  ...(f.desc !== undefined ? { description: f.desc } : {}),
});

const problem = (e: unknown, fallback: string): string =>
  isNetworkError(e) ? "Couldn't reach the server. The group inventory needs a connection." : fallback;

class PartyStore {
  status = $state<PartyStatus>('idle');
  party = $state.raw<Party | null>(null);
  items = $state.raw<GroupItem[]>([]);

  private userId = '';
  private channel: RealtimeChannel | null = null;
  private loading: Promise<void> | null = null;

  /** Signed in: load this player's party. */
  start(userId: string): void {
    if (this.userId === userId && this.status !== 'idle') return;
    this.stop();
    this.userId = userId;
    const cached = loadGroupCache() as { userId?: string; party?: Party; items?: ItemRow[] } | null;
    if (cached?.userId === userId && cached.party) {
      this.party = cached.party;
      this.items = (cached.items ?? []).map(fromRow);
    }
    void this.load();
  }

  /** Signed out: forget everything. */
  stop(): void {
    if (this.channel) void db.removeChannel(this.channel);
    this.channel = null;
    this.userId = '';
    this.party = null;
    this.items = [];
    this.status = 'idle';
  }

  /** Load (or reload) the party, its purse and its items. */
  load(): Promise<void> {
    if (!this.userId) return Promise.resolve();
    this.loading ??= this.fetch().finally(() => (this.loading = null));
    return this.loading;
  }

  private async fetch(): Promise<void> {
    if (!this.party) this.status = 'loading';
    try {
      const { data: m, error: e1 } = await db.from('party_members').select('party_id').eq('user_id', this.userId).limit(1);
      if (e1) throw e1;
      const partyId = (m?.[0] as { party_id: string } | undefined)?.party_id;
      if (!partyId) {
        this.party = null;
        this.items = [];
        this.status = 'none';
        saveGroupCache(null);
        return;
      }
      const [p, it] = await Promise.all([
        db.from('parties').select('id, name, copper').eq('id', partyId).single(),
        db.from('party_items').select('id, name, qty, consumable, cost, description, changed_by, updated_at').eq('party_id', partyId),
      ]);
      if (p.error) throw p.error;
      if (it.error) throw it.error;
      const row = p.data as { id: string; name: string; copper: number };
      this.party = { id: row.id, name: row.name, copper: Number(row.copper) };
      this.items = ((it.data ?? []) as ItemRow[]).map(fromRow);
      this.status = 'ready';
      this.cache();
      this.listen(partyId);
    } catch (e) {
      this.status = isNetworkError(e) ? 'offline' : 'error';
    }
  }

  private cache(): void {
    saveGroupCache({
      userId: this.userId,
      party: this.party,
      items: this.items.map((x) => ({ id: x.id, name: x.name, qty: x.qty, consumable: x.consumable, cost: x.cost, description: x.desc, changed_by: x.changedBy, updated_at: x.updatedAt })),
    });
  }

  /** Other players' changes, as they happen. */
  private listen(partyId: string): void {
    if (this.channel) return;
    const items = { schema: 'public', table: 'party_items', filter: `party_id=eq.${partyId}` };
    this.channel = db
      .channel(`party:${partyId}`)
      .on('postgres_changes', { event: 'INSERT', ...items }, (msg) => this.put(fromRow(msg.new as ItemRow)))
      .on('postgres_changes', { event: 'UPDATE', ...items }, (msg) => this.put(fromRow(msg.new as ItemRow)))
      // Realtime can't filter deletes (the old row holds only its id), so take them all and drop only ours.
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'party_items' }, (msg) => {
        const id = (msg.old as { id?: string }).id;
        if (id && this.items.some((i) => i.id === id)) this.drop(id);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'parties', filter: `id=eq.${partyId}` }, (msg) => {
        const r = msg.new as { name: string; copper: number };
        if (this.party) this.party = { ...this.party, name: r.name, copper: Number(r.copper) };
        this.cache();
      })
      .subscribe((state) => {
        // Missed changes while the channel was down: catch up.
        if (state === 'SUBSCRIBED' && this.status === 'ready') void this.load();
      });
  }

  private put(x: GroupItem): void {
    this.items = this.items.some((i) => i.id === x.id) ? this.items.map((i) => (i.id === x.id ? x : i)) : [...this.items, x];
    this.cache();
  }

  private drop(id: string): void {
    this.items = this.items.filter((i) => i.id !== id);
    this.cache();
  }

  private ready(): PartyResult<string> {
    if (this.status !== 'ready' || !this.party) return { ok: false, error: "The group inventory isn't loaded. Check your connection." };
    return { ok: true, value: this.party.id };
  }

  /** Add an item, or add to the one of the same name and kind already there. */
  async add(fields: GroupItemFields): Promise<PartyResult<GroupItem>> {
    const r = this.ready();
    if (!r.ok) return r;
    const same = matchGroupItem(this.items, fields);
    if (same) {
      const n = await this.adjust(same.id, fields.qty);
      return n.ok ? { ok: true, value: { ...same, qty: n.value } } : n;
    }
    try {
      const { data, error } = await db
        .from('party_items')
        .insert({ party_id: r.value, ...toRow(fields) })
        .select('id, name, qty, consumable, cost, description, changed_by, updated_at')
        .single();
      if (error) throw error;
      const x = fromRow(data as ItemRow);
      this.put(x);
      return { ok: true, value: x };
    } catch (e) {
      return { ok: false, error: problem(e, "Couldn't add it to the group.") };
    }
  }

  /** Change a count by delta (never below 0). Returns the new count. */
  async adjust(id: string, delta: number): Promise<PartyResult<number>> {
    const r = this.ready();
    if (!r.ok) return r;
    try {
      const { data, error } = await db.rpc('party_item_adjust', { item: id, delta });
      if (error) throw error;
      if (data === null) {
        this.drop(id);
        return { ok: false, error: 'Someone removed that item.' };
      }
      const x = this.items.find((i) => i.id === id);
      if (x) this.put({ ...x, qty: Number(data) });
      return { ok: true, value: Number(data) };
    } catch (e) {
      return { ok: false, error: problem(e, "Couldn't change the count.") };
    }
  }

  async update(id: string, fields: GroupItemFields): Promise<PartyResult<GroupItem>> {
    const r = this.ready();
    if (!r.ok) return r;
    try {
      const { data, error } = await db
        .from('party_items')
        .update(toRow(fields))
        .eq('id', id)
        .select('id, name, qty, consumable, cost, description, changed_by, updated_at')
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        this.drop(id);
        return { ok: false, error: 'Someone removed that item.' };
      }
      const x = fromRow(data as ItemRow);
      this.put(x);
      return { ok: true, value: x };
    } catch (e) {
      return { ok: false, error: problem(e, "Couldn't save it.") };
    }
  }

  async remove(id: string): Promise<PartyResult> {
    const r = this.ready();
    if (!r.ok) return r;
    try {
      const { error } = await db.from('party_items').delete().eq('id', id);
      if (error) throw error;
      this.drop(id);
      return { ok: true, value: undefined };
    } catch (e) {
      return { ok: false, error: problem(e, "Couldn't remove it.") };
    }
  }

  /** Take n of an item, if that many are still there. Returns the item as it was, to copy. */
  async take(id: string, n: number): Promise<PartyResult<GroupItem>> {
    const r = this.ready();
    if (!r.ok) return r;
    try {
      const { data, error } = await db.rpc('party_item_take', { item: id, n });
      if (error) throw error;
      const rows = (data ?? []) as ItemRow[];
      if (!rows.length) {
        void this.load();
        return { ok: false, error: 'Not enough left: someone may have taken it first.' };
      }
      const before = fromRow(rows[0] as ItemRow);
      this.put({ ...before, qty: before.qty - n });
      return { ok: true, value: before };
    } catch (e) {
      return { ok: false, error: problem(e, "Couldn't take it.") };
    }
  }

  /** Add (positive) or spend (negative) copper from the purse. Returns the new total. */
  async coins(delta: number): Promise<PartyResult<number>> {
    const r = this.ready();
    if (!r.ok) return r;
    try {
      const { data, error } = await db.rpc('party_coins_change', { party: r.value, delta });
      if (error) {
        if (/not enough/i.test(error.message)) {
          void this.load();
          return { ok: false, error: 'Not enough coin in the group purse.' };
        }
        throw error;
      }
      const copper = Number(data);
      if (this.party) this.party = { ...this.party, copper };
      this.cache();
      return { ok: true, value: copper };
    } catch (e) {
      return { ok: false, error: problem(e, "Couldn't change the group purse.") };
    }
  }
}

export const party = new PartyStore();
