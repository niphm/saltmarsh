/*
 * The 2024 class tables, for the level-up wizard.
 *
 * The numbers and feature names come from the System Reference Document 5.2.1 (CC-BY-4.0; see
 * THIRD_PARTY_NOTICES.md). The one-line descriptions are short summaries written for this app, not
 * the SRD's text: the book or the SRD has the full rules.
 *
 * Everything here is data. The level-up rules (src/lib/rules/levelup.ts) read it the same way for
 * every class, so a new class or subclass is a new entry here, not new code.
 */
import type { AbilityKey, Cost, ResetOn } from '../model/types';

/** A resource a feature gives. `max` is a number, or an ability modifier (minimum 1). */
export interface NewResource {
  name: string;
  max: number | AbilityKey;
  reset: ResetOn;
  shortRegain?: number;
  desc?: string;
}

/** An action a feature gives, linked to the feature's resource when it has one. */
export interface NewAction {
  name: string;
  cost: Cost;
  detail: string;
  resCost?: number;
  /** The name of a resource the character already has that it spends from (Sorcery Points); otherwise the feature's own. */
  uses?: string;
}

export interface FeatureInfo {
  name: string;
  desc: string;
  resource?: NewResource;
  action?: NewAction;
}

/** A level-table column that is a resource's maximum (Rage, Channel Divinity, Focus Points...). */
export interface ResourceColumn {
  /** The name a new resource gets. */
  name: string;
  /** Other names or ids that mean the same resource on a character (matched ignoring case and spaces). */
  aliases?: string[];
  /** Index 0 = level 1. 0 = not yet. */
  values: number[];
  reset: ResetOn;
  shortRegain?: number;
  desc: string;
  /** For a short-rest refill (Sorcerous Restoration): how much it gives back at each level... */
  refill?: number[];
  /** ...and the column it refills. */
  refills?: string;
}

/** A column that is shown as a reminder when it changes (Rage Damage, Martial Arts die, Sneak Attack). */
export interface NoteColumn {
  label: string;
  values: string[];
  /** What to do about the change. */
  hint: string;
}

export interface SubclassInfo {
  name: string;
  /** Words in the class name that mean this subclass ("Berserker Barbarian", "Path of the Berserker"). */
  match: string[];
  features: Record<number, FeatureInfo[]>;
}

export type Caster = 'full' | 'half' | 'pact' | 'none';

export interface ClassInfo {
  id: string;
  name: string;
  hitDie: number;
  caster: Caster;
  /** Cantrips known and spells prepared at each level (empty for classes without spells). */
  cantrips: number[];
  prepared: number[];
  /** Warlock Pact Magic: how many slots, and their level. */
  pact?: { slots: number[]; level: number[] };
  resources: ResourceColumn[];
  notes: NoteColumn[];
  /** Extra speed from the class (Fast Movement, Unarmored Movement, Roving). */
  speed?: number[];
  /** Attacks per Attack action (Extra Attack). */
  attacks?: number[];
  /** Class features by level. */
  features: Record<number, FeatureInfo[]>;
  /** Levels with an Ability Score Improvement (or, at 19, an Epic Boon). */
  asi: number[];
  subclassLevels: number[];
  subclasses: SubclassInfo[];
}

/** Twenty values from a few steps: steps({ 1: 2, 3: 3 }) holds 2 for levels 1-2 and 3 from level 3. */
function steps<T>(at: Record<number, T>, before: T): T[] {
  const out: T[] = [];
  let v = before;
  for (let lvl = 1; lvl <= 20; lvl++) {
    if (lvl in at) v = at[lvl] as T;
    out.push(v);
  }
  return out;
}

const list = (...v: number[]): number[] => v;
const byLevel = (fn: (level: number) => number): number[] => Array.from({ length: 20 }, (_, i) => fn(i + 1));
const f = (name: string, desc: string, extra: Partial<FeatureInfo> = {}): FeatureInfo => ({ name, desc, ...extra });

/** Proficiency bonus by character level. */
export const PROFICIENCY = byLevel((l) => 2 + Math.floor((l - 1) / 4));

/** Spell slots per level (index 0 = 1st-level slots) for full casters... */
export const FULL_SLOTS: number[][] = [
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

/** ...and for half casters (Paladin, Ranger). */
export const HALF_SLOTS: number[][] = [
  [2],
  [2],
  [3],
  [3],
  [4, 2],
  [4, 2],
  [4, 3],
  [4, 3],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2],
];

/** Features that add hit points every level. Used to suggest the wizard's "extra per level". */
export const HP_PER_LEVEL: Record<string, number> = {
  Tough: 2,
  'Dwarven Toughness': 1,
  'Draconic Resilience': 1,
};

const ASI = [4, 8, 12, 16, 19];
const FULL_PREPARED = list(4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22);
const HALF_PREPARED = list(2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15);
const EXTRA_ATTACK = steps({ 5: 2 }, 1);
const WEAPON_MASTERY = (at: Record<number, number>): NoteColumn => ({
  label: 'Weapon Mastery',
  values: steps(at, 0).map(String),
  hint: 'You can use the mastery of one more kind of weapon.',
});

const extraAttack = f('Extra Attack', 'Attack twice when you take the Attack action.');
const weaponMastery = f('Weapon Mastery', "Use the mastery properties of a few kinds of weapons you're proficient with; swap them after a long rest.");
const evasion = f('Evasion', 'When a Dexterity save would halve the damage, you take none on a success and half on a failure.');
const fightingStyle = f('Fighting Style', 'Gain a Fighting Style feat of your choice.');
const spellcasting = (ability: string) => f('Spellcasting', `Cast spells from your class list, using ${ability}.`);
const moreExpertise = (level: number, n: string) => f(`Expertise (level ${level})`, `Expertise in ${n} more of your skills.`);

export const CLASSES: ClassInfo[] = [
  {
    id: 'barbarian',
    name: 'Barbarian',
    hitDie: 12,
    caster: 'none',
    cantrips: [],
    prepared: [],
    resources: [
      {
        name: 'Rage',
        aliases: ['Rages'],
        values: list(2, 2, 3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6),
        reset: 'long',
        shortRegain: 1,
        desc: 'All come back on a long rest, one on a short rest.',
      },
    ],
    notes: [
      { label: 'Rage Damage', values: steps({ 1: '+2', 9: '+3', 16: '+4' }, '+2'), hint: 'Change the raging damage on your attacks.' },
      WEAPON_MASTERY({ 1: 2, 4: 3, 10: 4 }),
    ],
    speed: steps({ 5: 10 }, 0),
    attacks: EXTRA_ATTACK,
    features: {
      1: [
        f('Rage', 'Bonus Action: resistance to bludgeoning, piercing and slashing, extra damage on Strength attacks, and advantage on Strength checks and saves. No spells or concentration. Keep it going by attacking, forcing a save or a Bonus Action, up to 10 minutes.'),
        f('Unarmored Defense', 'Without armor, your AC is 10 + Dexterity + Constitution. A shield still counts.'),
        weaponMastery,
      ],
      2: [
        f('Danger Sense', "Advantage on Dexterity saves unless you're incapacitated."),
        f('Reckless Attack', 'On your first attack of a turn, take advantage on Strength attacks this turn; attacks against you have advantage until your next turn.'),
      ],
      3: [f('Primal Knowledge', 'One more Barbarian skill. While raging, some Acrobatics, Intimidation, Perception, Stealth and Survival checks can use Strength.')],
      5: [extraAttack, f('Fast Movement', "+10 ft speed while you aren't in heavy armor.")],
      7: [
        f('Feral Instinct', 'Advantage on Initiative rolls.'),
        f('Instinctive Pounce', 'Move up to half your speed as part of the Bonus Action you take to rage.'),
      ],
      9: [f('Brutal Strike', 'With Reckless Attack, give up advantage on one Strength attack; if it hits, it deals 1d10 more and adds a Brutal Strike effect (Forceful Blow or Hamstring Blow).')],
      11: [f('Relentless Rage', 'Dropping to 0 HP while raging: make a DC 10 Constitution save (it goes up by 5 each time until you rest) to go to twice your level in HP instead.')],
      13: [f('Improved Brutal Strike', 'New Brutal Strike effects: Staggering Blow and Sundering Blow.')],
      15: [
        f('Persistent Rage', 'Once per long rest, regain all rages when you roll Initiative. Your Rage lasts 10 minutes without being kept going.', {
          resource: { name: 'Persistent Rage', max: 1, reset: 'long' },
        }),
      ],
      17: [f('Improved Brutal Strike (level 17)', 'Brutal Strike deals 2d10 more, and you can use two effects.')],
      18: [f('Indomitable Might', 'If a Strength check or save totals less than your Strength score, use the score.')],
      20: [f('Primal Champion', '+4 Strength and Constitution, to a maximum of 25.')],
    },
    asi: ASI,
    subclassLevels: [3, 6, 10, 14],
    subclasses: [
      {
        name: 'Path of the Berserker',
        match: ['Berserker'],
        features: {
          3: [f('Frenzy', 'While raging with Reckless Attack, your first Strength hit each turn deals extra damage: as many d6s as your Rage Damage bonus.')],
          6: [f('Mindless Rage', "While raging you can't be charmed or frightened, and raging ends those conditions.")],
          10: [
            f('Retaliation', 'Reaction: when a creature within 5 ft damages you, make one melee attack against it.', {
              action: { name: 'Retaliation', cost: 'reaction', detail: 'One melee attack against whoever hit you' },
            }),
          ],
          14: [
            f('Intimidating Presence', 'Bonus Action: creatures you choose within 30 ft make a Wisdom save or are frightened for a minute. Once per long rest, or spend a Rage to do it again.', {
              resource: { name: 'Intimidating Presence', max: 1, reset: 'long' },
              action: { name: 'Intimidating Presence', cost: 'bonus', detail: 'Wis save or frightened, 30 ft', resCost: 1 },
            }),
          ],
        },
      },
    ],
  },
  {
    id: 'bard',
    name: 'Bard',
    hitDie: 8,
    caster: 'full',
    cantrips: steps({ 1: 2, 4: 3, 10: 4 }, 2),
    prepared: FULL_PREPARED,
    resources: [],
    notes: [{ label: 'Bardic die', values: steps({ 1: 'd6', 5: 'd8', 10: 'd10', 15: 'd12' }, 'd6'), hint: 'Change the die on Bardic Inspiration.' }],
    features: {
      1: [
        f('Bardic Inspiration', 'Bonus Action: give a creature within 60 ft your Bardic die to add to a failed d20 test in the next hour. Uses equal your Charisma modifier per long rest.'),
        spellcasting('Charisma'),
      ],
      2: [
        f('Expertise', 'Expertise in two of your skills.'),
        f('Jack of All Trades', "Add half your proficiency bonus to ability checks you aren't proficient in."),
      ],
      5: [f('Font of Inspiration', 'Bardic Inspiration also comes back on a short rest, and you can spend a spell slot to regain a use.')],
      7: [f('Countercharm', 'Reaction: a creature within 30 ft that fails a save against being charmed or frightened rerolls it with advantage.')],
      9: [moreExpertise(9, 'two')],
      10: [f('Magical Secrets', 'You can prepare spells from the Bard, Cleric, Druid and Wizard lists.')],
      18: [f('Superior Inspiration', 'When you roll Initiative, regain Bardic Inspiration uses until you have two.')],
      20: [f('Words of Creation', 'Power Word Heal and Power Word Kill are always prepared, and each can target a second creature close to the first.')],
    },
    asi: ASI,
    subclassLevels: [3, 6, 14],
    subclasses: [
      {
        name: 'College of Lore',
        match: ['Lore'],
        features: {
          3: [
            f('Bonus Proficiencies', 'Proficiency in three skills of your choice.'),
            f('Cutting Words', "Reaction: spend a Bardic Inspiration to subtract the die from a creature's attack, ability check or damage roll."),
          ],
          6: [f('Magical Discoveries', 'Two spells from the Cleric, Druid or Wizard lists, always prepared.')],
          14: [f('Peerless Skill', 'Add a Bardic die to a failed ability check; the use is spent only if the check then succeeds.')],
        },
      },
    ],
  },
  {
    id: 'cleric',
    name: 'Cleric',
    hitDie: 8,
    caster: 'full',
    cantrips: steps({ 1: 3, 4: 4, 10: 5 }, 3),
    prepared: FULL_PREPARED,
    resources: [
      {
        name: 'Channel Divinity',
        aliases: ['cd'],
        values: steps({ 2: 2, 6: 3, 18: 4 }, 0),
        reset: 'long',
        shortRegain: 1,
        desc: 'All come back on a long rest, one on a short rest.',
      },
    ],
    notes: [],
    features: {
      1: [
        spellcasting('Wisdom'),
        f('Divine Order', 'Choose Protector (heavy armor and martial weapons) or Thaumaturge (an extra cantrip, and Wisdom added to Arcana and Religion).'),
      ],
      2: [f('Channel Divinity', 'Divine Spark (heal, or deal necrotic or radiant damage, 1d8 + Wisdom) and Turn Undead. One use comes back on a short rest.')],
      5: [f('Sear Undead', 'Turn Undead also deals radiant damage: as many d8s as your Wisdom modifier.')],
      7: [f('Blessed Strikes', 'Choose Divine Strike (once per turn, +1d8 necrotic or radiant on a weapon hit) or Potent Spellcasting (add Wisdom to cantrip damage).')],
      10: [
        f('Divine Intervention', 'Magic action, once per long rest: cast a Cleric spell of 5th level or lower without a slot or material components.', {
          resource: { name: 'Divine Intervention', max: 1, reset: 'long' },
        }),
      ],
      14: [f('Improved Blessed Strikes', 'Divine Strike deals 2d8, or Potent Spellcasting also gives temporary hit points when you deal cantrip damage.')],
      20: [f('Greater Divine Intervention', 'Divine Intervention can cast Wish; after that, wait 2d4 long rests to use Divine Intervention again.')],
    },
    asi: ASI,
    subclassLevels: [3, 6, 17],
    subclasses: [
      {
        name: 'Life Domain',
        match: ['Life'],
        features: {
          3: [
            f('Disciple of Life', 'A healing spell cast with a slot heals 2 + the slot level more.'),
            f('Life Domain Spells', 'Extra domain spells are always prepared; check your book for the list.'),
            f('Preserve Life', 'Channel Divinity: share out five times your level in healing among creatures within 30 ft, up to half their hit point maximum.'),
          ],
          6: [f('Blessed Healer', 'When a spell slot heals someone else, you heal 2 + the slot level too.')],
          17: [f('Supreme Healing', 'Healing dice from your spells and Channel Divinity count as their highest number.')],
        },
      },
    ],
  },
  {
    id: 'druid',
    name: 'Druid',
    hitDie: 8,
    caster: 'full',
    cantrips: steps({ 1: 2, 4: 3, 10: 4 }, 2),
    prepared: FULL_PREPARED,
    resources: [
      {
        name: 'Wild Shape',
        values: steps({ 2: 2, 6: 3, 17: 4 }, 0),
        reset: 'long',
        shortRegain: 1,
        desc: 'All come back on a long rest, one on a short rest.',
      },
    ],
    notes: [],
    features: {
      1: [
        spellcasting('Wisdom'),
        f('Druidic', 'You know Druidic, and Speak with Animals is always prepared.'),
        f('Primal Order', 'Choose Magician (an extra cantrip, and Wisdom added to Arcana and Nature) or Warden (martial weapons and medium armor).'),
      ],
      2: [
        f('Wild Shape', 'Bonus Action: become a beast you know for hours equal to half your level. One use comes back on a short rest.'),
        f('Wild Companion', 'Spend a spell slot or a Wild Shape use to cast Find Familiar without material components.'),
      ],
      5: [f('Wild Resurgence', 'Out of Wild Shape uses: spend a slot for one (once per turn). Once per long rest, spend a Wild Shape use for a 1st-level slot.')],
      7: [f('Elemental Fury', 'Choose Potent Spellcasting (add Wisdom to cantrip damage) or Primal Strike (once per turn, +1d8 cold, fire, lightning or thunder on a hit).')],
      15: [f('Improved Elemental Fury', 'Potent Spellcasting cantrips reach 300 ft, or Primal Strike deals 2d8.')],
      18: [f('Beast Spells', "Cast spells while in Wild Shape, except ones with costly material components.")],
      20: [f('Archdruid', 'Regain a Wild Shape use when you roll Initiative with none left, turn Wild Shape uses into spell slots, and age more slowly.')],
    },
    asi: ASI,
    subclassLevels: [3, 6, 10, 14],
    subclasses: [
      {
        name: 'Circle of the Land',
        match: ['Land'],
        features: {
          3: [
            f('Circle of the Land Spells', 'After a long rest, choose a land type; its circle spells are prepared.'),
            f("Land's Aid", 'Magic action, spend a Wild Shape use: 2d6 necrotic in a 10-ft sphere (Constitution save for half), and one creature there heals 2d6.'),
          ],
          6: [f('Natural Recovery', 'Cast one circle spell once per long rest without a slot, and once per long rest regain slots totaling half your level on a short rest.')],
          10: [f("Nature's Ward", "You can't be poisoned, and you resist your land's damage type.")],
          14: [f("Nature's Sanctuary", "Spend a Wild Shape use: a 15-ft cube of spectral trees gives you and allies half cover and your ward's resistance for a minute.")],
        },
      },
    ],
  },
  {
    id: 'fighter',
    name: 'Fighter',
    hitDie: 10,
    caster: 'none',
    cantrips: [],
    prepared: [],
    resources: [
      {
        name: 'Second Wind',
        values: steps({ 1: 2, 4: 3, 10: 4 }, 2),
        reset: 'long',
        shortRegain: 1,
        desc: 'All come back on a long rest, one on a short rest.',
      },
      { name: 'Action Surge', values: steps({ 2: 1, 17: 2 }, 0), reset: 'short', desc: 'Only one per turn.' },
      { name: 'Indomitable', values: steps({ 9: 1, 13: 2, 17: 3 }, 0), reset: 'long', desc: '' },
    ],
    notes: [WEAPON_MASTERY({ 1: 3, 4: 4, 10: 5, 16: 6 })],
    attacks: steps({ 5: 2, 11: 3, 20: 4 }, 1),
    features: {
      1: [
        fightingStyle,
        f('Second Wind', 'Bonus Action: regain 1d10 + your Fighter level in hit points. One use comes back on a short rest.'),
        weaponMastery,
      ],
      2: [
        f('Action Surge', 'Take one more action on your turn (not the Magic action). Comes back on a short rest.', {
          action: { name: 'Action Surge', cost: 'free', detail: 'One more action this turn', resCost: 1 },
        }),
        f('Tactical Mind', "When you fail an ability check, spend a Second Wind use to add 1d10; it isn't spent if you still fail."),
      ],
      5: [extraAttack, f('Tactical Shift', 'When you use Second Wind, move up to half your speed without opportunity attacks.')],
      9: [
        f('Indomitable', 'Reroll a failed saving throw, adding your Fighter level.', {
          action: { name: 'Indomitable', cost: 'free', detail: 'Reroll a failed save, + Fighter level', resCost: 1 },
        }),
        f('Tactical Master', "When you attack, swap your weapon's mastery for Push, Sap or Slow."),
      ],
      11: [f('Two Extra Attacks', 'Attack three times when you take the Attack action.')],
      13: [f('Studied Attacks', 'If you miss a creature, you have advantage on your next attack against it before the end of your next turn.')],
      20: [f('Three Extra Attacks', 'Attack four times when you take the Attack action.')],
    },
    asi: [4, 6, 8, 12, 14, 16, 19],
    subclassLevels: [3, 7, 10, 15, 18],
    subclasses: [
      {
        name: 'Champion',
        match: ['Champion'],
        features: {
          3: [
            f('Improved Critical', 'Your weapon and unarmed attacks score a critical hit on 19 or 20.'),
            f('Remarkable Athlete', 'Advantage on Initiative and Athletics; after a critical hit, move half your speed without opportunity attacks.'),
          ],
          7: [f('Additional Fighting Style', 'Gain another Fighting Style feat.')],
          10: [f('Heroic Warrior', "In combat, gain Heroic Inspiration at the start of your turn if you don't have it.")],
          15: [f('Superior Critical', 'Your weapon and unarmed attacks score a critical hit on 18 to 20.')],
          18: [f('Survivor', 'Advantage on death saves (18 or more counts as a 20); while bloodied, heal 5 + Constitution at the start of your turn.')],
        },
      },
    ],
  },
  {
    id: 'monk',
    name: 'Monk',
    hitDie: 8,
    caster: 'none',
    cantrips: [],
    prepared: [],
    resources: [
      {
        name: 'Focus Points',
        aliases: ['Focus', 'Ki'],
        values: byLevel((l) => (l >= 2 ? l : 0)),
        reset: 'short',
        desc: 'All come back on a short or long rest.',
      },
    ],
    notes: [{ label: 'Martial Arts die', values: steps({ 1: '1d6', 5: '1d8', 11: '1d10', 17: '1d12' }, '1d6'), hint: 'Change the damage on your unarmed strikes and Monk weapons.' }],
    speed: steps({ 2: 10, 6: 15, 10: 20, 14: 25, 18: 30 }, 0),
    attacks: EXTRA_ATTACK,
    features: {
      1: [
        f('Martial Arts', 'With unarmed strikes and Monk weapons, use Dexterity, roll your Martial Arts die, and make an unarmed strike as a Bonus Action.'),
        f('Unarmored Defense', 'Without armor or a shield, your AC is 10 + Dexterity + Wisdom.'),
      ],
      2: [
        f("Monk's Focus", 'Spend Focus Points on Flurry of Blows, Patient Defense and Step of the Wind. All come back on a short rest.'),
        f('Unarmored Movement', "You're faster without armor or a shield; the bonus grows with your level."),
        f('Uncanny Metabolism', 'Once per long rest, when you roll Initiative, regain all Focus Points and heal your Martial Arts die + Monk level.', {
          resource: { name: 'Uncanny Metabolism', max: 1, reset: 'long' },
        }),
      ],
      3: [f('Deflect Attacks', 'Reaction: cut bludgeoning, piercing or slashing damage from an attack by 1d10 + Dexterity + Monk level; if it drops to 0, spend 1 Focus to send it back.')],
      4: [f('Slow Fall', 'Reaction: reduce falling damage by five times your Monk level.')],
      5: [extraAttack, f('Stunning Strike', 'Once per turn on a hit, spend 1 Focus: Constitution save or stunned until your next turn. On a success its speed is halved and your next attack on it has advantage.')],
      6: [f('Empowered Strikes', 'Your unarmed strikes can deal force damage instead of their usual type.')],
      7: [evasion],
      9: [f('Acrobatic Movement', 'Without armor or a shield, move along walls and across liquids on your turn.')],
      10: [
        f('Heightened Focus', 'Flurry of Blows makes three strikes, and Patient Defense and Step of the Wind do more when you spend Focus.'),
        f('Self-Restoration', 'End charmed, frightened or poisoned on yourself at the end of your turn; going without food and drink gives you no exhaustion.'),
      ],
      13: [f('Deflect Energy', 'Deflect Attacks works on any type of damage.')],
      14: [f('Disciplined Survivor', 'Proficiency in every saving throw; spend 1 Focus to reroll a failed save.')],
      15: [f('Perfect Focus', 'When you roll Initiative without using Uncanny Metabolism, and have 3 or fewer Focus Points, go up to 4.')],
      18: [f('Superior Defense', 'Spend 3 Focus: resistance to all damage except force for a minute.')],
      20: [f('Body and Mind', '+4 Dexterity and Wisdom, to a maximum of 25.')],
    },
    asi: ASI,
    subclassLevels: [3, 6, 11, 17],
    subclasses: [
      {
        name: 'Warrior of the Open Hand',
        match: ['Open Hand'],
        features: {
          3: [f('Open Hand Technique', 'When a Flurry of Blows strike hits, also Addle (no reactions), Push it 15 ft or Topple it prone; the last two allow a save.')],
          6: [
            f('Wholeness of Body', 'Bonus Action: heal your Martial Arts die + Wisdom (at least 1). Uses equal your Wisdom modifier (at least 1) per long rest.', {
              resource: { name: 'Wholeness of Body', max: 'wis', reset: 'long' },
              action: { name: 'Wholeness of Body', cost: 'bonus', detail: 'Heal Martial Arts die + Wisdom', resCost: 1 },
            }),
          ],
          11: [f('Fleet Step', 'When you take a Bonus Action other than Step of the Wind, you can also use Step of the Wind.')],
          17: [f('Quivering Palm', 'On an unarmed hit, spend 4 Focus to start vibrations; end them later as an action for 10d12 force (Constitution save for half).')],
        },
      },
    ],
  },
  {
    id: 'paladin',
    name: 'Paladin',
    hitDie: 10,
    caster: 'half',
    cantrips: [],
    prepared: HALF_PREPARED,
    resources: [
      {
        name: 'Lay On Hands',
        values: byLevel((l) => l * 5),
        reset: 'long',
        desc: 'A pool of hit points to heal with; 5 cures poisoned.',
      },
      {
        name: 'Channel Divinity',
        aliases: ['cd'],
        values: steps({ 3: 2, 11: 3 }, 0),
        reset: 'long',
        shortRegain: 1,
        desc: 'All come back on a long rest, one on a short rest.',
      },
    ],
    notes: [],
    attacks: EXTRA_ATTACK,
    features: {
      1: [
        f('Lay On Hands', 'Bonus Action: heal from a pool of five times your level per long rest; spend 5 to end poisoned.'),
        spellcasting('Charisma'),
        weaponMastery,
      ],
      2: [fightingStyle, f("Paladin's Smite", 'Divine Smite is always prepared, and once per long rest you can cast it without a slot.')],
      3: [f('Channel Divinity', 'Divine Sense, plus your oath\'s options. One use comes back on a short rest.')],
      5: [extraAttack, f('Faithful Steed', 'Find Steed is always prepared, and once per long rest you can cast it without a slot.')],
      6: [f('Aura of Protection', "While you're conscious, you and allies within 10 ft add your Charisma modifier to saving throws.")],
      9: [f('Abjure Foes', 'Channel Divinity: creatures you choose within 60 ft make a Wisdom save or are frightened for a minute.')],
      10: [f('Aura of Courage', "You and allies in your aura can't be frightened.")],
      11: [f('Radiant Strikes', 'Your melee weapon and unarmed hits deal 1d8 more radiant damage.')],
      14: [f('Restoring Touch', 'Lay On Hands can also end blinded, charmed, deafened, frightened, paralyzed or stunned, 5 points each.')],
      18: [f('Aura Expansion', 'Your auras reach 30 ft.')],
    },
    asi: ASI,
    subclassLevels: [3, 7, 15, 20],
    subclasses: [
      {
        name: 'Oath of Devotion',
        match: ['Devotion'],
        features: {
          3: [
            f('Oath of Devotion Spells', 'Extra oath spells are always prepared; check your book for the list.'),
            f('Sacred Weapon', 'Channel Divinity: for 10 minutes, add Charisma to attack rolls with a weapon, which can deal radiant damage and gives off light.'),
          ],
          7: [f('Aura of Devotion', "You and allies in your aura can't be charmed.")],
          15: [f('Smite of Protection', 'When you cast Divine Smite, you and allies in your aura have half cover until your next turn.')],
          20: [
            f('Holy Nimbus', 'Bonus Action, once per long rest (or spend a 5th-level slot): for 10 minutes enemies in your aura take radiant damage, and you have advantage on saves against fiends and undead.', {
              resource: { name: 'Holy Nimbus', max: 1, reset: 'long' },
            }),
          ],
        },
      },
    ],
  },
  {
    id: 'ranger',
    name: 'Ranger',
    hitDie: 10,
    caster: 'half',
    cantrips: [],
    prepared: HALF_PREPARED,
    resources: [
      {
        name: 'Favored Enemy',
        aliases: ["Hunter's Mark (free)"],
        values: steps({ 1: 2, 5: 3, 9: 4, 13: 5, 17: 6 }, 2),
        reset: 'long',
        desc: "Free castings of Hunter's Mark.",
      },
    ],
    notes: [],
    speed: steps({ 6: 10 }, 0),
    attacks: EXTRA_ATTACK,
    features: {
      1: [
        spellcasting('Wisdom'),
        f('Favored Enemy', "Hunter's Mark is always prepared, and you can cast it a few times per long rest without a slot."),
        weaponMastery,
      ],
      2: [f('Deft Explorer', 'Expertise in one of your skills, and two more languages.'), fightingStyle],
      5: [extraAttack],
      6: [f('Roving', "+10 ft speed while you aren't in heavy armor, and climb and swim speeds equal to your speed.")],
      9: [moreExpertise(9, 'two')],
      10: [f('Tireless', 'Magic action: temporary hit points of 1d8 + Wisdom, Wisdom modifier times per long rest. A short rest also removes one exhaustion level.', {
        resource: { name: 'Tireless', max: 'wis', reset: 'long' },
      })],
      13: [f('Relentless Hunter', "Taking damage can't break your concentration on Hunter's Mark.")],
      14: [f("Nature's Veil", 'Bonus Action: invisible until the end of your next turn, Wisdom modifier times per long rest.', {
        resource: { name: "Nature's Veil", max: 'wis', reset: 'long' },
      })],
      17: [f('Precise Hunter', "Advantage on attacks against the target of your Hunter's Mark.")],
      18: [f('Feral Senses', 'Blindsight 30 ft.')],
      20: [f('Foe Slayer', "Hunter's Mark's damage die becomes a d10.")],
    },
    asi: ASI,
    subclassLevels: [3, 7, 11, 15],
    subclasses: [
      {
        name: 'Hunter',
        match: ['Hunter'],
        features: {
          3: [
            f("Hunter's Lore", "You know the immunities, resistances and vulnerabilities of your Hunter's Mark target."),
            f("Hunter's Prey", 'Choose Colossus Slayer (once per turn, +1d8 to a hurt target) or Horde Breaker (one more attack on a second creature nearby).'),
          ],
          7: [f('Defensive Tactics', 'Choose Escape the Horde (opportunity attacks against you have disadvantage) or Multiattack Defense.')],
          11: [f("Superior Hunter's Prey", "Once per turn, Hunter's Mark's extra damage also hits a second creature you can see within 30 ft.")],
          15: [f("Superior Hunter's Defense", 'Reaction when you take damage: resistance to that damage type until the end of the turn.')],
        },
      },
    ],
  },
  {
    id: 'rogue',
    name: 'Rogue',
    hitDie: 8,
    caster: 'none',
    cantrips: [],
    prepared: [],
    resources: [],
    notes: [
      { label: 'Sneak Attack', values: byLevel((l) => Math.ceil(l / 2)).map((n) => `${n}d6`), hint: 'Change the Sneak Attack damage on your attacks.' },
    ],
    features: {
      1: [
        f('Expertise', 'Expertise in two of your skills.'),
        f('Sneak Attack', 'Once per turn, extra damage with a finesse or ranged weapon when you have advantage or an ally is next to the target.'),
        f("Thieves' Cant", "You know the rogues' secret code, and one more language."),
        weaponMastery,
      ],
      2: [f('Cunning Action', 'Bonus Action: Dash, Disengage or Hide.')],
      3: [f('Steady Aim', "Bonus Action if you haven't moved: advantage on your next attack this turn, and your speed is 0 until the end of the turn.")],
      5: [
        f('Cunning Strike', 'Give up Sneak Attack dice for an effect: Poison, Trip or Withdraw.'),
        f('Uncanny Dodge', "Reaction: halve the damage of an attack that hits you."),
      ],
      6: [moreExpertise(6, 'two')],
      7: [evasion, f('Reliable Talent', 'On a check with a skill or tool you are proficient in, a d20 roll of 9 or lower counts as 10.')],
      11: [f('Improved Cunning Strike', 'Use two Cunning Strike effects at once.')],
      14: [f('Devious Strikes', 'New Cunning Strike effects: Daze, Knock Out and Obscure.')],
      15: [f('Slippery Mind', 'Proficiency in Wisdom and Charisma saving throws.')],
      18: [f('Elusive', "Attacks against you can't have advantage unless you're incapacitated.")],
      20: [f('Stroke of Luck', 'Once per short rest, turn a failed d20 test into a 20.', { resource: { name: 'Stroke of Luck', max: 1, reset: 'short' } })],
    },
    asi: [4, 8, 10, 12, 16, 19],
    subclassLevels: [3, 9, 13, 17],
    subclasses: [
      {
        name: 'Thief',
        match: ['Thief'],
        features: {
          3: [
            f('Fast Hands', 'Cunning Action can also make a Sleight of Hand check, use thieves\' tools, or use an object.'),
            f('Second-Story Work', 'Climb speed equal to your speed, and jumps can use Dexterity.'),
          ],
          9: [f('Supreme Sneak', 'New Cunning Strike effect: Stealth Attack, which keeps you hidden after the attack.')],
          13: [f('Use Magic Device', 'Attune to four magic items, sometimes keep a charge, and use any spell scroll.')],
          17: [f("Thief's Reflexes", 'Take two turns in the first round of combat.')],
        },
      },
    ],
  },
  {
    id: 'sorcerer',
    name: 'Sorcerer',
    hitDie: 6,
    caster: 'full',
    cantrips: steps({ 1: 4, 4: 5, 10: 6 }, 4),
    prepared: list(2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22),
    resources: [
      {
        name: 'Sorcery Points',
        aliases: ['sp'],
        values: byLevel((l) => (l >= 2 ? l : 0)),
        reset: 'long',
        desc: 'All come back on a long rest.',
      },
      {
        name: 'Innate Sorcery',
        values: steps({ 1: 2 }, 2),
        reset: 'long',
        desc: 'All come back on a long rest.',
      },
      {
        name: 'Sorcerous Restoration',
        values: steps({ 5: 1 }, 0),
        reset: 'long',
        desc: 'On a short rest, regain Sorcery Points up to half your level.',
        refill: byLevel((l) => Math.floor(l / 2)),
        refills: 'Sorcery Points',
      },
    ],
    notes: [],
    features: {
      1: [
        spellcasting('Charisma'),
        f('Innate Sorcery', 'Bonus Action, twice per long rest: for a minute, +1 to your spell save DC and advantage on Sorcerer spell attacks.'),
      ],
      2: [
        f('Font of Magic', 'Sorcery Points (one per level) turn into spell slots and back.'),
        f('Metamagic', 'Choose two Metamagic options to change spells with Sorcery Points.'),
      ],
      5: [f('Sorcerous Restoration', 'Once per long rest, on a short rest, regain Sorcery Points up to half your level.')],
      7: [f('Sorcery Incarnate', "With no Innate Sorcery left, spend 2 Sorcery Points to use it. While it's active, use up to two Metamagic options on a spell.")],
      10: [f('Metamagic (level 10)', 'Two more Metamagic options.')],
      17: [f('Metamagic (level 17)', 'Two more Metamagic options.')],
      20: [f('Arcane Apotheosis', 'While Innate Sorcery is active, one Metamagic option each turn costs no Sorcery Points.')],
    },
    asi: ASI,
    subclassLevels: [3, 6, 14, 18],
    subclasses: [
      {
        name: 'Draconic Sorcery',
        match: ['Draconic'],
        features: {
          3: [
            f('Draconic Resilience', '+1 hit point per Sorcerer level, and without armor your AC is 10 + Dexterity + Charisma.'),
            f('Draconic Spells', 'Extra spells are always prepared; check your book for the list.'),
          ],
          6: [f('Elemental Affinity', 'Choose a damage type: you resist it, and add Charisma to one damage roll of your spells of that type.')],
          14: [
            f('Dragon Wings', 'Bonus Action: a 60 ft fly speed for an hour. Once per long rest, or spend 3 Sorcery Points.', {
              resource: { name: 'Dragon Wings', max: 1, reset: 'long' },
            }),
          ],
          18: [f('Dragon Companion', 'Summon Dragon is always prepared, and once per long rest you can cast it without material components or concentration.')],
        },
      },
    ],
  },
  {
    id: 'warlock',
    name: 'Warlock',
    hitDie: 8,
    caster: 'pact',
    cantrips: steps({ 1: 2, 4: 3, 10: 4 }, 2),
    prepared: list(2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15),
    pact: {
      slots: steps({ 1: 1, 2: 2, 11: 3, 17: 4 }, 1),
      level: steps({ 1: 1, 3: 2, 5: 3, 7: 4, 9: 5 }, 1),
    },
    resources: [],
    notes: [
      {
        label: 'Eldritch Invocations',
        values: list(1, 3, 3, 3, 5, 5, 6, 6, 7, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10, 10).map(String),
        hint: 'Choose your new invocations.',
      },
    ],
    features: {
      1: [
        f('Eldritch Invocations', 'Choose invocations; you get more as you level.'),
        f('Pact Magic', 'Cast Warlock spells with Charisma. Your slots are all the same level and come back on a short rest.'),
      ],
      2: [f('Magical Cunning', 'Once per long rest, a 1-minute rite restores up to half your Pact slots.', {
        resource: { name: 'Magical Cunning', max: 1, reset: 'long' },
      })],
      9: [f('Contact Patron', 'Contact Other Plane is always prepared; once per long rest cast it without a slot and succeed on its save.')],
      11: [f('Mystic Arcanum (6th level)', 'Choose a 6th-level Warlock spell to cast once per long rest without a slot.')],
      13: [f('Mystic Arcanum (7th level)', 'Choose a 7th-level Warlock spell to cast once per long rest without a slot.')],
      15: [f('Mystic Arcanum (8th level)', 'Choose an 8th-level Warlock spell to cast once per long rest without a slot.')],
      17: [f('Mystic Arcanum (9th level)', 'Choose a 9th-level Warlock spell to cast once per long rest without a slot.')],
      20: [f('Eldritch Master', 'Magical Cunning restores all your Pact slots.')],
    },
    asi: ASI,
    subclassLevels: [3, 6, 10, 14],
    subclasses: [
      {
        name: 'Fiend Patron',
        match: ['Fiend'],
        features: {
          3: [
            f("Dark One's Blessing", 'When you drop an enemy to 0 HP (or one nearby drops), gain temporary hit points equal to Charisma + Warlock level.'),
            f('Fiend Spells', 'Extra patron spells are always prepared; check your book for the list.'),
          ],
          6: [f("Dark One's Own Luck", 'Add 1d10 to an ability check or saving throw, Charisma modifier times per long rest.', {
            resource: { name: "Dark One's Own Luck", max: 'cha', reset: 'long' },
          })],
          10: [f('Fiendish Resilience', 'After a short or long rest, choose a damage type (not force) to resist.')],
          14: [f('Hurl Through Hell', 'Once per long rest, on a hit send the target through the lower planes; it takes 8d10 psychic unless it is a fiend.', {
            resource: { name: 'Hurl Through Hell', max: 1, reset: 'long' },
          })],
        },
      },
    ],
  },
  {
    id: 'wizard',
    name: 'Wizard',
    hitDie: 6,
    caster: 'full',
    cantrips: steps({ 1: 3, 4: 4, 10: 5 }, 3),
    prepared: list(4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25),
    resources: [],
    notes: [],
    features: {
      1: [
        f('Spellcasting', 'Cast Wizard spells from your spellbook, using Intelligence.'),
        f('Ritual Adept', 'Cast any ritual spell in your spellbook as a ritual without preparing it.'),
        f('Arcane Recovery', 'Once per long rest, on a short rest, regain slots totaling up to half your level (rounded up), none above 5th.', {
          resource: { name: 'Arcane Recovery', max: 1, reset: 'long' },
        }),
      ],
      2: [f('Scholar', 'Expertise in one of Arcana, History, Investigation, Medicine, Nature or Religion.')],
      5: [f('Memorize Spell', 'On a short rest, swap one prepared spell for another in your spellbook.')],
      18: [f('Spell Mastery', 'Choose a 1st- and a 2nd-level spell from your spellbook to cast at their lowest level without a slot.')],
      20: [f('Signature Spells', 'Two 3rd-level spells are always prepared; cast each once per short rest without a slot.')],
    },
    asi: ASI,
    subclassLevels: [3, 6, 10, 14],
    subclasses: [
      {
        name: 'Evoker',
        match: ['Evoker', 'Evocation'],
        features: {
          3: [
            f('Evocation Savant', 'Add two evocation spells to your spellbook free, and one more each time you can cast a new spell level.'),
            f('Potent Cantrip', 'Your damaging cantrips deal half damage on a miss or a successful save.'),
          ],
          6: [f('Sculpt Spells', 'Choose some creatures to be unharmed by your evocation spells.')],
          10: [f('Empowered Evocation', 'Add Intelligence to one damage roll of your Wizard evocation spells.')],
          14: [f('Overchannel', 'Deal maximum damage with a 1st- to 5th-level spell; using it again before a long rest hurts you.')],
        },
      },
    ],
  },
];
