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
    expect(c.turn).toEqual({ a: false, b: false, r: false, moved: 0, dash: 0, extra: 0, atk: 0, slotSpell: '' });
  });

  it('moves a character off a replaced theme to the closest theme now', () => {
    const skins = ['tide', 'ember', 'fey', 'vellum', 'storm', 'neon', 'constructor'].map((skin) => normalize({ skin }).skin);
    expect(skins).toEqual(['harbor', 'forge', 'storm', 'sailcloth', 'storm', 'harbor', 'harbor']);
  });

  it('keeps level 1 to 20, proficiency bonus not negative, and Expertise only on proficient skills', () => {
    const c = normalize({ level: 99, prof: -3, skills: ['Arcana'], expertise: ['Arcana', 'Stealth'] });
    expect([c.level, c.prof]).toEqual([20, 0]);
    expect(c.expertise).toEqual(['Arcana']);
  });

  it('converts a Dash saved by an older version (negative feet moved)', () => {
    const c = normalize({ speed: 30, turn: { moved: -20 } });
    expect(c.turn).toMatchObject({ moved: 0, dash: 20 });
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
