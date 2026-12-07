import type { Character } from '../model/types';
import { CONDITIONS, NO_ACTION_CONDITIONS } from './constants';
import { fail, ok, type Result } from './result';
import { dropConcentration } from './spells';

/** Conditions the picker offers: the ones the character doesn't have yet. */
export const conditionOptions = (c: Character): string[] => CONDITIONS.filter((n) => !c.conditions.includes(n));

/** Add a condition. One that stops actions also ends concentration, and says so. */
export function addCondition(c: Character, name: string): Result {
  if (!CONDITIONS.includes(name)) return fail(`${name} isn't a condition.`);
  if (c.conditions.includes(name)) return fail(`${name} is already on.`);
  c.conditions.push(name);
  if (NO_ACTION_CONDITIONS.includes(name)) {
    const dropped = dropConcentration(c);
    if (dropped) return ok(`${name}: you can't concentrate, so ${dropped} ends.`);
  }
  return ok(`${name} added.`);
}

export function removeCondition(c: Character, name: string): Result {
  if (!c.conditions.includes(name)) return fail(`${name} is already gone.`);
  c.conditions = c.conditions.filter((n) => n !== name);
  return ok(`${name} removed.`);
}
