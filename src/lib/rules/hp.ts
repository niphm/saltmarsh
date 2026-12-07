import type { Character } from '../model/types';
import { hpBand, hpPercent } from './companions';
import { fail, ok, type Result } from './result';
import { dropConcentration } from './spells';

export type HpChange = 'damage' | 'heal' | 'temp';

export interface HpView {
  label: string;
  aria: string;
  band: 'ok' | 'mid' | 'low';
  percent: number;
}

export function hpView(c: Character): HpView {
  const { cur, max, temp } = c.hp;
  return {
    label: `${cur} / ${max} HP` + (temp ? ` +${temp} temp` : ''),
    aria: `Hit points ${cur} of ${max}` + (temp ? `, plus ${temp} temporary` : ''),
    band: hpBand(cur, max),
    percent: hpPercent(cur, max),
  };
}

/** Read the amount box: a whole number, or 0 when it's empty or not a number. */
export function hpAmount(raw: string | number | null | undefined): number {
  const n = Math.abs(Math.trunc(Number(raw)));
  return Number.isFinite(n) ? n : 0;
}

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
    if (wasDown) return ok(`Took ${amount} damage while at 0 hit points.`);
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
    return ok(`Healed ${healed}. ${c.hp.cur} / ${c.hp.max} HP.`);
  }

  if (amount <= c.hp.temp) return fail(`Temporary hit points don't stack. You keep your ${c.hp.temp}.`);
  c.hp.temp = amount;
  return ok(`Temporary hit points: ${amount}.`);
}
