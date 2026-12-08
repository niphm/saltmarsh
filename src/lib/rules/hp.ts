import type { Character } from '../model/types';
import { hpBand, hpPercent, type HpBand } from './companions';
import { parseAmount } from './constants';
import { fail, ok, type Result } from './result';
import { dropConcentration } from './spells';

export type HpChange = 'damage' | 'heal' | 'temp';

export interface HpView {
  label: string;
  aria: string;
  band: HpBand;
  percent: number;
  cur: number;
  max: number;
  /** "+3 temp", or empty. */
  temp: string;
  /** At 0 hit points: "Down", so the state isn't shown by colour alone. Otherwise empty. */
  status: string;
}

export function hpView(c: Character): HpView {
  const { cur, max, temp } = c.hp;
  const band = hpBand(cur, max);
  const status = band === 'down' ? 'Down' : '';
  return {
    label: `${cur} / ${max} HP` + (temp ? ` +${temp} temp` : ''),
    aria: `Hit points ${cur} of ${max}` + (temp ? `, plus ${temp} temporary` : '') + (status ? `. ${status}` : ''),
    band,
    percent: hpPercent(cur, max),
    cur,
    max,
    temp: temp ? `+${temp} temp` : '',
    status,
  };
}

/* ---------- death saves ---------- */

export interface DeathSaveView {
  /** Only at 0 hit points. */
  show: boolean;
  success: number;
  fail: number;
  /** "Stable", "Dead", or '' while still rolling. */
  status: string;
  help: string;
}

export function deathSaveView(c: Character): DeathSaveView {
  const { success, fail: failures } = c.deathSaves;
  return {
    show: c.hp.cur === 0,
    success,
    fail: failures,
    status: failures >= 3 ? 'Dead' : success >= 3 ? 'Stable' : '',
    help:
      failures >= 3
        ? 'Three failures. Only magic that returns the dead can help now.'
        : success >= 3
          ? 'Stable: no more death saves. You regain 1 hit point after 1d4 hours, or sooner with healing.'
          : 'At the start of each turn, roll a d20: 10 or higher is a success. A 1 counts as two failures; a 20 brings you back with 1 hit point. Healing ends the saves.',
  };
}

/** Set the number of death save successes or failures (a tap on the nth pip; tapping the last marked one clears it). */
export function setDeathSaves(c: Character, kind: 'success' | 'fail', n: number): Result {
  if (c.hp.cur > 0) return fail('Death saves are only for 0 hit points.');
  const next = Math.max(0, Math.min(3, Math.trunc(n)));
  if (c.deathSaves[kind] === next) return fail('No change.');
  c.deathSaves[kind] = next;
  const { success, fail: failures } = c.deathSaves;
  if (failures >= 3) return ok('Three death save failures: dead.');
  if (success >= 3) return ok('Three death save successes: stable.');
  return ok(`Death saves: ${success} success${success === 1 ? '' : 'es'}, ${failures} failure${failures === 1 ? '' : 's'}.`);
}

/** Read the hit point amount box. */
export const hpAmount = parseAmount;

/** Constitution save to keep concentrating after damage: 10 or half the damage, whichever is higher, at most 30. */
export const concentrationDc = (damage: number): number => Math.min(30, Math.max(10, Math.floor(damage / 2)));

/**
 * Damage, Heal or Temp from the header's amount box.
 * Damage uses temporary hit points first; dropping to 0 ends concentration; otherwise a concentrating
 * character is told the save DC (the app doesn't roll it). Temporary hit points don't stack: keep the higher.
 */
export function changeHp(c: Character, kind: HpChange, amount: number): Result {
  if (amount <= 0) return fail('Type an amount first.');

  if (kind === 'damage') {
    const wasDown = c.hp.cur === 0;
    const fromTemp = Math.min(c.hp.temp, amount);
    c.hp.temp -= fromTemp;
    c.hp.cur = Math.max(0, c.hp.cur - (amount - fromTemp));
    if (wasDown) {
      // Damage at 0 hit points is a death save failure (two for a critical hit, which the player marks).
      // A stable character starts the saves again from nothing.
      if (c.deathSaves.success >= 3) c.deathSaves = { success: 0, fail: 0 };
      c.deathSaves.fail = Math.min(3, c.deathSaves.fail + 1);
      const dead = c.deathSaves.fail >= 3;
      return ok(
        `Took ${amount} damage at 0 hit points: a death save failure` +
          (dead ? '. Three failures: dead.' : ` (${c.deathSaves.fail} of 3). A critical hit counts as two.`),
      );
    }
    if (c.hp.cur === 0) {
      const dropped = dropConcentration(c);
      return ok(`Took ${amount} damage and dropped to 0 hit points.` + (dropped ? ` Concentration on ${dropped} ends.` : ''));
    }
    let msg = `Took ${amount} damage` + (fromTemp ? ` (${fromTemp} from temporary hit points).` : '.');
    if (c.concentration) msg += ` Concentration: Constitution save DC ${concentrationDc(amount)} to keep ${c.concentration}.`;
    return ok(msg);
  }

  if (kind === 'heal') {
    if (c.hp.cur >= c.hp.max) return fail('Already at full hit points.');
    const healed = Math.min(amount, c.hp.max - c.hp.cur);
    c.hp.cur += healed;
    c.deathSaves = { success: 0, fail: 0 };
    return ok(`Healed ${healed}. ${c.hp.cur} / ${c.hp.max} HP.`);
  }

  if (amount <= c.hp.temp) return fail(`Temporary hit points don't stack. You keep your ${c.hp.temp}.`);
  c.hp.temp = amount;
  return ok(`Temporary hit points: ${amount}.`);
}
