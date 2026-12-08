/*
 * The group inventory: items and a purse shared by the party (wish list Phase B). The items live in their
 * own table, not in a character, so these functions work on plain lists; moving an item between a
 * character and the group is two steps, one on each side (giveItem and takeItem change the character).
 */
import { newId } from '../model/character';
import type { Character, Cost, GroupItem, Item } from '../model/types';
import { COIN_TYPES, purseFrom, purseText, type CoinType } from './coins';
import { COST_LABEL, MAX_AMOUNT } from './constants';
import type { EditForm, FormValues } from './forms';
import type { ChoiceOption } from './items';
import { fail, ok, type Result } from './result';

const COSTS = Object.keys(COST_LABEL) as Cost[];

export interface GroupRow {
  id: string;
  name: string;
  desc: string;
  qty: number;
  /** Consumables: what using one takes. */
  costLabel: string;
  /** None left: dimmed. */
  dim: boolean;
  /** "Last changed by tidewick". */
  note: string;
}

function groupRow(x: GroupItem, me: string): GroupRow {
  const note = x.changedBy ? `Last changed by ${x.changedBy === me ? 'you' : x.changedBy}.` : '';
  return {
    id: x.id,
    name: x.name,
    // The expanded description ends with who changed it last.
    desc: [x.desc, note].filter(Boolean).join('\n\n'),
    qty: x.qty,
    costLabel: x.consumable ? COST_LABEL[x.cost] : '',
    dim: x.qty < 1,
    note,
  };
}

const byName = (a: GroupItem, b: GroupItem): number => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

/** The Group view of the Inventory tab: the purse and the items, consumables first, each list by name. */
export function groupView(items: GroupItem[], copper: number, me: string) {
  const coins = purseFrom(copper);
  const sorted = [...items].sort(byName);
  return {
    purse: COIN_TYPES.map((t) => ({ key: t.key, label: t.label, value: coins[t.key] })),
    consumables: sorted.filter((x) => x.consumable).map((x) => groupRow(x, me)),
    gear: sorted.filter((x) => !x.consumable).map((x) => groupRow(x, me)),
  };
}

/* ---------- the shared purse ---------- */

/** How much copper an Add or Spend changes the purse by (negative to spend), or why it can't. */
export function groupCoinDelta(copper: number, kind: 'add' | 'spend', amount: number, type: CoinType): { ok: true; delta: number } | { ok: false; error: string } {
  if (amount <= 0) return { ok: false, error: 'Type an amount first.' };
  const t = COIN_TYPES.find((x) => x.key === type);
  if (!t) return { ok: false, error: 'Pick gold, silver or copper.' };
  const change = Math.min(amount, MAX_AMOUNT) * t.worth;
  if (kind === 'spend' && change > copper) return { ok: false, error: `Not enough coin. The group purse holds ${purseText(purseFrom(copper))}.` };
  return { ok: true, delta: kind === 'spend' ? -change : change };
}

/** The toast after the purse changed on the server. */
export function groupCoinMessage(kind: 'add' | 'spend', amount: number, type: CoinType, copper: number): string {
  const t = COIN_TYPES.find((x) => x.key === type);
  return `${kind === 'spend' ? 'Spent' : 'Added'} ${amount} ${t?.name ?? type} ${kind === 'spend' ? 'from' : 'to'} the group purse. It holds ${purseText(purseFrom(copper))}.`;
}

/* ---------- adding and editing group items ---------- */

/** The fields of a group item that a player sets. */
export type GroupItemFields = Pick<GroupItem, 'name' | 'qty' | 'consumable' | 'cost' | 'desc'>;

export function groupItemForm(x: GroupItem | undefined, consumable = false): EditForm {
  return {
    title: x ? 'Edit group item' : consumable ? 'Add a group consumable' : 'Add a group item',
    message: 'Everyone in the group sees this.',
    canDelete: !!x,
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'qty', label: 'Quantity', type: 'number', min: 0, max: 9999 },
      { key: 'consumable', label: 'Consumable (gets a Use button once taken)', type: 'check', wide: true },
      { key: 'cost', label: 'Using it takes', type: 'select', options: COSTS.map((k) => ({ value: k, label: COST_LABEL[k] })) },
      { key: 'desc', label: 'Description', type: 'textarea' },
    ],
    values: x
      ? { name: x.name, qty: x.qty, consumable: x.consumable, cost: x.cost, desc: x.desc }
      : { name: '', qty: 1, consumable, cost: consumable ? 'bonus' : 'action', desc: '' },
  };
}

/** Read the group item form. */
export function readGroupItem(v: FormValues): { ok: true; fields: GroupItemFields } | { ok: false; error: string } {
  const name = typeof v.name === 'string' ? v.name.trim() : '';
  if (!name) return { ok: false, error: 'Give it a name.' };
  const n = typeof v.qty === 'number' ? v.qty : Number(v.qty);
  const qty = Number.isFinite(n) ? Math.min(9999, Math.max(0, Math.trunc(n))) : 1;
  const cost = COSTS.includes(v.cost as Cost) ? (v.cost as Cost) : 'action';
  return { ok: true, fields: { name, qty, consumable: v.consumable === true, cost, desc: typeof v.desc === 'string' ? v.desc.trim() : '' } };
}

/** A group item with the same name (ignoring case) and kind, to add to instead of making a second row. */
export function matchGroupItem(items: GroupItem[], fields: Pick<GroupItem, 'name' | 'consumable'>): GroupItem | undefined {
  const name = fields.name.trim().toLowerCase();
  return items.find((x) => x.name.trim().toLowerCase() === name && x.consumable === fields.consumable);
}

/* ---------- moving items between a character and the group ---------- */

/** The character's items that can go to the group, for the Give dialog. */
export function giveChoices(c: Character): ChoiceOption[] {
  return c.items
    .filter((x) => x.qty > 0)
    .map((x) => ({
      value: x.id,
      label: x.name,
      note: [x.qty > 1 ? `${x.qty} carried` : '', x.slot ? 'equipped' : ''].filter(Boolean).join(', '),
      current: false,
    }));
}

/** What a given item looks like in the group. */
export const groupCopyOf = (x: Item): GroupItemFields => ({ name: x.name, qty: 1, consumable: x.consumable, cost: x.cost, desc: x.desc });

/**
 * One of a character's items goes to the group (the group side has already been saved). Gear with none
 * left is removed (and so unequipped); a consumable stays at 0, so it keeps its place on the Actions tab.
 */
export function giveItem(c: Character, id: string): Result {
  const x = c.items.find((i) => i.id === id);
  if (!x || x.qty < 1) return fail('That item is gone.');
  x.qty -= 1;
  if (x.qty === 0 && !x.consumable) c.items = c.items.filter((i) => i.id !== id);
  return ok(`Gave 1 ${x.name} to the group.`);
}

/** Items taken from the group join the character's inventory, added to one of the same name if there is one. */
export function takeItem(c: Character, g: Pick<GroupItem, 'name' | 'consumable' | 'cost' | 'desc'>, n: number): Result {
  if (n < 1) return fail('Nothing to take.');
  const name = g.name.trim().toLowerCase();
  const same = c.items.find((x) => x.name.trim().toLowerCase() === name && x.consumable === g.consumable);
  if (same) same.qty += n;
  else c.items.push({ id: newId(), name: g.name, qty: n, consumable: g.consumable, cost: g.cost, slot: '', desc: g.desc, fav: false, quick: true });
  return ok(`Took ${n} ${g.name} from the group.`);
}
