import { describe, expect, it } from 'vitest';
import { blankCharacter, newId } from '../model/character';
import { PC } from '../model/types';
import { ability, pickle, spell, fighting, tidewick } from './fixtures';
import { coinMenu, coinView, hasOptions } from './menu';
import { spendCoin } from './turn';
import { useAbility } from './use';

const summary = (m: ReturnType<typeof coinMenu>) => m.groups.map((g) => [g.title, g.summary, g.open]);

describe('coin menus', () => {
  it('lists groups with counts, collapsed when there are several', () => {
    const c = fighting();
    const m = coinMenu(c, PC, 'a');
    expect(m.title).toBe('Tidewick: Action');
    expect(m.head).toBe('Pick one thing.');
    expect(summary(m)).toEqual([
      ['Attack', '2 available', false],
      ['Cast a spell', '9 available', false],
      ['Anyone can', '10 available', false],
    ]);
    expect(m.footer).toEqual({ label: 'Mark spent without choosing', action: 'toggle' });
  });

  it('offers universal actions on the Action coin and Opportunity attack on the Reaction coin', () => {
    const c = fighting();
    expect(summary(coinMenu(c, PC, 'b'))).toEqual([
      ['Cast a spell', '1 available', false],
      ['Abilities', '1 available', false],
      ['Use an item', '1 available', false],
    ]);
    const r = coinMenu(c, PC, 'r');
    expect(r.head).toBe("One reaction per round, usually on someone else's turn.");
    // Tidewick has an Opportunity attack written up with his dagger, so the plain one isn't repeated.
    expect(summary(r)).toEqual([
      ['Cast a spell', '1 available', false],
      ['Abilities', '1 available', false],
    ]);
    const p = pickle(c);
    expect(coinMenu(c, p.id, 'r').groups.map((g) => [g.title, g.options.map((o) => o.name)])).toEqual([
      ['Anyone can', ['Opportunity attack']],
    ]);
  });

  it('says using something out of combat spends nothing, and offers nothing to mark spent', () => {
    const c = tidewick();
    const m = coinMenu(c, PC, 'a');
    expect(m.head).toBe("Out of combat, so using something here doesn't spend the coin.");
    expect(m.footer).toBeNull();
  });

  it('opens a group automatically when it is the only one', () => {
    const m = coinMenu(blankCharacter(), PC, 'a');
    expect(summary(m)).toEqual([['Anyone can', '10 available', true]]);
  });

  it('keeps unavailable options listed with the reason', () => {
    const c = fighting();
    c.slotsUsed = [4, 3, 0, 0, 0, 0, 0, 0, 0];
    const spells = coinMenu(c, PC, 'a').groups.find((g) => g.key === 'spell')!;
    const mm = spells.options.find((o) => o.name === 'Magic Missile')!;
    expect(mm.unavailable).toBe('No spell slots left for this.');
    expect(mm.note).toBe('1st level · 0 slots');
    expect(spells.summary).toBe('5 available');
  });

  it('dims abilities whose resource is short', () => {
    const c = fighting();
    c.actions.push({ id: newId(), name: 'Twinned Spell', cost: 'bonus', detail: '', resId: 'sp', resCost: 4, attack: false, grants: '', desc: '', fav: false });
    const opt = coinMenu(c, PC, 'b').groups.find((g) => g.key === 'ability')!.options.find((o) => o.name === 'Twinned Spell')!;
    expect(opt.unavailable).toBe('Not enough Sorcery points left.');
    expect(opt.note).toBe('Sorcery points 3/4');
  });

  it('leaves unprepared spells out', () => {
    const c = fighting();
    spell(c, 'Misty Step').prepared = false;
    expect(coinMenu(c, PC, 'b').groups.map((g) => g.key)).toEqual(['ability', 'item']);
  });

  it('shows only "Free it up" on a spent coin', () => {
    const c = fighting();
    spendCoin(c, PC, 'action');
    const m = coinMenu(c, PC, 'a');
    expect(m.groups).toEqual([]);
    expect(m.empty).toBe('');
    expect(m.head).toMatch(/^Spent this round/);
    expect(m.footer).toEqual({ label: 'Free it up', action: 'toggle' });
  });

  it('opens Attack in the middle of an Attack action and dims everything else', () => {
    const c = fighting();
    c.attacks = 2;
    useAbility(c, ability(c, 'Dagger').id);
    const m = coinMenu(c, PC, 'a');
    expect(m.head).toBe('Attack action in progress: 1 of 2 attacks still to make.');
    expect(summary(m)).toEqual([
      ['Attack · 2 per action', '2 available', true],
      ['Cast a spell', 'none available', false],
      ['Anyone can', 'none available', false],
    ]);
    expect(m.groups[1]!.options[0]!.unavailable).toBe('Your action is committed to attacking this turn.');
    expect(m.footer).toEqual({ label: 'Done attacking', action: 'doneAttacking' });
  });

  it('explains Extra Attack before the first attack', () => {
    const c = fighting();
    c.attacks = 2;
    expect(coinMenu(c, PC, 'a').head).toBe(
      'Pick one thing. The Attack action gives you 2 attacks; the coin stays lit until you have made them all.',
    );
  });

  it('warns when a condition stops actions', () => {
    const c = fighting();
    c.conditions = ['Prone', 'Stunned'];
    expect(coinMenu(c, PC, 'a').warning).toBe("You are Stunned: you can't take actions, bonus actions or reactions right now.");
  });

  it("builds a companion's menu from its own actions", () => {
    const c = fighting();
    const p = pickle(c);
    const m = coinMenu(c, p.id, 'a');
    expect(m.title).toBe('Pickle: Action');
    expect(summary(m)).toEqual([
      ['Attack', '1 available', false],
      ['Abilities', '2 available', false],
      ['Anyone can', '9 available', false], // Pickle's own Help replaces the plain one
    ]);
    expect(m.groups[0]!.options[0]!.command).toEqual({ type: 'companionAction', companionId: p.id, actionId: p.actions[0]!.id });
  });

  it('says what to do when nothing is set up', () => {
    const c = blankCharacter();
    expect(coinMenu(c, PC, 'b').empty).toMatch(/^Nothing is set up for this yet/);
  });
});

describe('coin views', () => {
  it('disables a Bonus action coin with no options, never the Action or Reaction coin', () => {
    const c = fighting();
    const p = pickle(c);
    expect(hasOptions(c, p.id, 'b')).toBe(false);
    expect(coinView(c, p.id, 'b')).toMatchObject({ state: 'none', sub: 'None available' });
    // Anyone can make an Opportunity Attack.
    expect(hasOptions(c, p.id, 'r')).toBe(true);
    expect(coinView(c, p.id, 'r').state).toBe('lit');
    const blank = blankCharacter();
    expect(coinView(blank, PC, 'a')).toMatchObject({ state: 'lit', sub: 'See options', letter: 'A', label: 'Action' });
  });

  it('falls back to the character when the actor is gone', () => {
    const c = fighting();
    expect(coinMenu(c, 'nobody', 'a').title).toBe('Tidewick: Action');
  });
});
