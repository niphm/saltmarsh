import { describe, expect, it } from 'vitest';
import { changeCoins, purseFrom, purseText, purseTotal, purseView } from './coins';
import { item, tidewick } from './fixtures';
import {
  adjustItemQty,
  bodyView,
  equipChoices,
  equipItem,
  inventoryView,
  setSpot,
  spotChoices,
  spotLabel,
  unequipItem,
} from './items';
import { setNotes, sheetView } from './sheet';
import { parseAmount } from './constants';

describe('coin purse', () => {
  it('normalizes when adding: 36 copper into an empty purse is 3 silver 6 copper', () => {
    const c = tidewick();
    c.coins = { gp: 0, sp: 0, cp: 0 };
    expect(changeCoins(c, 'add', 36, 'cp')).toEqual({ ok: true, message: 'Added 36 copper. Purse: 3 sp, 6 cp.' });
    expect(c.coins).toEqual({ gp: 0, sp: 3, cp: 6 });
  });

  it('makes change when spending: 7 copper from 1 gp 2 sp 5 cp leaves 1 gp 1 sp 8 cp', () => {
    const c = tidewick();
    c.coins = { gp: 1, sp: 2, cp: 5 };
    expect(changeCoins(c, 'spend', 7, 'cp')).toEqual({ ok: true, message: 'Spent 7 copper. Purse: 1 gp, 1 sp, 8 cp.' });
    expect(c.coins).toEqual({ gp: 1, sp: 1, cp: 8 });
  });

  it('refuses to overspend, and asks for an amount', () => {
    const c = tidewick();
    c.coins = { gp: 1, sp: 2, cp: 5 };
    expect(changeCoins(c, 'spend', 2, 'gp')).toEqual({ ok: false, error: 'Not enough coin. The purse holds 1 gp, 2 sp, 5 cp.' });
    expect(changeCoins(c, 'add', 0, 'gp')).toEqual({ ok: false, error: 'Type an amount first.' });
    expect(c.coins).toEqual({ gp: 1, sp: 2, cp: 5 });
  });

  it('takes platinum and electrum as gold and silver', () => {
    const c = tidewick();
    c.coins = { gp: 0, sp: 0, cp: 0 };
    expect(changeCoins(c, 'add', 3, 'pp')).toEqual({ ok: true, message: 'Added 3 platinum (30 gp). Purse: 30 gp.' });
    expect(changeCoins(c, 'add', 3, 'ep')).toEqual({ ok: true, message: 'Added 3 electrum (1 gp, 5 sp). Purse: 31 gp, 5 sp.' });
    expect(c.coins).toEqual({ gp: 31, sp: 5, cp: 0 });
    expect(changeCoins(c, 'spend', 1, 'ep')).toEqual({ ok: true, message: 'Spent 1 electrum (5 sp). Purse: 31 gp.' });
    expect(changeCoins(c, 'spend', 4, 'pp')).toEqual({ ok: false, error: 'Not enough coin. The purse holds 31 gp.' });
    expect(changeCoins(c, 'add', 1, 'zz' as never)).toEqual({ ok: false, error: 'Pick a coin type.' });
  });

  it('tidies a purse that was saved unnormalized on the next change', () => {
    const c = tidewick();
    c.coins = { gp: 0, sp: 14, cp: 23 };
    changeCoins(c, 'add', 1, 'gp');
    expect(c.coins).toEqual({ gp: 2, sp: 6, cp: 3 });
  });

  it('converts and describes', () => {
    expect(purseTotal({ gp: 1, sp: 2, cp: 5 })).toBe(125);
    expect(purseFrom(1009)).toEqual({ gp: 10, sp: 0, cp: 9 });
    expect(purseText({ gp: 0, sp: 0, cp: 0 })).toBe('empty');
    expect(purseView(tidewick()).map((p) => p.label)).toEqual(['Gold', 'Silver', 'Copper']);
    expect(parseAmount('12')).toBe(12);
    expect(parseAmount('99999999999')).toBe(999_999);
  });
});

describe('inventory', () => {
  it('splits consumables from gear and says where gear is worn', () => {
    const v = inventoryView(tidewick());
    expect(v.consumables.map((r) => r.name)).toEqual(['Potion of Healing', 'Crossbow bolts', 'Rations']);
    expect(v.consumables[0]).toMatchObject({ qty: 2, costLabel: 'Bonus action', canUse: true, dim: false });
    const worn = Object.fromEntries(v.gear.map((r) => [r.name, r.worn]));
    expect(worn).toMatchObject({ 'Light crossbow': 'Main hand', Dagger: 'Off hand', 'Lucky gull feather': 'Equipped', 'Silk rope': '' });
  });

  it('dims a consumable with none left', () => {
    const c = tidewick();
    item(c, 'Potion of Healing').qty = 0;
    expect(inventoryView(c).consumables[0]).toMatchObject({ canUse: false, dim: true });
  });

  it('counts up and down, not below zero', () => {
    const c = tidewick();
    const id = item(c, 'Potion of Healing').id;
    expect(adjustItemQty(c, id, 1)).toEqual({ ok: true, message: 'Potion of Healing: 3.' });
    adjustItemQty(c, id, -1);
    adjustItemQty(c, id, -1);
    adjustItemQty(c, id, -1);
    expect(adjustItemQty(c, id, -1)).toEqual({ ok: false, error: 'No Potion of Healing left.' });
  });
});

describe('equipping', () => {
  it('equips onto a spot and bumps whatever was there', () => {
    const c = tidewick();
    const rope = item(c, 'Silk rope');
    expect(equipItem(c, rope.id, 'main')).toEqual({ ok: true, message: 'Silk rope: Main hand. Light crossbow unequipped.' });
    expect(rope.slot).toBe('main');
    expect(item(c, 'Light crossbow').slot).toBe('');
  });

  it('lets any number of items be equipped with no body spot', () => {
    const c = tidewick();
    expect(equipItem(c, item(c, 'Silk rope').id, 'other')).toEqual({ ok: true, message: 'Silk rope: Equipped.' });
    expect(item(c, 'Lucky gull feather').slot).toBe('other');
  });

  it("won't equip a consumable", () => {
    const c = tidewick();
    expect(equipItem(c, item(c, 'Rations').id, 'waist').ok).toBe(false);
  });

  it('unequips', () => {
    const c = tidewick();
    const boots = item(c, 'Sea boots');
    expect(unequipItem(c, boots.id)).toEqual({ ok: true, message: 'Unequipped Sea boots.' });
    expect(unequipItem(c, boots.id)).toEqual({ ok: false, error: "Sea boots isn't equipped." });
  });

  it('sets a body spot: an item moves from where it was, and Nothing clears it', () => {
    const c = tidewick();
    const dagger = item(c, 'Dagger');
    expect(setSpot(c, 'main', dagger.id)).toEqual({ ok: true, message: 'Dagger: Main hand. Light crossbow unequipped.' });
    expect(dagger.slot).toBe('main');
    expect(c.items.some((i) => i.slot === 'off')).toBe(false);
    expect(setSpot(c, 'main', dagger.id)).toEqual({ ok: false, error: 'Dagger is already there.' });
    expect(setSpot(c, 'main', '')).toEqual({ ok: true, message: 'Unequipped Dagger.' });
    expect(setSpot(c, 'main', '')).toEqual({ ok: false, error: 'Main hand is already empty.' });
  });

  it('offers spots that say what they replace, and gear that says where it is now', () => {
    const c = tidewick();
    const rope = item(c, 'Silk rope');
    const spots = equipChoices(c, rope.id);
    expect(spots).toHaveLength(12);
    expect(spots.slice(0, 4).map((o) => o.label)).toEqual(['Head', 'Neck', 'Back / cloak', 'Armor / body']);
    expect(spots.find((o) => o.value === 'main')).toMatchObject({ label: 'Main hand', note: 'replaces Light crossbow' });
    expect(spots.find((o) => o.value === 'head')?.note).toBe('');
    expect(spots.at(-1)).toMatchObject({ value: 'other', label: 'No body spot' });

    const gear = spotChoices(c, 'main');
    expect(gear[0]).toMatchObject({ value: '', label: 'Nothing', current: false });
    expect(gear.find((o) => o.label === 'Light crossbow')).toMatchObject({ current: true, note: '' });
    expect(gear.find((o) => o.label === 'Dagger')?.note).toBe('now: Off hand');
    expect(gear.some((o) => o.label === 'Rations')).toBe(false);
    expect(spotChoices(c, 'head')[0]?.current).toBe(true);
  });

  it('labels spots', () => {
    expect(spotLabel('ring2')).toBe('Ring, right');
    expect(spotLabel('other')).toBe('Equipped');
    expect(spotLabel('')).toBe('');
  });
});

describe('Equipped body view', () => {
  it('places all eleven spots with leader lines from the card edges to markers on the body', () => {
    const v = bodyView(tidewick()); // male, Small
    expect(v.spots).toHaveLength(11);
    expect(v.paths.length).toBeGreaterThan(0);
    const head = v.spots.find((s) => s.key === 'head');
    expect(head).toMatchObject({ side: 'L', item: '', line: { x1: 209, y1: 50, x2: 360 } });
    expect(v.spots.find((s) => s.key === 'off')).toMatchObject({ side: 'R', item: 'Dagger', line: { x1: 511, y1: 380 } });
    expect(v.other.map((o) => o.name)).toEqual(['Lucky gull feather']);
  });

  it('draws bigger sizes taller, centred on the figure', () => {
    const c = tidewick();
    const small = bodyView(c).spots.find((s) => s.key === 'feet')?.line.y2 ?? 0;
    c.bodySize = 'l';
    const large = bodyView(c).spots.find((s) => s.key === 'feet')?.line.y2 ?? 0;
    expect(large).toBeGreaterThan(small);
    c.bodySex = 'f';
    expect(bodyView(c).spots.find((s) => s.key === 'head')?.line.x2).toBe(360);
  });
});

describe('Sheet', () => {
  it('shows modifiers, and adds proficiency to proficient saves and skills', () => {
    const v = sheetView(tidewick());
    expect(v.abilities.map((a) => `${a.key} ${a.score} ${a.mod}`)).toEqual([
      'str 8 −1',
      'dex 14 +2',
      'con 14 +2',
      'int 10 +0',
      'wis 12 +1',
      'cha 18 +4',
    ]);
    expect(v.saves.find((s) => s.key === 'cha')).toMatchObject({ name: 'Charisma', bonus: '+6', proficient: true });
    expect(v.saves.find((s) => s.key === 'str')).toMatchObject({ bonus: '−1', proficient: false });
    expect(v.skills).toHaveLength(18);
    expect(v.skills.find((s) => s.name === 'Athletics')).toMatchObject({ ability: 'str', bonus: '+1', proficient: true });
    expect(v.skills.find((s) => s.name === 'Stealth')).toMatchObject({ bonus: '+2', proficient: false, expertise: false });
    expect(v.features.map((f) => f.name)).toContain('Font of Magic');
  });

  it('doubles proficiency for a skill with Expertise', () => {
    const c = tidewick();
    c.skills.push('Stealth');
    c.expertise = ['Stealth'];
    expect(sheetView(c).skills.find((s) => s.name === 'Stealth')).toMatchObject({ bonus: '+6', proficient: true, expertise: true });
  });

  it('saves notes quietly', () => {
    const c = tidewick();
    expect(setNotes(c, 'Owes Pickle a fish.')).toEqual({ ok: true });
    expect(c.notes).toBe('Owes Pickle a fish.');
  });
});
