import type { Character } from '../model/types';
import { fail, ok, type Result } from './result';

/** The quick hit point buttons on a companion card. */
export const COMPANION_HP_STEPS = [-5, -1, 1, 5] as const;

export function adjustCompanionHp(c: Character, companionId: string, delta: number): Result {
  const p = c.companions.find((x) => x.id === companionId);
  if (!p) return fail('That companion is gone.');
  const next = Math.max(0, Math.min(p.hp.max, p.hp.cur + delta));
  if (next === p.hp.cur) return fail(delta < 0 ? `${p.name} is already at 0 hit points.` : `${p.name} is already at full hit points.`);
  p.hp.cur = next;
  return ok(`${p.name}: ${next} / ${p.hp.max} HP.`);
}

/** Hit point bar color band: amber at half, red at a quarter. */
/** Hit point bar colour: healthy above 60%, caution from 30 to 60%, danger below 30%, down at 0. */
export type HpBand = 'ok' | 'mid' | 'low' | 'down';

export function hpBand(cur: number, max: number): HpBand {
  if (cur <= 0) return 'down';
  const ratio = max ? cur / max : 0;
  return ratio < 0.3 ? 'low' : ratio <= 0.6 ? 'mid' : 'ok';
}

export const hpPercent = (cur: number, max: number): number => (max ? Math.min(100, (cur / max) * 100) : 0);
