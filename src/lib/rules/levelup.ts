/*
 * The level-up wizard's rules: what changes when a character gains a level, from the 2024 class
 * tables (src/lib/data/classes.ts), and applying it in one go (so it is one Undo).
 *
 * A character's own touches are kept. Numbers from the table move by the table's change, not to the
 * table's value: a character with one more Channel Divinity than the table keeps the extra one.
 * Resources the table doesn't know (free casts, Heroic Inspiration) are left alone, and features the
 * character already has are not added again.
 */
import {
  CLASSES,
  FULL_SLOTS,
  HALF_SLOTS,
  HP_PER_LEVEL,
  PROFICIENCY,
  type ClassInfo,
  type FeatureInfo,
  type NewResource,
  type ResourceColumn,
  type SubclassInfo,
} from '../data/classes';
import { newId } from '../model/character';
import type { Character, Resource, ResetOn, TodoForm } from '../model/types';
import { ordinal } from './constants';
import { fail, ok, type Result } from './result';
import { abilityMod } from './spells';

export const MAX_LEVEL = 20;

/** Names compared ignoring case, spaces and punctuation. */
const norm = (s: string): string => s.toLowerCase().replace(/[^a-z]/g, '');
const word = (w: string): RegExp => new RegExp(`(^|[^a-z])${w.toLowerCase().replace(/[^a-z ]/g, '')}([^a-z]|$)`);
const has = (text: string, w: string): boolean => word(w).test(text.toLowerCase().replace(/[^a-z ]/g, ' '));

export interface ClassMatch {
  cls: ClassInfo | null;
  /** The SRD subclass, when the class name names one. */
  sub: SubclassInfo | null;
  /** The rest of the class name: the subclass as the player wrote it ('' if none). */
  subName: string;
}

/** The class (and subclass) a character's class name means: "Berserker Barbarian", "Divine Soul Sorcerer". */
export function classFor(c: Character, classId?: string): ClassMatch {
  const cls = (classId ? CLASSES.find((k) => k.id === classId) : CLASSES.find((k) => has(c.className, k.name))) ?? null;
  if (!cls) return { cls: null, sub: null, subName: '' };
  const subName = c.className
    .replace(new RegExp(cls.name, 'i'), '')
    .replace(/\s+/g, ' ')
    .trim();
  const sub = cls.subclasses.find((s) => s.match.some((m) => has(c.className, m))) ?? null;
  return { cls, sub, subName };
}

/** The classes the wizard can pick from. */
export const CLASS_OPTIONS = CLASSES.map((k) => ({ value: k.id, label: k.name }));

/** Spell slots at a level, nine numbers (index 0 = 1st level). */
export function slotTable(cls: ClassInfo, level: number): number[] {
  const out = Array<number>(9).fill(0);
  if (level < 1) return out;
  if (cls.caster === 'pact' && cls.pact) {
    out[(cls.pact.level[level - 1] ?? 1) - 1] = cls.pact.slots[level - 1] ?? 0;
    return out;
  }
  const table = cls.caster === 'full' ? FULL_SLOTS : cls.caster === 'half' ? HALF_SLOTS : [];
  (table[level - 1] ?? []).forEach((n, i) => (out[i] = n));
  return out;
}

/** One number the wizard proposes. `to` is the suggestion; the player can change it. */
export interface LevelRow {
  key: string;
  label: string;
  from: number;
  to: number;
  /** Why it differs from the table, when the character had their own number. */
  note: string;
}

export interface LevelFeature {
  name: string;
  desc: string;
  /** Where it comes from: the class or subclass name. */
  from: string;
}

export interface LevelTodo {
  text: string;
  form: TodoForm;
}

export interface LevelPlan {
  cls: ClassInfo;
  sub: SubclassInfo | null;
  subName: string;
  from: number;
  to: number;
  hp: {
    die: number;
    /** The fixed amount instead of rolling: half the die + 1. */
    average: number;
    con: number;
    /** Extra hit points per level from features (Tough). */
    bonus: number;
    bonusFrom: string;
  };
  rows: LevelRow[];
  features: LevelFeature[];
  /** New actions that come with the features. */
  actions: string[];
  todo: LevelTodo[];
}

/** Other names a resource goes by, from the class tables' columns ("Sorcery Points" is also "sp"). */
const aliasesFor = (name: string): string[] =>
  CLASSES.flatMap((k) => k.resources).find((col) => norm(col.name) === norm(name))?.aliases ?? [];

/** A resource on the character that a table column means. */
function findResource(c: Character, name: string, aliases: string[] = []): Resource | undefined {
  const names = [name, ...aliases].map(norm);
  return c.resources.find((r) => names.includes(norm(r.name)) || names.includes(norm(r.id)));
}

const featureMax = (c: Character, r: NewResource): number =>
  typeof r.max === 'number' ? r.max : Math.max(1, abilityMod(c.abilities[r.max]));

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The character's own subclass features (a subclass not in the SRD) at a level, as class data. */
function ownSubclassFeatures(c: Character, level: number): FeatureInfo[] {
  return c.subclassFeatures
    .filter((x) => x.level === level)
    .map((x) => ({
      name: x.name,
      desc: x.desc,
      resource: x.resource ?? undefined,
      action: x.action ? { name: x.action.name, cost: x.action.cost, detail: x.action.detail, resCost: x.action.resCost, uses: x.action.uses || undefined } : undefined,
    }));
}

/** Every feature a level brings: the class's, the SRD subclass's and the character's own subclass features. */
function featuresAt(c: Character, cls: ClassInfo, sub: SubclassInfo | null, subName: string, level: number): { info: FeatureInfo; from: string }[] {
  return [
    ...(cls.features[level] ?? []).map((info) => ({ info, from: cls.name })),
    ...(sub?.features[level] ?? []).map((info) => ({ info, from: sub!.name })),
    ...ownSubclassFeatures(c, level).map((info) => ({ info, from: subName || 'Subclass' })),
  ];
}

/** What gaining the next level would change. Nothing is changed. */
export function levelUpPlan(c: Character, classId?: string): LevelPlan | { error: string } {
  if (c.level >= MAX_LEVEL) return { error: `${c.name} is already level ${MAX_LEVEL}.` };
  const { cls, sub, subName } = classFor(c, classId);
  if (!cls) return { error: 'Pick your class.' };
  const from = Math.max(1, c.level);
  const to = c.level + 1;
  const at = (values: number[], level: number) => values[level - 1] ?? 0;
  const rows: LevelRow[] = [];
  /** A number that moves by the table's change, keeping the character's own difference. */
  const delta = (key: string, label: string, current: number, tFrom: number, tTo: number, min = 0, bonus = false) => {
    if (tFrom === tTo) return;
    const next = Math.max(min, current + tTo - tFrom);
    const diff = current - tFrom;
    const note =
      bonus || diff === 0 ? '' : diff > 0 ? `The table says ${tTo}; you keep your ${diff} extra.` : `The table says ${tTo}; yours stays ${-diff} under it.`;
    rows.push({ key, label, from: current, to: next, note });
  };

  delta('prof', 'Proficiency bonus', c.prof, at(PROFICIENCY, from), at(PROFICIENCY, to));
  if (cls.attacks) delta('attacks', 'Attacks per Attack action', c.attacks, at(cls.attacks, from), at(cls.attacks, to), 1);
  if (cls.speed) delta('speed', 'Speed (ft)', c.speed, at(cls.speed, from), at(cls.speed, to), 0, true);

  const slotsFrom = slotTable(cls, from);
  const slotsTo = slotTable(cls, to);
  for (let i = 0; i < 9; i++) {
    delta(`slot${i + 1}`, `${ordinal(i + 1)}-level slots`, c.slots[i] ?? 0, slotsFrom[i] ?? 0, slotsTo[i] ?? 0);
  }

  const taken = new Set(c.resources.map((r) => norm(r.name)));
  for (const col of cls.resources) {
    const vFrom = at(col.values, from);
    const vTo = at(col.values, to);
    const r = findResource(c, col.name, col.aliases);
    if (r) {
      delta(`res:${r.id}`, r.name, r.max, vFrom, vTo);
      if (col.refill && r.refillId) delta(`refill:${r.id}`, `${r.name} gives back`, r.refillAmount, at(col.refill, from), at(col.refill, to));
    } else if (vFrom === 0 && vTo > 0) {
      rows.push({ key: `new:${col.name}`, label: `${col.name} (new)`, from: 0, to: vTo, note: '' });
      taken.add(norm(col.name));
    }
  }

  const known = new Set(c.features.map((x) => norm(x.name)));
  const features: LevelFeature[] = [];
  const actions: string[] = [];
  for (const { info: ft, from: source } of featuresAt(c, cls, sub, subName, to)) {
    if (known.has(norm(ft.name))) continue;
    features.push({ name: ft.name, desc: ft.desc, from: source });
    if (ft.resource && !taken.has(norm(ft.resource.name))) {
      rows.push({ key: `new:${ft.resource.name}`, label: `${ft.resource.name} (new)`, from: 0, to: featureMax(c, ft.resource), note: '' });
      taken.add(norm(ft.resource.name));
    }
    if (ft.action && !c.actions.some((a) => norm(a.name) === norm(ft.action!.name))) actions.push(ft.action.name);
  }

  const todo: LevelTodo[] = [];
  if (cls.asi.includes(to)) {
    todo.push(
      to === 19
        ? { text: 'Epic Boon: choose an Epic Boon feat (or another feat), and add it as a feature.', form: 'feature' }
        : { text: 'Ability Score Improvement: +2 to one score or +1 to two (20 at most), or take a feat instead. Change scores in Character details.', form: 'character' },
    );
  }
  if (cls.subclassLevels.includes(to) && !sub && !ownSubclassFeatures(c, to).length) {
    todo.push(
      to === cls.subclassLevels[0] && !subName
        ? { text: `Choose your ${cls.name} subclass, put it in Class and subclass, and add its level ${to} features.`, form: 'character' }
        : { text: `Your ${subName || cls.name} subclass gets a feature at level ${to}. Add it from your book.`, form: 'feature' },
    );
  }
  const cantrips = at(cls.cantrips, to) - at(cls.cantrips, from);
  if (cantrips > 0) todo.push({ text: `Learn ${plural(cantrips, 'more cantrip')} (the table goes from ${at(cls.cantrips, from)} to ${at(cls.cantrips, to)}).`, form: 'spell' });
  const prepared = at(cls.prepared, to) - at(cls.prepared, from);
  if (prepared > 0) todo.push({ text: `Prepare ${plural(prepared, 'more spell')} (the table goes from ${at(cls.prepared, from)} to ${at(cls.prepared, to)}).`, form: 'spell' });
  const newLevel = slotsTo.findIndex((n, i) => n > 0 && !(slotsFrom[i] ?? 0));
  if (newLevel >= 0 && cls.caster !== 'pact') todo.push({ text: `You can now cast ${ordinal(newLevel + 1)}-level spells.`, form: 'spell' });
  for (const n of cls.notes) {
    const a = n.values[from - 1];
    const b = n.values[to - 1];
    if (a !== b) todo.push({ text: `${n.label}: ${a} → ${b}. ${n.hint}`, form: '' });
  }
  const prof = rows.find((r) => r.key === 'prof');
  if (prof) todo.push({ text: `Proficiency bonus is now +${prof.to}: update the to-hit and save DC numbers on your actions and spells.`, form: '' });

  const bonusFeatures = c.features.filter((x) => Object.keys(HP_PER_LEVEL).some((k) => norm(k) === norm(x.name)));
  const bonus = bonusFeatures.reduce((sum, x) => sum + (HP_PER_LEVEL[Object.keys(HP_PER_LEVEL).find((k) => norm(k) === norm(x.name)) ?? ''] ?? 0), 0);
  return {
    cls,
    sub,
    subName,
    from: c.level,
    to,
    hp: {
      die: c.hitDice.die,
      average: c.hitDice.die / 2 + 1,
      con: abilityMod(c.abilities.con),
      bonus,
      bonusFrom: bonusFeatures.map((x) => x.name).join(', '),
    },
    rows,
    features,
    actions,
    todo,
  };
}

/** Hit points gained: the die roll (or the average) + Constitution + extra per level, at least 1. */
export const hpGain = (roll: number, con: number, bonus: number): number => Math.max(1, roll + con + bonus);

export interface LevelChoice {
  classId?: string;
  /** The hit die roll, or the average. */
  roll: number;
  /** Extra hit points per level (Tough). */
  bonus: number;
  /** The player's numbers for the plan's rows, by key. Missing ones take the suggestion. */
  values: Record<string, number | null | undefined>;
}

/** Gain a level: hit points, the table's numbers, new features and the to-do list, all at once. */
export function levelUp(c: Character, choice: LevelChoice): Result {
  const plan = levelUpPlan(c, choice.classId);
  if ('error' in plan) return fail(plan.error);
  const { cls, sub, subName } = plan;
  if (!Number.isInteger(choice.roll) || choice.roll < 1 || choice.roll > plan.hp.die) {
    return fail(`Type a roll from 1 to ${plan.hp.die}.`);
  }
  if (!Number.isInteger(choice.bonus) || choice.bonus < 0) return fail('Extra hit points per level must be 0 or more.');
  const gain = hpGain(choice.roll, plan.hp.con, choice.bonus);

  const created = new Map<string, string>();
  const value = (key: string, suggested: number) => {
    const v = choice.values[key];
    return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : suggested;
  };
  const newResource = (name: string, max: number, reset: ResetOn, shortRegain = 0, desc = ''): Resource => {
    const r: Resource = { id: newId(), name, max, used: 0, reset, shortRegain, refillId: '', refillAmount: 0, desc };
    created.set(norm(name), r.id);
    return r;
  };
  const columns = new Map<string, ResourceColumn>(cls.resources.map((col) => [col.name, col]));
  const allFeatures = featuresAt(c, cls, sub, subName, plan.to).map((x) => x.info);
  const featureResources = new Map(allFeatures.filter((x) => x.resource).map((x) => [x.resource!.name, x.resource!]));

  for (const row of plan.rows) {
    const v = value(row.key, row.to);
    if (row.key === 'prof') c.prof = v;
    else if (row.key === 'attacks') c.attacks = Math.max(1, v);
    else if (row.key === 'speed') c.speed = v;
    else if (row.key.startsWith('slot')) {
      const i = Number(row.key.slice(4)) - 1;
      c.slots[i] = v;
      c.slotsUsed[i] = Math.min(c.slotsUsed[i] ?? 0, v);
    } else if (row.key.startsWith('res:') || row.key.startsWith('refill:')) {
      const id = row.key.slice(row.key.indexOf(':') + 1);
      const r = c.resources.find((x) => x.id === id);
      if (!r) continue;
      if (row.key.startsWith('res:')) {
        r.max = v;
        r.used = Math.min(r.used, v);
      } else r.refillAmount = v;
    } else if (row.key.startsWith('new:') && v > 0) {
      const name = row.key.slice(4);
      const col = columns.get(name);
      const fr = featureResources.get(name);
      if (col) c.resources.push(newResource(name, v, col.reset, col.shortRegain, col.desc));
      else if (fr) c.resources.push(newResource(name, v, fr.reset, fr.shortRegain, fr.desc));
    }
  }
  // A new refill resource (Sorcerous Restoration) points at what it refills.
  for (const col of cls.resources) {
    const id = created.get(norm(col.name));
    if (!id || !col.refills || !col.refill) continue;
    const target = findResource(c, col.refills);
    const r = c.resources.find((x) => x.id === id);
    if (target && r) {
      r.refillId = target.id;
      r.refillAmount = col.refill[plan.to - 1] ?? 0;
    }
  }

  for (const ft of plan.features) {
    c.features.push({ id: newId(), name: ft.name, desc: ft.desc });
    const info = allFeatures.find((x) => x.name === ft.name);
    const act = info?.action;
    if (!act || !plan.actions.includes(act.name)) continue;
    const spends = act.uses ?? info.resource?.name;
    const resId = spends ? (created.get(norm(spends)) ?? findResource(c, spends, aliasesFor(spends))?.id ?? '') : '';
    c.actions.push({
      id: newId(),
      name: act.name,
      cost: act.cost,
      detail: act.detail,
      resId,
      resCost: resId ? (act.resCost ?? 1) : 0,
      attack: false,
      grants: '',
      desc: ft.desc,
      fav: false,
    });
  }

  c.level = plan.to;
  c.hp.max += gain;
  c.hp.cur = Math.min(c.hp.max, c.hp.cur + gain);
  c.todo = [...c.todo, ...plan.todo.map((t) => ({ id: newId(), level: plan.to, ...t }))];
  const left = plan.todo.length ? ` ${plural(plan.todo.length, 'thing')} to do on the Sheet.` : '';
  return ok(`${c.name} is level ${plan.to}! +${gain} hit points.${left}`);
}

/** Tick off a to-do item. */
export function doneTodo(c: Character, id: string): Result {
  const t = c.todo.find((x) => x.id === id);
  if (!t) return fail('That to-do item is gone.');
  c.todo = c.todo.filter((x) => x.id !== id);
  return ok('Ticked off.');
}

/** The value a row will get: the player's number, or the suggestion. */
const chosen = (row: LevelRow, values: LevelChoice['values']): number => {
  const v = values[row.key];
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : row.to;
};

/** The wizard's hit point line: "+9 hit points: 51 → 60". */
export function levelHpLine(c: Character, plan: LevelPlan, roll: number | null, bonus: number | null): string {
  if (roll === null || !Number.isInteger(roll) || roll < 1 || roll > plan.hp.die) return `Type a roll from 1 to ${plan.hp.die}.`;
  const gain = hpGain(roll, plan.hp.con, Math.max(0, Math.trunc(bonus ?? 0)));
  return `+${gain} hit points: ${c.hp.max} → ${c.hp.max + gain}`;
}

/** The wizard's last step: everything that will change, one line each. */
export function levelUpSummary(c: Character, plan: LevelPlan, choice: LevelChoice): string[] {
  const lines = [`Level ${plan.from} → ${plan.to}`, levelHpLine(c, plan, choice.roll, choice.bonus)];
  lines.push(`Hit dice: ${plan.to} d${plan.hp.die}`);
  for (const r of plan.rows) {
    const v = chosen(r, choice.values);
    if (r.key.startsWith('new:')) {
      if (v > 0) lines.push(`New: ${r.label.replace(/ \(new\)$/, '')}, ${v} ${v === 1 ? 'use' : 'uses'}`);
    } else if (v !== r.from) lines.push(`${r.label}: ${r.from} → ${v}`);
  }
  if (plan.features.length) lines.push(`New features: ${plan.features.map((x) => x.name).join(', ')}`);
  if (plan.actions.length) lines.push(`New actions: ${plan.actions.join(', ')}`);
  if (plan.todo.length) lines.push(`Then ${plural(plan.todo.length, 'thing')} to do, listed on the Sheet`);
  return lines;
}

/** The button on a to-do item, by the form it opens. */
export const TODO_BUTTON: Record<Exclude<TodoForm, ''>, string> = {
  character: 'Edit details',
  spell: 'Add spell',
  feature: 'Add feature',
  ability: 'Add action',
};
