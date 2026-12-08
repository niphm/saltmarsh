/*
 * Edit mode's Add and Edit forms. Each form is data (its fields and starting values); saving and deleting
 * are rules functions like any other, so they get the same one-level Undo.
 */
import { ABILITY_KEYS, HIT_DICE, newId, newTurn } from '../model/character';
import type { AbilityKey, BodySpot, Character, CoinKey, Cost, ResetOn } from '../model/types';
import { ABILITY_NAMES, COST_LABEL, ordinal, profForLevel } from './constants';
import { BODY_SPOTS, spotLabel, wear } from './items';
import { deleteJournal, journalForm, saveJournal } from './journal';
import { fail, ok, type Result } from './result';

export type FieldType = 'text' | 'number' | 'select' | 'check' | 'textarea' | 'date';

export interface FormField {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** Takes the full width of the two-column form. */
  wide?: boolean;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
}

/** What a form holds while it is open. Number boxes hold null when empty. */
export type FormValue = string | number | boolean | null;
export type FormValues = Record<string, FormValue>;

/** What a form edits. No id means Add. */
export type EditTarget =
  | { kind: 'character' }
  | { kind: 'slots' }
  | { kind: 'ability'; id?: string }
  | { kind: 'spell'; id?: string }
  | { kind: 'item'; id?: string; consumable?: boolean }
  | { kind: 'resource'; id?: string }
  | { kind: 'feature'; id?: string }
  | { kind: 'companion'; id?: string }
  | { kind: 'companionAction'; companionId: string; id?: string }
  | { kind: 'journal'; id?: string }
  /** A group inventory item: shared data, saved by the party store, not by saveEdit. */
  | { kind: 'groupItem'; id?: string; consumable?: boolean };

export interface EditForm {
  title: string;
  message: string;
  fields: FormField[];
  values: FormValues;
  /** Editing something that exists: the form offers Delete. */
  canDelete: boolean;
}

/* ---------- reading what the form sends back ---------- */

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const flag = (v: unknown): boolean => v === true;
function whole(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  const x = Number.isFinite(n) ? Math.trunc(n) : fallback;
  return Math.min(max, Math.max(min, x));
}
const oneOf = <T extends string>(v: unknown, opts: readonly T[], fallback: T): T =>
  opts.includes(v as T) ? (v as T) : fallback;

const COSTS = Object.keys(COST_LABEL) as Cost[];
const COST_OPTIONS = COSTS.map((k) => ({ value: k, label: COST_LABEL[k] }));
const RESET_OPTIONS: { value: ResetOn; label: string }[] = [
  { value: 'short', label: 'Short or long rest' },
  { value: 'long', label: 'Long rest' },
  { value: 'none', label: 'Never (manual)' },
];
const HIT_DIE_OPTIONS = HIT_DICE.map((d) => ({ value: String(d), label: `d${d}` }));
const GRANT_OPTIONS: { value: CoinKey | ''; label: string }[] = [
  { value: '', label: 'Nothing' },
  { value: 'a', label: 'Your action (Action Surge)' },
  { value: 'b', label: 'Your bonus action' },
  { value: 'r', label: 'Your reaction' },
];
const SPELL_ABILITIES: { value: AbilityKey | ''; label: string }[] = [
  { value: '', label: 'None' },
  { value: 'int', label: ABILITY_NAMES.int },
  { value: 'wis', label: ABILITY_NAMES.wis },
  { value: 'cha', label: ABILITY_NAMES.cha },
];
/** Not equipped, the body spots from head to feet, then equipped with no body spot. */
const ITEM_SPOTS: BodySpot[] = ['', ...[...BODY_SPOTS].sort((a, b) => a.y - b.y).map((s) => s.key), 'other'];
const ITEM_SPOT_OPTIONS = ITEM_SPOTS.map((k) => ({
  value: k,
  label: k === '' ? 'Not equipped' : k === 'other' ? 'Equipped, no body spot' : spotLabel(k),
}));

/** Limits for number boxes. The form shows them and saving keeps to them. */
const LIMIT = {
  level: [1, 20],
  prof: [0, 10],
  hpMax: [1, 999],
  ac: [0, 40],
  speed: [0, 300],
  initBonus: [-10, 20],
  attacks: [1, 8],
  ability: [1, 30],
  spellLevel: [0, 9],
  qty: [0, 9999],
  resCost: [1, 99],
  resMax: [0, 99],
  regain: [0, 99],
  slots: [0, 9],
} as const satisfies Record<string, readonly [number, number]>;
type LimitKey = keyof typeof LIMIT;

const num = (key: string, label: string, limit: LimitKey, wide = false): FormField => ({
  key,
  label,
  type: 'number',
  min: LIMIT[limit][0],
  max: LIMIT[limit][1],
  ...(wide ? { wide } : {}),
});
const read = (v: unknown, fallback: number, limit: LimitKey): number => whole(v, fallback, LIMIT[limit][0], LIMIT[limit][1]);

const NAME: FormField = { key: 'name', label: 'Name', type: 'text', required: true };
const DESC: FormField = { key: 'desc', label: 'Description', type: 'textarea' };

const NEEDS_NAME = 'Give it a name.';

/* ---------- the forms ---------- */

/** The form for a target, or null when what it edits is gone. */
export function editForm(c: Character, t: EditTarget): EditForm | null {
  switch (t.kind) {
    case 'character':
      return {
        title: 'Character details',
        message: '',
        canDelete: false,
        fields: [
          NAME,
          { key: 'className', label: 'Class and subclass', type: 'text' },
          { key: 'species', label: 'Species', type: 'text' },
          { key: 'background', label: 'Background', type: 'text' },
          num('level', 'Level', 'level'),
          num('prof', 'Proficiency bonus', 'prof'),
          num('hpMax', 'Max hit points', 'hpMax'),
          { key: 'hitDie', label: 'Hit die (one per level)', type: 'select', options: HIT_DIE_OPTIONS },
          num('ac', 'Armor class', 'ac'),
          num('speed', 'Speed (ft)', 'speed'),
          num('initBonus', 'Extra initiative bonus', 'initBonus'),
          num('attacks', 'Attacks per Attack action (2 with Extra Attack)', 'attacks', true),
          ...ABILITY_KEYS.map((k) => num(k, ABILITY_NAMES[k], 'ability')),
          { key: 'spellAbility', label: 'Spellcasting ability', type: 'select', options: SPELL_ABILITIES },
        ],
        values: {
          name: c.name,
          className: c.className,
          species: c.species,
          background: c.background,
          level: c.level,
          prof: c.prof,
          hpMax: c.hp.max,
          hitDie: String(c.hitDice.die),
          ac: c.ac,
          speed: c.speed,
          initBonus: c.initBonus,
          attacks: c.attacks,
          ...c.abilities,
          spellAbility: c.spellAbility,
        },
      };

    case 'slots':
      return {
        title: 'Spell slots',
        message: 'How many slots you have at each level after a long rest.',
        canDelete: false,
        fields: c.slots.map((_, i) => num(`s${i}`, `${ordinal(i + 1)} level`, 'slots')),
        values: Object.fromEntries(c.slots.map((n, i) => [`s${i}`, n])),
      };

    case 'ability': {
      const x = t.id ? c.actions.find((a) => a.id === t.id) : undefined;
      if (t.id && !x) return null;
      return {
        title: x ? 'Edit ability' : 'Add ability',
        message: '',
        canDelete: !!x,
        fields: [
          NAME,
          { key: 'cost', label: 'Uses your', type: 'select', options: COST_OPTIONS },
          { key: 'detail', label: 'Roll or effect, e.g. +5 to hit, 1d8+3', type: 'text', wide: true },
          {
            key: 'resId',
            label: 'Spends a resource',
            type: 'select',
            options: [{ value: '', label: 'None' }, ...c.resources.map((r) => ({ value: r.id, label: r.name }))],
          },
          num('resCost', 'How many it spends', 'resCost'),
          { key: 'attack', label: 'This is an attack (counts toward attacks per action)', type: 'check', wide: true },
          { key: 'grants', label: 'Using it gives you back', type: 'select', options: GRANT_OPTIONS },
          DESC,
        ],
        values: x
          ? { name: x.name, cost: x.cost, detail: x.detail, resId: x.resId, resCost: x.resCost, attack: x.attack, grants: x.grants, desc: x.desc }
          : { name: '', cost: 'action', detail: '', resId: '', resCost: 1, attack: false, grants: '', desc: '' },
      };
    }

    case 'spell': {
      const s = t.id ? c.spells.find((x) => x.id === t.id) : undefined;
      if (t.id && !s) return null;
      return {
        title: s ? 'Edit spell' : 'Add spell',
        message: '',
        canDelete: !!s,
        fields: [
          NAME,
          num('level', 'Level (0 for a cantrip)', 'spellLevel'),
          { key: 'cost', label: 'Casting time', type: 'select', options: COST_OPTIONS },
          { key: 'range', label: 'Range', type: 'text' },
          { key: 'duration', label: 'Duration', type: 'text' },
          { key: 'detail', label: 'Roll or effect', type: 'text' },
          { key: 'conc', label: 'Needs concentration', type: 'check' },
          { key: 'ritual', label: 'Can be cast as a ritual', type: 'check' },
          { key: 'prepared', label: 'Prepared or known', type: 'check' },
          DESC,
        ],
        values: s
          ? {
              name: s.name,
              level: s.level,
              cost: s.cost,
              range: s.range,
              duration: s.duration,
              detail: s.detail,
              conc: s.conc,
              ritual: s.ritual,
              prepared: s.prepared,
              desc: s.desc,
            }
          : { name: '', level: 1, cost: 'action', range: '', duration: '', detail: '', conc: false, ritual: false, prepared: true, desc: '' },
      };
    }

    case 'item': {
      const x = t.id ? c.items.find((i) => i.id === t.id) : undefined;
      if (t.id && !x) return null;
      const consumable = x ? x.consumable : !!t.consumable;
      return {
        title: x ? 'Edit item' : consumable ? 'Add consumable' : 'Add item',
        message: '',
        canDelete: !!x,
        fields: [
          NAME,
          num('qty', 'Quantity', 'qty'),
          { key: 'consumable', label: 'Consumable (gets a Use button)', type: 'check', wide: true },
          { key: 'cost', label: 'Using it takes', type: 'select', options: COST_OPTIONS },
          { key: 'quick', label: 'Consumable: show it on the Actions tab', type: 'check', wide: true },
          { key: 'slot', label: 'Worn or held on', type: 'select', options: ITEM_SPOT_OPTIONS },
          DESC,
        ],
        values: x
          ? { name: x.name, qty: x.qty, consumable: x.consumable, cost: x.cost, quick: x.quick, slot: x.slot, desc: x.desc }
          : { name: '', qty: 1, consumable, cost: consumable ? 'bonus' : 'action', quick: true, slot: '', desc: '' },
      };
    }

    case 'resource': {
      const r = t.id ? c.resources.find((x) => x.id === t.id) : undefined;
      if (t.id && !r) return null;
      const others = c.resources.filter((x) => x.id !== r?.id);
      return {
        title: r ? 'Edit resource' : 'Add resource',
        message: '',
        canDelete: !!r,
        fields: [
          NAME,
          num('max', 'Maximum', 'resMax'),
          { key: 'reset', label: 'Comes back on', type: 'select', options: RESET_OPTIONS },
          num('shortRegain', 'Uses back on a short rest (long-rest resources, e.g. Rage 1)', 'regain', true),
          {
            key: 'refillId',
            label: 'Short rest option: each use refills (e.g. Sorcerous Restoration)',
            type: 'select',
            wide: true,
            options: [{ value: '', label: 'Nothing' }, ...others.map((x) => ({ value: x.id, label: x.name }))],
          },
          num('refillAmount', 'Uses it refills', 'regain'),
          DESC,
        ],
        values: r
          ? { name: r.name, max: r.max, reset: r.reset, shortRegain: r.shortRegain, refillId: r.refillId, refillAmount: r.refillAmount, desc: r.desc }
          : { name: '', max: 1, reset: 'long', shortRegain: 0, refillId: '', refillAmount: 0, desc: '' },
      };
    }

    case 'feature': {
      const f = t.id ? c.features.find((x) => x.id === t.id) : undefined;
      if (t.id && !f) return null;
      return {
        title: f ? 'Edit feature' : 'Add feature',
        message: '',
        canDelete: !!f,
        fields: [NAME, DESC],
        values: f ? { name: f.name, desc: f.desc } : { name: '', desc: '' },
      };
    }

    case 'companion': {
      const p = t.id ? c.companions.find((x) => x.id === t.id) : undefined;
      if (t.id && !p) return null;
      return {
        title: p ? 'Edit companion' : 'Add companion',
        message: '',
        canDelete: !!p,
        fields: [
          NAME,
          { key: 'kind', label: 'Kind, e.g. Owl familiar', type: 'text' },
          num('hpMax', 'Max hit points', 'hpMax'),
          num('ac', 'Armor class', 'ac'),
          num('speed', 'Speed (ft)', 'speed'),
          num('attacks', 'Attacks per action (Multiattack)', 'attacks'),
          { key: 'desc', label: 'Senses, traits and notes', type: 'textarea' },
        ],
        values: p
          ? { name: p.name, kind: p.kind, hpMax: p.hp.max, ac: p.ac, speed: p.speed, attacks: p.attacks, desc: p.desc }
          : { name: '', kind: '', hpMax: 5, ac: 12, speed: 30, attacks: 1, desc: '' },
      };
    }

    // Group items aren't part of a character; groupItemForm() makes their form.
    case 'groupItem':
      return null;

    case 'journal':
      return journalForm(c, t.id);

    case 'companionAction': {
      const p = c.companions.find((x) => x.id === t.companionId);
      if (!p) return null;
      const x = t.id ? p.actions.find((a) => a.id === t.id) : undefined;
      if (t.id && !x) return null;
      return {
        title: x ? `Edit ${p.name}'s action` : `Add an action for ${p.name}`,
        message: '',
        canDelete: !!x,
        fields: [
          NAME,
          { key: 'cost', label: 'Uses its', type: 'select', options: COST_OPTIONS },
          { key: 'attack', label: 'This is an attack', type: 'check' },
          { key: 'detail', label: 'Roll or effect', type: 'text', wide: true },
          DESC,
        ],
        values: x
          ? { name: x.name, cost: x.cost, attack: x.attack, detail: x.detail, desc: x.desc }
          : { name: '', cost: 'action', attack: false, detail: '', desc: '' },
      };
    }
  }
}

/* ---------- saving ---------- */

/** Hit points after a new maximum: at full stays full, otherwise kept (and never above the new maximum). */
const nextHp = (cur: number, oldMax: number, max: number): number => (cur >= oldMax ? max : Math.min(cur, max));

/** Save a form. Adds when the target has no id. */
export function saveEdit(c: Character, t: EditTarget, v: FormValues): Result {
  switch (t.kind) {
    case 'character': {
      const name = text(v.name);
      if (!name) return fail('Give your character a name.');
      c.name = name;
      c.className = text(v.className);
      c.species = text(v.species);
      c.background = text(v.background);
      const level = read(v.level, c.level, 'level');
      const prof = read(v.prof, c.prof, 'prof');
      // A new level brings its proficiency bonus, unless the player changed the bonus themselves.
      c.prof = level !== c.level && prof === c.prof ? profForLevel(level) : prof;
      c.level = level;
      const max = read(v.hpMax, c.hp.max, 'hpMax');
      c.hp.cur = nextHp(c.hp.cur, c.hp.max, max);
      c.hp.max = max;
      c.hitDice.die = HIT_DICE.find((d) => String(d) === String(v.hitDie)) ?? c.hitDice.die;
      c.hitDice.used = Math.min(c.hitDice.used, c.level);
      c.ac = read(v.ac, c.ac, 'ac');
      c.speed = read(v.speed, c.speed, 'speed');
      c.initBonus = read(v.initBonus, c.initBonus, 'initBonus');
      c.attacks = read(v.attacks, c.attacks, 'attacks');
      for (const k of ABILITY_KEYS) c.abilities[k] = read(v[k], c.abilities[k], 'ability');
      c.spellAbility = oneOf(v.spellAbility, ['', 'int', 'wis', 'cha'] as const, '');
      return ok('Character details saved.');
    }

    case 'slots': {
      c.slots = c.slots.map((n, i) => read(v[`s${i}`], n, 'slots'));
      c.slotsUsed = c.slotsUsed.map((u, i) => Math.min(u, c.slots[i] ?? 0));
      return ok('Spell slots saved.');
    }

    case 'ability': {
      const name = text(v.name);
      if (!name) return fail(NEEDS_NAME);
      const x = t.id ? c.actions.find((a) => a.id === t.id) : undefined;
      if (t.id && !x) return fail('That ability is gone.');
      const resId = text(v.resId);
      const fields = {
        name,
        cost: oneOf(v.cost, COSTS, 'action'),
        detail: text(v.detail),
        resId: c.resources.some((r) => r.id === resId) ? resId : '',
        resCost: read(v.resCost, 1, 'resCost'),
        attack: flag(v.attack),
        grants: oneOf(v.grants, ['a', 'b', 'r', ''] as const, ''),
        desc: text(v.desc),
      };
      if (x) Object.assign(x, fields);
      else c.actions.push({ id: newId(), fav: false, ...fields });
      return ok(`${t.id ? 'Saved' : 'Added'} ${name}.`);
    }

    case 'spell': {
      const name = text(v.name);
      if (!name) return fail(NEEDS_NAME);
      const s = t.id ? c.spells.find((x) => x.id === t.id) : undefined;
      if (t.id && !s) return fail('That spell is gone.');
      const fields = {
        name,
        level: read(v.level, 1, 'spellLevel'),
        cost: oneOf(v.cost, COSTS, 'action'),
        range: text(v.range),
        duration: text(v.duration),
        detail: text(v.detail),
        conc: flag(v.conc),
        ritual: flag(v.ritual),
        prepared: flag(v.prepared),
        desc: text(v.desc),
      };
      if (s) Object.assign(s, fields);
      else c.spells.push({ id: newId(), fav: false, ...fields });
      return ok(`${t.id ? 'Saved' : 'Added'} ${name}.`);
    }

    case 'item': {
      const name = text(v.name);
      if (!name) return fail(NEEDS_NAME);
      let x = t.id ? c.items.find((i) => i.id === t.id) : undefined;
      if (t.id && !x) return fail('That item is gone.');
      const consumable = flag(v.consumable);
      // Consumables are used, not worn.
      const slot = consumable ? '' : oneOf(v.slot, ITEM_SPOTS, '');
      const fields = {
        name,
        qty: read(v.qty, 1, 'qty'),
        consumable,
        cost: oneOf(v.cost, COSTS, 'action'),
        quick: flag(v.quick),
        desc: text(v.desc),
      };
      if (x) Object.assign(x, fields);
      else c.items.push((x = { id: newId(), slot: '', fav: false, ...fields }));
      let moved = '';
      if (slot && slot !== x.slot) {
        const old = wear(c, x, slot);
        if (old) moved = ` ${old.name} unequipped.`;
      } else if (!slot) x.slot = '';
      return ok(`${t.id ? 'Saved' : 'Added'} ${name}.${moved}`);
    }

    case 'resource': {
      const name = text(v.name);
      if (!name) return fail(NEEDS_NAME);
      const r = t.id ? c.resources.find((x) => x.id === t.id) : undefined;
      if (t.id && !r) return fail('That resource is gone.');
      const refillId = c.resources.some((x) => x.id === v.refillId && x.id !== r?.id) ? String(v.refillId) : '';
      const refillAmount = refillId ? read(v.refillAmount, 0, 'regain') : 0;
      if (refillId && refillAmount === 0) return fail('Say how many uses it refills.');
      const fields = {
        name,
        max: read(v.max, 1, 'resMax'),
        reset: oneOf(v.reset, ['short', 'long', 'none'] as const, 'long'),
        shortRegain: read(v.shortRegain, 0, 'regain'),
        refillId,
        refillAmount,
        desc: text(v.desc),
      };
      if (r) {
        Object.assign(r, fields);
        r.used = Math.min(r.used, r.max);
      } else c.resources.push({ id: newId(), used: 0, ...fields });
      return ok(`${t.id ? 'Saved' : 'Added'} ${name}.`);
    }

    case 'feature': {
      const name = text(v.name);
      if (!name) return fail(NEEDS_NAME);
      const f = t.id ? c.features.find((x) => x.id === t.id) : undefined;
      if (t.id && !f) return fail('That feature is gone.');
      if (f) Object.assign(f, { name, desc: text(v.desc) });
      else c.features.push({ id: newId(), name, desc: text(v.desc) });
      return ok(`${t.id ? 'Saved' : 'Added'} ${name}.`);
    }

    case 'companion': {
      const name = text(v.name);
      if (!name) return fail(NEEDS_NAME);
      const p = t.id ? c.companions.find((x) => x.id === t.id) : undefined;
      if (t.id && !p) return fail('That companion is gone.');
      const max = read(v.hpMax, p ? p.hp.max : 5, 'hpMax');
      const fields = {
        name,
        kind: text(v.kind),
        ac: read(v.ac, p ? p.ac : 12, 'ac'),
        speed: read(v.speed, p ? p.speed : 30, 'speed'),
        attacks: read(v.attacks, 1, 'attacks'),
        desc: text(v.desc),
      };
      if (p) {
        Object.assign(p, fields);
        p.hp = { cur: nextHp(p.hp.cur, p.hp.max, max), max };
      } else c.companions.push({ id: newId(), portrait: '', hp: { cur: max, max }, actions: [], turn: newTurn(), ...fields });
      return ok(`${t.id ? 'Saved' : 'Added'} ${name}.`);
    }

    case 'groupItem':
      return fail('Group items are saved to the group, not the character.');

    case 'journal':
      return saveJournal(c, t.id, v);

    case 'companionAction': {
      const p = c.companions.find((x) => x.id === t.companionId);
      if (!p) return fail('That companion is gone.');
      const name = text(v.name);
      if (!name) return fail(NEEDS_NAME);
      const x = t.id ? p.actions.find((a) => a.id === t.id) : undefined;
      if (t.id && !x) return fail('That action is gone.');
      const fields = { name, cost: oneOf(v.cost, COSTS, 'action'), attack: flag(v.attack), detail: text(v.detail), desc: text(v.desc) };
      if (x) Object.assign(x, fields);
      else p.actions.push({ id: newId(), ...fields });
      return ok(`${t.id ? 'Saved' : 'Added'} ${name}.`);
    }
  }
}

/* ---------- deleting ---------- */

function removeById<T extends { id: string; name: string }>(list: T[], id: string | undefined): T | undefined {
  const i = list.findIndex((x) => x.id === id);
  return i < 0 ? undefined : list.splice(i, 1)[0];
}

/** Delete what a form edits. */
export function deleteEdit(c: Character, t: EditTarget): Result {
  const gone = fail("That's already gone.");
  switch (t.kind) {
    case 'character':
    case 'slots':
      return fail("This can't be deleted here.");
    case 'ability': {
      const x = removeById(c.actions, t.id);
      return x ? ok(`Deleted ${x.name}.`) : gone;
    }
    case 'spell': {
      const x = removeById(c.spells, t.id);
      return x ? ok(`Deleted ${x.name}.`) : gone;
    }
    case 'item': {
      const x = removeById(c.items, t.id);
      return x ? ok(`Deleted ${x.name}.`) : gone;
    }
    case 'resource': {
      const x = removeById(c.resources, t.id);
      if (!x) return gone;
      // Abilities that spent it no longer spend anything, and nothing refills it.
      for (const a of c.actions) if (a.resId === x.id) a.resId = '';
      for (const o of c.resources) if (o.refillId === x.id) Object.assign(o, { refillId: '', refillAmount: 0 });
      return ok(`Deleted ${x.name}.`);
    }
    case 'feature': {
      const x = removeById(c.features, t.id);
      return x ? ok(`Deleted ${x.name}.`) : gone;
    }
    case 'companion': {
      const x = removeById(c.companions, t.id);
      return x ? ok(`Removed ${x.name}.`) : gone;
    }
    case 'groupItem':
      return fail('Group items are removed from the group, not the character.');
    case 'journal':
      return deleteJournal(c, t.id);

    case 'companionAction': {
      const p = c.companions.find((x) => x.id === t.companionId);
      const x = p && removeById(p.actions, t.id);
      return x ? ok(`Deleted ${x.name}.`) : gone;
    }
  }
}
