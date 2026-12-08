/*
 * Where the old tracker (niphm.github.io/characters/) keeps each character's data, and how its pips map
 * onto this app's resources. The old pages save to the same site's localStorage as this app, so a player's
 * old data can be read straight off their device; its Data page's backup file holds the same keys.
 *
 * Old pips are saved under names each page chose. An array lists the pips marked used; a true/false is
 * one pip. `value` counts a pip only when the array includes that value (Hestia's free casts share one
 * array). Several old pips can add up to one resource (Kenpachi's two inspiration toggles).
 * Key names say "level-3"/"level-4": that is only the name, the pages are level 5. Never rename them.
 */

export interface OldTrackerMap {
  /** The first word of the character's name in this app, lowercase. */
  name: string;
  keys: { tracker: string; inventory: string; journal: string };
  resources: { from: string; to: string; value?: string }[];
  /** Spell slot pips, 1st level first. */
  slots: string[];
}

/** The Group inventory key, the same on every character's pages. */
export const OLD_GROUP_KEY = 'tidewick-group-inventory-level-4-v1';

const keys = (name: string, tracker = `${name}-tracker-level-4-v1`) => ({
  tracker,
  inventory: `${name}-inventory-level-4-v1`,
  journal: `${name}-journal-level-4-v1`,
});

export const OLD_TRACKERS: OldTrackerMap[] = [
  {
    name: 'tidewick',
    keys: keys('tidewick', 'tidewick-tracker-level-3-storm-ui-v1'),
    resources: [
      { from: 'sorcery', to: 'sp' },
      { from: 'innateSorcery', to: 'innate' },
      { from: 'sorcerousRestoration', to: 'restore' },
      { from: 'favored', to: 'fav' },
      { from: 'freeMageArmor', to: 'free-mage' },
      { from: 'feyMisty', to: 'free-misty' },
      { from: 'feyCommand', to: 'free-command' },
      { from: 'inspiration', to: 'insp' },
    ],
    slots: ['l1', 'l2', 'l3'],
  },
  {
    name: 'hestia',
    keys: keys('hestia'),
    resources: [
      { from: 'sorceryUsed', to: 'sp' },
      { from: 'innateUsed', to: 'innate' },
      { from: 'restorationUsed', to: 'restore' },
      { from: 'tidesUsed', to: 'tides' },
      { from: 'freeCastsUsed', to: 'free-familiar', value: 'find-familiar' },
      { from: 'freeCastsUsed', to: 'free-misty', value: 'misty-step' },
      { from: 'freeCastsUsed', to: 'free-barbs', value: 'silvery-barbs' },
      { from: 'inspirationUsed', to: 'insp' },
    ],
    slots: ['level1Used', 'level2Used', 'level3Used'],
  },
  {
    name: 'azrael',
    keys: keys('azrael'),
    resources: [
      { from: 'channelDivinityUsed', to: 'cd' },
      { from: 'wrathUsed', to: 'wrath' },
      { from: 'inspirationUsed', to: 'insp' },
    ],
    slots: ['level1Used', 'level2Used', 'level3Used'],
  },
  {
    name: 'kenpachi',
    keys: keys('kenpachi'),
    resources: [
      { from: 'rageUsed', to: 'rage' },
      { from: 'adrenalineUsed', to: 'adrenaline' },
      { from: 'relentlessUsed', to: 'relentless' },
      { from: 'inspirationUsed', to: 'insp' },
      { from: 'inspirationUsed2', to: 'insp' },
    ],
    slots: [],
  },
  {
    name: 'miku',
    keys: keys('miku'),
    resources: [
      { from: 'focusUsed', to: 'focus' },
      { from: 'thunderUsed', to: 'storm' },
      { from: 'largeFormUsed', to: 'large' },
      { from: 'uncannyUsed', to: 'meta' },
      { from: 'inspirationUsed', to: 'insp' },
    ],
    slots: [],
  },
];
