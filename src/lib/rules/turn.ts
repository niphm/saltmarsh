import { newTurn } from '../model/character';
import type { Character, CoinKey, Cost } from '../model/types';
import { actors, findActor, type Actor } from './actors';
import { COIN_COST, COST_LABEL, ROUND_LOG_LIMIT, coinFor } from './constants';
import { fail, ok, type Result } from './result';

/**
 * Spend the coin a cost needs. Returns an error message, or null when it worked (or the cost uses no coin).
 * Attacks: the first attack spends the Action coin and leaves `attacks - 1` attacks; later attacks
 * use those up while the coin stays lit. Out of combat there are no turns, so nothing spends a coin.
 */
export function spendCoin(c: Character, actorId: string, cost: Cost, isAttack = false): string | null {
  const a = findActor(c, actorId);
  const k = coinFor(cost);
  if (!a || !k || c.round === 0) return null;
  if (k === 'a' && isAttack && a.turn.a && a.turn.atk > 0) {
    a.turn.atk--;
    settleAction(a);
    return null;
  }
  if (a.turn[k]) return `${a.name}'s ${COST_LABEL[cost].toLowerCase()} is already spent this round. Tap its coin to free it.`;
  a.turn[k] = true;
  if (k === 'a') a.turn.atk = isAttack ? Math.max(0, a.attacks - 1) : 0;
  if (k === 'a') settleAction(a);
  return null;
}

/**
 * After something was used, what happened to the coin its cost needs, for the message: "Bonus action spent.",
 * "1 more attack in this action.", "Action spent. Your extra action is ready." Empty when no coin was involved
 * (out of combat, or a cost that uses no coin).
 */
export function coinNote(c: Character, actorId: string, cost: Cost): string {
  const a = findActor(c, actorId);
  const k = coinFor(cost);
  if (!a || !k || c.round === 0) return '';
  if (k === 'a' && a.turn.a && a.turn.atk > 0) return `${a.turn.atk} more attack${a.turn.atk === 1 ? '' : 's'} in this action.`;
  if (k === 'a' && !a.turn.a) return 'Action spent. Your extra action is ready.';
  return `${COST_LABEL[cost]} spent.`;
}

/** After an ability gave back a coin, for the message. */
export function grantNote(c: Character, actorId: string, k: CoinKey): string {
  const a = findActor(c, actorId);
  if (!a || c.round === 0) return '';
  if (k !== 'a') return `${COST_LABEL[COIN_COST[k]]} is back.`;
  return a.turn.extra > 0 ? 'An extra action comes once this one is finished.' : 'Extra action ready.';
}

/** An action finished (and no attacks are left in it): an extra action waiting, if any, lights the coin again. */
export function settleAction(a: Actor): void {
  if (a.turn.a && a.turn.atk === 0 && a.turn.extra > 0) {
    a.turn.extra--;
    a.turn.a = false;
  }
}

/**
 * An ability gave back a coin (Action Surge gives back the action). In the middle of an Attack action,
 * or before the action is used, the extra action waits until the current one is finished.
 */
export function grantCoin(c: Character, actorId: string, k: CoinKey): void {
  const a = findActor(c, actorId);
  if (!a || c.round === 0) return;
  if (k !== 'a') {
    a.turn[k] = false;
    return;
  }
  a.turn.extra++;
  settleAction(a);
}

/** "Mark spent without choosing" and "Free it up". */
export function toggleCoin(c: Character, actorId: string, k: CoinKey): Result {
  const a = findActor(c, actorId);
  if (!a) return fail('That companion is gone.');
  if (!a.turn[k] && c.round === 0) return fail("Out of combat there are no turns, so there's nothing to mark spent.");
  a.turn[k] = !a.turn[k];
  if (k === 'a') a.turn.atk = 0;
  const marked = a.turn[k];
  if (k === 'a') settleAction(a);
  const what = `${a.name}'s ${COST_LABEL[COIN_COST[k]].toLowerCase()}`;
  return ok(marked ? `${what} is marked spent.` : `${what} is free again.`);
}

/** End an Attack action early ("Done attacking"). */
export function doneAttacking(c: Character, actorId: string): Result {
  const a = findActor(c, actorId);
  if (!a) return fail('That companion is gone.');
  a.turn.atk = 0;
  settleAction(a);
  return ok(`${a.name} is done attacking.`);
}

/* ---------- movement ---------- */

export interface MovementView {
  left: number;
  /** Bar fill, 0 to 100. */
  percent: number;
  label: string;
  /** "30 ft", for the compact combat tracker. */
  short: string;
  canSpend: boolean;
  canTakeBack: boolean;
}

/** Feet this actor can move this round: its speed, plus a speed's worth per Dash. */
const allowance = (a: Actor): number => a.speed + a.turn.dash;

export function movementView(a: Actor): MovementView {
  const left = Math.max(0, allowance(a) - a.turn.moved);
  return {
    left,
    percent: (left / Math.max(1, a.speed, left)) * 100,
    label: `${left} ft of movement left`,
    short: `${left} ft`,
    canSpend: left >= 5,
    canTakeBack: a.turn.moved > 0,
  };
}

/** Spend (positive) or take back (negative) feet of movement. */
export function move(c: Character, actorId: string, feet: number): Result {
  const a = findActor(c, actorId);
  if (!a) return fail('That companion is gone.');
  a.turn.moved = Math.max(0, Math.min(allowance(a), a.turn.moved + feet));
  return ok();
}

/* ---------- rounds ---------- */

export function log(c: Character, text: string): void {
  c.roundLog.push(text);
  if (c.roundLog.length > ROUND_LOG_LIMIT) c.roundLog.shift();
}

export function roundLogText(c: Character): string {
  return c.roundLog.length
    ? 'This round: ' + c.roundLog.join(' · ')
    : 'Nothing used yet this round. Use an ability, cast a spell or tap a coin.';
}

export const roundTitle = (c: Character): string => (c.round ? `Round ${c.round}` : 'Out of combat');

function resetTurns(c: Character): void {
  for (const a of actors(c)) Object.assign(a.turn, newTurn());
}

/** Start combat, or move to the next round: everyone's coins and movement come back and effects tick. */
export function nextRound(c: Character): Result {
  resetTurns(c);
  const ended: string[] = [];
  if (c.round > 0) {
    for (const e of c.effects) {
      if (e.rounds !== null && --e.rounds <= 0) ended.push(e.name);
    }
    c.effects = c.effects.filter((e) => e.rounds === null || e.rounds > 0);
    if (ended.includes(c.concentration)) c.concentration = '';
  }
  c.round++;
  c.roundLog = ended.length ? ['Ended: ' + ended.join(', ')] : [];
  return ok(
    c.round === 1
      ? 'Combat started. Round 1.'
      : `Round ${c.round}. Actions, bonus actions, reactions and movement are back.` +
          (ended.length ? ` Ended: ${ended.join(', ')}.` : ''),
  );
}

export function endCombat(c: Character): Result {
  resetTurns(c);
  c.round = 0;
  c.roundLog = [];
  return ok('Combat ended.');
}

export { resetTurns };
