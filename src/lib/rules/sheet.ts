import { ABILITY_KEYS } from '../model/character';
import type { AbilityKey, Character } from '../model/types';
import { ABILITY_NAMES, SKILLS, signed } from './constants';
import { ok, type Result } from './result';
import { abilityMod } from './spells';

export interface SheetView {
  abilities: { key: AbilityKey; name: string; score: number; mod: string }[];
  saves: { key: AbilityKey; name: string; bonus: string; proficient: boolean }[];
  skills: { name: string; ability: AbilityKey; bonus: string; proficient: boolean; expertise: boolean }[];
  features: { id: string; name: string; desc: string }[];
}

/** Ability scores and modifiers, saving throws and skills (modifier plus proficiency, doubled with Expertise). */
export function sheetView(c: Character): SheetView {
  const mod = (k: AbilityKey) => abilityMod(c.abilities[k]);
  return {
    abilities: ABILITY_KEYS.map((k) => ({ key: k, name: ABILITY_NAMES[k], score: c.abilities[k], mod: signed(mod(k)) })),
    saves: ABILITY_KEYS.map((k) => {
      const proficient = c.saves.includes(k);
      return { key: k, name: ABILITY_NAMES[k], bonus: signed(mod(k) + (proficient ? c.prof : 0)), proficient };
    }),
    skills: SKILLS.map(([name, k]) => {
      const proficient = c.skills.includes(name);
      const expertise = proficient && c.expertise.includes(name);
      return { name, ability: k, bonus: signed(mod(k) + (expertise ? 2 : proficient ? 1 : 0) * c.prof), proficient, expertise };
    }),
    features: c.features.map((f) => ({ id: f.id, name: f.name, desc: f.desc })),
  };
}

/** Free-text notes. Saved quietly as the player types (no message). */
export function setNotes(c: Character, notes: string): Result {
  c.notes = notes;
  return ok();
}
