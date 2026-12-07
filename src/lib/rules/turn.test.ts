import { describe, expect, it } from 'vitest';
import { newId } from '../model/character';
import { PC } from '../model/types';
import { findActor } from './actors';
import { ability, pickle, tidewick } from './fixtures';
import { coinView } from './menu';
import { doneAttacking, endCombat, log, move, movementView, nextRound, spendCoin, toggleCoin } from './turn';
import { useAbility, useCompanionAction, useUniversal } from './use';

describe('coins', () => {
  it('spends a coin once per round and explains a second spend', () => {
    const c = tidewick();
    expect(spendCoin(c, PC, 'bonus')).toBeNull();
    expect(c.turn.b).toBe(true);
    expect(spendCoin(c, PC, 'bonus')).toBe(
      "Tidewick's bonus action is already spent this round. Tap its coin to free it.",
    );
  });

  it('uses no coin for "no action" and "longer than a turn" costs', () => {
    const c = tidewick();
    expect(spendCoin(c, PC, 'free')).toBeNull();
    expect(spendCoin(c, PC, 'long')).toBeNull();
    expect([c.turn.a, c.turn.b, c.turn.r]).toEqual([false, false, false]);
  });

  it('marks a coin spent without choosing, and frees it up', () => {
    const c = tidewick();
    expect(toggleCoin(c, PC, 'r')).toEqual({ ok: true, message: "Tidewick's reaction is marked spent." });
    expect(coinView(c, PC, 'r').state).toBe('spent');
    expect(toggleCoin(c, PC, 'r')).toEqual({ ok: true, message: "Tidewick's reaction is free again." });
    expect(coinView(c, PC, 'r').state).toBe('lit');
  });
});

describe('Extra Attack', () => {
  it('keeps the Action coin lit until every attack is made', () => {
    const c = tidewick();
    c.attacks = 2;
    const dagger = ability(c, 'Dagger');
    expect(useAbility(c, dagger.id).ok).toBe(true);
    expect(coinView(c, PC, 'a')).toMatchObject({ state: 'more', sub: '1 more attack' });
    expect(useAbility(c, dagger.id).ok).toBe(true);
    expect(coinView(c, PC, 'a')).toMatchObject({ state: 'spent', sub: 'Spent' });
    expect(useAbility(c, dagger.id)).toMatchObject({ ok: false });
  });

  it('refuses a non-attack action in the middle of an Attack action', () => {
    const c = tidewick();
    c.attacks = 3;
    useAbility(c, ability(c, 'Dagger').id);
    expect(c.turn.atk).toBe(2);
    expect(useUniversal(c, PC, 'Dodge').ok).toBe(false);
  });

  it('"Done attacking" ends the Attack action', () => {
    const c = tidewick();
    c.attacks = 2;
    useAbility(c, ability(c, 'Dagger').id);
    doneAttacking(c, PC);
    expect(coinView(c, PC, 'a').state).toBe('spent');
  });

  it('a single attack spends the coin outright', () => {
    const c = tidewick();
    useAbility(c, ability(c, 'Light crossbow').id);
    expect(coinView(c, PC, 'a').state).toBe('spent');
  });

  it('works for companions with Multiattack', () => {
    const c = tidewick();
    const p = pickle(c);
    p.attacks = 2;
    const bite = p.actions.find((x) => x.name === 'Bite')!;
    useCompanionAction(c, p.id, bite.id);
    expect(coinView(c, p.id, 'a')).toMatchObject({ state: 'more', sub: '1 more attack' });
    expect(c.turn.a).toBe(false);
  });
});

describe('granting actions back', () => {
  it('Action Surge gives back the action', () => {
    const c = tidewick();
    c.actions.push({
      id: newId(),
      name: 'Action Surge',
      cost: 'free',
      detail: '',
      resId: '',
      resCost: 1,
      attack: false,
      grants: 'a',
      desc: '',
    });
    useUniversal(c, PC, 'Dodge');
    expect(c.turn.a).toBe(true);
    expect(useAbility(c, ability(c, 'Action Surge').id).ok).toBe(true);
    expect(c.turn.a).toBe(false);
  });
});

describe('movement', () => {
  it('spends and takes back 5 ft, within 0 and speed', () => {
    const c = tidewick();
    const a = () => findActor(c, PC)!;
    expect(movementView(a())).toMatchObject({ left: 30, canSpend: true, canTakeBack: false, label: '30 ft of movement left' });
    move(c, PC, 5);
    expect(movementView(a()).left).toBe(25);
    move(c, PC, 100);
    expect(movementView(a())).toMatchObject({ left: 0, canSpend: false });
    move(c, PC, -100);
    expect(movementView(a())).toMatchObject({ left: 30, canTakeBack: false });
  });

  it('Dash doubles movement', () => {
    const c = tidewick();
    move(c, PC, 10);
    useUniversal(c, PC, 'Dash');
    const view = movementView(findActor(c, PC)!);
    expect(view.left).toBe(50);
    expect(view.percent).toBe(100);
    move(c, PC, -100);
    expect(movementView(findActor(c, PC)!).left).toBe(60);
  });
});

describe('rounds', () => {
  it('starts combat without ticking effects', () => {
    const c = tidewick();
    expect(nextRound(c)).toEqual({ ok: true, message: 'Combat started. Round 1.' });
    expect(c.round).toBe(1);
    expect(c.effects[0]?.rounds).toBe(8);
  });

  it('resets every actor and ticks effects', () => {
    const c = tidewick();
    nextRound(c);
    const p = pickle(c);
    spendCoin(c, PC, 'action');
    spendCoin(c, p.id, 'action');
    move(c, p.id, 15);
    const r = nextRound(c);
    expect(r).toEqual({ ok: true, message: 'Round 2. Actions, bonus actions, reactions and movement are back.' });
    expect(c.turn.a).toBe(false);
    expect(p.turn).toMatchObject({ a: false, moved: 0 });
    expect(c.effects[0]?.rounds).toBe(7);
  });

  it('removes expired effects, names them in the log and ends concentration', () => {
    const c = tidewick();
    c.round = 3;
    c.effects[0]!.rounds = 1;
    c.effects.push({ id: newId(), name: 'Light', conc: false, rounds: null });
    nextRound(c);
    expect(c.effects.map((e) => e.name)).toEqual(['Light']);
    expect(c.concentration).toBe('');
    expect(c.roundLog).toEqual(['Ended: Bless']);
  });

  it('ends combat', () => {
    const c = tidewick();
    nextRound(c);
    spendCoin(c, PC, 'reaction');
    log(c, 'Shield');
    expect(endCombat(c)).toEqual({ ok: true, message: 'Combat ended.' });
    expect(c.round).toBe(0);
    expect(c.roundLog).toEqual([]);
    expect(c.turn.r).toBe(false);
  });

  it('keeps the round log short', () => {
    const c = tidewick();
    for (let i = 0; i < 20; i++) log(c, `x${i}`);
    expect(c.roundLog).toHaveLength(12);
    expect(c.roundLog[11]).toBe('x19');
  });
});
