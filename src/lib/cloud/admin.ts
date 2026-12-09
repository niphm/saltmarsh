import { normalize } from '../model/character';
import type { Character } from '../model/types';
import { db } from './client';
import { portraits } from './portraits.svelte';
import { inlinePortraits } from './sync';

/*
 * Admin (supabase/migrations/…_admin_and_test_mode.sql): a login listed in public.admins (David's) can
 * open any player's character, view and edit it. Those characters are never kept on the admin's device
 * or synced as theirs: they are loaded fresh when opened and saved straight back to their player's row.
 */

/** A character in the admin's list, with its player. */
export interface AdminCharacter {
  id: string;
  name: string;
  owner: string;
  username: string;
}

/** Whether this login is an admin, and whether its test mode is on. Offline or not an admin: false. */
export async function adminStatus(): Promise<{ admin: boolean; testMode: boolean }> {
  try {
    const { data, error } = await db.from('admins').select('test_mode').maybeSingle();
    if (error || !data) return { admin: false, testMode: false };
    return { admin: true, testMode: !!(data as { test_mode: boolean }).test_mode };
  } catch {
    return { admin: false, testMode: false };
  }
}

/** Turn test mode on or off (kept on the server, so the group inventory's history knows too). */
export async function saveTestMode(userId: string, on: boolean): Promise<boolean> {
  try {
    const { data, error } = await db.from('admins').update({ test_mode: on }).eq('user_id', userId).select('test_mode');
    return !error && !!data?.length;
  } catch {
    return false;
  }
}

/** Every player's characters. */
export async function allCharacters(): Promise<AdminCharacter[]> {
  const { data, error } = await db.rpc('admin_characters');
  if (error) throw error;
  return ((data ?? []) as AdminCharacter[]).map((r) => ({ id: r.id, name: r.name, owner: r.owner, username: r.username }));
}

/** The cloud's copy of one character. */
export async function fetchCharacter(id: string): Promise<Character> {
  const { data, error } = await db.from('characters').select('id, data').eq('id', id).single();
  if (error) throw error;
  const row = data as { id: string; data: unknown };
  return { ...normalize(row.data), id: row.id };
}

/** What saving other players' characters needs from app state. */
export interface AdminHost {
  find(id: string): Character | undefined;
  ownerOf(id: string): string;
  swapPortrait(id: string, from: string, to: string): void;
  failed(message: string): void;
}

const DEBOUNCE_MS = 700;

/** Saves other players' characters straight to their rows: debounced, one at a time. */
export class AdminSaver {
  private waiting = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<void> | null = null;

  constructor(private readonly host: AdminHost) {}

  changed(id: string): void {
    this.waiting.add(id);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), DEBOUNCE_MS);
  }

  pending(): boolean {
    return this.waiting.size > 0 || !!this.running;
  }

  /** Save everything waiting now. */
  async flush(): Promise<void> {
    clearTimeout(this.timer);
    while (this.running) await this.running;
    if (!this.waiting.size) return;
    this.running = this.saveAll().finally(() => (this.running = null));
    await this.running;
  }

  private async saveAll(): Promise<void> {
    for (const id of [...this.waiting]) {
      this.waiting.delete(id);
      try {
        await this.save(id);
      } catch (e) {
        this.host.failed(`Couldn't save that player's character: ${e instanceof Error ? e.message : 'no connection'}. Try the change again.`);
      }
    }
  }

  private async save(id: string): Promise<void> {
    const owner = this.host.ownerOf(id);
    const c = this.host.find(id);
    if (!c || !owner) return;
    // Pictures go in the player's own folder, where their devices can read them.
    for (const { target, src } of inlinePortraits(c)) {
      const path = await portraits.upload(owner, id, target, src);
      this.host.swapPortrait(id, src, path);
    }
    const now = this.host.find(id);
    if (!now) return;
    const { data, error } = await db.from('characters').update({ name: now.name, data: now }).eq('id', id).select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('not allowed');
  }
}
