import { describe, expect, it } from 'vitest';
import { PC } from '../model/types';
import { spell, fighting, tidewick } from './fixtures';
import {
  castDialog,
  castPlan,
  castSpell,
  castWarnings,
  durationToRounds,
  concentrationView,
  effectLabel,
  endConcentration,
  endEffect,
  spellStats,
} from './spells';
import { spendCoin } from './turn';

describe('durationToRounds', () => {
  it.each([
    ['Instant', 0],
    ['Instantaneous', 0],
    ['', 0],
    ['1 round', 1],
    ['1 minute', 10],
    ['Concentration, up to 1 minute', 10],
    ['10 minutes', 100],
    ['1 hour', 600],
    ['8 hours', 4800],
    ['1 hr', 600],
    ['Concentration, up to one minute', 10],
    ['an hour', 600],
    ['10 mins', 100],
    ['24 hours', 14400],
    ['1 day', 14400],
    ['6 turns', 6],
    ['Until the end of your next turn', 1],
    ['Until dispelled', null],
    ['Special', null],
  ])('%s -> %s', (text, rounds) => {
    expect(durationToRounds(text)).toBe(rounds);
  });
});

describe('spellStats', () => {
  it('DC is 8 + proficiency + casting modifier', () => {
    expect(spellStats(fighting())).toEqual({ dc: 14, attack: 6 });
  });
  it('is null with no casting ability', () => {
    const c = fighting();
    c.spellAbility = '';
    expect(spellStats(c)).toBeNull();
  });
});

describe('castPlan', () => {
  it('casts cantrips immediately', () => {
    const c = fighting();
    expect(castPlan(c, spell(c, 'Fire Bolt'), false)).toEqual({ kind: 'now', level: 0, cost: 'action' });
  });

  it('casts from a coin menu when exactly one slot level can pay', () => {
    const c = fighting();
    expect(castPlan(c, spell(c, 'Hold Person'), true)).toEqual({ kind: 'now', level: 2, cost: 'action' });
  });

  it('opens the dialog when several slot levels can pay', () => {
    const c = fighting();
    expect(castPlan(c, spell(c, 'Magic Missile'), true)).toEqual({ kind: 'dialog' });
  });

  it('opens the dialog for rituals and outside a coin menu', () => {
    const c = fighting();
    const hp = spell(c, 'Hold Person');
    expect(castPlan(c, hp, false)).toEqual({ kind: 'dialog' });
    hp.ritual = true;
    expect(castPlan(c, hp, true)).toEqual({ kind: 'dialog' });
  });
});

describe('castDialog', () => {
  it('offers one button per slot level, marking upcasts and empty levels', () => {
    const c = fighting();
    c.slotsUsed[0] = 4;
    const v = castDialog(c, spell(c, 'Magic Missile'));
    expect(v.options).toEqual([
      { level: 1, label: 'Use a 1st level slot · 0 left', available: false },
      { level: 2, label: 'Use a 2nd level slot (upcast) · 3 left', available: true },
    ]);
    expect(v.defaultCost).toBe('action');
    expect(v.empty).toBe('');
  });

  it('says why when every slot that could pay for it is used', () => {
    const c = fighting();
    c.slotsUsed = [4, 3, 0, 0, 0, 0, 0, 0, 0];
    expect(castDialog(c, spell(c, 'Magic Missile')).empty).toBe(
      'No spell slots of 1st level or higher left. A long rest brings them back.',
    );
  });

  it('offers a ritual when the spell allows it', () => {
    const c = fighting();
    const s = spell(c, 'Bless');
    s.ritual = true;
    expect(castDialog(c, s).options.at(-1)).toEqual({ level: 'ritual', label: 'Cast as a ritual (no slot, 10 minutes longer)', available: true });
  });

  it('says so when there are no slots high enough', () => {
    const c = fighting();
    c.slots = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    expect(castDialog(c, spell(c, 'Magic Missile')).empty).toMatch(/No spell slots of 1st level or higher/);
  });
});

describe('castWarnings', () => {
  it('warns before replacing concentration', () => {
    const c = fighting();
    expect(castWarnings(c, spell(c, 'Hold Person'), 2, 'action')).toEqual([
      'Casting Hold Person ends your concentration on Bless.',
    ]);
  });

  it('does not warn when recasting the same concentration spell', () => {
    const c = fighting();
    expect(castWarnings(c, spell(c, 'Bless'), 1, 'action')).toEqual([]);
  });

  it('warns before a ritual or long cast while concentrating', () => {
    const c = fighting();
    const s = spell(c, 'Magic Missile');
    expect(castWarnings(c, s, 1, 'long')[0]).toMatch(/longer than one action/);
    s.ritual = true;
    expect(castWarnings(c, s, 'ritual', 'action')[0]).toMatch(/longer than one action/);
  });

  it('warns about a second spell slot in one turn (2024)', () => {
    const c = fighting();
    c.concentration = '';
    castSpell(c, spell(c, 'Magic Missile').id, 1, 'action');
    expect(castWarnings(c, spell(c, 'Misty Step'), 2, 'bonus')).toEqual([
      'You already spent a spell slot on Magic Missile this turn. Under the 2024 rules you can spend only one spell slot per turn.',
    ]);
  });

  it('exempts reaction spells, rituals and cantrips from the one-slot rule', () => {
    const c = fighting();
    c.concentration = '';
    c.effects = [];
    c.turn.slotSpell = 'Magic Missile';
    expect(castWarnings(c, spell(c, 'Shield'), 1, 'reaction')).toEqual([]);
    expect(castWarnings(c, spell(c, 'Fire Bolt'), 0, 'action')).toEqual([]);
    const s = spell(c, 'Cure Wounds');
    s.ritual = true;
    expect(castWarnings(c, s, 'ritual', 'action')).toEqual([]);
  });

  it('applies the one-slot rule to a spell quickened to a bonus action', () => {
    const c = fighting();
    c.concentration = '';
    c.turn.slotSpell = 'Misty Step';
    expect(castWarnings(c, spell(c, 'Magic Missile'), 1, 'bonus')).toHaveLength(1);
  });
});

describe('out of combat', () => {
  it('has no one-slot-per-turn rule and spends no coin', () => {
    const c = tidewick();
    castSpell(c, spell(c, 'Magic Missile').id, 1, 'action');
    expect(c.turn).toMatchObject({ a: false, slotSpell: '' });
    expect(c.slotsUsed[0]).toBe(2);
    expect(castWarnings(c, spell(c, 'Magic Missile'), 1, 'action')).toEqual([]);
  });
});

describe('castSpell', () => {
  it('spends the slot and the coin, and logs it', () => {
    const c = fighting();
    const r = castSpell(c, spell(c, 'Magic Missile').id, 1, 'action');
    expect(r).toEqual({ ok: true, message: 'Cast Magic Missile with a 1st level slot (2 left). Action spent.' });
    expect(c.slotsUsed[0]).toBe(2);
    expect(c.turn.a).toBe(true);
    expect(c.turn.slotSpell).toBe('Magic Missile');
    expect(c.roundLog).toEqual(['Magic Missile (action)']);
  });

  it('upcasts with a higher slot', () => {
    const c = fighting();
    expect(castSpell(c, spell(c, 'Magic Missile').id, 2, 'action')).toEqual({
      ok: true,
      message: 'Cast Magic Missile with a 2nd level slot (upcast, 2 left). Action spent.',
    });
    expect(c.slotsUsed).toEqual([1, 1, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('replaces concentration and its effect', () => {
    const c = fighting();
    const r = castSpell(c, spell(c, 'Hold Person').id, 2, 'action');
    expect(r).toEqual({
      ok: true,
      message: 'Cast Hold Person with a 2nd level slot (2 left). Action spent. Concentrating on Hold Person; Bless ended.',
    });
    expect(c.concentration).toBe('Hold Person');
    expect(c.effects.map((e) => [e.name, e.conc, e.rounds])).toEqual([['Hold Person', true, 10]]);
  });

  it('adds lasting effects for non-instant spells, none for instant ones', () => {
    const c = fighting();
    castSpell(c, spell(c, 'Light').id, 0, 'action');
    expect(c.effects.find((e) => e.name === 'Light')).toMatchObject({ conc: false, rounds: 600 });
    c.turn.a = false;
    castSpell(c, spell(c, 'Fire Bolt').id, 0, 'action');
    expect(c.effects.find((e) => e.name === 'Fire Bolt')).toBeUndefined();
  });

  it('tracks unparseable durations with no countdown', () => {
    const c = fighting();
    const s = spell(c, 'Mage Hand');
    s.duration = 'Until dispelled';
    castSpell(c, s.id, 0, 'action');
    expect(c.effects.find((e) => e.name === 'Mage Hand')?.rounds).toBeNull();
  });

  it('casts a ritual with no slot and no coin', () => {
    const c = fighting();
    c.concentration = '';
    c.effects = [];
    const s = spell(c, 'Cure Wounds');
    s.ritual = true;
    expect(castSpell(c, s.id, 'ritual', 'action')).toEqual({ ok: true, message: 'Cast Cure Wounds as a ritual (no slot).' });
    expect(c.slotsUsed[0]).toBe(1);
    expect(c.turn.a).toBe(false);
    expect(c.turn.slotSpell).toBe('');
  });

  it('ends concentration when casting something that takes longer than one action', () => {
    const c = fighting();
    const r = castSpell(c, spell(c, 'Cure Wounds').id, 1, 'long');
    expect(r).toEqual({
      ok: true,
      message: 'Cast Cure Wounds with a 1st level slot (2 left). Bless ended: casting this needs your concentration.',
    });
    expect(c.concentration).toBe('');
    expect(c.effects).toEqual([]);
  });

  it('does not count a reaction spell toward the one-slot rule', () => {
    const c = fighting();
    castSpell(c, spell(c, 'Shield').id, 1, 'reaction');
    expect(c.turn.r).toBe(true);
    expect(c.turn.slotSpell).toBe('');
  });

  it('uses the overridden casting time (Quickened Spell)', () => {
    const c = fighting();
    castSpell(c, spell(c, 'Magic Missile').id, 1, 'bonus');
    expect(c.turn).toMatchObject({ a: false, b: true });
  });

  it('refuses with no slot left, an unprepared spell, or a spent coin', () => {
    const c = fighting();
    c.slotsUsed[1] = 3;
    expect(castSpell(c, spell(c, 'Misty Step').id, 2, 'bonus')).toEqual({ ok: false, error: "Can't cast Misty Step: no 2nd level slots left." });
    spell(c, 'Fire Bolt').prepared = false;
    expect(castSpell(c, spell(c, 'Fire Bolt').id, 0, 'action').ok).toBe(false);
    spendCoin(c, PC, 'action');
    expect(castSpell(c, spell(c, 'Magic Missile').id, 1, 'action')).toEqual({
      ok: false,
      error: "Can't cast Magic Missile. Tidewick's action is already spent this round. Tap its coin to free it.",
    });
  });

  it('says nothing about coins out of combat, and names a cantrip plainly', () => {
    const c = tidewick();
    expect(castSpell(c, spell(c, 'Fire Bolt').id, 0, 'action')).toEqual({ ok: true, message: 'Cast Fire Bolt.' });
  });

  it('says which coin a changed casting time spent', () => {
    const c = fighting();
    expect(castSpell(c, spell(c, 'Magic Missile').id, 1, 'bonus')).toMatchObject({ message: 'Cast Magic Missile with a 1st level slot (2 left). Bonus action spent.' });
    expect(castSpell(c, spell(c, 'Shield').id, 1, 'reaction')).toMatchObject({ message: 'Cast Shield with a 1st level slot (1 left). Reaction spent.' });
  });
});

describe('effects', () => {
  it('labels effects with their countdown', () => {
    expect(effectLabel({ id: '1', name: 'Bless', conc: true, rounds: 8 })).toBe('Bless · concentration · 8 rounds left');
    expect(effectLabel({ id: '1', name: 'Shield', conc: false, rounds: 1 })).toBe('Shield · 1 round left');
    expect(effectLabel({ id: '1', name: 'Mage Armor', conc: false, rounds: 4800 })).toBe('Mage Armor · 8 hours left');
    expect(effectLabel({ id: '1', name: 'Alarm', conc: false, rounds: 600 })).toBe('Alarm · 1 hour left');
    expect(effectLabel({ id: '1', name: 'Haste', conc: true, rounds: 590 })).toBe('Haste · concentration · 59 min left');
    expect(effectLabel({ id: '1', name: 'Light', conc: false, rounds: 100 })).toBe('Light · 10 min left');
    expect(effectLabel({ id: '1', name: 'Wall', conc: false, rounds: null })).toBe('Wall');
  });

  it('ending a concentration effect early ends concentration', () => {
    const c = fighting();
    const id = c.effects[0]!.id;
    expect(endEffect(c, id)).toEqual({ ok: true, message: 'Ended Bless.' });
    expect(c.concentration).toBe('');
    expect(c.effects).toEqual([]);
  });
});

describe('concentration', () => {
  it('says what you are concentrating on and how long is left', () => {
    const c = fighting();
    const rounds = c.effects[0]!.rounds;
    expect(concentrationView(c)).toEqual({ show: true, on: true, text: `Concentrating on Bless · ${rounds} rounds left` });
  });

  it('says when you are not concentrating, only for characters with concentration spells', () => {
    const c = tidewick();
    endConcentration(c);
    expect(c.spells.some((s) => s.conc)).toBe(true);
    expect(concentrationView(c)).toEqual({ show: true, on: false, text: 'Not concentrating.' });
    c.spells = c.spells.filter((s) => !s.conc);
    expect(concentrationView(c).show).toBe(false);
  });

  it('ends concentration and its effect', () => {
    const c = fighting();
    expect(endConcentration(c)).toEqual({ ok: true, message: 'Ended concentration on Bless.' });
    expect(c.concentration).toBe('');
    expect(c.effects.some((e) => e.conc)).toBe(false);
    expect(endConcentration(c)).toEqual({ ok: false, error: "You aren't concentrating on anything." });
  });
});
