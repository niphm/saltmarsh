import { describe, expect, it } from 'vitest';
import { addCondition, conditionOptions, removeCondition } from './conditions';
import { tidewick } from './fixtures';
import { changeHp, concentrationDc, hpAmount, hpView } from './hp';
import { coinMenu } from './menu';
import { PC } from '../model/types';

describe('hit points', () => {
  it('reads the amount box leniently', () => {
    expect(hpAmount('7')).toBe(7);
    expect(hpAmount(7)).toBe(7);
    expect(hpAmount('-4')).toBe(4);
    expect(hpAmount('5.9')).toBe(5);
    expect(hpAmount('')).toBe(0);
    expect(hpAmount('abc')).toBe(0);
    expect(hpAmount(null)).toBe(0);
  });

  it('asks for an amount before changing anything', () => {
    const c = tidewick();
    expect(changeHp(c, 'damage', 0)).toEqual({ ok: false, error: 'Type an amount first.' });
    expect(c.hp.cur).toBe(22);
  });

  it('damage uses temporary hit points first', () => {
    const c = tidewick();
    c.concentration = '';
    c.effects = [];
    c.hp.temp = 5;
    expect(changeHp(c, 'damage', 8)).toEqual({ ok: true, message: 'Took 8 damage (5 from temporary hit points).' });
    expect(c.hp).toEqual({ cur: 19, max: 26, temp: 0 });
  });

  it('tells a concentrating character the save DC, without rolling it', () => {
    const c = tidewick(); // concentrating on Bless
    expect(changeHp(c, 'damage', 4)).toEqual({
      ok: true,
      message: 'Took 4 damage. Concentration: Constitution save DC 10 to keep Bless.',
    });
    expect(c.concentration).toBe('Bless');
    expect(concentrationDc(4)).toBe(10);
    expect(concentrationDc(21)).toBe(10);
    expect(concentrationDc(22)).toBe(11);
    expect(concentrationDc(90)).toBe(30);
  });

  it('dropping to 0 ends concentration and its effect', () => {
    const c = tidewick();
    expect(changeHp(c, 'damage', 40)).toEqual({
      ok: true,
      message: 'Took 40 damage and dropped to 0 hit points. Concentration on Bless ends.',
    });
    expect(c.hp.cur).toBe(0);
    expect(c.concentration).toBe('');
    expect(c.effects).toEqual([]);
    expect(changeHp(c, 'damage', 3)).toEqual({
      ok: true,
      message: 'Took 3 damage at 0 hit points: a death save failure (1 of 3). A critical hit counts as two.',
    });
  });

  it('heals up to the maximum, and refuses at full', () => {
    const c = tidewick();
    expect(changeHp(c, 'heal', 10)).toEqual({ ok: true, message: 'Healed 4. 26 / 26 HP.' });
    expect(changeHp(c, 'heal', 1)).toEqual({ ok: false, error: 'Already at full hit points.' });
  });

  it("temporary hit points don't stack: the higher amount wins", () => {
    const c = tidewick();
    expect(changeHp(c, 'temp', 6)).toEqual({ ok: true, message: 'Temporary hit points: 6.' });
    expect(changeHp(c, 'temp', 4)).toEqual({ ok: false, error: "Temporary hit points don't stack. You keep your 6." });
    expect(changeHp(c, 'temp', 9)).toEqual({ ok: true, message: 'Temporary hit points: 9.' });
    expect(c.hp.temp).toBe(9);
  });

  it('labels and colors the bar', () => {
    const c = tidewick();
    expect(hpView(c)).toMatchObject({ label: '22 / 26 HP', band: 'ok', aria: 'Hit points 22 of 26' });
    c.hp.temp = 3;
    c.hp.cur = 13;
    expect(hpView(c)).toMatchObject({ label: '13 / 26 HP +3 temp', band: 'mid', aria: 'Hit points 13 of 26, plus 3 temporary' });
    c.hp.cur = 6;
    expect(hpView(c).band).toBe('low');
  });

  it('gives the numbers separately, and says Down at 0 rather than relying on colour', () => {
    const c = tidewick();
    expect(hpView(c)).toMatchObject({ cur: 22, max: 26, temp: '', status: '' });
    c.hp.temp = 4;
    expect(hpView(c).temp).toBe('+4 temp');
    c.hp.temp = 0;
    c.hp.cur = 0;
    expect(hpView(c)).toMatchObject({ band: 'down', status: 'Down', percent: 0, aria: 'Hit points 0 of 26. Down' });
  });
});

describe('conditions', () => {
  it('adds and removes conditions, and the picker offers only new ones', () => {
    const c = tidewick();
    expect(conditionOptions(c)).toContain('Prone');
    expect(addCondition(c, 'Prone')).toEqual({ ok: true, message: 'Prone added.' });
    expect(conditionOptions(c)).not.toContain('Prone');
    expect(addCondition(c, 'Prone')).toEqual({ ok: false, error: 'Prone is already on.' });
    expect(addCondition(c, 'Sleepy')).toEqual({ ok: false, error: "Sleepy isn't a condition." });
    expect(removeCondition(c, 'Prone')).toEqual({ ok: true, message: 'Prone removed.' });
    expect(c.conditions).toEqual([]);
    expect(c.concentration).toBe('Bless');
  });

  it('includes Petrified (2024 list)', () => {
    expect(conditionOptions(tidewick())).toHaveLength(15);
    expect(conditionOptions(tidewick())).toContain('Petrified');
  });

  it.each(['Incapacitated', 'Paralyzed', 'Petrified', 'Stunned', 'Unconscious'])(
    '%s ends concentration and warns in coin menus',
    (name) => {
      const c = tidewick();
      expect(addCondition(c, name)).toEqual({ ok: true, message: `${name}: you can't concentrate, so Bless ends.` });
      expect(c.concentration).toBe('');
      expect(c.effects).toEqual([]);
      expect(coinMenu(c, PC, 'a').warning).toContain(name);
    },
  );

  it("a stopping condition with nothing to concentrate on just adds it", () => {
    const c = tidewick();
    c.concentration = '';
    c.effects = [];
    expect(addCondition(c, 'Stunned')).toEqual({ ok: true, message: 'Stunned added.' });
  });
});
