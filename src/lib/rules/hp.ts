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
