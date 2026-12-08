import { describe, expect, it } from 'vitest';
import { PC } from '../model/types';
import { adjustCompanionHp, hpBand } from './companions';
import { ability, item, pickle, fighting, tidewick } from './fixtures';
import { adjustPool, resourcePools } from './resources';
import { rest, restWarning } from './rest';
import { nextRound, spendCoin } from './turn';
import { useAbility, useCompanionAction, useItem, useUniversal } from './use';

describe('using things', () => {
  it('spends an ability resource and reports what is left', () => {
    const c = fighting();
    expect(useAbility(c, ability(c, 'Quickened Spell').id)).toEqual({
      ok: true,
      message: 'Used Quickened Spell (1 Sorcery points left).',
    });
    expect(c.turn.a).toBe(false);
    expect(useAbility(c, ability(c, 'Quickened Spell').id)).toEqual({ ok: false, error: 'Not enough Sorcery points left.' });
  });

  it('uses a consumable: its coin and one of the item', () => {
    const c = fighting();
    const potion = item(c, 'Potion of Healing');
    expect(useItem(c, potion.id)).toEqual({ ok: true, message: 'Used Potion of Healing. 1 left.' });
    expect(c.turn.b).toBe(true);
    expect(c.roundLog).toEqual(['Potion of Healing (bonus action)']);
    c.turn.b = false;
    useItem(c, potion.id);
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
    expect(adjustPool(c, 'resource', 'fav', 1)).toEqual({ ok: true, message: 'Spent one Favored by the Gods. 0 of 1 left.' });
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
    rest(c, 'short');
    expect(c.resources.map((r) => r.used)).toEqual([1, 0]);
    expect(c.slotsUsed[0]).toBe(1);
    expect(c.round).toBe(0);
    expect(c.turn.a).toBe(false);
  });

  it('long rest restores everything and ends all effects', () => {
    const c = fighting();
    c.hp.temp = 5;
    pickle(c).hp.cur = 1;
    rest(c, 'long');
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
