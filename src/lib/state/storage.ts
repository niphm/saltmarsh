import { normalize } from '../model/character';
import type { Character } from '../model/types';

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
