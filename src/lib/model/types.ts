/**
 * The character document. One JSON document per character, as in the prototype.
 * Field names are clearer versions of the prototype's (SPEC section 5); the meaning is the same.
 */

/** What using something costs. `free` = no action needed, `long` = longer than a turn. */
export type Cost = 'action' | 'bonus' | 'reaction' | 'free' | 'long';

/** The three coins on the combat card: action, bonus action, reaction. */
export type CoinKey = 'a' | 'b' | 'r';

export type ResetOn = 'short' | 'long' | 'none';

export type SkinId = 'harbor' | 'midnight' | 'hearth' | 'storm' | 'forge' | 'corsair' | 'lighthouse' | 'sailcloth';

export type AbilityKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

/** Body spots on the Equipped view, plus `other` (equipped, no body spot) and '' (not equipped). */
export type BodySpot =
  | 'head'
  | 'neck'
  | 'back'
  | 'body'
  | 'hands'
  | 'waist'
  | 'main'
  | 'off'
  | 'ring1'
  | 'ring2'
  | 'feet'
  | 'other'
  | '';

/** One actor's action economy for the current round. */
export interface Turn {
  /** Spent flags for action, bonus action and reaction. */
  a: boolean;
  b: boolean;
  r: boolean;
  /** Feet moved this round. */
  moved: number;
  /** Extra feet from Dash this round (a speed's worth per Dash). */
  dash: number;
  /** Extra actions waiting (Action Surge used before the action, or in the middle of an Attack action). */
  extra: number;
  /** Attacks left in the current Attack action (Extra Attack, Multiattack). */
  atk: number;
  /** Name of the spell a spell slot was spent on this turn ('' if none). */
  slotSpell: string;
}

export interface HitPoints {
  cur: number;
  max: number;
  temp: number;
}

export interface Resource {
  id: string;
  name: string;
  max: number;
  used: number;
  reset: ResetOn;
  /**
   * For a resource that comes back on a long rest: how many uses a short rest also gives back
   * (2024 Rage and Channel Divinity regain one). Ignored when `reset` is 'short' (all come back).
   */
  shortRegain: number;
  /**
   * An optional recovery offered on a short rest: one use of this resource gives back `refillAmount`
   * spent uses of the resource with id `refillId` (Sorcerous Restoration refills Sorcery Points). '' for none.
   */
  refillId: string;
  refillAmount: number;
  desc: string;
}

/** Hit dice: one per level, of the class's size. Spent on short rests; a long rest gives them all back (2024). */
export interface HitDice {
  /** Die size: 6, 8, 10 or 12. */
  die: number;
  used: number;
}

/** Death saving throws while at 0 hit points: three successes is stable, three failures is dead. */
export interface DeathSaves {
  success: number;
  fail: number;
}

export interface Ability {
  id: string;
  name: string;
  cost: Cost;
  /** Roll or effect line, e.g. "+5 to hit, 1d8+3". */
  detail: string;
  /** Linked resource id ('' for none) and how many it spends per use. */
  resId: string;
  resCost: number;
  /** Counts against attacks per Attack action. */
  attack: boolean;
  /** Using it gives back this coin (Action Surge gives back 'a'). */
  grants: CoinKey | '';
  desc: string;
  /** Starred: also shown under Favourites on the Actions tab. */
  fav: boolean;
}

export interface Spell {
  id: string;
  name: string;
  /** 0 for a cantrip. */
  level: number;
  cost: Cost;
  range: string;
  duration: string;
  detail: string;
  conc: boolean;
  ritual: boolean;
  prepared: boolean;
  desc: string;
  /** Starred: also shown under Favourites on the Actions tab. */
  fav: boolean;
}

export interface Item {
  id: string;
  name: string;
  qty: number;
  consumable: boolean;
  /** What using a consumable takes. */
  cost: Cost;
  slot: BodySpot;
  desc: string;
  /** Starred: also shown under Favourites on the Actions tab. */
  fav: boolean;
  /** A consumable listed on the Actions tab (on unless the player hides it). */
  quick: boolean;
}

export interface Coins {
  gp: number;
  sp: number;
  cp: number;
}

/** A lasting spell effect on the combat card's Active row. */
export interface Effect {
  id: string;
  name: string;
  conc: boolean;
  /** Rounds left, or null when the duration couldn't be parsed (tracked with no countdown). */
  rounds: number | null;
}

export interface Feature {
  id: string;
  name: string;
  desc: string;
}

/**
 * A subclass feature the level-up wizard adds at its level, for a subclass that isn't in the SRD
 * (Tempest, Wild Magic, Divine Soul). Kept with the character, so the app's public code holds no
 * non-SRD rules text.
 */
export interface SubclassFeature {
  level: number;
  name: string;
  desc: string;
  /** Uses it brings: a number, or an ability modifier (at least 1). */
  resource: { name: string; max: number | AbilityKey; reset: ResetOn; shortRegain: number } | null;
  /** An action it brings. `uses` names an existing resource it spends from; '' spends the feature's own. */
  action: { name: string; cost: Cost; detail: string; resCost: number; uses: string } | null;
}

/** The form a to-do item opens: character details, a new spell, a new feature, a new action, or none. */
export type TodoForm = 'character' | 'spell' | 'feature' | 'ability' | '';

/** Something left to do after levelling up (choose a feat, add a subclass feature...). */
export interface TodoItem {
  id: string;
  /** The level it came from. */
  level: number;
  text: string;
  form: TodoForm;
}

/** The parts of a journal entry beyond its title, in the order they show. */
export const JOURNAL_PARTS = ['summary', 'events', 'npcs', 'places', 'quests', 'loot', 'followUps'] as const;
export type JournalPart = (typeof JOURNAL_PARTS)[number];

/** One session in the character's journal. */
export interface JournalEntry extends Record<JournalPart, string> {
  id: string;
  /** Session number, or 0 when not given. */
  session: number;
  /** The date played, as YYYY-MM-DD ('' if not set). */
  date: string;
  title: string;
  /** Comma-separated. */
  tags: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompanionAction {
  id: string;
  name: string;
  cost: Cost;
  detail: string;
  attack: boolean;
  desc: string;
}

export interface Companion {
  id: string;
  name: string;
  kind: string;
  portrait: string;
  hp: { cur: number; max: number };
  ac: number;
  speed: number;
  /** Attacks per Attack action (Multiattack). */
  attacks: number;
  desc: string;
  actions: CompanionAction[];
  turn: Turn;
}

export interface Character {
  /** Document format version, for future migrations. */
  v: 1;
  id: string;
  name: string;
  species: string;
  className: string;
  level: number;
  background: string;
  skin: SkinId;
  portrait: string;
  /** True for the bundled example until the player changes anything. */
  example: boolean;

  hp: HitPoints;
  hitDice: HitDice;
  deathSaves: DeathSaves;
  /** Short rests taken since the last long rest (the table allows SHORT_REST_LIMIT). */
  shortRests: number;
  ac: number;
  speed: number;
  initBonus: number;
  prof: number;
  /** Attacks per Attack action (2 with Extra Attack). */
  attacks: number;
  abilities: Record<AbilityKey, number>;
  saves: AbilityKey[];
  skills: string[];
  /** Skills with Expertise (double proficiency). Always also in `skills`. */
  expertise: string[];
  spellAbility: AbilityKey | '';

  /** Spell slots per level (index 0 = 1st level) and how many are used. */
  slots: number[];
  slotsUsed: number[];
  resources: Resource[];
  actions: Ability[];
  spells: Spell[];
  items: Item[];
  coins: Coins;

  conditions: string[];
  /** Name of the spell being concentrated on ('' if none). */
  concentration: string;
  effects: Effect[];
  features: Feature[];
  notes: string;
  /** Session entries, newest first when shown. */
  journal: JournalEntry[];
  /** What is left to do after levelling up, shown on the Sheet until ticked off. */
  todo: TodoItem[];
  /** Features of a non-SRD subclass for the level-up wizard to add. */
  subclassFeatures: SubclassFeature[];
  bodySex: 'm' | 'f';
  bodySize: 's' | 'm' | 'l';
  companions: Companion[];

  /** Combat state, saved with the character so a refresh mid-fight loses nothing. 0 = out of combat. */
  round: number;
  roundLog: string[];
  turn: Turn;
}

/** The party a player belongs to, with its shared purse (in copper). Shared data, not part of a character. */
export interface Party {
  id: string;
  name: string;
  copper: number;
}

/** An item in the party's group inventory. */
export interface GroupItem {
  id: string;
  name: string;
  qty: number;
  consumable: boolean;
  cost: Cost;
  desc: string;
  /** Username of whoever changed it last. */
  changedBy: string;
  updatedAt: string;
}

/** The character's own id on the combat card's actor switch. Companions use their own ids. */
export const PC = 'pc';
