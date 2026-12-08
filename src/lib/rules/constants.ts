import type { AbilityKey, CoinKey, Cost } from '../model/types';

export const COST_LABEL: Record<Cost, string> = {
  action: 'Action',
  bonus: 'Bonus action',
  reaction: 'Reaction',
  free: 'No action',
  long: 'Longer than a turn',
};

export const COIN_COST: Record<CoinKey, Cost> = { a: 'action', b: 'bonus', r: 'reaction' };
export const COIN_LETTER: Record<CoinKey, string> = { a: 'A', b: 'B', r: 'R' };
export const COINS: CoinKey[] = ['a', 'b', 'r'];

/** The coin a cost uses, or null for costs that use no coin (no action, longer than a turn). */
export function coinFor(cost: Cost): CoinKey | null {
  return cost === 'action' ? 'a' : cost === 'bonus' ? 'b' : cost === 'reaction' ? 'r' : null;
}

/** " (bonus action)" after a name in the round log, for costs that use a coin. */
export function costNote(cost: Cost): string {
  return coinFor(cost) ? ` (${COST_LABEL[cost].toLowerCase()})` : '';
}

export const ORDINAL = ['', '1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th'] as const;
export const ordinal = (n: number): string => ORDINAL[n] ?? `${n}th`;

/** Universal actions anyone can take with their action (2024). Attack and Magic have their own groups. */
export const UNIVERSAL_ACTIONS: { name: string; help: string }[] = [
  { name: 'Dash', help: 'Double your movement this turn.' },
  { name: 'Disengage', help: 'Your movement provokes no opportunity attacks this turn.' },
  { name: 'Dodge', help: 'Attacks against you have disadvantage, and you have advantage on Dexterity saves.' },
  { name: 'Help', help: 'Give an ally advantage on a check or their next attack.' },
  { name: 'Hide', help: 'Make a Stealth check to become hidden.' },
  { name: 'Influence', help: "Make a Charisma or Wisdom check to change a creature's attitude." },
  { name: 'Ready', help: 'Set a trigger now and respond to it with your reaction.' },
  { name: 'Search', help: 'Make a Wisdom check (Insight, Medicine, Perception or Survival) to notice something.' },
  { name: 'Study', help: 'Make an Intelligence check to recall or work something out.' },
  { name: 'Utilize', help: 'Use a nonmagical object.' },
];

/** Anyone can make an Opportunity Attack (2024), so every Reaction coin has at least this. */
export const UNIVERSAL_REACTIONS: { name: string; help: string }[] = [
  { name: 'Opportunity attack', help: 'When a creature you can see leaves your reach, make one melee attack against it.' },
];

/**
 * What anyone can do with an action or a reaction, leaving out any the character (or companion) already
 * has as an ability of the same name, such as an Opportunity attack written up with its weapon.
 */
export function anyoneCan(cost: 'action' | 'reaction', own: { name: string }[]): { name: string; help: string }[] {
  const mine = new Set(own.map((x) => x.name.trim().toLowerCase()));
  return (cost === 'action' ? UNIVERSAL_ACTIONS : UNIVERSAL_REACTIONS).filter((u) => !mine.has(u.name.toLowerCase()));
}

/** 2024 proficiency bonus by character level: +2 at 1st, +3 at 5th, +4 at 9th, +5 at 13th, +6 at 17th. */
export const profForLevel = (level: number): number => 2 + Math.floor((Math.max(1, Math.min(20, level)) - 1) / 4);

/** Short rests allowed between long rests. A table rule (David's game), not a 2024 rule. */
export const SHORT_REST_LIMIT = 2;

/** The largest amount a box accepts (hit points, coins, counts), so the maths stays exact. */
export const MAX_AMOUNT = 999_999;

/** The 2024 conditions, for the header's picker. Exhaustion is tracked as on or off (no levels). */
export const CONDITIONS = [
  'Blinded',
  'Charmed',
  'Deafened',
  'Exhaustion',
  'Frightened',
  'Grappled',
  'Incapacitated',
  'Invisible',
  'Paralyzed',
  'Petrified',
  'Poisoned',
  'Prone',
  'Restrained',
  'Stunned',
  'Unconscious',
];

/**
 * Conditions under which a creature can't take actions or reactions, and so can't concentrate:
 * Incapacitated itself and the four that include it (2024).
 */
export const NO_ACTION_CONDITIONS = ['Incapacitated', 'Paralyzed', 'Petrified', 'Stunned', 'Unconscious'];

/** "+2", "−1" (typographic minus, matching the − buttons). */
export const signed = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);

export const ROUND_LOG_LIMIT = 12;

/** Read an amount box: a whole number, or 0 when it's empty or not a number. */
export function parseAmount(raw: string | number | null | undefined): number {
  const n = Math.abs(Math.trunc(Number(raw)));
  return Number.isFinite(n) ? Math.min(n, MAX_AMOUNT) : 0;
}

export const ABILITY_NAMES: Record<AbilityKey, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Wisdom',
  cha: 'Charisma',
};

/** The 2024 skills and the ability each uses. */
export const SKILLS: [string, AbilityKey][] = [
  ['Acrobatics', 'dex'],
  ['Animal Handling', 'wis'],
  ['Arcana', 'int'],
  ['Athletics', 'str'],
  ['Deception', 'cha'],
  ['History', 'int'],
  ['Insight', 'wis'],
  ['Intimidation', 'cha'],
  ['Investigation', 'int'],
  ['Medicine', 'wis'],
  ['Nature', 'int'],
  ['Perception', 'wis'],
  ['Performance', 'cha'],
  ['Persuasion', 'cha'],
  ['Religion', 'int'],
  ['Sleight of Hand', 'dex'],
  ['Stealth', 'dex'],
  ['Survival', 'wis'],
];
