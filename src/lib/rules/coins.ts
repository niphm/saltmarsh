import type { Character, Coins } from '../model/types';
import { fail, ok, type Result } from './result';

/** The coins a purse holds: gold, silver and copper. */
export type PurseCoin = keyof Coins;
/** The coins a player can add or spend: also platinum and electrum, which the purse turns into gold and silver. */
export type CoinType = 'pp' | PurseCoin | 'ep';

/** Coins in the add/spend menu, by value, with their worth in copper (1 pp = 10 gp, 1 ep = 5 sp). */
export const COIN_TYPES: { key: CoinType; name: string; worth: number }[] = [
  { key: 'pp', name: 'platinum', worth: 1000 },
  { key: 'gp', name: 'gold', worth: 100 },
  { key: 'ep', name: 'electrum', worth: 50 },
  { key: 'sp', name: 'silver', worth: 10 },
  { key: 'cp', name: 'copper', worth: 1 },
];

/** What a purse shows. No platinum or electrum: those become gold and silver. */
export const PURSE_COINS: { key: PurseCoin; name: string; label: string }[] = [
  { key: 'gp', name: 'gold', label: 'Gold' },
  { key: 'sp', name: 'silver', label: 'Silver' },
  { key: 'cp', name: 'copper', label: 'Copper' },
];

/** The coin type's worth in copper, or 0 for an unknown one. */
export const coinWorth = (type: string): number => COIN_TYPES.find((t) => t.key === type)?.worth ?? 0;

/** "Added 3 platinum (30 gp)": platinum and electrum say what they became. */
export function coinAmountText(amount: number, type: CoinType): string {
  const t = COIN_TYPES.find((x) => x.key === type);
  if (!t) return `${amount} ${type}`;
  const as = type === 'pp' || type === 'ep' ? ` (${purseText(purseFrom(amount * t.worth))})` : '';
  return `${amount} ${t.name}${as}`;
}

/** The purse's value in copper. */
export const purseTotal = (coins: Coins): number => coins.gp * 100 + coins.sp * 10 + coins.cp;

/** Split copper into the fewest coins: 10 copper = 1 silver, 10 silver = 1 gold. */
export const purseFrom = (copper: number): Coins => ({
  gp: Math.floor(copper / 100),
  sp: Math.floor((copper % 100) / 10),
  cp: copper % 10,
});

/** "1 gp, 2 sp, 5 cp", or "empty". */
export function purseText(coins: Coins): string {
  const parts = PURSE_COINS.filter((t) => coins[t.key] > 0).map((t) => `${coins[t.key]} ${t.key}`);
  return parts.join(', ') || 'empty';
}

export function purseView(c: Character): { key: PurseCoin; label: string; value: number }[] {
  return PURSE_COINS.map((t) => ({ key: t.key, label: t.label, value: c.coins[t.key] }));
}

/** Add or spend coins. The purse always normalizes; overspending is refused. */
export function changeCoins(c: Character, kind: 'add' | 'spend', amount: number, type: CoinType): Result {
  if (amount <= 0) return fail('Type an amount first.');
  const t = COIN_TYPES.find((x) => x.key === type);
  if (!t) return fail('Pick a coin type.');
  const total = purseTotal(c.coins);
  const change = amount * t.worth;
  if (kind === 'spend' && change > total) return fail(`Not enough coin. The purse holds ${purseText(c.coins)}.`);
  c.coins = purseFrom(kind === 'spend' ? total - change : total + change);
  return ok(`${kind === 'spend' ? 'Spent' : 'Added'} ${coinAmountText(amount, type)}. Purse: ${purseText(c.coins)}.`);
}
