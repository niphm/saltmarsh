import type { Character, Coins } from '../model/types';
import { fail, ok, type Result } from './result';

export type CoinType = 'gp' | 'sp' | 'cp';

/** Gold, silver and copper, worth 100, 10 and 1 copper. No platinum or electrum. */
export const COIN_TYPES: { key: CoinType; name: string; label: string; worth: number }[] = [
  { key: 'gp', name: 'gold', label: 'Gold', worth: 100 },
  { key: 'sp', name: 'silver', label: 'Silver', worth: 10 },
  { key: 'cp', name: 'copper', label: 'Copper', worth: 1 },
];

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
  const parts = COIN_TYPES.filter((t) => coins[t.key] > 0).map((t) => `${coins[t.key]} ${t.key}`);
  return parts.join(', ') || 'empty';
}

export function purseView(c: Character): { key: CoinType; label: string; value: number }[] {
  return COIN_TYPES.map((t) => ({ key: t.key, label: t.label, value: c.coins[t.key] }));
}

/** Add or spend coins. The purse always normalizes; overspending is refused. */
export function changeCoins(c: Character, kind: 'add' | 'spend', amount: number, type: CoinType): Result {
  if (amount <= 0) return fail('Type an amount first.');
  const t = COIN_TYPES.find((x) => x.key === type);
  if (!t) return fail('Pick gold, silver or copper.');
  const total = purseTotal(c.coins);
  const change = amount * t.worth;
  if (kind === 'spend' && change > total) return fail(`Not enough coin. The purse holds ${purseText(c.coins)}.`);
  c.coins = purseFrom(kind === 'spend' ? total - change : total + change);
  return ok(`${kind === 'spend' ? 'Spent' : 'Added'} ${amount} ${t.name}. Purse: ${purseText(c.coins)}.`);
}
