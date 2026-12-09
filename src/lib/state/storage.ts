import { normalize } from '../model/character';
import type { Character } from '../model/types';
import type { HistoryEntry } from '../rules/history';

/**
 * Saving on this device. Phase 5 adds cloud save on Supabase on top of this; the device copy stays
 * so the app keeps working offline.
 */
const KEY = 'turnwise.v2.characters';
const LAST = 'turnwise.v2.current';

function get(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function set(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function loadCharacters(): Character[] {
  try {
    const raw: unknown = JSON.parse(get(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.map(normalize) : [];
  } catch {
    return [];
  }
}

/** Returns false when the device refused (storage full or blocked). */
export const saveCharacters = (list: Character[]): boolean => set(KEY, JSON.stringify(list));

export const loadCurrentId = (): string => get(LAST) ?? '';
export const saveCurrentId = (id: string): void => void set(LAST, id);

/* ---------- this device's display choices ---------- */

const TRACKER = 'turnwise.v2.trackerClosed';

/** The player closed the combat tracker to its compact bar on this device. */
export const loadTrackerClosed = (): boolean => get(TRACKER) === '1';
export const saveTrackerClosed = (closed: boolean): void => void set(TRACKER, closed ? '1' : '0');

/* ---------- the old tracker ---------- */

const OLD_IMPORT = 'turnwise.v2.oldImport';

/** One key the old tracker saved on this device (same site, same storage), parsed; undefined if none. */
export function readOldKey(key: string): unknown {
  try {
    const raw = get(key);
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

/** Per character id: its old data was brought over ('done') or put off ('later') on this device. */
export function loadOldImport(): Record<string, 'done' | 'later'> {
  try {
    const raw: unknown = JSON.parse(get(OLD_IMPORT) ?? '{}');
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => v === 'done' || v === 'later')) as Record<string, 'done' | 'later'>;
  } catch {
    return {};
  }
}
export const saveOldImport = (seen: Record<string, 'done' | 'later'>): void => void set(OLD_IMPORT, JSON.stringify(seen));

/** Whether this device has seen (or put off) the 1-minute tour. */
/**
 * Left by the old tracker's "New" button (vault.js in niphm/characters): who is coming
 * over, and their session if the old page could sign them in. Read once, then removed.
 */
const HANDOFF = 'turnwise.v2.handoff';
export function takeHandoff(): string | null {
  const raw = get(HANDOFF);
  if (raw !== null) {
    try {
      localStorage.removeItem(HANDOFF);
    } catch {
      // storage blocked: nothing to remove
    }
  }
  return raw;
}

const TOUR_SEEN = 'turnwise.v2.tourSeen';
export const loadTourSeen = (): boolean => get(TOUR_SEEN) !== null;
export const saveTourSeen = (): void => void set(TOUR_SEEN, '1');
export function clearTourSeen(): void {
  try {
    localStorage.removeItem(TOUR_SEEN);
  } catch {
    // storage blocked: nothing to clear
  }
}

/* ---------- cloud save bookkeeping ---------- */

const ACCOUNT = 'turnwise.v2.account';
const SYNC = 'turnwise.v2.sync';
const AUTH = 'turnwise.v2.auth';
const GROUP = 'turnwise.v2.group';

/** The last group inventory seen, so it can be shown (read only) while offline. Checked by the party store. */
export function loadGroupCache(): unknown {
  try {
    return JSON.parse(get(GROUP) ?? 'null');
  } catch {
    return null;
  }
}
export const saveGroupCache = (value: unknown): void => void set(GROUP, JSON.stringify(value));

/** Who the characters on this device belong to. Lets the app open signed in while offline. */
export interface Account {
  id: string;
  username: string;
}

export function loadAccount(): Account | null {
  try {
    const a: unknown = JSON.parse(get(ACCOUNT) ?? 'null');
    if (a && typeof a === 'object' && typeof (a as Account).id === 'string' && typeof (a as Account).username === 'string') {
      return { id: (a as Account).id, username: (a as Account).username };
    }
  } catch {
    // fall through
  }
  return null;
}

export const saveAccount = (a: Account): void => void set(ACCOUNT, JSON.stringify(a));

export interface SyncState {
  meta: Record<string, { dirty: boolean; syncedAt: string | null }>;
  /** Characters deleted here that cloud save hasn't deleted yet. */
  deletes: string[];
}

export function loadSyncState(): SyncState {
  try {
    const s: unknown = JSON.parse(get(SYNC) ?? 'null');
    if (s && typeof s === 'object') {
      const { meta, deletes } = s as Partial<SyncState>;
      return {
        meta: meta && typeof meta === 'object' ? meta : {},
        deletes: Array.isArray(deletes) ? deletes.filter((x): x is string => typeof x === 'string') : [],
      };
    }
  } catch {
    // fall through
  }
  return { meta: {}, deletes: [] };
}

export const saveSyncState = (s: SyncState): void => void set(SYNC, JSON.stringify(s));

/* ---------- history waiting to go up ---------- */

const HISTORY = 'turnwise.v2.historyQueue';

/** History entries made on this device that haven't reached the cloud yet. */
export function loadHistoryQueue(): HistoryEntry[] {
  try {
    const raw: unknown = JSON.parse(get(HISTORY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((e): e is HistoryEntry => !!e && typeof e === 'object' && typeof (e as HistoryEntry).id === 'string') : [];
  } catch {
    return [];
  }
}

export const saveHistoryQueue = (q: HistoryEntry[]): boolean => set(HISTORY, JSON.stringify(q));

/** Signing out: remove this player's characters, sync bookkeeping and session from this device. */
export function clearDevice(): void {
  for (const k of [KEY, LAST, ACCOUNT, SYNC, AUTH, GROUP, HISTORY, TOUR_SEEN]) {
    try {
      localStorage.removeItem(k);
    } catch {
      // storage blocked: nothing to clear
    }
  }
}
