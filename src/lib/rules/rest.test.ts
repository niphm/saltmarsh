import { describe, expect, it } from 'vitest';
import { normalize } from '../model/character';
import type { Character, Resource } from '../model/types';
import { tidewick } from './fixtures';
import { changeHp, deathSaveView, setDeathSaves } from './hp';
import { adjustPool, resourcePools } from './resources';
import { hitDieHeal, hitDieProblem, longRest, shortRest, shortRestView } from './rest';

const none = { rolls: [], refills: [] };
const res = (c: Character, id: string): Resource => {
  const r = c.resources.find((x) => x.id === id);
  if (!r) throw new Error(`No resource ${id}`);
  return r;
};
/** The example (Tidewick: level 4, d6 hit dice, 1 spent, CON +2, 22 / 26 HP) with Rage-style and Sorcerous Restoration-style resources. */
function withRecoveries(): Character {
  const c = tidewick();
  c.resources.push(
    { id: 'rage', name: 'Rage', max: 3, used: 3, reset: 'long', shortRegain: 1, refillId: '', refillAmount: 0, desc: '' },
    { id: 'sr', name: 'Sorcerous Restoration', max: 1, used: 0, reset: 'long', shortRegain: 0, refillId: 'sp', refillAmount: 2, desc: '' },
  );
  res(c, 'sp').used = 3;
  res(c, 'fav').used = 1;
  return c;
}

describe('hit dice', () => {
  it('default from the class for characters saved before hit dice', () => {
    expect(normalize({ className: 'Berserker Barbarian', level: 5 }).hitDice).toEqual({ die: 12, used: 0 });
    expect(normalize({ className: 'Wild Magic Sorcerer' }).hitDice.die).toBe(6);
    expect(normalize({ className: 'Champion Fighter' }).hitDice.die).toBe(10);
    expect(normalize({ className: 'Tempest Cleric' }).hitDice.die).toBe(8);
    expect(normalize({ level: 3, hitDice: { die: 10, used: 9 } }).hitDice).toEqual({ die: 10, used: 3 });
  });

  it('show on the resources strip and can be marked by hand', () => {
    const c = tidewick();
    expect(resourcePools(c).at(-1)).toMatchObject({ kind: 'hitdice', label: 'Hit dice (d6)', max: 4, left: 3 });
    expect(adjustPool(c, 'hitdice', 'hd', -1).ok).toBe(true);
    expect(adjustPool(c, 'hitdice', 'hd', -1)).toEqual({ ok: false, error: 'All hit dice are already back.' });
  });

  it('heal the roll plus the Constitution modifier, at least 1', () => {
    const c = tidewick();
    expect(hitDieHeal(c, 4)).toBe(6);
    c.abilities.con = 6; // −2
    expect(hitDieHeal(c, 1)).toBe(1);
  });

  it('check typed rolls', () => {
    const c = tidewick();
    expect(hitDieProblem(c, none, null)).toBe('Type what you rolled on your d6.');
    expect(hitDieProblem(c, none, 7)).toBe('A d6 rolls 1 to 6.');
    expect(hitDieProblem(c, none, 0)).toBe('A d6 rolls 1 to 6.');
    expect(hitDieProblem(c, none, 6)).toBe('');
    expect(hitDieProblem(c, { rolls: [1, 1, 1], refills: [] }, 2)).toBe('No hit dice left.');
  });
});

describe('short rest', () => {
  it('previews hit dice, healing and what comes back', () => {
    const c = withRecoveries();
    const v = shortRestView(c, { rolls: [3], refills: [] });
    expect(v).toMatchObject({
      blocked: '',
      restsNote: '1 short rest left after this one before a long rest.',
      die: 6,
      diceLeft: 2,
      diceMax: 4,
      con: '+2',
      hpLine: '22 → 26 / 26 HP',
      canSpend: false,
      spendHint: 'Hit points are full.',
      automatic: ['Favored by the Gods: all back', 'Rage: 1 back'],
    });
    expect(v.rolls).toEqual([{ roll: 3, heal: 5, label: 'Rolled 3: heals 5' }]);
    expect(v.refills).toEqual([
      { id: 'sr', label: 'Sorcerous Restoration: regain 2 Sorcery points', detail: 'Uses 1 of 1 left; comes back on a long rest.' },
    ]);
  });

  it('spends hit dice, regains resources and applies a chosen refill as one change', () => {
    const c = withRecoveries();
    c.round = 2;
    const r = shortRest(c, { rolls: [2], refills: ['sr'] });
    expect(r).toEqual({
      ok: true,
      message:
        'Short rest. Spent a hit die and healed 4 (26 / 26 HP). Back: Favored by the Gods, Rage. Sorcerous Restoration: 2 Sorcery points back. 1 short rest left before a long rest.',
    });
    expect(c.hitDice.used).toBe(2);
    expect([res(c, 'sp').used, res(c, 'fav').used, res(c, 'rage').used, res(c, 'sr').used]).toEqual([1, 0, 2, 1]);
    expect(c.round).toBe(0);
    expect(c.shortRests).toBe(1);
  });

  it('offers a refill only while it has a use left and something is spent', () => {
    const c = withRecoveries();
    res(c, 'sr').used = 1;
    expect(shortRestView(c, none).refills).toEqual([]);
    res(c, 'sr').used = 0;
    res(c, 'sp').used = 0;
    expect(shortRestView(c, none).refills).toEqual([]);
    res(c, 'sp').used = 1;
    expect(shortRestView(c, none).refills[0]?.label).toBe('Sorcerous Restoration: regain 1 Sorcery points');
  });

  it('stops after the table limit of 2 until a long rest', () => {
    const c = tidewick();
    expect(shortRest(c, none).ok).toBe(true);
    expect(shortRestView(c, none).restsNote).toBe('No short rests left after this one before a long rest.');
    expect(shortRest(c, none)).toMatchObject({ ok: true, message: expect.stringMatching(/No short rests left before a long rest\.$/) });
    const blocked = "You've had 2 short rests since your last long rest. Take a long rest first.";
    expect(shortRestView(c, none).blocked).toBe(blocked);
    expect(shortRest(c, none)).toEqual({ ok: false, error: blocked });
    longRest(c);
    expect(c.shortRests).toBe(0);
  });

  it('refuses bad rolls without changing anything', () => {
    const c = tidewick();
    expect(shortRest(c, { rolls: [9], refills: [] })).toEqual({ ok: false, error: 'A d6 rolls 1 to 6.' });
    expect(shortRest(c, { rolls: [1, 1, 1, 1], refills: [] })).toEqual({ ok: false, error: 'No hit dice left.' });
    expect(c.hitDice.used).toBe(1);
    expect(c.shortRests).toBe(0);
  });
});

describe('long rest', () => {
  it('gives back all hit dice and clears death saves', () => {
    const c = withRecoveries();
    c.hitDice.used = 4;
    c.hp.cur = 0;
    c.deathSaves = { success: 1, fail: 2 };
    res(c, 'sr').used = 1;
    expect(longRest(c)).toEqual({ ok: true, message: 'Long rest: hit points, hit dice, spell slots and resources restored.' });
    expect(c.hitDice.used).toBe(0);
    expect(c.deathSaves).toEqual({ success: 0, fail: 0 });
    expect(c.resources.every((r) => r.used === 0)).toBe(true);
  });
});

describe('death saves', () => {
  it('show only at 0 hit points and are marked by tapping', () => {
    const c = tidewick();
    expect(deathSaveView(c).show).toBe(false);
    expect(setDeathSaves(c, 'success', 1)).toEqual({ ok: false, error: 'Death saves are only for 0 hit points.' });
    c.hp.cur = 0;
    expect(deathSaveView(c)).toMatchObject({ show: true, success: 0, fail: 0, status: '' });
    expect(setDeathSaves(c, 'success', 2)).toEqual({ ok: true, message: 'Death saves: 2 successes, 0 failures.' });
    expect(setDeathSaves(c, 'success', 3)).toEqual({ ok: true, message: 'Three death save successes: stable.' });
    expect(deathSaveView(c).status).toBe('Stable');
  });

  it('damage at 0 hit points is a failure; healing clears them', () => {
    const c = tidewick();
    c.concentration = '';
    c.effects = [];
    c.hp.cur = 0;
    c.deathSaves = { success: 3, fail: 0 };
    expect(changeHp(c, 'damage', 4)).toEqual({
      ok: true,
      message: 'Took 4 damage at 0 hit points: a death save failure (1 of 3). A critical hit counts as two.',
    });
    expect(c.deathSaves).toEqual({ success: 0, fail: 1 });
    c.deathSaves.fail = 2;
    expect(changeHp(c, 'damage', 4)).toEqual({ ok: true, message: 'Took 4 damage at 0 hit points: a death save failure. Three failures: dead.' });
    expect(deathSaveView(c).status).toBe('Dead');
    changeHp(c, 'heal', 3);
    expect(c.deathSaves).toEqual({ success: 0, fail: 0 });
  });
});
