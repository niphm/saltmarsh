/*
 * Bringing a character's data over from the old tracker (wish list Phase C). The old pages saved to this
 * site's localStorage, so the data is read off the player's device; a backup file from the old Data page
 * holds the same keys. What comes over: hit points, used pips and slots, hit dice, death saves, short
 * rests, conditions and concentration, coins, items (matched by name), and journal entries. The old
 * Group inventory can start the shared one, once, while it is empty.
 */
import { OLD_GROUP_KEY, OLD_TRACKERS, type OldTrackerMap } from '../data/oldTracker';
import { newId } from '../model/character';
import type { Character, Cost, Item, JournalEntry } from '../model/types';
import { coinWorth, purseFrom, purseText, purseTotal } from './coins';
import { CONDITIONS, SHORT_REST_LIMIT, ordinal } from './constants';
import type { GroupItemFields } from './group';
import { fail, ok, type Result } from './result';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const whole = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
};
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Reads one old key: its saved value (parsed JSON), or undefined when there is none. */
export type OldStore = (key: string) => unknown;

/** One character's old data, as found. */
export interface OldData {
  map: OldTrackerMap;
  tracker: Obj | null;
  inventory: Obj | null;
  journal: Obj | null;
  group: Obj | null;
}

/** The old pages for this character, matched on the first word of its name. */
export function oldTrackerFor(c: Character): OldTrackerMap | undefined {
  const first = c.name.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  return OLD_TRACKERS.find((m) => m.name === first);
}

/** This character's old data in a store, or null when there is none. */
export function readOldData(c: Character, store: OldStore): OldData | null {
  const map = oldTrackerFor(c);
  if (!map) return null;
  const get = (key: string) => {
    const v = store(key);
    return isObj(v) ? v : null;
  };
  const d = { map, tracker: get(map.keys.tracker), inventory: get(map.keys.inventory), journal: get(map.keys.journal), group: get(OLD_GROUP_KEY) };
  return d.tracker || d.inventory || d.journal ? d : null;
}

/** A store reading the old Data page's backup file ({app, storage: {key: value}}). */
export function backupStore(json: unknown): { ok: true; store: OldStore; character: string } | { ok: false; error: string } {
  if (!isObj(json) || !isObj(json.storage)) return { ok: false, error: "That isn't a backup file from the old tracker's Data page." };
  const storage = json.storage;
  return { ok: true, store: (key) => storage[key] ?? undefined, character: str(json.character) };
}

/* ---------- the plan: what would change, and how ---------- */

interface Step {
  /** What the preview says. */
  line: string;
  apply: (c: Character) => void;
}

const nameKey = (s: string) => s.trim().toLowerCase();
const OLD_COINS = ['pp', 'gp', 'ep', 'sp', 'cp'];

/** Old pips counted per resource id. */
function pipCounts(map: OldTrackerMap, t: Obj): Map<string, number> {
  const counts = new Map<string, number>();
  for (const r of map.resources) {
    const v = t[r.from];
    const n = r.value !== undefined ? (list(v).map(String).includes(r.value) ? 1 : 0) : Array.isArray(v) ? v.length : v === true ? 1 : 0;
    counts.set(r.to, (counts.get(r.to) ?? 0) + n);
  }
  return counts;
}

/** Old free-text conditions, matched against the conditions this app knows. */
export function matchConditions(text: string): { found: string[]; other: string[] } {
  const found: string[] = [];
  const other: string[] = [];
  for (const piece of text.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)) {
    const hit = CONDITIONS.find((n) => piece.toLowerCase().startsWith(n.toLowerCase()));
    if (hit) {
      if (!found.includes(hit)) found.push(hit);
    } else other.push(piece);
  }
  return { found, other };
}

function trackerSteps(c: Character, d: OldData, t: Obj): Step[] {
  const steps: Step[] = [];
  if (typeof t.hp === 'number' || (typeof t.hp === 'string' && t.hp.trim() !== '')) {
    const hp = Math.min(c.hp.max, whole(t.hp));
    if (hp !== c.hp.cur) steps.push({ line: `Hit points: ${hp} of ${c.hp.max} (now ${c.hp.cur})`, apply: (x) => (x.hp.cur = Math.min(x.hp.max, hp)) });
  }

  const counts = pipCounts(d.map, t);
  for (const r of c.resources) {
    const n = counts.get(r.id);
    if (n === undefined) continue;
    const used = Math.min(r.max, n);
    if (used !== r.used)
      steps.push({
        line: `${r.name}: ${used} of ${r.max} used (now ${r.used})`,
        apply: (x) => {
          const y = x.resources.find((z) => z.id === r.id);
          if (y) y.used = Math.min(y.max, used);
        },
      });
  }

  d.map.slots.forEach((key, i) => {
    const max = c.slots[i] ?? 0;
    if (!max) return;
    const used = Math.min(max, list(t[key]).length);
    const now = c.slotsUsed[i] ?? 0;
    if (used !== now) steps.push({ line: `${ordinal(i + 1)} level slots: ${used} of ${max} used (now ${now})`, apply: (x) => (x.slotsUsed[i] = Math.min(x.slots[i] ?? 0, used)) });
  });

  if ('hitDiceUsed' in t) {
    const used = Math.min(c.level, list(t.hitDiceUsed).length);
    if (used !== c.hitDice.used) steps.push({ line: `Hit dice: ${used} of ${c.level} spent (now ${c.hitDice.used})`, apply: (x) => (x.hitDice.used = Math.min(x.level, used)) });
  }

  const success = Math.min(3, list(t.deathSuccess).length);
  const failures = Math.min(3, list(t.deathFail).length);
  if (success !== c.deathSaves.success || failures !== c.deathSaves.fail)
    steps.push({ line: `Death saves: ${success} succeeded, ${failures} failed`, apply: (x) => (x.deathSaves = { success, fail: failures }) });

  if ('shortRestsRemaining' in t) {
    const taken = Math.max(0, Math.min(SHORT_REST_LIMIT, SHORT_REST_LIMIT - whole(t.shortRestsRemaining)));
    if (taken !== c.shortRests) steps.push({ line: `Short rests since the last long rest: ${taken} (now ${c.shortRests})`, apply: (x) => (x.shortRests = taken) });
  }

  const { found, other } = matchConditions(str(t.conditions));
  const missing = found.filter((n) => !c.conditions.includes(n));
  if (missing.length) steps.push({ line: `Conditions: ${missing.join(', ')}`, apply: (x) => (x.conditions = [...x.conditions, ...missing.filter((n) => !x.conditions.includes(n))]) });
  if (other.length) steps.push({ line: `Not a condition this app knows, so left out: ${other.join(', ')}`, apply: () => {} });

  const conc = str(t.concentration);
  if (conc && conc.toLowerCase() !== 'none') {
    const name = c.spells.find((s) => nameKey(s.name) === nameKey(conc))?.name ?? conc;
    if (name !== c.concentration) steps.push({ line: `Concentrating on ${name}`, apply: (x) => (x.concentration = name) });
  }
  return steps;
}

/** The old purse's worth in copper (platinum and electrum included). */
function oldCopper(money: unknown): number {
  const m = isObj(money) ? money : {};
  return OLD_COINS.reduce((sum, k) => sum + whole(m[k]) * coinWorth(k), 0);
}

interface OldItem {
  name: string;
  qty: number;
  consumable: boolean;
  equipped: boolean;
  desc: string;
}

/** The old items, with any listed twice under one name added together. */
function oldItems(v: unknown): OldItem[] {
  const out = new Map<string, OldItem>();
  for (const o of list(isObj(v) ? v.items : undefined)) {
    if (!isObj(o)) continue;
    const name = str(o.name);
    if (!name) continue;
    const qty = whole(o.quantity);
    const prev = out.get(nameKey(name));
    if (prev) {
      prev.qty += qty;
      continue;
    }
    const extra = [str(o.charges) ? `Uses: ${str(o.charges)}` : '', str(o.value) ? `Value: ${str(o.value)}` : '', o.attuned === true ? 'Attuned.' : '']
      .filter(Boolean)
      .join(' ');
    out.set(nameKey(name), {
      name,
      qty,
      consumable: str(o.category) === 'Consumable',
      equipped: o.equipped === true,
      desc: [str(o.notes), extra].filter(Boolean).join('\n'),
    });
  }
  return [...out.values()];
}

/** In 2024 drinking a potion is a bonus action; other consumables take an action until the player says otherwise. */
const costFor = (o: OldItem): Cost => (o.consumable && /^potion\b/i.test(o.name) ? 'bonus' : 'action');

const newItem = (o: OldItem): Item => ({
  id: newId(),
  name: o.name,
  qty: o.qty,
  consumable: o.consumable,
  cost: costFor(o),
  slot: o.equipped && !o.consumable ? 'other' : '',
  desc: o.desc,
  fav: false,
  quick: o.consumable,
});

const few = (names: string[]) => (names.length > 6 ? `${names.slice(0, 6).join(', ')} and ${names.length - 6} more` : names.join(', '));

function inventorySteps(c: Character, inv: Obj): Step[] {
  const steps: Step[] = [];
  if (isObj(inv.money)) {
    const copper = oldCopper(inv.money);
    if (copper !== purseTotal(c.coins)) steps.push({ line: `Coins: ${purseText(purseFrom(copper))} (now ${purseText(c.coins)})`, apply: (x) => (x.coins = purseFrom(copper)) });
  }
  const changed: string[] = [];
  const added: OldItem[] = [];
  const counts: { name: string; qty: number }[] = [];
  for (const o of oldItems(inv)) {
    const same = c.items.find((x) => nameKey(x.name) === nameKey(o.name));
    if (!same) added.push(o);
    else if (same.qty !== o.qty) {
      changed.push(`${same.name} ${same.qty} → ${o.qty}`);
      counts.push({ name: same.name, qty: o.qty });
    }
  }
  if (changed.length)
    steps.push({
      line: `Item counts: ${few(changed)}`,
      apply: (x) => {
        for (const k of counts) {
          const y = x.items.find((z) => nameKey(z.name) === nameKey(k.name));
          if (y) y.qty = k.qty;
        }
      },
    });
  if (added.length)
    steps.push({
      line: `New items: ${few(added.map((o) => (o.qty === 1 ? o.name : `${o.name} ×${o.qty}`)))}`,
      apply: (x) => {
        for (const o of added) if (!x.items.some((z) => nameKey(z.name) === nameKey(o.name))) x.items.push(newItem(o));
      },
    });
  return steps;
}

/** Old journal sessions as entries (old field names: sessionNumber, datePlayed, keyEvents, locations). */
export function oldJournal(v: unknown): JournalEntry[] {
  const out: JournalEntry[] = [];
  for (const s of list(isObj(v) ? v.sessions : undefined)) {
    if (!isObj(s)) continue;
    const date = str(s.datePlayed);
    const e: JournalEntry = {
      id: str(s.id) || newId(),
      session: whole(s.sessionNumber),
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '',
      title: str(s.title) || 'Session',
      summary: str(s.summary),
      events: str(s.keyEvents),
      npcs: str(s.npcs),
      places: str(s.locations),
      quests: str(s.quests),
      loot: str(s.loot),
      followUps: str(s.followUps),
      tags: str(s.tags),
      createdAt: str(s.createdAt),
      updatedAt: str(s.updatedAt),
    };
    out.push(e);
  }
  return out;
}

function journalSteps(c: Character, j: Obj): Step[] {
  const have = new Set(c.journal.map((e) => e.id));
  const fresh = oldJournal(j).filter((e) => !have.has(e.id));
  if (!fresh.length) return [];
  return [
    {
      line: `Journal: ${fresh.length} ${fresh.length === 1 ? 'entry' : 'entries'}`,
      apply: (x) => {
        const ids = new Set(x.journal.map((e) => e.id));
        x.journal.push(...fresh.filter((e) => !ids.has(e.id)).map((e) => ({ ...e })));
      },
    },
  ];
}

function plan(c: Character, d: OldData): Step[] {
  return [
    ...(d.tracker ? trackerSteps(c, d, d.tracker) : []),
    ...(d.inventory ? inventorySteps(c, d.inventory) : []),
    ...(d.journal ? journalSteps(c, d.journal) : []),
  ];
}

/** What bringing the old data over would change, one line each. Empty when this app already matches. */
export const oldImportPreview = (c: Character, d: OldData): string[] => plan(c, d).map((s) => s.line);

/** Bring the old data over: one change, so one Undo. */
export function importOld(c: Character, d: OldData): Result {
  const steps = plan(c, d);
  if (!steps.length) return fail('Nothing to bring over: this character already matches the old tracker.');
  for (const s of steps) s.apply(c);
  return ok('Brought over your old tracker data.');
}

/* ---------- the group inventory ---------- */

/** The old Group inventory, to start the shared one. Null when it holds nothing. */
export function oldGroupSeed(d: OldData): { items: GroupItemFields[]; copper: number; text: string } | null {
  if (!d.group) return null;
  const items = oldItems(d.group).map((o) => ({ name: o.name, qty: o.qty, consumable: o.consumable, cost: costFor(o), desc: o.desc }));
  const copper = oldCopper(d.group.money);
  if (!items.length && !copper) return null;
  const parts = [items.length ? `${items.length} ${items.length === 1 ? 'item' : 'items'}` : '', copper ? purseText(purseFrom(copper)) : ''].filter(Boolean);
  return { items, copper, text: parts.join(' and ') };
}
