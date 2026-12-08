import { describe, expect, it } from 'vitest';
import { normalize } from '../model/character';
import { favoritesView, quickItems, toggleFavorite } from './favorites';
import { ability, item, spell, tidewick } from './fixtures';
import { saveEdit } from './forms';
import { useItem } from './use';

describe('favorites', () => {
  it('starts with nothing starred, and older characters load that way', () => {
    const c = tidewick();
    expect(favoritesView(c).empty).toBe(true);
    const old = structuredClone(c) as unknown as { items: Record<string, unknown>[]; spells: Record<string, unknown>[] };
    delete old.items[0]!.fav;
    delete old.items[0]!.quick;
    delete old.spells[0]!.fav;
    const back = normalize(old);
    expect(back.items[0]).toMatchObject({ fav: false, quick: true });
    expect(back.spells[0]!.fav).toBe(false);
  });

  it('stars and unstars an ability, a spell or an item, saying where it went', () => {
    const c = tidewick();
    const s = spell(c, 'Bless');
    expect(toggleFavorite(c, 'spell', s.id)).toEqual({ ok: true, message: "Bless is a favorite. It's at the top of the Actions tab." });
    expect(s.fav).toBe(true);
    expect(toggleFavorite(c, 'spell', s.id)).toEqual({ ok: true, message: 'Bless is no longer a favorite.' });
    expect(s.fav).toBe(false);
    expect(toggleFavorite(c, 'ability', ability(c, 'Dagger').id).ok).toBe(true);
    expect(toggleFavorite(c, 'item', item(c, 'Silk rope').id).ok).toBe(true);
    expect(toggleFavorite(c, 'item', 'nope')).toEqual({ ok: false, error: "That's gone." });
  });

  it('lists starred things by kind, in their own order, from the same records', () => {
    const c = tidewick();
    for (const n of ['Bless', 'Fire Bolt']) spell(c, n).fav = true;
    ability(c, 'Dagger').fav = true;
    item(c, 'Potion of Healing').fav = true;
    item(c, 'Light crossbow').fav = true;
    const v = favoritesView(c);
    expect(v.empty).toBe(false);
    expect(v.abilities.map((x) => x.name)).toEqual(['Dagger']);
    expect(v.spells.map((x) => [x.name, x.level])).toEqual([
      ['Fire Bolt', 'Cantrip'],
      ['Bless', '1st level · 3 slots left'],
    ]);
    expect(v.items.map((x) => [x.name, x.left, x.canUse, x.equipped])).toEqual([
      ['Potion of Healing', '2 left', true, false],
      ['Light crossbow', '', false, true],
    ]);
  });
});

describe('consumables on the Actions tab', () => {
  it('lists every consumable the player has not hidden, leaving starred ones to Favorites', () => {
    const c = tidewick();
    expect(quickItems(c).map((x) => x.name)).toEqual(['Potion of Healing', 'Crossbow bolts', 'Rations']);
    item(c, 'Rations').quick = false;
    item(c, 'Potion of Healing').fav = true;
    expect(quickItems(c).map((x) => x.name)).toEqual(['Crossbow bolts']);
  });

  it('uses the inventory record itself, and Use goes off at none left', () => {
    const c = tidewick();
    const potion = item(c, 'Potion of Healing');
    useItem(c, potion.id);
    useItem(c, potion.id);
    expect(potion.qty).toBe(0);
    expect(quickItems(c)[0]).toMatchObject({ name: 'Potion of Healing', left: 'None left', canUse: false, dim: true });
    expect(c.items.filter((x) => x.name === 'Potion of Healing')).toHaveLength(1);
  });

  it('can be hidden from the item form, and new items show by default', () => {
    const c = tidewick();
    const bolts = item(c, 'Crossbow bolts');
    const v = { name: 'Crossbow bolts', qty: 18, consumable: true, cost: 'free', quick: false, slot: '', desc: '' };
    expect(saveEdit(c, { kind: 'item', id: bolts.id }, v).ok).toBe(true);
    expect(bolts.quick).toBe(false);
    saveEdit(c, { kind: 'item' }, { ...v, name: 'Antitoxin', quick: true });
    expect(item(c, 'Antitoxin')).toMatchObject({ quick: true, fav: false });
  });
});
