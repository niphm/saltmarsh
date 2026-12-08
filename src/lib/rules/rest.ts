import type { Character, Resource } from '../model/types';
import { SHORT_REST_LIMIT, signed } from './constants';
import { fail, ok, type Result } from './result';
import { abilityMod } from './spells';
import { resetTurns } from './turn';

export type RestKind = 'short' | 'long';

/** A confirmation to show before a long rest, or null to rest straight away. (A short rest has its own dialog.) */
export function restWarning(c: Character, kind: RestKind): { title: string; message: string } | null {
  let message = '';
  if (c.round > 0) message += 'Combat is still running, and resting ends it. ';
  if (kind === 'long' && c.effects.length) message += `A long rest also ends ${c.effects.map((e) => e.name).join(', ')}.`;
  message = message.trim();
  return message ? { title: kind === 'long' ? 'Take a long rest?' : 'Take a short rest?', message } : null;
}

/* ---------- short rest ---------- */

/** What the player chose in the short rest dialog. */
export interface ShortRestPlan {
  /** The rolls typed in for each hit die spent (from real dice). */
  rolls: number[];
  /** Ids of the optional recoveries to use (resources with a refill, like Sorcerous Restoration). */
  refills: string[];
}

export interface ShortRestView {
  /** Why a short rest can't be taken now ('' when it can). */
  blocked: string;
  /** "1 short rest left after this one before a long rest." */
  restsNote: string;
  /** Combat is running and resting ends it ('' otherwise). */
  warning: string;
  die: number;
  /** Hit dice left before this rest, and after spending the rolls so far. */
  diceLeft: number;
  diceMax: number;
  /** "+2" or "−1": added to each roll. */
  con: string;
  /** Each roll and what it heals. */
  rolls: { roll: number; heal: number; label: string }[];
  /** "22 → 31 / 34 HP", or "22 / 34 HP" when nothing is spent. */
  hpLine: string;
  /** Another hit die can be spent: dice left and hit points not full. */
  canSpend: boolean;
  /** Why not, when canSpend is false. */
  spendHint: string;
  /** What comes back on its own: "Focus points: all back", "Rage: 1 back". */
  automatic: string[];
  /** Optional recoveries the player can tick. */
  refills: { id: string; label: string; detail: string }[];
}

const conMod = (c: Character): number => abilityMod(c.abilities.con);
/** Hit points from one hit die: the roll plus the Constitution modifier, at least 1. */
export const hitDieHeal = (c: Character, roll: number): number => Math.max(1, roll + conMod(c));
const diceLeft = (c: Character): number => Math.max(0, c.level - c.hitDice.used);
const restsLeft = (c: Character): number => Math.max(0, SHORT_REST_LIMIT - c.shortRests);
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
const dice = (n: number): string => (n === 1 ? 'a hit die' : `${n} hit dice`);

/** How many uses a short rest gives back to a resource on its own (before any optional refill). */
function autoRegain(r: Resource): number {
  const spent = Math.min(r.used, r.max);
  if (r.reset === 'short') return spent;
  if (r.reset === 'long') return Math.min(spent, r.shortRegain);
  return 0;
}

/** Optional recoveries that would do something on this rest: uses left, and the resource they refill has spent uses after the automatic regain. */
function availableRefills(c: Character): { r: Resource; target: Resource; amount: number }[] {
  const out: { r: Resource; target: Resource; amount: number }[] = [];
  for (const r of c.resources) {
    if (!r.refillId || r.refillAmount <= 0) continue;
    const target = c.resources.find((x) => x.id === r.refillId);
    if (!target) continue;
    // A short-rest recovery's own uses come back first on this rest.
    const ownLeft = r.max - (r.used - autoRegain(r));
    const spent = target.used - autoRegain(target);
    if (ownLeft > 0 && spent > 0) out.push({ r, target, amount: Math.min(r.refillAmount, spent) });
  }
  return out;
}

/** Check a typed hit die roll. Returns the problem to show, or '' when it can be added. */
export function hitDieProblem(c: Character, plan: ShortRestPlan, roll: number | null): string {
  const die = c.hitDice.die;
  if (roll === null || !Number.isInteger(roll)) return `Type what you rolled on your d${die}.`;
  if (roll < 1 || roll > die) return `A d${die} rolls 1 to ${die}.`;
  if (plan.rolls.length >= diceLeft(c)) return 'No hit dice left.';
  return '';
}

export function shortRestView(c: Character, plan: ShortRestPlan): ShortRestView {
  const left = restsLeft(c);
  const blocked =
    left === 0
      ? `You've had ${plural(SHORT_REST_LIMIT, 'short rest')} since your last long rest. Take a long rest first.`
      : '';
  const after = left - 1;
  const restsNote = `${after === 0 ? 'No short rests' : plural(after, 'short rest')} left after this one before a long rest.`;
  const rolls = plan.rolls.map((roll) => {
    const heal = hitDieHeal(c, roll);
    return { roll, heal, label: `Rolled ${roll}: heals ${heal}` };
  });
  const healed = rolls.reduce((sum, r) => sum + r.heal, 0);
  const hpAfter = Math.min(c.hp.max, c.hp.cur + healed);
  const dLeft = Math.max(0, diceLeft(c) - plan.rolls.length);
  const canSpend = dLeft > 0 && hpAfter < c.hp.max;
  const spendHint = canSpend ? '' : dLeft === 0 ? 'No hit dice left.' : 'Hit points are full.';
  const automatic: string[] = [];
  for (const r of c.resources) {
    const n = autoRegain(r);
    if (n <= 0) continue;
    automatic.push(n === Math.min(r.used, r.max) && r.reset === 'short' ? `${r.name}: all back` : `${r.name}: ${n} back`);
  }
  return {
    blocked,
    restsNote,
    warning: c.round > 0 ? 'Combat is still running, and resting ends it.' : '',
    die: c.hitDice.die,
    diceLeft: dLeft,
    diceMax: c.level,
    con: signed(conMod(c)),
    rolls,
    hpLine: healed ? `${c.hp.cur} → ${hpAfter} / ${c.hp.max} HP` : `${c.hp.cur} / ${c.hp.max} HP`,
    canSpend,
    spendHint,
    automatic,
    refills: availableRefills(c).map(({ r, target, amount }) => ({
      id: r.id,
      label: `${r.name}: regain ${amount} ${target.name}`,
      detail: `Uses 1 of ${r.max - r.used + autoRegain(r)} left; comes back on a ${r.reset === 'short' ? 'short or long' : 'long'} rest.`,
    })),
  };
}

/**
 * Short rest: spend hit dice (each heals its roll plus the Constitution modifier), short-rest resources come
 * back, long-rest resources with a short-rest regain get that many back, and any chosen refills apply.
 * Ends combat. Counts towards the short rests allowed before a long rest.
 */
export function shortRest(c: Character, plan: ShortRestPlan): Result {
  if (restsLeft(c) === 0) return fail(shortRestView(c, plan).blocked);
  const check: ShortRestPlan = { rolls: [], refills: [] };
  for (const roll of plan.rolls) {
    const problem = hitDieProblem(c, check, roll);
    if (problem) return fail(problem);
    check.rolls.push(roll);
  }
  const refills = availableRefills(c).filter((x) => plan.refills.includes(x.r.id));
  const parts: string[] = [];

  if (plan.rolls.length) {
    const before = c.hp.cur;
    const healed = plan.rolls.reduce((sum, roll) => sum + hitDieHeal(c, roll), 0);
    c.hp.cur = Math.min(c.hp.max, c.hp.cur + healed);
    c.hitDice.used += plan.rolls.length;
    if (c.hp.cur > 0) c.deathSaves = { success: 0, fail: 0 };
    parts.push(`Spent ${dice(plan.rolls.length)} and healed ${c.hp.cur - before} (${c.hp.cur} / ${c.hp.max} HP).`);
  }
  const back: string[] = [];
  for (const r of c.resources) {
    const n = autoRegain(r);
    if (n > 0) {
      r.used -= n;
      back.push(r.name);
    }
  }
  if (back.length) parts.push(`Back: ${back.join(', ')}.`);
  for (const { r, target, amount } of refills) {
    r.used += 1;
    target.used = Math.max(0, target.used - amount);
    parts.push(`${r.name}: ${amount} ${target.name} back.`);
  }
  c.shortRests += 1;
  resetTurns(c);
  c.round = 0;
  c.roundLog = [];
  const left = restsLeft(c);
  parts.push(`${left === 0 ? 'No short rests' : plural(left, 'short rest')} left before a long rest.`);
  return ok(`Short rest. ${parts.join(' ')}`);
}

/* ---------- long rest ---------- */

/**
 * Long rest: all resources and spell slots, full hit points for the character and companions, all hit dice
 * back (2024), no temporary hit points, death saves cleared, all effects end, short rests counted afresh.
 * Ends combat.
 */
export function longRest(c: Character): Result {
  for (const r of c.resources) if (r.reset !== 'none') r.used = 0;
  c.slotsUsed = c.slotsUsed.map(() => 0);
  c.hp.cur = c.hp.max;
  c.hp.temp = 0;
  c.hitDice.used = 0;
  c.deathSaves = { success: 0, fail: 0 };
  c.shortRests = 0;
  c.concentration = '';
  c.effects = [];
  for (const p of c.companions) p.hp.cur = p.hp.max;
  resetTurns(c);
  c.round = 0;
  c.roundLog = [];
  return ok('Long rest: hit points, hit dice, spell slots and resources restored.');
}
