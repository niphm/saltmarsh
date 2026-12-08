/* Edit mode's other controls: themes, proficiency, the body figure, portraits, and new or deleted characters. */
import { ABILITY_KEYS, blankCharacter } from '../model/character';
import { PC, type AbilityKey, type Character, type SkinId } from '../model/types';
import { ABILITY_NAMES, SKILLS } from './constants';
import { fail, ok, type Result } from './result';

/* ---------- themes ---------- */

/** The themes, in the order the swatches show. Each has a CSS file in src/styles/themes/. */
export const SKINS: { id: SkinId; name: string }[] = [
  { id: 'harbor', name: 'Harbor' },
  { id: 'midnight', name: 'Midnight' },
  { id: 'hearth', name: 'Hearth' },
  { id: 'storm', name: 'Storm' },
  { id: 'forge', name: 'Forge' },
  { id: 'corsair', name: 'Corsair' },
  { id: 'lighthouse', name: 'Lighthouse' },
  { id: 'sailcloth', name: 'Sailcloth' },
];

export const skinChoices = (c: Character): { id: SkinId; name: string; on: boolean }[] =>
  SKINS.map((s) => ({ ...s, on: s.id === c.skin }));

export function setSkin(c: Character, skin: SkinId): Result {
  const s = SKINS.find((x) => x.id === skin);
  if (!s) return fail('That theme is not available.');
  c.skin = skin;
  return ok(`${s.name} theme.`);
}

/** "Keep as mine" on the example character. Any change does the same (app state clears `example`). */
export const keepCharacter = (): Result => ok();

/* ---------- proficiency on the Sheet ---------- */

export function toggleSave(c: Character, key: AbilityKey): Result {
  if (!ABILITY_KEYS.includes(key)) return fail('No such saving throw.');
  const on = !c.saves.includes(key);
  c.saves = on ? ABILITY_KEYS.filter((k) => k === key || c.saves.includes(k)) : c.saves.filter((k) => k !== key);
  return ok(`${on ? 'Proficient' : 'No longer proficient'} in ${ABILITY_NAMES[key]} saving throws.`);
}

/** Tapping a skill in edit mode steps through: not proficient, proficient, Expertise (double proficiency). */
export function toggleSkill(c: Character, name: string): Result {
  if (!SKILLS.some(([n]) => n === name)) return fail('No such skill.');
  const inOrder = (list: string[]) => SKILLS.map(([n]) => n).filter((n) => list.includes(n));
  if (!c.skills.includes(name)) {
    c.skills = inOrder([...c.skills, name]);
    return ok(`Proficient in ${name}.`);
  }
  if (!c.expertise.includes(name)) {
    c.expertise = inOrder([...c.expertise, name]);
    return ok(`Expertise in ${name}.`);
  }
  c.skills = c.skills.filter((n) => n !== name);
  c.expertise = c.expertise.filter((n) => n !== name);
  return ok(`No longer proficient in ${name}.`);
}

/* ---------- the body figure on the Equipped tab ---------- */

export interface BodyChoice<T extends string> {
  value: T;
  label: string;
  on: boolean;
}

const SEX_LABEL = { m: 'Male', f: 'Female' } as const;
const SIZE_LABEL = { s: 'Small', m: 'Medium', l: 'Large' } as const;

export function bodyChoices(c: Character): { sex: BodyChoice<'m' | 'f'>[]; size: BodyChoice<'s' | 'm' | 'l'>[] } {
  return {
    sex: (['m', 'f'] as const).map((value) => ({ value, label: SEX_LABEL[value], on: c.bodySex === value })),
    size: (['s', 'm', 'l'] as const).map((value) => ({ value, label: SIZE_LABEL[value], on: c.bodySize === value })),
  };
}

export function setBodySex(c: Character, sex: 'm' | 'f'): Result {
  if (!(sex in SEX_LABEL)) return fail('No such body.');
  c.bodySex = sex;
  return ok(`Body: ${SEX_LABEL[sex].toLowerCase()}.`);
}

export function setBodySize(c: Character, size: 's' | 'm' | 'l'): Result {
  if (!(size in SIZE_LABEL)) return fail('No such size.');
  c.bodySize = size;
  return ok(`Size: ${SIZE_LABEL[size]}.`);
}

/* ---------- portraits ---------- */

/** Pictures are cropped to these sizes: the character 3:4, companions square. */
export const PORTRAIT_SIZE = { pc: { w: 420, h: 560 }, companion: { w: 256, h: 256 } } as const;
export const PORTRAIT_QUALITY = 0.82;
export const PORTRAIT_UNREADABLE = 'That file could not be read as an image. Try a JPEG or PNG.';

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
  if (!dataUrl.startsWith('data:image/')) return fail(PORTRAIT_UNREADABLE);
  if (target === PC) c.portrait = dataUrl;
  else {
    const p = c.companions.find((x) => x.id === target);
    if (!p) return fail('That companion is gone.');
    p.portrait = dataUrl;
  }
  return ok('Picture updated.');
}

/**
 * Cloud save uploaded a picture: put its Storage path where its data URL was. Quiet, since nothing
 * the player sees changes.
 */
export function swapPortrait(c: Character, from: string, to: string): Result {
  let n = 0;
  if (c.portrait === from) {
    c.portrait = to;
    n++;
  }
  for (const p of c.companions) {
    if (p.portrait === from) {
      p.portrait = to;
      n++;
    }
  }
  return n ? ok() : fail('That picture is no longer used.');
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
    message: `This removes the character${pets} from your account, on every device. It cannot be undone.`,
    confirmLabel: 'Delete for good',
  };
}

/** The list without a character. Never empty: deleting the last one leaves a new blank character. */
export function withoutCharacter(list: Character[], id: string): Character[] {
  const rest = list.filter((c) => c.id !== id);
  return rest.length ? rest : [newCharacter(list.find((c) => c.id === id))];
}
