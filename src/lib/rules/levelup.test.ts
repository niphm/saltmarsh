import { describe, expect, it } from 'vitest';
import { blankCharacter, normalize } from '../model/character';
import type { Character } from '../model/types';
import { tidewick } from './fixtures';
import { classFor, doneTodo, levelHpLine, levelUp, levelUpPlan, levelUpSummary, slotTable, type LevelPlan } from './levelup';
import { CLASSES } from '../data/classes';

const plan = (c: Character, classId?: string): LevelPlan => {
  const p = levelUpPlan(c, classId);
  if ('error' in p) throw new Error(p.error);
  return p;
};
const row = (p: LevelPlan, key: string) => p.rows.find((r) => r.key === key);
const cls = (id: string) => CLASSES.find((k) => k.id === id)!;

function character(className: string, level: number, extra: Partial<Character> = {}): Character {
  const c = blankCharacter();
  c.name = 'Test';
  c.className = className;
  c.level = level;
  c.prof = level >= 5 ? 3 : 2;
  return { ...c, ...extra };
}

const res = (id: string, name: string, max: number, more: Partial<Character['resources'][number]> = {}) => ({
  id,
  name,
  max,
  used: 0,
  reset: 'long' as const,
  shortRegain: 0,
  refillId: '',
  refillAmount: 0,
  desc: '',
  ...more,
});

describe('classFor', () => {
  it('finds the class and an SRD subclass in the class name', () => {
    const m = classFor(character('Berserker Barbarian', 5));
    expect(m.cls?.id).toBe('barbarian');
    expect(m.sub?.name).toBe('Path of the Berserker');
    expect(classFor(character('Warrior of the Open Hand Monk', 5)).sub?.name).toBe('Warrior of the Open Hand');
  });

  it('keeps a subclass that is not in the SRD as the player wrote it', () => {
    const m = classFor(character('Divine Soul Sorcerer', 5));
    expect(m.cls?.id).toBe('sorcerer');
    expect(m.sub).toBeNull();
    expect(m.subName).toBe('Divine Soul');
  });

  it('finds nothing in a class name without a class, unless one is picked', () => {
    expect(classFor(character('Hedge mage', 5)).cls).toBeNull();
    expect(classFor(character('Hedge mage', 5), 'wizard').cls?.id).toBe('wizard');
  });
});

describe('slotTable', () => {
  it('reads full, half and pact casters', () => {
    expect(slotTable(cls('sorcerer'), 6).slice(0, 3)).toEqual([4, 3, 3]);
    expect(slotTable(cls('paladin'), 5).slice(0, 2)).toEqual([4, 2]);
    expect(slotTable(cls('warlock'), 5)).toEqual([0, 0, 2, 0, 0, 0, 0, 0, 0]);
    expect(slotTable(cls('barbarian'), 5).every((n) => n === 0)).toBe(true);
  });
});

describe('levelUpPlan', () => {
  it('moves a sorcerer from 4 to 5 by the table', () => {
    const c = tidewick();
    const p = plan(c);
    expect(p.to).toBe(5);
    expect(row(p, 'prof')).toMatchObject({ from: 2, to: 3 });
    expect(row(p, 'slot3')).toMatchObject({ from: 0, to: 2 });
    expect(row(p, 'res:sp')).toMatchObject({ from: 4, to: 5 });
    expect(row(p, 'new:Sorcerous Restoration')).toMatchObject({ from: 0, to: 1 });
    expect(p.features.map((f) => f.name)).toContain('Sorcerous Restoration');
    expect(p.todo.map((t) => t.text).join(' ')).toMatch(/Prepare 2 more spells/);
    expect(p.todo.map((t) => t.text).join(' ')).toMatch(/3rd-level spells/);
    expect(p.hp).toMatchObject({ die: 6, average: 4, con: 2, bonus: 0 });
  });

  it("keeps a character's own extra use when the table goes up", () => {
    const c = character('Tempest Cleric', 5, {
      slots: [4, 3, 2, 0, 0, 0, 0, 0, 0],
      resources: [res('cd', 'Channel Divinity', 3, { shortRegain: 1 })],
    });
    const p = plan(c);
    const cd = row(p, 'res:cd');
    expect(cd).toMatchObject({ from: 3, to: 4 });
    expect(cd?.note).toBe('The table says 3; you keep your 1 extra.');
    expect(row(p, 'slot3')).toMatchObject({ from: 2, to: 3 });
    expect(p.features).toEqual([]);
    expect(p.todo.map((t) => t.text)).toContain('Your Tempest subclass gets a feature at level 6. Add it from your book.');
  });

  it('adds SRD subclass features and the hit points from Tough', () => {
    const c = character('Berserker Barbarian', 5, {
      hitDice: { die: 12, used: 0 },
      features: [{ id: 't', name: 'Tough', desc: '' }],
      resources: [res('rage', 'Rage', 3, { shortRegain: 1 }), res('insp', 'Heroic Inspiration', 2)],
    });
    const p = plan(c);
    expect(row(p, 'res:rage')).toMatchObject({ from: 3, to: 4 });
    expect(row(p, 'res:insp')).toBeUndefined();
    expect(p.features.map((f) => f.name)).toEqual(['Mindless Rage']);
    expect(p.hp).toMatchObject({ average: 7, con: 0, bonus: 2, bonusFrom: 'Tough' });
  });

  it('gives a monk speed, focus and a feature with its own uses', () => {
    const c = character('Open Hand Monk', 5, {
      speed: 45,
      abilities: { str: 15, dex: 17, con: 11, int: 12, wis: 12, cha: 8 },
      resources: [res('focus', 'Focus points', 5, { reset: 'short' })],
    });
    const p = plan(c);
    expect(row(p, 'speed')).toMatchObject({ from: 45, to: 50, note: '' });
    expect(row(p, 'res:focus')).toMatchObject({ from: 5, to: 6 });
    expect(row(p, 'new:Wholeness of Body')).toMatchObject({ to: 1 });
    expect(p.features.map((f) => f.name)).toEqual(['Empowered Strikes', 'Wholeness of Body']);
    expect(p.actions).toEqual(['Wholeness of Body']);
  });

  it('skips features the character already has', () => {
    const c = character('Berserker Barbarian', 5, { features: [{ id: 'm', name: 'Mindless rage', desc: '' }] });
    expect(plan(c).features).toEqual([]);
  });

  it('moves Pact slots up a level', () => {
    const c = character('Fiend Warlock', 4, { slots: [0, 2, 0, 0, 0, 0, 0, 0, 0] });
    const p = plan(c);
    expect(row(p, 'slot2')).toMatchObject({ from: 2, to: 0 });
    expect(row(p, 'slot3')).toMatchObject({ from: 0, to: 2 });
    expect(p.todo.map((t) => t.text).join(' ')).toMatch(/Eldritch Invocations: 3 → 5/);
  });

  it('asks for the subclass at level 3 and an Ability Score Improvement at 4', () => {
    expect(plan(character('Fighter', 2)).todo[0]?.text).toMatch(/Choose your Fighter subclass/);
    expect(plan(character('Fighter', 3)).todo[0]).toMatchObject({ form: 'character' });
  });

  it('says why it cannot level up', () => {
    expect(levelUpPlan(character('Hedge mage', 3))).toEqual({ error: 'Pick your class.' });
    expect(levelUpPlan(character('Wizard', 20))).toEqual({ error: 'Test is already level 20.' });
  });
});

describe('levelUp', () => {
  it('applies everything at once, with the numbers the player chose', () => {
    const c = character('Open Hand Monk', 5, {
      hp: { cur: 30, max: 43, temp: 0 },
      hitDice: { die: 8, used: 2 },
      speed: 45,
      abilities: { str: 15, dex: 17, con: 11, int: 12, wis: 12, cha: 8 },
      resources: [res('focus', 'Focus points', 5, { reset: 'short', used: 4 })],
    });
    const r = levelUp(c, { roll: 5, bonus: 0, values: { 'res:focus': 7 } });
    expect(r.ok).toBe(true);
    expect(c.level).toBe(6);
    expect(c.hp).toMatchObject({ cur: 35, max: 48 });
    expect(c.speed).toBe(50);
    expect(c.resources.find((x) => x.id === 'focus')).toMatchObject({ max: 7, used: 4 });
    const whole = c.resources.find((x) => x.name === 'Wholeness of Body');
    expect(whole).toMatchObject({ max: 1, used: 0, reset: 'long' });
    expect(c.actions.find((a) => a.name === 'Wholeness of Body')).toMatchObject({ cost: 'bonus', resId: whole?.id, resCost: 1 });
    expect(c.features.map((f) => f.name)).toEqual(['Empowered Strikes', 'Wholeness of Body']);
  });

  it('links a new refill resource to what it refills', () => {
    const c = tidewick();
    expect(levelUp(c, { roll: 4, bonus: 0, values: {} }).ok).toBe(true);
    const restore = c.resources.find((x) => x.name === 'Sorcerous Restoration');
    expect(restore).toMatchObject({ refillId: 'sp', refillAmount: 2 });
    expect(c.slots.slice(0, 3)).toEqual([4, 3, 2]);
    expect(c.todo.every((t) => t.level === 5)).toBe(true);
  });

  it('leaves out a new resource set to 0, and adds Tough to the hit points', () => {
    const c = character('Berserker Barbarian', 5, { hp: { cur: 51, max: 51, temp: 0 }, hitDice: { die: 12, used: 0 } });
    expect(levelUp(c, { roll: 7, bonus: 2, values: {} }).ok).toBe(true);
    expect(c.hp.max).toBe(60);
    const c2 = character('Fighter', 1);
    levelUp(c2, { roll: 6, bonus: 0, values: { 'new:Action Surge': 0 } });
    expect(c2.resources.some((x) => x.name === 'Action Surge')).toBe(false);
  });

  it('turns down a roll that the die cannot make', () => {
    const c = character('Wizard', 3, { hitDice: { die: 6, used: 0 } });
    expect(levelUp(c, { roll: 7, bonus: 0, values: {} })).toEqual({ ok: false, error: 'Type a roll from 1 to 6.' });
    expect(c.level).toBe(3);
  });

  it('gains at least 1 hit point', () => {
    const c = character('Wizard', 3, { hitDice: { die: 6, used: 0 }, abilities: { str: 8, dex: 14, con: 3, int: 16, wis: 10, cha: 10 } });
    levelUp(c, { roll: 1, bonus: 0, values: {} });
    expect(c.hp.max).toBe(blankCharacter().hp.max + 1);
  });
});

describe('to-do items', () => {
  it('are kept by normalize and ticked off one at a time', () => {
    const c = tidewick();
    levelUp(c, { roll: 4, bonus: 0, values: {} });
    const again = normalize(JSON.parse(JSON.stringify(c)));
    expect(again.todo).toEqual(c.todo);
    const first = c.todo[0]!;
    expect(doneTodo(c, first.id).ok).toBe(true);
    expect(c.todo.some((t) => t.id === first.id)).toBe(false);
    expect(doneTodo(c, first.id).ok).toBe(false);
  });
});

describe('levelUpSummary', () => {
  it('lists what will change with the numbers the player chose', () => {
    const c = character('Open Hand Monk', 5, {
      hp: { cur: 43, max: 43, temp: 0 },
      hitDice: { die: 8, used: 0 },
      speed: 45,
      abilities: { str: 15, dex: 17, con: 11, int: 12, wis: 12, cha: 8 },
      resources: [res('focus', 'Focus points', 5, { reset: 'short' })],
    });
    const p = plan(c);
    expect(levelUpSummary(c, p, { roll: 5, bonus: 0, values: { speed: 45 } })).toEqual([
      'Level 5 → 6',
      '+5 hit points: 43 → 48',
      'Hit dice: 6 d8',
      'Focus points: 5 → 6',
      'New: Wholeness of Body, 1 use',
      'New features: Empowered Strikes, Wholeness of Body',
      'New actions: Wholeness of Body',
    ]);
  });

  it('asks for a roll the die can make', () => {
    const c = character('Wizard', 3, { hitDice: { die: 6, used: 0 } });
    expect(levelHpLine(c, plan(c), 9, 0)).toBe('Type a roll from 1 to 6.');
    expect(levelHpLine(c, plan(c), null, 0)).toBe('Type a roll from 1 to 6.');
  });
});

describe("a character's own subclass features", () => {
  const wild = () =>
    character('Wild Magic Sorcerer', 5, {
      slots: [4, 3, 2, 0, 0, 0, 0, 0, 0],
      resources: [res('sp', 'Sorcery points', 5)],
      subclassFeatures: [
        {
          level: 6,
          name: 'Bend Luck',
          desc: 'Reaction: spend 1 Sorcery Point to add or subtract 1d4.',
          resource: null,
          action: { name: 'Bend Luck', cost: 'reaction', detail: '±1d4 to a d20 roll', resCost: 1, uses: 'Sorcery Points' },
        },
        {
          level: 18,
          name: 'Tamed Surge',
          desc: 'Once per long rest, pick a surge.',
          resource: { name: 'Tamed Surge', max: 1, reset: 'long', shortRegain: 0 },
          action: { name: 'Tamed Surge', cost: 'free', detail: 'Pick a surge effect', resCost: 1, uses: '' },
        },
      ],
    });

  it('are added at their level, instead of the "add it from your book" to-do', () => {
    const p = plan(wild());
    expect(p.features).toEqual([{ name: 'Bend Luck', desc: 'Reaction: spend 1 Sorcery Point to add or subtract 1d4.', from: 'Wild Magic' }]);
    expect(p.actions).toEqual(['Bend Luck']);
    expect(p.todo.some((t) => /subclass/.test(t.text))).toBe(false);
  });

  it('bring an action that spends a resource the character already has', () => {
    const c = wild();
    levelUp(c, { roll: 4, bonus: 0, values: {} });
    expect(c.features.map((f) => f.name)).toEqual(['Bend Luck']);
    expect(c.actions.find((a) => a.name === 'Bend Luck')).toMatchObject({ cost: 'reaction', resId: 'sp', resCost: 1 });
  });

  it('bring their own uses, which their action spends', () => {
    const c = wild();
    c.level = 17;
    const p = plan(c);
    expect(row(p, 'new:Tamed Surge')).toMatchObject({ to: 1 });
    levelUp(c, { roll: 4, bonus: 0, values: {} });
    const r = c.resources.find((x) => x.name === 'Tamed Surge');
    expect(c.actions.find((a) => a.name === 'Tamed Surge')).toMatchObject({ resId: r?.id, resCost: 1 });
  });

  it('are kept by normalize, and bad ones are tidied', () => {
    const c = wild();
    expect(normalize(JSON.parse(JSON.stringify(c))).subclassFeatures).toEqual(c.subclassFeatures);
    const odd = normalize({ ...c, subclassFeatures: [{ level: 'x', name: 'Odd', resource: { max: 'wis' }, action: { cost: 'nope' } }] });
    expect(odd.subclassFeatures[0]).toEqual({
      level: 1,
      name: 'Odd',
      desc: '',
      resource: { name: 'Odd', max: 'wis', reset: 'long', shortRegain: 0 },
      action: { name: 'Odd', cost: 'action', detail: '', resCost: 0, uses: '' },
    });
  });
});
