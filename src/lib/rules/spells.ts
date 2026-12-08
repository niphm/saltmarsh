import { newId } from '../model/character';
import { PC, type Character, type Cost, type Effect, type Spell } from '../model/types';
import { COST_LABEL, costNote, ordinal } from './constants';
import { fail, ok, type Result } from './result';
import { coinNote, log, spendCoin } from './turn';

export const abilityMod = (score: number): number => Math.floor((score - 10) / 2);

/** Spell save DC (8 + proficiency + casting modifier) and spell attack bonus, or null with no casting ability. */
export function spellStats(c: Character): { dc: number; attack: number } | null {
  if (!c.spellAbility) return null;
  const m = abilityMod(c.abilities[c.spellAbility]);
  return { dc: 8 + c.prof + m, attack: c.prof + m };
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  twelve: 12, twenty: 20, thirty: 30,
};
const DURATION =
  /\b(\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|thirty)\s*(rounds?|turns?|minutes?|mins?|hours?|hrs?|days?)\b/;

/**
 * A spell's duration in rounds: 0 for instantaneous, null when it can't be read
 * (tracked with no countdown). 1 minute = 10 rounds, 10 minutes = 100, 1 hour = 600, 1 day = 14400.
 * "Until the end of your next turn" is 1 round.
 */
export function durationToRounds(duration: string): number | null {
  const d = duration.toLowerCase();
  const m = d.match(DURATION);
  if (m) {
    const n = /\d/.test(m[1] as string) ? Number(m[1]) : (NUMBER_WORDS[m[1] as string] ?? 1);
    const unit = m[2] as string;
    if (unit.startsWith('min')) return n * 10;
    if (unit.startsWith('h')) return n * 600;
    if (unit.startsWith('day')) return n * 14400;
    return n; // rounds or turns
  }
  if (/next turn/.test(d)) return 1;
  if (!d.trim() || /instant/.test(d)) return 0;
  return null;
}

export const slotsLeft = (c: Character, level: number): number =>
  Math.max(0, (c.slots[level - 1] ?? 0) - (c.slotsUsed[level - 1] ?? 0));

/** Slots left at the spell's level or higher. */
export function slotsLeftFor(c: Character, s: Spell): number {
  let left = 0;
  for (let i = Math.max(1, s.level); i <= 9; i++) left += slotsLeft(c, i);
  return left;
}

/** What the cast dialog offers. `level` is a slot level, or 'ritual'. */
export type CastLevel = number | 'ritual';

export interface CastOption {
  level: CastLevel;
  label: string;
  available: boolean;
}

export interface CastDialogView {
  title: string;
  detail: string;
  options: CastOption[];
  /** Shown instead of options when there is nothing to pick. */
  empty: string;
  /** For the folded "Change casting time" override. */
  defaultCost: Cost;
  costChoices: { value: Cost; label: string }[];
}

export function castDialog(c: Character, s: Spell): CastDialogView {
  const options: CastOption[] = [];
  for (let i = s.level; i <= 9; i++) {
    const max = c.slots[i - 1] ?? 0;
    if (max <= 0) continue;
    const left = slotsLeft(c, i);
    options.push({
      level: i,
      label: `Use a ${ordinal(i)} level slot${i > s.level ? ' (upcast)' : ''} · ${left} left`,
      available: left > 0,
    });
  }
  if (s.ritual) options.push({ level: 'ritual', label: 'Cast as a ritual (no slot, 10 minutes longer)', available: true });
  return {
    title: `Cast ${s.name}`,
    detail: s.detail,
    options,
    empty: !options.length
      ? `No spell slots of ${ordinal(s.level)} level or higher. Set them up in edit mode.`
      : options.some((o) => o.available)
        ? ''
        : `No spell slots of ${ordinal(s.level)} level or higher left. A long rest brings them back.`,
    defaultCost: s.cost,
    costChoices: (Object.keys(COST_LABEL) as Cost[]).map((value) => ({ value, label: COST_LABEL[value] })),
  };
}

/**
 * How a Cast tap proceeds. Cantrips cast now. From a coin menu, a leveled spell casts now when exactly
 * one slot level can pay for it and it isn't a ritual. Everything else opens the cast dialog.
 */
export function castPlan(
  c: Character,
  s: Spell,
  fromMenu: boolean,
): { kind: 'now'; level: number; cost: Cost } | { kind: 'dialog' } {
  if (s.level === 0) return { kind: 'now', level: 0, cost: s.cost };
  if (fromMenu && !s.ritual) {
    const usable: number[] = [];
    for (let i = s.level; i <= 9; i++) if (slotsLeft(c, i) > 0) usable.push(i);
    if (usable.length === 1) return { kind: 'now', level: usable[0] as number, cost: s.cost };
  }
  return { kind: 'dialog' };
}

/** Warnings to confirm before casting. Empty means cast straight away. */
export function castWarnings(c: Character, s: Spell, level: CastLevel, cost: Cost): string[] {
  const w: string[] = [];
  const takes = level === 'ritual' ? 'long' : cost;
  if (c.concentration && c.concentration !== s.name && s.conc) {
    w.push(`Casting ${s.name} ends your concentration on ${c.concentration}.`);
  } else if (c.concentration && takes === 'long') {
    w.push(
      `A spell that takes longer than one action needs your concentration while you cast it, so this ends ${c.concentration}.`,
    );
  }
  // 2024: one spell slot per turn. Reaction spells are exempt: the app can't tell whose turn it is.
  // Out of combat there are no turns.
  if (s.level > 0 && level !== 'ritual' && takes !== 'reaction' && c.round > 0 && c.turn.slotSpell) {
    w.push(
      `You already spent a spell slot on ${c.turn.slotSpell} this turn. Under the 2024 rules you can spend only one spell slot per turn.`,
    );
  }
  return w;
}

/** Cast a spell: spend the slot and the matching coin, start any lasting effect, log it. */
export function castSpell(c: Character, spellId: string, level: CastLevel, cost: Cost): Result {
  const s = c.spells.find((x) => x.id === spellId);
  if (!s) return fail('That spell is no longer in the spellbook.');
  if (!s.prepared) return fail(`${s.name} isn't prepared.`);
  const ritual = level === 'ritual';
  if (ritual && !s.ritual) return fail(`${s.name} can't be cast as a ritual.`);
  const usesSlot = s.level > 0 && !ritual;
  const slot = usesSlot ? Math.max(s.level, Number(level)) : 0;
  if (usesSlot && slotsLeft(c, slot) <= 0) return fail(`Can't cast ${s.name}: no ${ordinal(slot)} level slots left.`);

  const takes: Cost = ritual ? 'long' : cost;
  const err = spendCoin(c, PC, takes);
  if (err) return fail(`Can't cast ${s.name}. ${err}`);

  let via = '';
  if (usesSlot) {
    c.slotsUsed[slot - 1] = (c.slotsUsed[slot - 1] ?? 0) + 1;
    if (takes !== 'reaction' && c.round > 0) c.turn.slotSpell = s.name;
    via = ` with a ${ordinal(slot)} level slot (${slot > s.level ? 'upcast, ' : ''}${slotsLeft(c, slot)} left)`;
  } else if (ritual) via = ' as a ritual (no slot)';
  const parts = [`Cast ${s.name}${via}.`, coinNote(c, PC, takes)];

  // Concentration: a new concentration spell replaces the old one; casting anything that takes
  // longer than one action also ends it (the casting itself needs concentration).
  let dropped = '';
  if (s.conc) {
    if (c.concentration && c.concentration !== s.name) dropped = c.concentration;
    c.concentration = s.name;
    parts.push(`Concentrating on ${s.name}${dropped ? `; ${dropped} ended` : ''}.`);
  } else if (c.concentration && takes === 'long') {
    dropped = c.concentration;
    c.concentration = '';
    parts.push(`${dropped} ended: casting this needs your concentration.`);
  }
  const msg = parts.filter(Boolean).join(' ');
  if (s.conc || dropped) c.effects = c.effects.filter((e) => !e.conc);

  const rounds = durationToRounds(s.duration);
  if (s.conc || rounds !== 0) {
    c.effects = c.effects.filter((e) => e.name !== s.name);
    c.effects.push({ id: newId(), name: s.name, conc: s.conc, rounds: rounds === 0 ? null : rounds });
  }
  log(c, s.name + costNote(takes));
  return ok(msg);
}

/* ---------- lasting effects ---------- */

/** "3 rounds left", "9 min left", "1 hour left", or '' for an effect tracked with no countdown. */
export function effectTimeLeft(e: Effect): string {
  if (e.rounds === null) return '';
  const r = e.rounds;
  const hours = Math.round(r / 600);
  return (r <= 20 ? `${r} round${r === 1 ? '' : 's'}` : r < 600 ? `${Math.round(r / 10)} min` : `${hours} hour${hours === 1 ? '' : 's'}`) + ' left';
}

export function effectLabel(e: Effect): string {
  return [e.name + (e.conc ? ' · concentration' : ''), effectTimeLeft(e)].filter(Boolean).join(' · ');
}

export interface ConcentrationView {
  /** Shown for characters with a concentration spell, or while concentrating. */
  show: boolean;
  on: boolean;
  /** "Concentrating on Bless · 9 rounds left", or "Not concentrating." */
  text: string;
}

/** What the Spellbook tab says about concentration. */
export function concentrationView(c: Character): ConcentrationView {
  const e = c.effects.find((x) => x.conc);
  const name = c.concentration || e?.name || '';
  if (!name) return { show: c.spells.some((s) => s.conc), on: false, text: 'Not concentrating.' };
  const left = e ? effectTimeLeft(e) : '';
  return { show: true, on: true, text: `Concentrating on ${name}${left ? ` · ${left}` : ''}` };
}

/** End concentration and its effect. Returns the spell's name, or '' if there was nothing to drop. */
export function dropConcentration(c: Character): string {
  const name = c.concentration;
  c.concentration = '';
  c.effects = c.effects.filter((e) => !e.conc);
  return name;
}

/** Stop concentrating, ending the spell's effect. */
export function endConcentration(c: Character): Result {
  const e = c.effects.find((x) => x.conc);
  const name = c.concentration || e?.name || '';
  if (!name) return fail("You aren't concentrating on anything.");
  dropConcentration(c);
  return ok(`Ended concentration on ${name}.`);
}

export function endEffect(c: Character, effectId: string): Result {
  const e = c.effects.find((x) => x.id === effectId);
  if (!e) return fail('That effect has already ended.');
  c.effects = c.effects.filter((x) => x.id !== effectId);
  if (e.conc) c.concentration = '';
  return ok(`Ended ${e.name}.`);
}
