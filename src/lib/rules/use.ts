import { PC, type Character } from '../model/types';
import { findActor } from './actors';
import { costNote } from './constants';
import { fail, ok, type Result } from './result';
import { UNIVERSAL_ACTIONS, UNIVERSAL_REACTIONS } from './constants';
import { coinNote, grantCoin, grantNote, log, spendCoin } from './turn';

/** Use one of the character's abilities: spend its coin and resource, give back a coin if it grants one. */
export function useAbility(c: Character, abilityId: string): Result {
  const x = c.actions.find((a) => a.id === abilityId);
  if (!x) return fail('That ability is gone.');
  const r = c.resources.find((res) => res.id === x.resId);
  const n = Math.max(1, x.resCost);
  if (r && r.max - r.used < n) return fail(`Can't use ${x.name}: it needs ${n} ${r.name} and ${r.max - r.used} ${r.max - r.used === 1 ? 'is' : 'are'} left.`);
  const err = spendCoin(c, PC, x.cost, x.attack);
  if (err) return fail(`Can't use ${x.name}. ${err}`);
  if (x.grants) grantCoin(c, PC, x.grants);
  if (r) r.used += n;
  log(c, x.name + costNote(x.cost));
  const parts = [`Used ${x.name}.`];
  if (r) parts.push(`${r.name}: ${n > 1 ? `${n} spent, ` : ''}${r.max - r.used} of ${r.max} left.`);
  parts.push(coinNote(c, PC, x.cost));
  if (x.grants) parts.push(grantNote(c, PC, x.grants));
  return ok(parts.filter(Boolean).join(' '));
}

export function useCompanionAction(c: Character, companionId: string, actionId: string): Result {
  const p = c.companions.find((x) => x.id === companionId);
  const x = p?.actions.find((a) => a.id === actionId);
  if (!p || !x) return fail('That action is gone.');
  const err = spendCoin(c, p.id, x.cost, x.attack);
  if (err) return fail(err);
  log(c, `${p.name}: ${x.name}${costNote(x.cost)}`);
  return ok(`${p.name} used ${x.name}.`);
}

/**
 * Something anyone can do: a universal action (Dash, Dodge, ...) or an Opportunity Attack (a reaction).
 * Dash adds a speed's worth of movement.
 */
export function useUniversal(c: Character, actorId: string, name: string): Result {
  const a = findActor(c, actorId);
  if (!a) return fail('That companion is gone.');
  const reaction = UNIVERSAL_REACTIONS.some((u) => u.name === name);
  if (!reaction && !UNIVERSAL_ACTIONS.some((u) => u.name === name)) return fail(`${name} isn't something anyone can do.`);
  const err = spendCoin(c, a.id, reaction ? 'reaction' : 'action');
  if (err) return fail(err);
  if (name === 'Dash' && c.round > 0) a.turn.dash += a.speed;
  log(c, (a.id === PC ? '' : `${a.name}: `) + `${name} (${reaction ? 'reaction' : 'action'})`);
  return ok(`${a.name}: ${name}.`);
}

/** Use a consumable: spend its coin and one of the item. */
export function useItem(c: Character, itemId: string): Result {
  const x = c.items.find((i) => i.id === itemId);
  if (!x) return fail('That item is gone.');
  if (x.qty < 1) return fail(`No ${x.name} left.`);
  const err = spendCoin(c, PC, x.cost);
  if (err) return fail(`Can't use ${x.name}. ${err}`);
  x.qty--;
  log(c, x.name + costNote(x.cost));
  return ok([`Used ${x.name}. ${x.qty ? `${x.qty} left.` : 'None left.'}`, coinNote(c, PC, x.cost)].filter(Boolean).join(' '));
}
