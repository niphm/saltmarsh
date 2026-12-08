/* Favorites and the consumables listed on the Actions tab. Both are views of the character's own records:
   a star is a flag on the ability, spell or item, so nothing is copied. */
import type { Character } from '../model/types';
import { itemRow, type ItemRow } from './items';
import { fail, ok, type Result } from './result';
import { abilityRow, spellRow, type AbilityRow, type SpellRow } from './views';

export type FavKind = 'ability' | 'spell' | 'item';

export interface FavoritesView {
  abilities: AbilityRow[];
  spells: SpellRow[];
  items: ItemRow[];
  /** Nothing starred: the section isn't shown. */
  empty: boolean;
}

/** Everything starred, for the top of the Actions tab: abilities, then spells, then items, each in their own order. */
export function favoritesView(c: Character): FavoritesView {
  const abilities = c.actions.filter((x) => x.fav).map((x) => abilityRow(c, x));
  const spells = c.spells.filter((s) => s.fav).map((s) => spellRow(c, s));
  const items = c.items.filter((x) => x.fav).map(itemRow);
  return { abilities, spells, items, empty: !abilities.length && !spells.length && !items.length };
}

/**
 * Consumables on the Actions tab: all of them unless the player hid one, leaving out starred ones
 * (they're already under Favorites, just above).
 */
export const quickItems = (c: Character): ItemRow[] => c.items.filter((x) => x.consumable && x.quick && !x.fav).map(itemRow);

/** The star on a row. */
export function toggleFavorite(c: Character, kind: FavKind, id: string): Result {
  const list = kind === 'ability' ? c.actions : kind === 'spell' ? c.spells : c.items;
  const x = list.find((i) => i.id === id);
  if (!x) return fail("That's gone.");
  x.fav = !x.fav;
  return ok(x.fav ? `${x.name} is a favorite. It's at the top of the Actions tab.` : `${x.name} is no longer a favorite.`);
}
