import { PC, type Character, type Companion, type Turn } from '../model/types';

/** Anyone with their own action economy on the combat card: the character and each companion. */
export interface Actor {
  id: string;
  name: string;
  speed: number;
  /** Attacks per Attack action. */
  attacks: number;
  /** The live turn object inside the character, so rules can change it. */
  turn: Turn;
  companion: Companion | null;
}

export const shortName = (name: string): string => name.trim().split(/\s+/)[0] || 'Character';

export function actors(c: Character): Actor[] {
  return [
    { id: PC, name: shortName(c.name), speed: c.speed, attacks: c.attacks, turn: c.turn, companion: null },
    ...c.companions.map((p) => ({ id: p.id, name: p.name, speed: p.speed, attacks: p.attacks, turn: p.turn, companion: p })),
  ];
}

export function findActor(c: Character, id: string): Actor | undefined {
  return actors(c).find((a) => a.id === id);
}

/** The actor to show, falling back to the character if `id` no longer exists (a companion was removed). */
export function resolveActor(c: Character, id: string): Actor {
  return findActor(c, id) ?? (actors(c)[0] as Actor);
}
