import { describe, expect, it } from 'vitest';
import { normalize } from './character';
import { exampleCharacter } from './example';

describe('normalize', () => {
  it('round-trips the example character unchanged', () => {
    const c = exampleCharacter();
    expect(normalize(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });

  it('turns junk into a valid blank character', () => {
    const c = normalize({ name: 42, hp: 'lots', slots: 'x', companions: [null, { name: 'Owl' }] });
    expect(c.name).toBe('New character');
    expect(c.hp).toEqual({ cur: 10, max: 10, temp: 0 });
    expect(c.slots).toHaveLength(9);
    expect(c.companions).toHaveLength(1);
    expect(c.companions[0]).toMatchObject({ name: 'Owl', attacks: 1, hp: { cur: 1, max: 1 } });
    expect(c.turn).toEqual({ a: false, b: false, r: false, moved: 0, atk: 0, slotSpell: '' });
  });

  it('keeps used counts within their maximums', () => {
    const c = normalize({ slots: [2], slotsUsed: [5], resources: [{ id: 'x', name: 'Ki', max: 3, used: 9 }], hp: { cur: 50, max: 20 } });
    expect(c.slotsUsed[0]).toBe(2);
    expect(c.resources[0]!.used).toBe(3);
    expect(c.hp.cur).toBe(20);
  });

  it('gives a concentration spell an effect so it can be ended', () => {
    const c = normalize({ concentration: 'Bless' });
    expect(c.effects).toMatchObject([{ name: 'Bless', conc: true, rounds: null }]);
  });
});
