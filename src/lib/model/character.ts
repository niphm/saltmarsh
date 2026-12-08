import type {
  Ability,
  AbilityKey,
  BodySpot,
  Character,
  Companion,
  CompanionAction,
  Cost,
  DeathSaves,
  Effect,
  Feature,
  Item,
  JournalEntry,
  JournalPart,
  Resource,
  ResetOn,
  SkinId,
  Spell,
  SubclassFeature,
  TodoItem,
  Turn,
} from './types';
import { JOURNAL_PARTS } from './types';

export const ABILITY_KEYS: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const COSTS: Cost[] = ['action', 'bonus', 'reaction', 'free', 'long'];
const SKINS: SkinId[] = ['harbor', 'midnight', 'hearth', 'storm', 'forge', 'corsair', 'lighthouse', 'sailcloth'];
/** Themes that were replaced, and the closest theme now. index.html has the same list for its first paint. */
const RETIRED_SKINS = new Map<string, SkinId>([
  ['tide', 'harbor'],
  ['ember', 'forge'],
  ['fey', 'storm'],
  ['vellum', 'sailcloth'],
]);
const RESETS: ResetOn[] = ['short', 'long', 'none'];
export const HIT_DICE = [6, 8, 10, 12] as const;
/** The 2024 hit die by class, to guess one for a character saved before hit dice were tracked. */
const CLASS_HIT_DIE: [RegExp, number][] = [
  [/barbarian/i, 12],
  [/fighter|paladin|ranger/i, 10],
  [/sorcerer|wizard/i, 6],
];
/** The hit die for a class name (8, the commonest, when nothing matches). */
export const hitDieFor = (className: string): number => CLASS_HIT_DIE.find(([re]) => re.test(className))?.[1] ?? 8;
const SPOTS: BodySpot[] = ['head', 'neck', 'back', 'body', 'hands', 'waist', 'main', 'off', 'ring1', 'ring2', 'feet', 'other', ''];

/** A new random id. Characters use it as their database id later, so it is a UUID. */
export const newId = (): string => crypto.randomUUID();

export const newTurn = (): Turn => ({ a: false, b: false, r: false, moved: 0, dash: 0, extra: 0, atk: 0, slotSpell: '' });

export function blankCharacter(): Character {
  return {
    v: 1,
    id: newId(),
    name: 'New character',
    species: '',
    className: '',
    level: 1,
    background: '',
    skin: 'harbor',
    portrait: '',
    example: false,
    hp: { cur: 10, max: 10, temp: 0 },
    hitDice: { die: 8, used: 0 },
    deathSaves: { success: 0, fail: 0 },
    shortRests: 0,
    ac: 10,
    speed: 30,
    initBonus: 0,
    prof: 2,
    attacks: 1,
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    saves: [],
    skills: [],
    expertise: [],
    spellAbility: '',
    slots: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    slotsUsed: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    resources: [],
    actions: [],
    spells: [],
    items: [],
    coins: { gp: 0, sp: 0, cp: 0 },
    conditions: [],
    concentration: '',
    effects: [],
    features: [],
    notes: '',
    journal: [],
    todo: [],
    subclassFeatures: [],
    bodySex: 'm',
    bodySize: 'm',
    companions: [],
    round: 0,
    roundLog: [],
    turn: newTurn(),
  };
}

/* ---------- normalize: turn anything loaded from storage into a valid Character ---------- */

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const num = (v: unknown, d = 0): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : d;
};
const int = (v: unknown, d = 0, min = -Infinity): number => Math.max(min, Math.trunc(num(v, d)));
const bool = (v: unknown, d = false): boolean => (typeof v === 'boolean' ? v : d);
const oneOf = <T extends string>(v: unknown, opts: readonly T[], d: T): T =>
  opts.includes(v as T) ? (v as T) : d;
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const objs = (v: unknown): Obj[] => arr(v).filter(isObj);
const strs = (v: unknown): string[] => arr(v).filter((x): x is string => typeof x === 'string');

function normTurn(v: unknown): Turn {
  const t = isObj(v) ? v : {};
  // Saved before Dash had its own field, `moved` went negative by the Dash feet.
  const moved = int(t.moved);
  return {
    a: bool(t.a),
    b: bool(t.b),
    r: bool(t.r),
    moved: Math.max(0, moved),
    dash: int(t.dash, 0, 0) + Math.max(0, -moved),
    extra: int(t.extra, 0, 0),
    atk: int(t.atk, 0, 0),
    slotSpell: str(t.slotSpell),
  };
}

const normResource = (r: Obj): Resource => {
  const max = int(r.max, 0, 0);
  return {
    id: str(r.id) || newId(),
    name: str(r.name, 'Resource'),
    max,
    used: Math.min(max, int(r.used, 0, 0)),
    reset: oneOf(r.reset, RESETS, 'long'),
    shortRegain: int(r.shortRegain, 0, 0),
    refillId: str(r.refillId),
    refillAmount: int(r.refillAmount, 0, 0),
    desc: str(r.desc),
  };
};

const normAbility = (x: Obj): Ability => ({
  id: str(x.id) || newId(),
  name: str(x.name, 'Ability'),
  cost: oneOf(x.cost, COSTS, 'action'),
  detail: str(x.detail),
  resId: str(x.resId),
  resCost: int(x.resCost, 1, 1),
  attack: bool(x.attack),
  grants: oneOf(x.grants, ['a', 'b', 'r', ''] as const, ''),
  desc: str(x.desc),
  fav: bool(x.fav),
});

const normSpell = (s: Obj): Spell => ({
  id: str(s.id) || newId(),
  name: str(s.name, 'Spell'),
  level: Math.min(9, int(s.level, 0, 0)),
  cost: oneOf(s.cost, COSTS, 'action'),
  range: str(s.range),
  duration: str(s.duration),
  detail: str(s.detail),
  conc: bool(s.conc),
  ritual: bool(s.ritual),
  prepared: bool(s.prepared, true),
  desc: str(s.desc),
  fav: bool(s.fav),
});

const normItem = (x: Obj): Item => ({
  id: str(x.id) || newId(),
  name: str(x.name, 'Item'),
  qty: int(x.qty, 1, 0),
  consumable: bool(x.consumable),
  cost: oneOf(x.cost, COSTS, 'action'),
  slot: oneOf(x.slot, SPOTS, ''),
  desc: str(x.desc),
  fav: bool(x.fav),
  quick: bool(x.quick, true),
});

const normEffect = (e: Obj): Effect => ({
  id: str(e.id) || newId(),
  name: str(e.name, 'Effect'),
  conc: bool(e.conc),
  rounds: e.rounds === null || e.rounds === undefined ? null : int(e.rounds, 0, 0),
});

const normFeature = (f: Obj): Feature => ({ id: str(f.id) || newId(), name: str(f.name, 'Feature'), desc: str(f.desc) });

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TODO_FORMS = ['character', 'spell', 'feature', 'ability', ''] as const;
const normTodo = (t: Obj): TodoItem => ({
  id: str(t.id) || newId(),
  level: int(t.level, 0, 0),
  text: str(t.text),
  form: oneOf(t.form, TODO_FORMS, ''),
});

const normSubclassFeature = (f: Obj): SubclassFeature => {
  const r = f.resource && typeof f.resource === 'object' ? (f.resource as Obj) : null;
  const a = f.action && typeof f.action === 'object' ? (f.action as Obj) : null;
  return {
    level: int(f.level, 1, 1),
    name: str(f.name, 'Feature'),
    desc: str(f.desc),
    resource: r
      ? {
          name: str(r.name, str(f.name, 'Feature')),
          max: ABILITY_KEYS.includes(r.max as AbilityKey) ? (r.max as AbilityKey) : int(r.max, 1, 0),
          reset: oneOf(r.reset, RESETS, 'long'),
          shortRegain: int(r.shortRegain, 0, 0),
        }
      : null,
    action: a
      ? {
          name: str(a.name, str(f.name, 'Feature')),
          cost: oneOf(a.cost, COSTS, 'action'),
          detail: str(a.detail),
          resCost: int(a.resCost, 0, 0),
          uses: str(a.uses),
        }
      : null,
  };
};

const normJournal = (j: Obj): JournalEntry => ({
  id: str(j.id) || newId(),
  session: int(j.session, 0, 0),
  date: DATE.test(str(j.date)) ? str(j.date) : '',
  title: str(j.title, 'Session'),
  ...(Object.fromEntries(JOURNAL_PARTS.map((k) => [k, str(j[k])])) as Record<JournalPart, string>),
  tags: str(j.tags),
  createdAt: str(j.createdAt),
  updatedAt: str(j.updatedAt),
});

const normCompanionAction = (x: Obj): CompanionAction => ({
  id: str(x.id) || newId(),
  name: str(x.name, 'Action'),
  cost: oneOf(x.cost, COSTS, 'action'),
  detail: str(x.detail),
  attack: bool(x.attack),
  desc: str(x.desc),
});

const normCompanion = (p: Obj): Companion => {
  const hp = isObj(p.hp) ? p.hp : {};
  const max = int(hp.max, 1, 1);
  return {
    id: str(p.id) || newId(),
    name: str(p.name, 'Companion'),
    kind: str(p.kind),
    portrait: str(p.portrait),
    hp: { max, cur: Math.min(max, int(hp.cur, max, 0)) },
    ac: int(p.ac, 10),
    speed: int(p.speed, 30, 0),
    attacks: int(p.attacks, 1, 1),
    desc: str(p.desc),
    actions: objs(p.actions).map(normCompanionAction),
    turn: normTurn(p.turn),
  };
};

const nine = (v: unknown): number[] => {
  const a = arr(v);
  return Array.from({ length: 9 }, (_, i) => Math.min(9, int(a[i], 0, 0)));
};

export function normalize(raw: unknown): Character {
  const d = isObj(raw) ? raw : {};
  const b = blankCharacter();
  const hp = isObj(d.hp) ? d.hp : {};
  const ab = isObj(d.abilities) ? d.abilities : {};
  const coins = isObj(d.coins) ? d.coins : {};
  const hpMax = int(hp.max, b.hp.max, 1);
  const hd = isObj(d.hitDice) ? d.hitDice : {};
  const ds = isObj(d.deathSaves) ? d.deathSaves : {};
  const level = Math.min(20, int(d.level, 1, 1));
  const className = str(d.className);
  const deathSaves: DeathSaves = { success: Math.min(3, int(ds.success, 0, 0)), fail: Math.min(3, int(ds.fail, 0, 0)) };
  const slots = nine(d.slots);
  const slotsUsed = nine(d.slotsUsed).map((u, i) => Math.min(u, slots[i] ?? 0));
  const c: Character = {
    v: 1,
    id: str(d.id) || b.id,
    name: str(d.name, b.name),
    species: str(d.species),
    className,
    level,
    background: str(d.background),
    skin: oneOf(RETIRED_SKINS.get(str(d.skin)) ?? d.skin, SKINS, 'harbor'),
    portrait: str(d.portrait),
    example: bool(d.example),
    hp: { max: hpMax, cur: Math.min(hpMax, int(hp.cur, hpMax, 0)), temp: int(hp.temp, 0, 0) },
    hitDice: {
      die: HIT_DICE.includes(num(hd.die) as 6) ? num(hd.die) : hitDieFor(className),
      used: Math.min(level, int(hd.used, 0, 0)),
    },
    deathSaves,
    shortRests: int(d.shortRests, 0, 0),
    ac: int(d.ac, b.ac),
    speed: int(d.speed, b.speed, 0),
    initBonus: int(d.initBonus),
    prof: int(d.prof, b.prof, 0),
    attacks: int(d.attacks, 1, 1),
    abilities: Object.fromEntries(ABILITY_KEYS.map((k) => [k, int(ab[k], 10)])) as Character['abilities'],
    saves: strs(d.saves).filter((s): s is AbilityKey => ABILITY_KEYS.includes(s as AbilityKey)),
    skills: strs(d.skills),
    expertise: strs(d.expertise).filter((s) => strs(d.skills).includes(s)),
    spellAbility: oneOf(d.spellAbility, [...ABILITY_KEYS, ''] as const, ''),
    slots,
    slotsUsed,
    resources: objs(d.resources).map(normResource),
    actions: objs(d.actions).map(normAbility),
    spells: objs(d.spells).map(normSpell),
    items: objs(d.items).map(normItem),
    coins: { gp: int(coins.gp, 0, 0), sp: int(coins.sp, 0, 0), cp: int(coins.cp, 0, 0) },
    conditions: strs(d.conditions),
    concentration: str(d.concentration),
    effects: objs(d.effects).map(normEffect),
    features: objs(d.features).map(normFeature),
    notes: str(d.notes),
    journal: objs(d.journal).map(normJournal),
    todo: objs(d.todo).map(normTodo),
    subclassFeatures: objs(d.subclassFeatures).map(normSubclassFeature),
    bodySex: oneOf(d.bodySex, ['m', 'f'] as const, 'm'),
    bodySize: oneOf(d.bodySize, ['s', 'm', 'l'] as const, 'm'),
    companions: objs(d.companions).map(normCompanion),
    round: int(d.round, 0, 0),
    roundLog: strs(d.roundLog),
    turn: normTurn(d.turn),
  };
  // A refill must point at another resource that still exists.
  for (const r of c.resources) {
    if (r.refillId === r.id || !c.resources.some((x) => x.id === r.refillId)) r.refillId = '';
    if (!r.refillId) r.refillAmount = 0;
  }
  // Death saves only mean something at 0 hit points.
  if (c.hp.cur > 0) c.deathSaves = { success: 0, fail: 0 };
  // A concentration spell with no effect on the Active row gets one, so it can be ended.
  if (c.concentration && !c.effects.some((e) => e.conc)) {
    c.effects.push({ id: newId(), name: c.concentration, conc: true, rounds: null });
  }
  return c;
}
