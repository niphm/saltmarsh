/* Edit mode's other controls: themes, proficiency, the body figure, portraits, and new or deleted characters. */
import { ABILITY_KEYS, blankCharacter } from '../model/character';
import { PC, type AbilityKey, type Character, type SkinId } from '../model/types';
import { SKILLS } from './constants';
import { fail, ok, type Result } from './result';

/* ---------- themes ---------- */

/** The themes, in the order the swatches show. Each has a CSS file in src/styles/themes/. */
export const SKINS: { id: SkinId; name: string }[] = [
  { id: 'tide', name: 'Tidewater' },
  { id: 'ember', name: 'Ember' },
  { id: 'fey', name: 'Feywild' },
  { id: 'vellum', name: 'Vellum' },
];

export const skinChoices = (c: Character): { id: SkinId; name: string; on: boolean }[] =>
  SKINS.map((s) => ({ ...s, on: s.id === c.skin }));

/** Change theme. Quiet: the change is plain to see and one tap undoes it. */
export function setSkin(c: Character, skin: SkinId): Result {
  if (!SKINS.some((s) => s.id === skin)) return fail('That theme is not available.');
  c.skin = skin;
  return ok();
}

/** "Keep as mine" on the example character. Any change does the same (app state clears `example`). */
export const keepCharacter = (): Result => ok();

/* ---------- proficiency on the Sheet ---------- */

export function toggleSave(c: Character, key: AbilityKey): Result {
  if (!ABILITY_KEYS.includes(key)) return fail('No such saving throw.');
  c.saves = c.saves.includes(key) ? c.saves.filter((k) => k !== key) : ABILITY_KEYS.filter((k) => k === key || c.saves.includes(k));
  return ok();
}

export function toggleSkill(c: Character, name: string): Result {
  if (!SKILLS.some(([n]) => n === name)) return fail('No such skill.');
  c.skills = c.skills.includes(name) ? c.skills.filter((n) => n !== name) : SKILLS.map(([n]) => n).filter((n) => n === name || c.skills.includes(n));
  return ok();
}

/* ---------- the body figure on the Equipped tab ---------- */

export interface BodyChoice<T extends string> {
  value: T;
  label: string;
  on: boolean;
}

export function bodyChoices(c: Character): { sex: BodyChoice<'m' | 'f'>[]; size: BodyChoice<'s' | 'm' | 'l'>[] } {
  return {
    sex: (
      [
        ['m', 'Male'],
        ['f', 'Female'],
      ] as const
    ).map(([value, label]) => ({ value, label, on: c.bodySex === value })),
    size: (
      [
        ['s', 'Small'],
        ['m', 'Medium'],
        ['l', 'Large'],
      ] as const
    ).map(([value, label]) => ({ value, label, on: c.bodySize === value })),
  };
}

export function setBodySex(c: Character, sex: 'm' | 'f'): Result {
  if (sex !== 'm' && sex !== 'f') return fail('No such body.');
  c.bodySex = sex;
  return ok();
}

export function setBodySize(c: Character, size: 's' | 'm' | 'l'): Result {
  if (!['s', 'm', 'l'].includes(size)) return fail('No such size.');
  c.bodySize = size;
  return ok();
}

/* ---------- portraits ---------- */

/** Pictures are cropped to these sizes: the character 3:4, companions square. */
export const PORTRAIT_SIZE = { pc: { w: 420, h: 560 }, companion: { w: 256, h: 256 } } as const;
export const PORTRAIT_QUALITY = 0.82;

/**
 * The part of a picture to keep: as much as fits the target shape, centred across and biased towards
 * the top (faces are usually in the top half).
 */
export function portraitCrop(imgW: number, imgH: number, w: number, h: number): { sx: number; sy: number; sw: number; sh: number } {
  const r = Math.min(imgW / w, imgH / h);
  const sw = w * r;
  const sh = h * r;
  return { sx: (imgW - sw) / 2, sy: (imgH - sh) * 0.2, sw, sh };
}

/** Set the picture for the character (PC) or a companion, as an image data URL. */
export function setPortrait(c: Character, target: string, dataUrl: string): Result {
  if (!dataUrl.startsWith('data:image/')) return fail('That file could not be read as an image. Try a JPEG or PNG.');
  if (target === PC) c.portrait = dataUrl;
  else {
    const p = c.companions.find((x) => x.id === target);
    if (!p) return fail('That companion is gone.');
    p.portrait = dataUrl;
  }
  return ok('Picture updated.');
}

/* ---------- new and deleted characters ---------- */

/** A new blank character in the same theme as the one on screen. */
export function newCharacter(from?: Character): Character {
  const c = blankCharacter();
  if (from) c.skin = from.skin;
  return c;
}

export function deleteCharacterWarning(c: Character): { title: string; message: string; confirmLabel: string } {
  const pets = c.companions.length ? ' and its companions' : '';
  return {
    title: `Delete ${c.name}?`,
    message: `This removes the character${pets} from this device. It cannot be undone.`,
    confirmLabel: 'Delete for good',
  };
}

/** The list without a character. Never empty: deleting the last one leaves a new blank character. */
export function withoutCharacter(list: Character[], id: string): Character[] {
  const rest = list.filter((c) => c.id !== id);
  return rest.length ? rest : [newCharacter(list.find((c) => c.id === id))];
}
