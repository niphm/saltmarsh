/* View models for the character header and the Actions and Spellbook tabs. Components only display these. */
import type { Character, Cost } from '../model/types';
import { COST_LABEL, UNIVERSAL_ACTIONS, UNIVERSAL_REACTIONS, ordinal, signed } from './constants';
import { abilityMod, slotsLeft, spellStats } from './spells';

/* ---------- header ---------- */

export interface StatView {
  value: string;
  label: string;
  /** Unabbreviated label, for a tooltip and screen readers. */
  full: string;
}

export interface HeaderView {
  /** "Human · Divine Soul Sorcerer · level 4 · Sailor" */
  subtitle: string;
  stats: StatView[];
}

export function headerView(c: Character): HeaderView {
  const stats: StatView[] = [
    { value: String(c.ac), label: 'Armor', full: 'Armor class' },
    { value: signed(abilityMod(c.abilities.dex) + c.initBonus), label: 'Initiative', full: 'Initiative' },
    { value: String(c.speed), label: 'Speed', full: 'Speed in feet' },
    { value: signed(c.prof), label: 'Prof.', full: 'Proficiency bonus' },
  ];
  const st = spellStats(c);
  if (st) {
    stats.push(
      { value: String(st.dc), label: 'Spell DC', full: 'Spell save DC' },
      { value: signed(st.attack), label: 'Spell atk', full: 'Spell attack bonus' },
    );
  }
  return {
    subtitle: [c.species, c.className, `level ${c.level}`, c.background].filter(Boolean).join(' · '),
    stats,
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
}

export interface AbilityGroup {
  cost: Cost;
  title: string;
  rows: AbilityRow[];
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

const ANYONE: Partial<Record<Cost, { name: string; help: string }[]>> = {
  action: UNIVERSAL_ACTIONS,
  reaction: UNIVERSAL_REACTIONS,
};

/** Abilities grouped by cost. Actions and Reactions always show (anyone can do something with them). */
export function abilityGroups(c: Character): AbilityGroup[] {
  return GROUP_ORDER.flatMap((cost) => {
    const list = c.actions.filter((x) => x.cost === cost);
    if (!list.length && !ANYONE[cost]) return [];
    const rows = list.map((x) => {
      const r = c.resources.find((res) => res.id === x.resId);
      return { id: x.id, name: x.name, detail: x.detail, desc: x.desc, resource: r ? `${r.name} ${r.max - r.used}/${r.max}` : '' };
    });
    return [{ cost, title: GROUP_TITLE[cost], rows, universal: ANYONE[cost] ?? [] }];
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
      rows: list.map((s) => ({
        id: s.id,
        name: s.name,
        costLabel: COST_LABEL[s.cost],
        conc: s.conc,
        ritual: s.ritual,
        meta: [s.range, s.duration].filter(Boolean).join(' · '),
        detail: s.detail,
        desc: s.desc,
        prepared: s.prepared,
      })),
    });
  }
  return { heading: st ? `Spell save DC ${st.dc} · attack ${signed(st.attack)}` : 'Spells', groups };
}
