/* Inventory and the Equipped body view. Both are views of the same `slot` field on an item. */
import { BODIES, type BodySpotKey } from '../data/bodies';
import type { BodySpot, Character, Item } from '../model/types';
import { COST_LABEL } from './constants';
import { fail, ok, type Result } from './result';

/**
 * The eleven body spots, with where each card sits on the 720 × 600 figure:
 * its side and its vertical centre in figure units.
 */
export const BODY_SPOTS: { key: BodySpotKey; label: string; side: 'L' | 'R'; y: number }[] = [
  { key: 'head', label: 'Head', side: 'L', y: 50 },
  { key: 'back', label: 'Back / cloak', side: 'L', y: 145 },
  { key: 'hands', label: 'Hands / arms', side: 'L', y: 240 },
  { key: 'main', label: 'Main hand', side: 'L', y: 335 },
  { key: 'ring1', label: 'Ring, left', side: 'L', y: 430 },
  { key: 'feet', label: 'Feet', side: 'L', y: 535 },
  { key: 'neck', label: 'Neck', side: 'R', y: 95 },
  { key: 'body', label: 'Armor / body', side: 'R', y: 190 },
  { key: 'waist', label: 'Waist', side: 'R', y: 285 },
  { key: 'off', label: 'Off hand', side: 'R', y: 380 },
  { key: 'ring2', label: 'Ring, right', side: 'R', y: 475 },
];

/** "Main hand"; "Equipped" for an item equipped with no body spot; '' when not equipped. */
export function spotLabel(slot: BodySpot): string {
  if (!slot) return '';
  if (slot === 'other') return 'Equipped';
  return BODY_SPOTS.find((s) => s.key === slot)?.label ?? 'Equipped';
}

const findItem = (c: Character, id: string): Item | undefined => c.items.find((i) => i.id === id);

/* ---------- Inventory tab ---------- */

export interface ItemRow {
  id: string;
  name: string;
  desc: string;
  qty: number;
  /** Where it's worn ('' when not equipped). */
  worn: string;
  equipped: boolean;
  /** Consumables: what using one takes, e.g. "Bonus action". */
  costLabel: string;
  canUse: boolean;
  /** A consumable with none left is dimmed. */
  dim: boolean;
  /** "2 left", for lists without the − and + buttons (the Actions tab). */
  left: string;
  fav: boolean;
}

export const itemRow = (x: Item): ItemRow => ({
  id: x.id,
  name: x.name,
  desc: x.desc,
  qty: x.qty,
  worn: spotLabel(x.slot),
  equipped: !!x.slot,
  costLabel: x.consumable ? COST_LABEL[x.cost] : '',
  canUse: x.consumable && x.qty > 0,
  dim: x.consumable && x.qty < 1,
  left: x.consumable ? (x.qty ? `${x.qty} left` : 'None left') : x.qty > 1 ? `${x.qty} carried` : '',
  fav: x.fav,
});

export function inventoryView(c: Character): { consumables: ItemRow[]; gear: ItemRow[] } {
  return { consumables: c.items.filter((x) => x.consumable).map(itemRow), gear: c.items.filter((x) => !x.consumable).map(itemRow) };
}

/** The − and + beside an item's count. */
export function adjustItemQty(c: Character, id: string, delta: number): Result {
  const x = findItem(c, id);
  if (!x) return fail('That item is gone.');
  const next = Math.max(0, x.qty + delta);
  if (next === x.qty) return fail(`No ${x.name} left.`);
  x.qty = next;
  return ok(`${x.name}: ${next}.`);
}

/* ---------- equipping ---------- */

/** Put an item on a spot (or 'other', equipped with no body spot). One item per body spot. */
export function wear(c: Character, x: Item, spot: Exclude<BodySpot, ''>): Item | undefined {
  const old = spot === 'other' ? undefined : c.items.find((i) => i !== x && i.slot === spot);
  if (old) old.slot = '';
  x.slot = spot;
  return old;
}

export function equipItem(c: Character, id: string, spot: Exclude<BodySpot, ''>): Result {
  const x = findItem(c, id);
  if (!x) return fail('That item is gone.');
  if (x.consumable) return fail(`${x.name} is a consumable. Use it instead.`);
  const old = wear(c, x, spot);
  return ok(`${x.name}: ${spotLabel(spot)}.` + (old ? ` ${old.name} unequipped.` : ''));
}

export function unequipItem(c: Character, id: string): Result {
  const x = findItem(c, id);
  if (!x) return fail('That item is gone.');
  if (!x.slot) return fail(`${x.name} isn't equipped.`);
  x.slot = '';
  return ok(`Unequipped ${x.name}.`);
}

/** Tapping a spot on the body: put an item there, or clear it ('' for nothing). The item moves from wherever it was. */
export function setSpot(c: Character, spot: BodySpotKey, itemId: string): Result {
  const label = spotLabel(spot);
  const now = c.items.find((i) => i.slot === spot);
  if (!itemId) {
    if (!now) return fail(`${label} is already empty.`);
    now.slot = '';
    return ok(`Unequipped ${now.name}.`);
  }
  const x = findItem(c, itemId);
  if (!x) return fail('That item is gone.');
  if (x.consumable) return fail(`${x.name} is a consumable. Use it instead.`);
  if (x === now) return fail(`${x.name} is already there.`);
  const old = wear(c, x, spot);
  return ok(`${x.name}: ${label}.` + (old ? ` ${old.name} unequipped.` : ''));
}

export interface ChoiceOption {
  value: string;
  label: string;
  note: string;
  current: boolean;
}

/** Body spots from head to feet, for lists (the figure's cards go down one side, then the other). */
const HEAD_TO_FEET: BodySpotKey[] = ['head', 'neck', 'back', 'body', 'hands', 'waist', 'main', 'off', 'ring1', 'ring2', 'feet'];

/** The Equip dialog from the Inventory: every body spot, head to feet (saying what it replaces), then "No body spot". */
export function equipChoices(c: Character, id: string): ChoiceOption[] {
  const x = findItem(c, id);
  const ordered = HEAD_TO_FEET.flatMap((k) => BODY_SPOTS.filter((s) => s.key === k));
  const spots = ordered.map((s) => {
    const there = c.items.find((i) => i.slot === s.key && i !== x);
    return { value: s.key, label: s.label, note: there ? `replaces ${there.name}` : '', current: x?.slot === s.key };
  });
  return [...spots, { value: 'other', label: 'No body spot', note: 'equipped, not shown on the body', current: x?.slot === 'other' }];
}

/** The dialog from a spot on the body: Nothing, then every piece of gear (saying where it is now). */
export function spotChoices(c: Character, spot: BodySpotKey): ChoiceOption[] {
  const gear = c.items
    .filter((i) => !i.consumable)
    .map((i) => ({
      value: i.id,
      label: i.name,
      note: i.slot && i.slot !== spot ? `now: ${spotLabel(i.slot)}` : '',
      current: i.slot === spot,
    }));
  const empty = !c.items.some((i) => i.slot === spot);
  return [{ value: '', label: 'Nothing', note: '', current: empty }, ...gear];
}

/* ---------- Equipped body view ---------- */

export interface BodySpotView {
  key: BodySpotKey;
  label: string;
  side: 'L' | 'R';
  /** Card position: vertical centre as a percentage of the figure's height. */
  top: number;
  item: string;
  /** Leader line from the card's edge to the marker, in figure units. */
  line: { x1: number; y1: number; x2: number; y2: number };
}

export interface BodyView {
  /** SVG transform that places the outline art in the 720 × 600 figure. */
  transform: string;
  paths: string[];
  spots: BodySpotView[];
  /** Equipped items with no body spot, listed under the figure. */
  other: { id: string; name: string; desc: string }[];
}

/** Outline height as a share of the figure for each size category (compressed so Small stays tappable). */
const SIZE_SCALE = { s: 0.62, m: 0.8, l: 1 } as const;
const FIGURE = { w: 720, h: 600, usable: 548 };
/** Where leader lines leave the cards (the cards are 29% of 720 wide). */
const CARD_EDGE = { L: 209, R: 511 };

export function bodyView(c: Character): BodyView {
  const b = BODIES[c.bodySex];
  const s = (FIGURE.usable * SIZE_SCALE[c.bodySize]) / b.bb[3];
  const tx = FIGURE.w / 2 - b.cx * s;
  const ty = FIGURE.h / 2 - (b.bb[1] + b.bb[3] / 2) * s;
  const spots = BODY_SPOTS.map((spot) => {
    const [ax, ay] = b.a[spot.key];
    return {
      key: spot.key,
      label: spot.label,
      side: spot.side,
      top: (spot.y / FIGURE.h) * 100,
      item: c.items.find((i) => i.slot === spot.key)?.name ?? '',
      line: { x1: CARD_EDGE[spot.side], y1: spot.y, x2: Math.round(tx + ax * s), y2: Math.round(ty + ay * s) },
    };
  });
  return {
    transform: `translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(${s.toFixed(4)})`,
    paths: b.d,
    spots,
    other: c.items.filter((i) => i.slot === 'other').map((i) => ({ id: i.id, name: i.name, desc: i.desc })),
  };
}
