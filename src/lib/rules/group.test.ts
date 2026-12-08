import { describe, expect, it } from 'vitest';
import type { GroupItem } from '../model/types';
import { item, tidewick } from './fixtures';
import {
  giveChoices,
  giveItem,
  groupCoinDelta,
  groupCoinMessage,
  groupCopyOf,
  groupItemForm,
  groupView,
  matchGroupItem,
  readGroupItem,
  takeItem,
} from './group';

const g = (x: Partial<GroupItem> & { name: string }): GroupItem => ({
  id: x.name,
  qty: 1,
  consumable: false,
  cost: 'action',
  desc: '',
  changedBy: '',
  updatedAt: '',
  ...x,
});

describe('group inventory view', () => {
  it('splits consumables and gear, sorted by name, with the purse in coins', () => {
    const v = groupView(
      [
        g({ name: 'rope', changedBy: 'kenpachi' }),
        g({ name: 'Potion of healing', consumable: true, cost: 'bonus', qty: 0, desc: 'Heals 2d4+2.', changedBy: 'tidewick' }),
        g({ name: 'Crowbar' }),
      ],
      1234,
      'tidewick',
    );
    expect(v.purse).toEqual([
      { key: 'gp', label: 'Gold', value: 12 },
      { key: 'sp', label: 'Silver', value: 3 },
      { key: 'cp', label: 'Copper', value: 4 },
    ]);
    expect(v.gear.map((x) => x.name)).toEqual(['Crowbar', 'rope']);
    expect(v.gear[1]).toMatchObject({ desc: 'Last changed by kenpachi.', costLabel: '', dim: false });
    expect(v.consumables[0]).toMatchObject({ desc: 'Heals 2d4+2.\n\nLast changed by you.', costLabel: 'Bonus action', dim: true });
  });
});

describe('group purse', () => {
  it('works out the change in copper and refuses to overspend', () => {
    expect(groupCoinDelta(500, 'add', 3, 'gp')).toEqual({ ok: true, delta: 300 });
    expect(groupCoinDelta(500, 'spend', 5, 'sp')).toEqual({ ok: true, delta: -50 });
    expect(groupCoinDelta(500, 'spend', 6, 'gp')).toEqual({ ok: false, error: 'Not enough coin. The group purse holds 5 gp.' });
    expect(groupCoinDelta(500, 'add', 0, 'gp')).toEqual({ ok: false, error: 'Type an amount first.' });
    expect(groupCoinMessage('spend', 5, 'sp', 450)).toBe('Spent 5 silver from the group purse. It holds 4 gp, 5 sp.');
    expect(groupCoinDelta(0, 'add', 2, 'pp')).toEqual({ ok: true, delta: 2000 });
    expect(groupCoinDelta(0, 'add', 1, 'ep')).toEqual({ ok: true, delta: 50 });
    expect(groupCoinMessage('add', 2, 'pp', 2000)).toBe('Added 2 platinum (20 gp) to the group purse. It holds 20 gp.');
  });
});

describe('group item form', () => {
  it('reads names, counts and kinds', () => {
    expect(groupItemForm(undefined, true).values).toMatchObject({ consumable: true, cost: 'bonus', qty: 1 });
    expect(groupItemForm(g({ name: 'Rope', qty: 3 })).canDelete).toBe(true);
    expect(readGroupItem({ name: '  ', qty: 1 })).toEqual({ ok: false, error: 'Give it a name.' });
    expect(readGroupItem({ name: ' Rope ', qty: 2.7, consumable: false, cost: 'nonsense', desc: ' 50 ft ' })).toEqual({
      ok: true,
      fields: { name: 'Rope', qty: 2, consumable: false, cost: 'action', desc: '50 ft' },
    });
  });

  it('matches an item of the same name and kind, ignoring case', () => {
    const items = [g({ name: 'Rope' }), g({ name: 'Potion', consumable: true })];
    expect(matchGroupItem(items, { name: 'rope ', consumable: false })?.name).toBe('Rope');
    expect(matchGroupItem(items, { name: 'Potion', consumable: false })).toBeUndefined();
  });
});

describe('moving items between a character and the group', () => {
  it('lists what can be given', () => {
    const c = tidewick();
    item(c, 'Potion of Healing').qty = 0;
    const opts = giveChoices(c);
    expect(opts.some((o) => o.label === 'Potion of Healing')).toBe(false);
    expect(opts.every((o) => o.current === false)).toBe(true);
  });

  it('gives one at a time; gear with none left goes, a consumable stays at 0', () => {
    const c = tidewick();
    const potion = item(c, 'Potion of Healing');
    potion.qty = 1;
    expect(groupCopyOf(potion)).toEqual({ name: 'Potion of Healing', qty: 1, consumable: true, cost: potion.cost, desc: potion.desc });
    expect(giveItem(c, potion.id)).toEqual({ ok: true, message: 'Gave 1 Potion of Healing to the group.' });
    expect(item(c, 'Potion of Healing').qty).toBe(0);
    expect(giveItem(c, potion.id)).toEqual({ ok: false, error: 'That item is gone.' });
    const gear = c.items.find((x) => !x.consumable && x.qty === 1);
    if (!gear) throw new Error('No single gear item in the example');
    giveItem(c, gear.id);
    expect(c.items.some((x) => x.id === gear.id)).toBe(false);
  });

  it('takes into an item of the same name, or a new one', () => {
    const c = tidewick();
    const before = item(c, 'Potion of Healing').qty;
    expect(takeItem(c, { name: 'potion of healing', consumable: true, cost: 'bonus', desc: '' }, 1)).toEqual({
      ok: true,
      message: 'Took 1 potion of healing from the group.',
    });
    expect(item(c, 'Potion of Healing').qty).toBe(before + 1);
    takeItem(c, { name: 'Grappling hook', consumable: false, cost: 'action', desc: 'Hooks.' }, 2);
    expect(item(c, 'Grappling hook')).toMatchObject({ qty: 2, slot: '', fav: false, quick: true, desc: 'Hooks.' });
    expect(takeItem(c, { name: 'X', consumable: false, cost: 'action', desc: '' }, 0)).toEqual({ ok: false, error: 'Nothing to take.' });
  });
});
