import { blankCharacter, newId, newTurn } from './character';
import type { Character } from './types';

/**
 * The example character from the prototype, so a new player can try everything.
 * Stats are made up. The class features are the 2014 Divine Soul sorcerer's (SPEC section 7).
 */
export function exampleCharacter(): Character {
  const c = blankCharacter();
  const ability = (a: Partial<Character['actions'][number]> & { name: string }) => ({
    id: newId(),
    cost: 'action' as const,
    detail: '',
    resId: '',
    resCost: 1,
    attack: false,
    grants: '' as const,
    desc: '',
    ...a,
  });
  const spell = (s: Partial<Character['spells'][number]> & { name: string }) => ({
    id: newId(),
    level: 0,
    cost: 'action' as const,
    range: '',
    duration: 'Instant',
    detail: '',
    conc: false,
    ritual: false,
    prepared: true,
    desc: '',
    ...s,
  });
  const item = (i: Partial<Character['items'][number]> & { name: string }) => ({
    id: newId(),
    qty: 1,
    consumable: false,
    cost: 'action' as const,
    slot: '' as const,
    desc: '',
    ...i,
  });

  return {
    ...c,
    name: 'Tidewick Greyholt',
    species: 'Human',
    className: 'Divine Soul Sorcerer',
    level: 4,
    background: 'Sailor',
    example: true,
    bodySex: 'm',
    bodySize: 's',
    hp: { cur: 22, max: 26, temp: 0 },
    ac: 13,
    speed: 30,
    prof: 2,
    abilities: { str: 8, dex: 14, con: 14, int: 10, wis: 12, cha: 18 },
    saves: ['con', 'cha'],
    skills: ['Arcana', 'Athletics', 'Perception', 'Persuasion'],
    spellAbility: 'cha',
    slots: [4, 3, 0, 0, 0, 0, 0, 0, 0],
    slotsUsed: [1, 0, 0, 0, 0, 0, 0, 0, 0],
    resources: [
      { id: 'sp', name: 'Sorcery points', max: 4, used: 1, reset: 'long', desc: 'Fuel for metamagic, or convert to and from spell slots.' },
      { id: 'fav', name: 'Favored by the Gods', max: 1, used: 0, reset: 'short', desc: 'Add 2d4 to a failed save or missed attack.' },
    ],
    actions: [
      ability({ name: 'Dagger', attack: true, detail: '+4 to hit, 1d4+2 piercing', desc: 'Finesse, light, thrown (20/60 ft).' }),
      ability({ name: 'Light crossbow', attack: true, detail: '+4 to hit, 1d8+2 piercing', desc: 'Range 80/320 ft. Uses one bolt from inventory.' }),
      ability({
        name: 'Quickened Spell',
        cost: 'free',
        detail: '2 sorcery points',
        resId: 'sp',
        resCost: 2,
        desc: 'Cast a spell that takes an action as a bonus action instead. Pick "Bonus action" in the cast window.',
      }),
      ability({
        name: 'Create spell slot',
        cost: 'bonus',
        detail: '2 pts for 1st, 3 pts for 2nd',
        desc: 'Turn sorcery points into a slot. Adjust the points and slot diamonds by hand.',
      }),
      ability({
        name: 'Favored by the Gods',
        cost: 'free',
        detail: '+2d4 to the roll',
        resId: 'fav',
        desc: 'When you fail a saving throw or miss with an attack, add 2d4 to the total.',
      }),
      ability({ name: 'Opportunity attack', cost: 'reaction', detail: 'Dagger: +4, 1d4+2', desc: 'When a creature you can see leaves your reach.' }),
    ],
    spells: [
      spell({ name: 'Fire Bolt', range: '120 ft', detail: '+6 to hit, 1d10 fire', desc: 'Ranged spell attack. Unattended flammable objects ignite.' }),
      spell({ name: 'Sacred Flame', range: '60 ft', detail: 'Dex save DC 14, 1d8 radiant', desc: 'The target gets no benefit from cover on this save.' }),
      spell({ name: 'Ray of Frost', range: '60 ft', detail: '+6 to hit, 1d8 cold', desc: 'On a hit, the target loses 10 ft of speed until your next turn.' }),
      spell({ name: 'Mage Hand', range: '30 ft', duration: '1 minute', desc: 'A spectral hand that can carry up to 10 lb, open doors and containers, and fetch things.' }),
      spell({ name: 'Light', range: 'Touch', duration: '1 hour', desc: 'An object sheds bright light for 20 ft and dim light for 20 more.' }),
      spell({ name: 'Cure Wounds', level: 1, range: 'Touch', detail: 'Heal 2d8+4, +2d8 per slot level above 1st', desc: 'No effect on undead or constructs.' }),
      spell({ name: 'Bless', level: 1, range: '30 ft', duration: '1 minute', conc: true, detail: 'Up to 3 creatures add 1d4 to attacks and saves', desc: 'One more creature per slot level above 1st.' }),
      spell({
        name: 'Shield',
        level: 1,
        cost: 'reaction',
        range: 'Self',
        duration: '1 round',
        detail: '+5 AC until your next turn',
        desc: 'Cast when you are hit by an attack or targeted by Magic Missile. Includes the triggering attack.',
      }),
      spell({ name: 'Magic Missile', level: 1, range: '120 ft', detail: '3 darts, 1d4+1 force each', desc: 'Darts hit automatically. One more dart per slot level above 1st.' }),
      spell({ name: 'Misty Step', level: 2, cost: 'bonus', range: 'Self', detail: 'Teleport 30 ft', desc: 'Teleport to an unoccupied space you can see.' }),
      spell({
        name: 'Hold Person',
        level: 2,
        range: '60 ft',
        duration: '1 minute',
        conc: true,
        detail: 'Wis save DC 14 or paralyzed',
        desc: 'A humanoid repeats the save at the end of each of its turns. One more target per slot level above 2nd.',
      }),
    ],
    items: [
      item({ name: 'Potion of Healing', qty: 2, consumable: true, cost: 'bonus', desc: 'Regain 2d4+2 hit points.' }),
      item({ name: 'Crossbow bolts', qty: 18, consumable: true, cost: 'free', desc: 'Ammunition for the light crossbow.' }),
      item({ name: 'Rations', qty: 5, consumable: true, cost: 'long', desc: 'One day of food.' }),
      item({ name: 'Light crossbow', slot: 'main' }),
      item({ name: 'Dagger', qty: 2, slot: 'off' }),
      item({ name: 'Component pouch', slot: 'waist', desc: 'Holds material components that have no listed cost.' }),
      item({ name: 'Oilskin sea coat', slot: 'body', desc: 'No armor value. Keeps the spray off.' }),
      item({ name: 'Sea boots', slot: 'feet' }),
      item({ name: 'Lucky gull feather', slot: 'other', desc: 'Tucked in a hatband he does not own yet.' }),
      item({ name: 'Silk rope', desc: '50 ft.' }),
    ],
    coins: { gp: 48, sp: 5, cp: 0 },
    concentration: 'Bless',
    effects: [{ id: newId(), name: 'Bless', conc: true, rounds: 8 }],
    features: [
      { id: newId(), name: 'Divine Magic', desc: 'Learn spells from the cleric list as well as the sorcerer list. Cure Wounds comes free from your affinity.' },
      { id: newId(), name: 'Metamagic', desc: 'Quickened Spell and Twinned Spell.' },
      { id: newId(), name: 'Font of Magic', desc: 'Sorcery points equal to your sorcerer level.' },
    ],
    notes: 'Saltmarsh. Ask the harbormaster about the lights seen at the old house on the cliff.',
    companions: [
      {
        id: newId(),
        name: 'Pickle',
        kind: 'River otter',
        portrait: '',
        hp: { cur: 5, max: 5 },
        ac: 12,
        speed: 30,
        attacks: 1,
        desc: 'Swim 30 ft. Keen smell. Will steal anything shiny.',
        turn: newTurn(),
        actions: [
          { id: newId(), name: 'Bite', cost: 'action', detail: '+4 to hit, 1 piercing', attack: true, desc: '' },
          { id: newId(), name: 'Help', cost: 'action', detail: 'Give an ally advantage', attack: false, desc: 'Distract a foe within 5 ft so an ally has advantage on their next attack against it.' },
          { id: newId(), name: 'Fetch', cost: 'action', detail: 'Grab a small object', attack: false, desc: 'Retrieve an unattended object weighing 2 lb or less.' },
        ],
      },
    ],
  };
}
