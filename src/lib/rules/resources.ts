import type { Character } from '../model/types';
import { ordinal } from './constants';
import { fail, ok, type Result } from './result';

/** One pool on the resources strip: a spell slot level or a class resource. */
export interface PoolView {
  kind: 'slot' | 'resource';
  /** Slot index (0 = 1st level) as a string, or the resource id. */
  key: string;
  label: string;
  max: number;
  used: number;
  left: number;
  /** Diamonds up to 12 uses, a number with − and + above that. */
  display: 'pips' | 'count';
  /** Accessible name of one pip, e.g. "1st level slot". */
  unit: string;
}

const PIP_LIMIT = 12;

export function resourcePools(c: Character): PoolView[] {
  const pools: PoolView[] = [];
  c.slots.forEach((max, i) => {
    if (max <= 0) return;
    const used = Math.min(max, c.slotsUsed[i] ?? 0);
    pools.push({
      kind: 'slot',
      key: String(i),
      label: `${ordinal(i + 1)} slots`,
      max,
      used,
      left: max - used,
      display: 'pips',
      unit: `${ordinal(i + 1)} level slot`,
    });
  });
  for (const r of c.resources) {
    const used = Math.min(r.max, r.used);
    pools.push({
      kind: 'resource',
      key: r.id,
      label: r.name,
      max: r.max,
      used,
      left: r.max - used,
      display: r.max > PIP_LIMIT ? 'count' : 'pips',
      unit: r.name,
    });
  }
  return pools;
}

/** Spend one (+1) or restore one (−1) from a pool. */
export function adjustPool(c: Character, kind: PoolView['kind'], key: string, delta: 1 | -1): Result {
  if (kind === 'slot') {
    const i = Number(key);
    const max = c.slots[i] ?? 0;
    const used = c.slotsUsed[i] ?? 0;
    const next = Math.max(0, Math.min(max, used + delta));
    if (next === used) return fail(delta > 0 ? `No ${ordinal(i + 1)} level slots left.` : `All ${ordinal(i + 1)} level slots are already back.`);
    c.slotsUsed[i] = next;
    return ok(`${delta > 0 ? 'Spent' : 'Restored'} a ${ordinal(i + 1)} level slot. ${max - next} of ${max} left.`);
  }
  const r = c.resources.find((x) => x.id === key);
  if (!r) return fail('That resource is gone.');
  const next = Math.max(0, Math.min(r.max, r.used + delta));
  if (next === r.used) return fail(delta > 0 ? `No ${r.name} left.` : `${r.name} is already full.`);
  r.used = next;
  return ok(`${delta > 0 ? 'Spent' : 'Restored'} one ${r.name}. ${r.max - next} of ${r.max} left.`);
}
