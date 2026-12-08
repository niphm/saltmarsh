import { PC, type Character, type CoinKey, type Cost } from '../model/types';
import { resolveActor } from './actors';
import {
  COIN_COST,
  COIN_LETTER,
  COST_LABEL,
  NO_ACTION_CONDITIONS,
  anyoneCan,
  ordinal,
} from './constants';
import { slotsLeftFor } from './spells';

/** What tapping a menu option does. The app maps each to a rules function. */
export type MenuCommand =
  | { type: 'ability'; id: string }
  | { type: 'companionAction'; companionId: string; actionId: string }
  | { type: 'cast'; spellId: string }
  | { type: 'item'; id: string }
  | { type: 'universal'; actorId: string; name: string };

export interface MenuOption {
  key: string;
  name: string;
  /** The roll or effect line, or the reason it's unavailable. */
  detail: string;
  /** Small tag after the name: slot level and count, resource left, item count. */
  note: string;
  /** Why it can't be picked right now ('' when it can). Unavailable options stay listed, dimmed. */
  unavailable: string;
  button: 'Cast' | 'Use';
  command: MenuCommand;
}

export interface MenuGroup {
  key: 'attack' | 'spell' | 'ability' | 'item' | 'universal';
  title: string;
  options: MenuOption[];
  summary: string;
  /** Open by default: the only group, or Attack in the middle of an Attack action. */
  open: boolean;
}

export interface CoinMenu {
  title: string;
  /** Shown in warning color, e.g. when the character is Stunned. */
  warning: string;
  head: string;
  groups: MenuGroup[];
  /** Shown when there are no groups and the coin isn't spent. */
  empty: string;
  /** The button at the bottom left; none out of combat, where there's nothing to mark spent. */
  footer: { label: string; action: 'toggle' | 'doneAttacking' } | null;
}

export interface CoinView {
  key: CoinKey;
  letter: string;
  label: string;
  /** lit = available; more = Action coin mid-Attack with attacks left; spent; none = nothing to do with it. */
  state: 'lit' | 'more' | 'spent' | 'none';
  sub: string;
  /** The short caption under the coin on a phone: "Action", "Bonus", "Reaction", "Spent", or "1 more" (attacks). */
  caption: string;
}

const matches = (cost: Cost, x: { cost: Cost }) => x.cost === cost;

/** Whether an actor has anything at all that uses this coin. Anyone can make an Opportunity Attack. */
export function hasOptions(c: Character, actorId: string, k: CoinKey): boolean {
  if (k === 'r') return true;
  const cost = COIN_COST[k];
  const a = resolveActor(c, actorId);
  if (a.companion) return a.companion.actions.some((x) => matches(cost, x));
  return (
    c.actions.some((x) => matches(cost, x)) ||
    c.spells.some((s) => matches(cost, s) && s.prepared) ||
    c.items.some((x) => x.consumable && matches(cost, x))
  );
}

/** A Bonus action coin with no options is disabled. The Action and Reaction coins never are. */
export function coinView(c: Character, actorId: string, k: CoinKey): CoinView {
  const a = resolveActor(c, actorId);
  const label = COST_LABEL[COIN_COST[k]];
  const base = { key: k, letter: COIN_LETTER[k], label, caption: label.split(' ')[0] ?? label };
  if (k !== 'a' && !hasOptions(c, a.id, k)) return { ...base, state: 'none', sub: 'None available' };
  if (k === 'a' && a.turn.a && a.turn.atk > 0)
    return { ...base, state: 'more', sub: `${a.turn.atk} more attack${a.turn.atk > 1 ? 's' : ''}`, caption: `${a.turn.atk} more` };
  if (a.turn[k]) return { ...base, state: 'spent', sub: 'Spent', caption: 'Spent' };
  return { ...base, state: 'lit', sub: 'See options' };
}

/** Everything an actor can do with a coin right now. Exists because players freeze on their turn. */
export function coinMenu(c: Character, actorId: string, k: CoinKey): CoinMenu {
  const a = resolveActor(c, actorId);
  const cost = COIN_COST[k];
  const t = a.turn;
  const more = k === 'a' && t.a && t.atk > 0;
  const spent = t[k] && !more;
  const per = a.attacks;
  const busy = more ? 'Your action is committed to attacking this turn.' : '';

  const attack: MenuOption[] = [];
  const ability: MenuOption[] = [];
  const spell: MenuOption[] = [];
  const item: MenuOption[] = [];
  let universal: MenuOption[] = [];

  if (a.companion) {
    const p = a.companion;
    for (const x of p.actions) {
      if (!matches(cost, x)) continue;
      (x.attack ? attack : ability).push({
        key: x.id,
        name: x.name,
        detail: x.detail,
        note: '',
        unavailable: !x.attack && busy ? busy : '',
        button: 'Use',
        command: { type: 'companionAction', companionId: p.id, actionId: x.id },
      });
    }
  } else {
    for (const x of c.actions) {
      if (!matches(cost, x)) continue;
      const r = c.resources.find((res) => res.id === x.resId);
      const n = Math.max(1, x.resCost);
      const unavailable = r && r.max - r.used < n ? `Not enough ${r.name} left.` : !x.attack && busy ? busy : '';
      (x.attack ? attack : ability).push({
        key: x.id,
        name: x.name,
        detail: x.detail,
        note: r ? `${r.name} ${r.max - r.used}/${r.max}` : '',
        unavailable,
        button: 'Use',
        command: { type: 'ability', id: x.id },
      });
    }
    for (const s of c.spells) {
      if (!matches(cost, s) || !s.prepared) continue;
      const left = s.level ? slotsLeftFor(c, s) : 0;
      const noSlots = s.level > 0 && left === 0 && !s.ritual ? 'No spell slots left for this.' : '';
      spell.push({
        key: s.id,
        name: s.name,
        detail: s.detail || [s.range, s.duration].filter(Boolean).join(' · '),
        note: s.level
          ? `${ordinal(s.level)} level · ${left} slot${left === 1 ? '' : 's'}${s.conc ? ' · conc.' : ''}`
          : 'Cantrip',
        unavailable: busy || noSlots,
        button: 'Cast',
        command: { type: 'cast', spellId: s.id },
      });
    }
    for (const x of c.items) {
      if (!x.consumable || !matches(cost, x)) continue;
      item.push({
        key: x.id,
        name: x.name,
        detail: x.desc,
        note: `×${x.qty}`,
        unavailable: busy || (x.qty < 1 ? 'None left.' : ''),
        button: 'Use',
        command: { type: 'item', id: x.id },
      });
    }
  }
  if (k === 'a' || k === 'r') {
    const own = a.companion ? a.companion.actions : c.actions;
    universal = anyoneCan(k === 'a' ? 'action' : 'reaction', own.filter((x) => x.cost === cost)).map((u) => ({
      key: u.name,
      name: u.name,
      detail: u.help,
      note: '',
      unavailable: busy,
      button: 'Use' as const,
      command: { type: 'universal' as const, actorId: a.id, name: u.name },
    }));
  }

  const nonEmpty = [attack, spell, ability, item, universal].filter((g) => g.length).length;
  const group = (key: MenuGroup['key'], title: string, options: MenuOption[]): MenuGroup[] => {
    if (!options.length) return [];
    const av = options.filter((o) => !o.unavailable).length;
    return [
      {
        key,
        title,
        options,
        summary: av ? `${av} available` : 'none available',
        open: (more && key === 'attack') || nonEmpty === 1,
      },
    ];
  };

  const extra =
    k === 'a' && t.extra > 0 ? ` Then you have ${t.extra === 1 ? 'an extra action' : `${t.extra} extra actions`}.` : '';
  const head =
    (spent
      ? 'Spent this round. Free it up if that was a mistake, or if something gave it back.'
      : c.round === 0
        ? "Out of combat, so using something here doesn't spend the coin."
        : more
          ? `Attack action in progress: ${t.atk} of ${per} attack${per > 1 ? 's' : ''} still to make.`
          : k === 'a' && per > 1
            ? `Pick one thing. The Attack action gives you ${per} attacks; the coin stays lit until you have made them all.`
            : k === 'r'
              ? "One reaction per round, usually on someone else's turn."
              : 'Pick one thing.') + extra;

  const stopped = a.id === PC ? c.conditions.find((n) => NO_ACTION_CONDITIONS.includes(n)) : undefined;

  return {
    title: `${a.name}: ${COST_LABEL[cost]}`,
    warning: stopped ? `You are ${stopped}: you can't take actions, bonus actions or reactions right now.` : '',
    head,
    groups: spent
      ? []
      : [
          ...group('attack', per > 1 ? `Attack · ${per} per action` : 'Attack', attack),
          ...group('spell', 'Cast a spell', spell),
          ...group('ability', 'Abilities', ability),
          ...group('item', 'Use an item', item),
          ...group('universal', 'Anyone can', universal),
        ],
    empty:
      !spent && nonEmpty === 0
        ? 'Nothing is set up for this yet. Add abilities, spells or consumables and choose what they cost to use.'
        : '',
    footer: spent
      ? { label: 'Free it up', action: 'toggle' }
      : more
        ? { label: 'Done attacking', action: 'doneAttacking' }
        : c.round === 0
          ? null
          : { label: 'Mark spent without choosing', action: 'toggle' },
  };
}
