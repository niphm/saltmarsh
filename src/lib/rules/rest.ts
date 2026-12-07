import type { Character } from '../model/types';
import { ok, type Result } from './result';
import { resetTurns } from './turn';

export type RestKind = 'short' | 'long';

/** A confirmation to show before resting, or null to rest straight away. */
export function restWarning(c: Character, kind: RestKind): { title: string; message: string } | null {
  let message = '';
  if (c.round > 0) message += 'Combat is still running, and resting ends it. ';
  if (kind === 'long' && c.effects.length) message += `A long rest also ends ${c.effects.map((e) => e.name).join(', ')}.`;
  message = message.trim();
  return message ? { title: kind === 'long' ? 'Take a long rest?' : 'Take a short rest?', message } : null;
}

/**
 * Short rest: short-rest resources come back. Long rest: all resources and spell slots, full hit points
 * for the character and companions, no temporary hit points, all effects end. Both end combat.
 */
export function rest(c: Character, kind: RestKind): Result {
  for (const r of c.resources) if (r.reset === 'short' || (kind === 'long' && r.reset === 'long')) r.used = 0;
  if (kind === 'long') {
    c.slotsUsed = c.slotsUsed.map(() => 0);
    c.hp.cur = c.hp.max;
    c.hp.temp = 0;
    c.concentration = '';
    c.effects = [];
    for (const p of c.companions) p.hp.cur = p.hp.max;
  }
  resetTurns(c);
  c.round = 0;
  c.roundLog = [];
  return ok(
    kind === 'long'
      ? 'Long rest: hit points, spell slots and resources restored.'
      : 'Short rest: short-rest resources restored. Spend hit dice by healing.',
  );
}
