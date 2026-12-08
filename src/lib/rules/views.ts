/* View models for the character header and the Actions and Spellbook tabs. Components only display these. */
import type { Ability, Character, Cost, Spell } from '../model/types';
import { COST_LABEL, anyoneCan, ordinal, signed } from './constants';
import { abilityMod, slotsLeft, spellStats } from './spells';

/* ---------- header ---------- */

export interface StatView {
  value: string;
  label: string;
  /** Unabbreviated label, for a tooltip and screen readers. */
  full: string;
}

/** Related stats shown together: combat, then proficiency and spellcasting (one group of four for a non-caster). */
export interface StatGroup {
  /** For screen readers: "Combat", "Proficiency and spellcasting". */
  label: string;
  stats: StatView[];
}

export interface HeaderView {
  /** "Human · Divine Soul Sorcerer · level 4 · Sailor" */
  subtitle: string;
  groups: StatGroup[];
}

export function headerView(c: Character): HeaderView {
  const combat: StatView[] = [
    { value: String(c.ac), label: 'Armor', full: 'Armor class' },
    { value: signed(abilityMod(c.abilities.dex) + c.initBonus), label: 'Initiative', full: 'Initiative' },
    { value: String(c.speed), label: 'Speed', full: 'Speed in feet' },
  ];
  const prof: StatView = { value: signed(c.prof), label: 'Prof.', full: 'Proficiency bonus' };
  const st = spellStats(c);
  const subtitle = [c.species, c.className, `level ${c.level}`, c.background].filter(Boolean).join(' · ');
  // Without spellcasting, proficiency joins the combat stats rather than sitting alone.
  if (!st) return { subtitle, groups: [{ label: 'Combat and proficiency', stats: [...combat, prof] }] };
  return {
    subtitle,
    groups: [
      { label: 'Combat', stats: combat },
      {
        label: 'Proficiency and spellcasting',
        stats: [
          prof,
          { value: String(st.dc), label: 'Spell DC', full: 'Spell save DC' },
          { value: signed(st.attack), label: 'Spell atk', full: 'Spell attack bonus' },
        ],
      },
    ],
  };
}

/* ---------- Actions tab ---------- */

export interface AbilityRow {
  id: string;
  name: string;
  detail: string;
  desc: string;
  /** "Sorcery points 3/4", or '' with no linked resource. */
  resource: string;
  fav: boolean;
}

export function abilityRow(c: Character, x: Ability): AbilityRow {
  const r = c.resources.find((res) => res.id === x.resId);
  return {
    id: x.id,
    name: x.name,
    detail: x.detail,
    desc: x.desc,
    resource: r ? `${r.name} ${r.max - r.used}/${r.max}` : '',
    fav: x.fav,
  };
}

export interface AbilityGroup {
  cost: Cost;
  title: string;
  rows: AbilityRow[];
  /** Said when the group has none of the character's own: "No reactions of your own yet." */
  empty: string;
  /** Things anyone can do sit under their group as buttons: Dash, Dodge, ... and Opportunity attack. */
  universal: { name: string; help: string }[];
}

const GROUP_ORDER: Cost[] = ['action', 'bonus', 'reaction', 'free', 'long'];
const GROUP_TITLE: Record<Cost, string> = {
  action: 'Actions',
  bonus: 'Bonus actions',
  reaction: 'Reactions',
  free: 'No action needed',
  long: 'Longer than a turn',
};

/** Abilities grouped by cost. Actions and Reactions always show (anyone can do something with them). */
export function abilityGroups(c: Character): AbilityGroup[] {
  return GROUP_ORDER.flatMap((cost) => {
    const list = c.actions.filter((x) => x.cost === cost);
    const anyone = cost === 'action' || cost === 'reaction';
    if (!list.length && !anyone) return [];
    const rows = list.map((x) => abilityRow(c, x));
    const empty = `No ${GROUP_TITLE[cost].toLowerCase()} of your own yet.`;
    return [{ cost, title: GROUP_TITLE[cost], rows, empty, universal: anyone ? anyoneCan(cost, list) : [] }];
  });
}

/* ---------- Spellbook tab ---------- */

export interface SpellRow {
  id: string;
  name: string;
  costLabel: string;
  conc: boolean;
  ritual: boolean;
  /** "120 ft · 1 minute" */
  meta: string;
  detail: string;
  desc: string;
  prepared: boolean;
  /** "Cantrip", or "1st level · 2 slots left", for lists that aren't grouped by level (Favorites). */
  level: string;
  fav: boolean;
}

export function spellRow(c: Character, s: Spell): SpellRow {
  return {
    id: s.id,
    name: s.name,
    costLabel: COST_LABEL[s.cost],
    conc: s.conc,
    ritual: s.ritual,
    meta: [s.range, s.duration].filter(Boolean).join(' · '),
    detail: s.detail,
    desc: s.desc,
    prepared: s.prepared,
    level: s.level ? `${ordinal(s.level)} level · ${slotsLeft(c, s.level)} slot${slotsLeft(c, s.level) === 1 ? '' : 's'} left` : 'Cantrip',
    fav: s.fav,
  };
}

export interface SpellGroup {
  level: number;
  /** "Cantrips", or "1st level · 3 of 4 slots left". */
  title: string;
  rows: SpellRow[];
}

export interface SpellbookView {
  /** "Spell save DC 14 · attack +6", or "Spells" with no casting ability. */
  heading: string;
  groups: SpellGroup[];
}

export function spellbookView(c: Character): SpellbookView {
  const st = spellStats(c);
  const groups: SpellGroup[] = [];
  for (let level = 0; level <= 9; level++) {
    const list = c.spells.filter((s) => s.level === level);
    if (!list.length) continue;
    groups.push({
      level,
      title: level ? `${ordinal(level)} level · ${slotsLeft(c, level)} of ${c.slots[level - 1] ?? 0} slots left` : 'Cantrips',
      rows: list.map((s) => spellRow(c, s)),
    });
  }
  return { heading: st ? `Spell save DC ${st.dc} · attack ${signed(st.attack)}` : 'Spells', groups };
}

/* ---------- combat tracker size ---------- */

/** A player's own choice for the combat tracker: opened or closed by hand, or none (automatic). */
export type TrackerChoice = 'open' | 'closed' | null;

export interface TrackerMode {
  /** The tracker in the page shows the one-line compact bar rather than the full card. */
  compact: boolean;
  /** The tracker in the page sticks to the top of the screen while scrolling. */
  sticky: boolean;
  /** A separate compact bar is pinned to the top (the full tracker stays in the page, scrolled away). */
  pinned: boolean;
}

/**
 * How the combat tracker shows. Automatic: full at the top of the page, and once scrolled past, a
 * compact bar pinned to the top (the full card stays where it was, so nothing on the page moves).
 * Opened by hand: full and sticky. Closed by hand: compact and sticky everywhere. A companion's turn
 * is always full, since the companion's card docks beneath it.
 */
export function trackerMode(scrolledPast: boolean, choice: TrackerChoice, companionTurn: boolean): TrackerMode {
  if (companionTurn || choice === 'open') return { compact: false, sticky: true, pinned: false };
  if (choice === 'closed') return { compact: true, sticky: true, pinned: false };
  return scrolledPast ? { compact: false, sticky: false, pinned: true } : { compact: false, sticky: true, pinned: false };
}

/** Tapping the round title: a compact tracker opens, a full one closes. */
export const trackerToggle = (m: TrackerMode): TrackerChoice => (m.compact || m.pinned ? 'open' : 'closed');

/** Opening the tracker by hand lasts until the page is back at the top; closing it lasts until opened. */
export const trackerChoiceAt = (scrolledPast: boolean, choice: TrackerChoice): TrackerChoice =>
  !scrolledPast && choice === 'open' ? null : choice;
