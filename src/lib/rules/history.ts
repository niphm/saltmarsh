/*
 * History (docs/HISTORY-PLAN.md): what changed on a character, found by comparing the copy before a change
 * with the copy after it, and the group inventory's history from the server. Nothing here knows about any
 * one feature: the tables below name a character's fields, and a field they don't name is still recorded,
 * under a label made from its name.
 */
import type { BodySpot, Character, Cost } from '../model/types';
import { ABILITY_NAMES, COST_LABEL, ordinal } from './constants';
import { purseFrom, purseText } from './coins';
import { spotLabel } from './items';
import { SKINS } from './manage';

/** The History tab's filter groups. */
export type HistoryArea = 'combat' | 'magic' | 'items' | 'rest' | 'edit' | 'journal';

/** One field that changed, as text: {label: "Hit points", from: "31", to: "24"}. '' is nothing. */
export interface HistoryChange {
  label: string;
  from: string;
  to: string;
}

export interface HistoryEntry {
  id: string;
  /** The character's id ('' for a group inventory entry). */
  characterId: string;
  /** When it happened (ISO time). */
  at: string;
  area: HistoryArea;
  summary: string;
  changes: HistoryChange[];
  /** Group inventory: the username of whoever made the change ('' when made outside the app). */
  by?: string;
  /** A character's entry: the username of whoever made it, as the server stamped it (an admin's, for an admin edit). */
  madeBy?: string;
  /** Made in test mode: shown only while test mode is on. */
  test?: boolean;
  /** The character's player, when an admin makes the entry for someone else's character. */
  owner?: string;
}

export const HISTORY_FILTERS: { id: HistoryArea | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'combat', label: 'Combat & HP' },
  { id: 'magic', label: 'Spells & resources' },
  { id: 'items', label: 'Items & coins' },
  { id: 'rest', label: 'Rests' },
  { id: 'edit', label: 'Edits' },
  { id: 'journal', label: 'Journal' },
];

export const AREA_LABEL: Record<HistoryArea, string> = {
  combat: 'Combat',
  magic: 'Spells',
  items: 'Items',
  rest: 'Rest',
  edit: 'Edit',
  journal: 'Journal',
};

/** Long text (notes, journal parts, descriptions) keeps only its start. */
export const HISTORY_TEXT_MAX = 200;

/* ---------- showing values ---------- */

type Fmt = (v: unknown) => string;

function show(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') {
    const t = v.replace(/\s+/g, ' ').trim();
    return t.length > HISTORY_TEXT_MAX ? `${t.slice(0, HISTORY_TEXT_MAX - 1)}…` : t;
  }
  if (Array.isArray(v)) {
    if (v.some((x) => x !== null && typeof x === 'object')) return v.length === 1 ? '1 entry' : `${v.length} entries`;
    return v.map(show).filter(Boolean).join(', ');
  }
  return 'changed';
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const humanize = (key: string): string => key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

const picture: Fmt = (v) => (v ? 'a picture' : '');
const cost: Fmt = (v) => COST_LABEL[v as Cost] ?? show(v);
const abilities: Fmt = (v) => (Array.isArray(v) ? v.map((k) => ABILITY_NAMES[k as keyof typeof ABILITY_NAMES] ?? show(k)).join(', ') : show(v));

/* ---------- what each field is called ---------- */

interface FieldSpec {
  label: string;
  area: HistoryArea;
  fmt?: Fmt;
}

/** Fields that change all the time and say nothing on their own; the change's headline covers them. */
const SKIP_TOP = new Set(['v', 'id', 'example', 'turn', 'roundLog']);
/** Fields that only mark what happened in combat: a change to them alone is a combat entry. */
const COMBAT_MARKS = ['turn', 'roundLog'];

const TOP: Record<string, FieldSpec> = {
  name: { label: 'Name', area: 'edit' },
  species: { label: 'Species', area: 'edit' },
  className: { label: 'Class', area: 'edit' },
  level: { label: 'Level', area: 'edit' },
  background: { label: 'Background', area: 'edit' },
  skin: { label: 'Theme', area: 'edit', fmt: (v) => SKINS.find((s) => s.id === v)?.name ?? show(v) },
  portrait: { label: 'Portrait', area: 'edit', fmt: picture },
  ac: { label: 'Armor class', area: 'edit' },
  speed: { label: 'Speed', area: 'edit' },
  initBonus: { label: 'Initiative bonus', area: 'edit' },
  prof: { label: 'Proficiency bonus', area: 'edit' },
  attacks: { label: 'Attacks per Attack action', area: 'edit' },
  spellAbility: { label: 'Spellcasting ability', area: 'edit', fmt: (v) => ABILITY_NAMES[v as keyof typeof ABILITY_NAMES] ?? show(v) },
  saves: { label: 'Saving throw proficiencies', area: 'edit', fmt: abilities },
  skills: { label: 'Skill proficiencies', area: 'edit' },
  expertise: { label: 'Expertise', area: 'edit' },
  shortRests: { label: 'Short rests since the last long rest', area: 'rest' },
  conditions: { label: 'Conditions', area: 'combat' },
  concentration: { label: 'Concentrating on', area: 'magic' },
  notes: { label: 'Notes', area: 'edit' },
  bodySex: { label: 'Body', area: 'edit', fmt: (v) => (v === 'f' ? 'female' : v === 'm' ? 'male' : show(v)) },
  bodySize: { label: 'Body size', area: 'edit', fmt: (v) => ({ s: 'small', m: 'medium', l: 'large' })[v as 's'] ?? show(v) },
  round: { label: 'Combat round', area: 'combat', fmt: (v) => (v ? show(v) : 'out of combat') },
  subclassFeatures: { label: 'Subclass features from the book', area: 'edit' },
};

/** Fields holding a small object: each part is its own change. */
const NESTED: Record<string, { area: HistoryArea; parts: Record<string, string> }> = {
  hp: { area: 'combat', parts: { cur: 'Hit points', max: 'Hit point maximum', temp: 'Temporary hit points' } },
  hitDice: { area: 'rest', parts: { die: 'Hit die size', used: 'Hit dice spent' } },
  deathSaves: { area: 'combat', parts: { success: 'Death save successes', fail: 'Death save failures' } },
  coins: { area: 'items', parts: { gp: 'Gold', sp: 'Silver', cp: 'Copper' } },
  abilities: { area: 'edit', parts: ABILITY_NAMES },
};

/** Lists of things with ids: each is matched by id, and named by its name in every change. */
interface ListSpec {
  /** "spell": "Added spell: Bless". */
  kind: string;
  area: HistoryArea;
  added?: string;
  removed?: string;
  nameOf?: (x: Record<string, unknown>) => string;
  /** The values to compare (defaults to the thing itself). */
  view?: (x: Record<string, unknown>) => Record<string, unknown>;
  /** Field labels (after the name: "Bless rounds left") and areas, where not the list's own area. */
  fields: Record<string, string | FieldSpec>;
  skip?: string[];
}

const LIST_SKIP = ['id', 'fav', 'quick', 'turn', 'createdAt', 'updatedAt'];

const LISTS: Record<string, ListSpec> = {
  resources: {
    kind: 'resource',
    area: 'edit',
    view: (r) => ({ ...r, left: Number(r.max) - Number(r.used) }),
    skip: ['used', 'refillId'],
    fields: {
      name: 'name',
      left: { label: 'left', area: 'magic' },
      max: 'maximum',
      reset: 'comes back on',
      shortRegain: 'regained on a short rest',
      refillAmount: 'refill amount',
      desc: 'description',
    },
  },
  actions: {
    kind: 'action',
    area: 'edit',
    skip: ['resId'],
    fields: { cost: { label: 'takes', area: 'edit', fmt: cost }, resCost: 'uses spent', attack: 'counts as an attack', desc: 'description' },
  },
  spells: {
    kind: 'spell',
    area: 'edit',
    fields: {
      cost: { label: 'casting time', area: 'edit', fmt: cost },
      conc: 'concentration',
      prepared: { label: 'prepared', area: 'magic' },
      desc: 'description',
    },
  },
  items: {
    kind: 'item',
    area: 'items',
    fields: {
      qty: 'count',
      cost: { label: 'using it takes', area: 'items', fmt: cost },
      slot: { label: 'equipped', area: 'items', fmt: (v) => (v ? spotLabel(v as BodySpot) : '') },
      desc: 'description',
    },
  },
  effects: { kind: 'effect', area: 'magic', added: 'Effect started', removed: 'Effect ended', fields: { rounds: { label: 'rounds left', area: 'combat' }, conc: 'concentration' } },
  features: { kind: 'feature', area: 'edit', fields: { desc: 'description' } },
  journal: {
    kind: 'journal entry',
    area: 'journal',
    nameOf: (e) => show(e.title) || (e.session ? `Session ${show(e.session)}` : 'Untitled entry'),
    fields: { followUps: 'follow-ups', npcs: 'NPCs' },
  },
  todo: { kind: 'to-do', area: 'edit', removed: 'Done', nameOf: (t) => show(t.text), fields: {} },
  companions: {
    kind: 'companion',
    area: 'combat',
    view: (p) => {
      const hp = (p.hp ?? {}) as { cur?: number; max?: number };
      const acts = Array.isArray(p.actions) ? (p.actions as { name?: string }[]).map((a) => a.name ?? '') : [];
      return { ...p, hp: hp.cur, hpMax: hp.max, actions: acts, portrait: p.portrait ? 'a picture' : '' };
    },
    fields: { hp: 'hit points', hpMax: { label: 'hit point maximum', area: 'edit' }, ac: { label: 'armor class', area: 'edit' }, desc: 'description' },
  },
};

/* ---------- comparing two copies ---------- */

interface Found extends HistoryChange {
  area: HistoryArea;
}

const asList = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);

function listChanges(spec: ListSpec, before: unknown, after: unknown, out: Found[]): void {
  const a = asList(before);
  const b = asList(after);
  const nameOf = spec.nameOf ?? ((x) => show(x.name) || `a ${spec.kind}`);
  const view = spec.view ?? ((x) => x);
  const skip = new Set([...LIST_SKIP, ...(spec.skip ?? [])]);
  const was = new Map(a.map((x) => [x.id, x]));
  const now = new Map(b.map((x) => [x.id, x]));
  for (const x of a) {
    if (!now.has(x.id)) out.push({ label: spec.removed ?? `Removed ${spec.kind}`, from: nameOf(x), to: '', area: spec.area });
  }
  for (const x of b) {
    const old = was.get(x.id);
    if (!old) {
      out.push({ label: spec.added ?? `Added ${spec.kind}`, from: '', to: nameOf(x), area: spec.area });
      continue;
    }
    if (same(old, x)) continue;
    const va = view(old);
    const vb = view(x);
    const name = nameOf(old);
    for (const f of new Set([...Object.keys(va), ...Object.keys(vb)])) {
      if (skip.has(f) || same(va[f], vb[f])) continue;
      const s = spec.fields[f];
      const field = typeof s === 'string' ? { label: s, area: spec.area } : (s ?? { label: humanize(f), area: spec.area });
      const fmt = field.fmt ?? show;
      const from = fmt(va[f]);
      const to = fmt(vb[f]);
      if (from !== to) out.push({ label: `${name} ${field.label}`, from, to, area: field.area });
    }
  }
}

function slotChanges(c0: Character, c1: Character, out: Found[]): void {
  const n = Math.max(c0.slots.length, c1.slots.length);
  for (let i = 0; i < n; i++) {
    const max0 = c0.slots[i] ?? 0;
    const max1 = c1.slots[i] ?? 0;
    const left0 = max0 - (c0.slotsUsed[i] ?? 0);
    const left1 = max1 - (c1.slotsUsed[i] ?? 0);
    const lv = ordinal(i + 1);
    if (max0 !== max1) out.push({ label: `${lv}-level slots`, from: String(max0), to: String(max1), area: 'edit' });
    if (left0 !== left1) out.push({ label: `${lv}-level slots left`, from: String(left0), to: String(left1), area: 'magic' });
  }
}

function findChanges(c0: Character, c1: Character): Found[] {
  const out: Found[] = [];
  const a = c0 as unknown as Record<string, unknown>;
  const b = c1 as unknown as Record<string, unknown>;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (SKIP_TOP.has(key) || same(a[key], b[key])) continue;
    if (key === 'slots' || key === 'slotsUsed') continue;
    const list = LISTS[key];
    if (list) {
      listChanges(list, a[key], b[key], out);
      continue;
    }
    const nest = NESTED[key];
    if (nest) {
      const x = (a[key] ?? {}) as Record<string, unknown>;
      const y = (b[key] ?? {}) as Record<string, unknown>;
      for (const p of new Set([...Object.keys(x), ...Object.keys(y)])) {
        if (same(x[p], y[p])) continue;
        out.push({ label: nest.parts[p] ?? cap(humanize(p)), from: show(x[p]), to: show(y[p]), area: nest.area });
      }
      continue;
    }
    const spec = TOP[key] ?? { label: cap(humanize(key)), area: 'edit' };
    const fmt = spec.fmt ?? show;
    const from = fmt(a[key]);
    const to = fmt(b[key]);
    if (from !== to) out.push({ label: spec.label, from, to, area: spec.area });
  }
  if (!same(c0.slots, c1.slots) || !same(c0.slotsUsed, c1.slotsUsed)) slotChanges(c0, c1, out);
  return out;
}

/** Every field that differs between the two copies, as text. */
export function historyChanges(before: Character, after: Character): HistoryChange[] {
  return findChanges(before, after).map(({ label, from, to }) => ({ label, from, to }));
}

/** When a change touches several areas, the entry goes under the first of these it touches. */
const AREA_ORDER: HistoryArea[] = ['journal', 'rest', 'items', 'magic', 'combat', 'edit'];

/** An action taken in combat changes only the turn and the round log (the Attack action, Dodge). */
function combatMarked(c0: Character, c1: Character): boolean {
  const a = c0 as unknown as Record<string, unknown>;
  const b = c1 as unknown as Record<string, unknown>;
  return COMBAT_MARKS.some((k) => !same(a[k], b[k]));
}

function areaOf(c0: Character, c1: Character, found: Found[]): HistoryArea {
  if (c0.level !== c1.level) return 'edit'; // levelling up
  for (const area of AREA_ORDER) if (found.some((f) => f.area === area)) return area;
  return 'combat';
}

/** One change as a line of text: "Hit points: 31 → 24", "Added spell: Bless". */
export function changeText(c: HistoryChange): string {
  if (/^(Added|Removed|Effect started|Effect ended|Done)\b/.test(c.label) && (!c.from || !c.to)) return `${c.label}: ${c.from || c.to}`;
  return `${c.label}: ${c.from || 'none'} → ${c.to || 'none'}`;
}

function autoSummary(changes: HistoryChange[]): string {
  const first = changes[0];
  if (!first) return 'Changed.';
  const more = changes.length - 1;
  return more ? `${changeText(first)}, and ${more} more ${more === 1 ? 'change' : 'changes'}.` : `${changeText(first)}.`;
}

/**
 * The history entry for a change: the rules function's message as the headline (or one made from what
 * changed), and every field that changed. Null when nothing worth recording changed: a favourite star,
 * or moving 5 feet with no message.
 */
export function historyEntry(before: Character, after: Character, message: string | undefined, id: string, at: Date): HistoryEntry | null {
  const found = findChanges(before, after);
  const summary = message?.trim() ?? '';
  if (!found.length && !(summary && combatMarked(before, after))) return null;
  const changes = found.map(({ label, from, to }) => ({ label, from, to }));
  return { id, characterId: after.id, at: at.toISOString(), area: areaOf(before, after, found), summary: summary || autoSummary(changes), changes };
}

/** An entry for something that isn't a change to an existing character (a new character). */
export function historyNote(c: Character, summary: string, id: string, at: Date): HistoryEntry {
  return { id, characterId: c.id, at: at.toISOString(), area: 'edit', summary, changes: [] };
}

/* ---------- the group inventory's history ---------- */

/** A row of party_history, written on the server for every group inventory change. */
export interface PartyHistoryRow {
  id: number | string;
  test?: boolean;
  at: string;
  username: string;
  kind: 'add' | 'change' | 'remove' | 'purse' | string;
  item: string;
  changes: Record<string, [unknown, unknown] | unknown>;
}

const GROUP_FIELDS: Record<string, { label: string; fmt?: Fmt }> = {
  qty: { label: 'Count' },
  name: { label: 'Name' },
  consumable: { label: 'Consumable' },
  cost: { label: 'Using it takes', fmt: cost },
  description: { label: 'Description' },
};

const pair = (v: unknown): [unknown, unknown] => (Array.isArray(v) && v.length === 2 ? [v[0], v[1]] : [null, null]);

export function partyHistoryEntry(r: PartyHistoryRow): HistoryEntry {
  const ch = r.changes && typeof r.changes === 'object' ? r.changes : {};
  const base = { id: `p${r.id}`, characterId: '', at: r.at, area: 'items' as const, by: r.username ?? '', test: !!r.test };
  const item = show(r.item) || 'an item';
  if (r.kind === 'purse') {
    const [a, b] = pair(ch.copper).map((x) => Math.max(0, Math.trunc(Number(x) || 0)));
    const d = (b ?? 0) - (a ?? 0);
    const amount = purseText(purseFrom(Math.abs(d)));
    return {
      ...base,
      summary: d >= 0 ? `Added ${amount} to the group purse.` : `Took ${amount} from the group purse.`,
      changes: [{ label: 'Group purse', from: purseText(purseFrom(a ?? 0)), to: purseText(purseFrom(b ?? 0)) }],
    };
  }
  const changes = Object.entries(ch).map(([k, v]) => {
    const f = GROUP_FIELDS[k] ?? { label: cap(humanize(k)) };
    const [a, b] = pair(v);
    return { label: f.label, from: (f.fmt ?? show)(a), to: (f.fmt ?? show)(b) };
  });
  if (r.kind === 'add') return { ...base, summary: `Added ${item} to the group inventory.`, changes };
  if (r.kind === 'remove') return { ...base, summary: `Removed ${item} from the group inventory.`, changes };
  const keys = Object.keys(ch);
  if (keys.length === 1 && keys[0] === 'qty') {
    const [a, b] = pair(ch.qty);
    return { ...base, summary: `${item}: ${show(a)} → ${show(b)}.`, changes };
  }
  return { ...base, summary: `Edited ${item} in the group inventory.`, changes };
}

/* ---------- the History tab ---------- */

/** A day runs until 4 am, so a session that goes past midnight stays in one group. */
export const DAY_ENDS_HOUR = 4;

const DATE = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const DATE_YEAR = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const TIME = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });

/** The day a time belongs to, as a local date shifted back by DAY_ENDS_HOUR. */
function dayOf(ms: number): Date {
  const d = new Date(ms - DAY_ENDS_HOUR * 3_600_000);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
const keyOf = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const historyTime = (iso: string): string => TIME.format(new Date(iso)).replace(/\s/g, ' ');

export interface HistoryRow {
  id: string;
  time: string;
  area: string;
  summary: string;
  by: string;
  test: boolean;
  lines: string[];
}

export interface HistoryDay {
  key: string;
  heading: string;
  /** "12 changes · 7:05 pm – 11:40 pm" */
  meta: string;
  today: boolean;
  rows: HistoryRow[];
}

function matches(e: HistoryEntry, q: string): boolean {
  if (!q) return true;
  const hay = [e.summary, e.by ?? '', e.madeBy ?? '', ...e.changes.map(changeText)].join(' ').toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

/** Who made an entry, when it wasn't the viewer: a group change's player, or an admin who edited the character. */
function byOf(e: HistoryEntry, me: string): string {
  if (e.by !== undefined) return e.by || 'outside the app';
  return e.madeBy && e.madeBy !== me ? e.madeBy : '';
}

export interface HistoryViewOptions {
  /** The viewer's username: their own entries don't say who made them. */
  me?: string;
  /** Test mode: test entries show too (marked). Otherwise they are left out. */
  test?: boolean;
  now?: number;
}

/**
 * The History tab: entries newest first, grouped by day (a day runs to 4 am), filtered by area and
 * searched by text. Entries with the same id (a copy on this device and in the cloud) show once.
 * Test entries show only in test mode.
 */
export function historyView(entries: HistoryEntry[], filter: HistoryArea | 'all', query: string, opts: HistoryViewOptions = {}) {
  const { me = '', test = false, now = Date.now() } = opts;
  const q = query.trim().toLowerCase();
  const seen = new Set<string>();
  const list = [...entries]
    .filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)))
    .filter((e) => (test || !e.test) && (filter === 'all' || e.area === filter) && matches(e, q))
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  const today = keyOf(dayOf(now));
  const year = dayOf(now).getFullYear();
  const days: HistoryDay[] = [];
  for (const e of list) {
    const ms = Date.parse(e.at);
    const day = dayOf(ms);
    const key = keyOf(day);
    let d = days[days.length - 1];
    if (!d || d.key !== key) {
      d = { key, heading: (day.getFullYear() === year ? DATE : DATE_YEAR).format(day).replace(',', ''), meta: '', today: key === today, rows: [] };
      days.push(d);
    }
    d.rows.push({
      id: e.id,
      time: historyTime(e.at),
      area: e.by !== undefined ? '' : AREA_LABEL[e.area],
      summary: e.summary,
      by: byOf(e, me),
      test: !!e.test,
      lines: e.changes.map(changeText),
    });
  }
  for (const d of days) {
    const n = d.rows.length;
    const last = d.rows[0]?.time ?? '';
    const first = d.rows[n - 1]?.time ?? '';
    d.meta = `${n} ${n === 1 ? 'change' : 'changes'} · ${first === last ? first : `${first} – ${last}`}`;
  }
  const total = list.length;
  return {
    days,
    count: total === 1 ? '1 change' : `${total} changes`,
    empty: q || filter !== 'all' ? 'Nothing matches.' : '',
  };
}
