import { describe, expect, it } from 'vitest';
import { PC } from '../model/types';
import { adjustCompanionHp, hpBand } from './companions';
import { ability, item, pickle, fighting, tidewick } from './fixtures';
import { adjustPool, resourcePools } from './resources';
import { longRest, restWarning, shortRest } from './rest';
import { coinNote, grantNote, nextRound, spendCoin } from './turn';
import { useAbility, useCompanionAction, useItem, useUniversal } from './use';

describe('using things', () => {
  it('spends an ability resource and reports what is left', () => {
    const c = fighting();
    expect(useAbility(c, ability(c, 'Quickened Spell').id)).toEqual({
      ok: true,
      message: 'Used Quickened Spell. Sorcery points: 2 spent, 1 of 4 left.',
    });
    expect(c.turn.a).toBe(false);
    expect(useAbility(c, ability(c, 'Quickened Spell').id)).toEqual({
      ok: false,
      error: "Can't use Quickened Spell: it needs 2 Sorcery points and 1 is left.",
    });
  });

  it('uses a consumable: its coin and one of the item', () => {
    const c = fighting();
    const potion = item(c, 'Potion of Healing');
    expect(useItem(c, potion.id)).toEqual({ ok: true, message: 'Used Potion of Healing. 1 left. Bonus action spent.' });
    expect(c.turn.b).toBe(true);
    expect(c.roundLog).toEqual(['Potion of Healing (bonus action)']);
    expect(useItem(c, potion.id)).toEqual({
      ok: false,
      error: "Can't use Potion of Healing. Tidewick's bonus action is already spent this round. Tap its coin to free it.",
    });
    c.turn.b = false;
    expect(useItem(c, potion.id)).toMatchObject({ message: 'Used Potion of Healing. None left. Bonus action spent.' });
    expect(useItem(c, potion.id)).toEqual({ ok: false, error: 'No Potion of Healing left.' });
  });

  it("spends a companion's coin, not the character's", () => {
    const c = fighting();
    const p = pickle(c);
    const help = p.actions.find((x) => x.name === 'Help')!;
    expect(useCompanionAction(c, p.id, help.id)).toEqual({ ok: true, message: 'Pickle used Help.' });
    expect(p.turn.a).toBe(true);
    expect(c.turn.a).toBe(false);
    expect(c.roundLog).toEqual(['Pickle: Help (action)']);
  });

  it('makes an Opportunity attack with the reaction, for anyone', () => {
    const c = fighting();
    const p = pickle(c);
    expect(useUniversal(c, p.id, 'Opportunity attack')).toEqual({ ok: true, message: 'Pickle: Opportunity attack.' });
    expect(p.turn).toMatchObject({ a: false, r: true });
    expect(c.roundLog).toEqual(['Pickle: Opportunity attack (reaction)']);
    expect(useUniversal(c, p.id, 'Opportunity attack').ok).toBe(false);
    expect(useUniversal(c, PC, 'Juggle').ok).toBe(false);
  });

  it('logs universal actions by actor', () => {
    const c = fighting();
    useUniversal(c, PC, 'Hide');
    useUniversal(c, pickle(c).id, 'Dodge');
    expect(c.roundLog).toEqual(['Hide (action)', 'Pickle: Dodge (action)']);
  });
});

describe('resources strip', () => {
  it('lists slot levels in use and resources', () => {
    const pools = resourcePools(fighting());
    expect(pools.map((p) => [p.label, p.left, p.max, p.display])).toEqual([
      ['1st slots', 3, 4, 'pips'],
      ['2nd slots', 3, 3, 'pips'],
      ['Sorcery points', 3, 4, 'pips'],
      ['Favored by the Gods', 1, 1, 'pips'],
      ['Hit dice (d6)', 3, 4, 'pips'],
    ]);
  });

  it('shows a number above 12 uses', () => {
    const c = fighting();
    c.resources[0]!.max = 20;
    expect(resourcePools(c)[2]!.display).toBe('count');
  });

  it('spends and restores one at a time, within limits', () => {
    const c = fighting();
    expect(adjustPool(c, 'slot', '0', 1)).toEqual({ ok: true, message: 'Spent a 1st level slot. 2 of 4 left.' });
    expect(adjustPool(c, 'resource', 'fav', 1)).toEqual({ ok: true, message: 'Favored by the Gods: spent one. 0 of 1 left.' });
    expect(adjustPool(c, 'resource', 'fav', 1).ok).toBe(false);
    expect(adjustPool(c, 'slot', '1', -1).ok).toBe(false);
  });
});

describe('rests', () => {
  it('short rest restores short-rest resources and ends combat', () => {
    const c = fighting();
    c.resources[1]!.used = 1;
    nextRound(c);
    spendCoin(c, PC, 'action');
    shortRest(c, { rolls: [], refills: [] });
    expect(c.resources.map((r) => r.used)).toEqual([1, 0]);
    expect(c.slotsUsed[0]).toBe(1);
    expect(c.round).toBe(0);
    expect(c.turn.a).toBe(false);
  });

  it('long rest restores everything and ends all effects', () => {
    const c = fighting();
    c.hp.temp = 5;
    pickle(c).hp.cur = 1;
    longRest(c);
    expect(c.resources.map((r) => r.used)).toEqual([0, 0]);
    expect(c.slotsUsed.every((u) => u === 0)).toBe(true);
    expect(c.hp).toEqual({ cur: 26, max: 26, temp: 0 });
    expect(c.concentration).toBe('');
    expect(c.effects).toEqual([]);
    expect(pickle(c).hp.cur).toBe(5);
  });

  it('asks first during combat, or before a long rest with effects running', () => {
    const c = tidewick();
    expect(restWarning(c, 'short')).toBeNull();
    expect(restWarning(c, 'long')).toEqual({ title: 'Take a long rest?', message: 'A long rest also ends Bless.' });
    nextRound(c);
    expect(restWarning(c, 'short')).toEqual({ title: 'Take a short rest?', message: 'Combat is still running, and resting ends it.' });
  });
});

describe('companion hit points', () => {
  it('adjusts within 0 and max', () => {
    const c = fighting();
    const p = pickle(c);
    expect(adjustCompanionHp(c, p.id, -1)).toEqual({ ok: true, message: 'Pickle: 4 / 5 HP.' });
    adjustCompanionHp(c, p.id, -5);
    expect(p.hp.cur).toBe(0);
    expect(adjustCompanionHp(c, p.id, -1).ok).toBe(false);
  });

  it('colors the bar: healthy above 60%, caution from 30 to 60%, danger below 30%, down at 0', () => {
    expect(hpBand(26, 26)).toBe('ok');
    expect(hpBand(61, 100)).toBe('ok');
    expect(hpBand(60, 100)).toBe('mid');
    expect(hpBand(13, 26)).toBe('mid');
    expect(hpBand(30, 100)).toBe('mid');
    expect(hpBand(29, 100)).toBe('low');
    expect(hpBand(1, 26)).toBe('low');
    expect(hpBand(0, 26)).toBe('down');
    expect(hpBand(0, 0)).toBe('down');
  });
});

describe('what a use did to the coins', () => {
  it('names the coin spent, only in combat and only for costs that use one', () => {
    const c = fighting();
    spendCoin(c, PC, 'bonus');
    expect(coinNote(c, PC, 'bonus')).toBe('Bonus action spent.');
    expect(coinNote(c, PC, 'free')).toBe('');
    expect(coinNote(tidewick(), PC, 'action')).toBe('');
  });

  it('counts attacks left in an Attack action, and an extra action that is ready', () => {
    const c = fighting();
    c.attacks = 2;
    spendCoin(c, PC, 'action', true);
    expect(coinNote(c, PC, 'action')).toBe('1 more attack in this action.');
    const d = fighting();
    d.turn.extra = 1;
    spendCoin(d, PC, 'action');
    expect(coinNote(d, PC, 'action')).toBe('Action spent. Your extra action is ready.');
  });

  it('says when a coin comes back', () => {
    const c = fighting();
    expect(grantNote(c, PC, 'b')).toBe('Bonus action is back.');
    expect(grantNote(c, PC, 'a')).toBe('Extra action ready.');
    c.turn.extra = 1;
    expect(grantNote(c, PC, 'a')).toBe('An extra action comes once this one is finished.');
    expect(grantNote(tidewick(), PC, 'a')).toBe('');
  });
});
