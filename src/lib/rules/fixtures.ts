/* Test helpers (not a test file itself). */
import { exampleCharacter } from '../model/example';
import type { Character } from '../model/types';

export const tidewick = (): Character => exampleCharacter();

export function spell(c: Character, name: string) {
  const s = c.spells.find((x) => x.name === name);
  if (!s) throw new Error(`No spell ${name}`);
  return s;
}

export function ability(c: Character, name: string) {
  const a = c.actions.find((x) => x.name === name);
  if (!a) throw new Error(`No ability ${name}`);
  return a;
}

export function item(c: Character, name: string) {
  const i = c.items.find((x) => x.name === name);
  if (!i) throw new Error(`No item ${name}`);
  return i;
}

export function pickle(c: Character) {
  const p = c.companions[0];
  if (!p) throw new Error('No companion');
  return p;
}

/** The example character in round 1 of combat, where using things spends coins. */
export function fighting(): Character {
  const c = tidewick();
  c.round = 1;
  return c;
}
