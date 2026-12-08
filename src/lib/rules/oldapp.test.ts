import { describe, expect, it } from 'vitest';
import { OLD_GROUP_KEY, OLD_TRACKERS } from '../data/oldTracker';
import { tidewick } from './fixtures';
import { backupStore, importOld, matchConditions, oldGroupSeed, oldImportPreview, oldJournal, oldTrackerFor, readOldData, type OldStore } from './oldapp';

/** Old Tidewick data as the old pages save it. */
const OLD: Record<string, unknown> = {
  'tidewick-tracker-level-3-storm-ui-v1': {
    hp: 15,
    ac: 12,
    sorcery: ['1', '2', '3'],
    l1: ['1', '2'],
    l2: ['1'],
    favored: true,
    hitDiceUsed: ['1', '2'],
    deathSuccess: [],
    deathFail: [],
    shortRestsRemaining: 1,
    concentration: 'bless',
    conditions: 'Poisoned, tired',
  },
  'tidewick-inventory-level-4-v1': {
    money: { cp: 5, sp: 3, ep: 1, gp: 40, pp: 2 },
    items: [
      { id: 'a', name: 'potion of healing', quantity: 1, category: 'Consumable' },
      { id: 'b', name: 'Potion of Climbing', quantity: 1, category: 'Consumable', notes: 'Climb speed.' },
      { id: 'c', name: 'Helm of Underwater Action', quantity: 1, category: 'Magic Item', equipped: true, value: '500 gp', attuned: true },
      { id: 'd', name: 'Rations', quantity: 2, category: 'Consumable' },
      { id: 'e', name: 'Rations', quantity: 1, category: 'Consumable' },
      { id: 'f', name: '', quantity: 9 },
    ],
  },
  'tidewick-journal-level-4-v1': {
    sessions: [
      { id: 's1', sessionNumber: '1', datePlayed: '2026-07-01', title: 'Arrival', summary: 'We reached Saltmarsh.', keyEvents: 'Met the council', locations: 'Saltmarsh', tags: 'town' },
      { id: 's2', datePlayed: 'someday', title: '', summary: '' },
    ],
  },
  [OLD_GROUP_KEY]: {
    money: { cp: 0, sp: 0, ep: 0, gp: 12, pp: 1 },
    items: [
      { name: 'Rope', quantity: 2, category: 'Gear' },
      { name: 'Potion of Healing', quantity: 3, category: 'Consumable', notes: '2d4+2' },
    ],
  },
};
const store: OldStore = (k) => OLD[k];

describe('old tracker import', () => {
  it('finds the old pages from the first word of the name', () => {
    expect(oldTrackerFor(tidewick())?.name).toBe('tidewick');
    expect(oldTrackerFor({ ...tidewick(), name: 'Someone Else' })).toBeUndefined();
    expect(readOldData(tidewick(), () => undefined)).toBeNull();
    expect(readOldData({ ...tidewick(), name: 'Nobody' }, store)).toBeNull();
    expect(readOldData(tidewick(), store)?.group).not.toBeNull();
  });

  it('previews what changes', () => {
    const c = tidewick();
    const d = readOldData(c, store);
    if (!d) throw new Error('no data');
    expect(oldImportPreview(c, d)).toEqual([
      'Hit points: 15 of 26 (now 22)',
      'Sorcery points: 3 of 4 used (now 1)',
      'Favored by the Gods: 1 of 1 used (now 0)',
      '1st level slots: 2 of 4 used (now 1)',
      '2nd level slots: 1 of 3 used (now 0)',
      'Hit dice: 2 of 4 spent (now 1)',
      'Short rests since the last long rest: 1 (now 0)',
      'Conditions: Poisoned',
      'Not a condition this app knows, so left out: tired',
      expect.stringMatching(/^Coins: 60 gp, 8 sp, 5 cp \(now /),
      'Item counts: Potion of Healing 2 → 1, Rations 5 → 3',
      'New items: Potion of Climbing, Helm of Underwater Action',
      'Journal: 2 entries',
    ]);
  });

  it('brings it all over in one change', () => {
    const c = tidewick();
    const d = readOldData(c, store);
    if (!d) throw new Error('no data');
    expect(importOld(c, d)).toEqual({ ok: true, message: 'Brought over your old tracker data.' });
    expect(c.hp.cur).toBe(15);
    expect(c.resources.find((r) => r.id === 'sp')?.used).toBe(3);
    expect(c.slotsUsed.slice(0, 2)).toEqual([2, 1]);
    expect(c.hitDice.used).toBe(2);
    expect(c.shortRests).toBe(1);
    expect(c.conditions).toContain('Poisoned');
    expect(c.concentration).toBe('Bless');
    expect(c.coins).toEqual({ gp: 60, sp: 8, cp: 5 });
    expect(c.items.find((i) => i.name === 'Potion of Climbing')).toMatchObject({ qty: 1, consumable: true, cost: 'bonus', quick: true, desc: 'Climb speed.' });
    expect(c.items.find((i) => i.name === 'Helm of Underwater Action')).toMatchObject({ consumable: false, slot: 'other', cost: 'action', desc: 'Value: 500 gp Attuned.' });
    expect(c.journal.map((e) => e.title)).toEqual(['Arrival', 'Session']);
    // Again: everything already matches.
    expect(oldImportPreview(c, d)).toEqual(['Not a condition this app knows, so left out: tired']);
  });

  it('says so when nothing would change', () => {
    const c = tidewick();
    const d = readOldData(c, (k) => (k === 'tidewick-journal-level-4-v1' ? { sessions: [] } : undefined));
    if (!d) throw new Error('no data');
    expect(oldImportPreview(c, d)).toEqual([]);
    expect(importOld(c, d)).toMatchObject({ ok: false });
  });

  it('maps journal fields', () => {
    expect(oldJournal(OLD['tidewick-journal-level-4-v1'])[0]).toMatchObject({
      id: 's1',
      session: 1,
      date: '2026-07-01',
      title: 'Arrival',
      events: 'Met the council',
      places: 'Saltmarsh',
      tags: 'town',
    });
    expect(oldJournal(OLD['tidewick-journal-level-4-v1'])[1]).toMatchObject({ date: '', title: 'Session', session: 0 });
    expect(oldJournal(null)).toEqual([]);
  });

  it('reads the group inventory to start the shared one', () => {
    const d = readOldData(tidewick(), store);
    if (!d) throw new Error('no data');
    expect(oldGroupSeed(d)).toEqual({
      items: [
        { name: 'Rope', qty: 2, consumable: false, cost: 'action', desc: '' },
        { name: 'Potion of Healing', qty: 3, consumable: true, cost: 'bonus', desc: '2d4+2' },
      ],
      copper: 2200,
      text: '2 items and 22 gp',
    });
    expect(oldGroupSeed({ ...d, group: { money: {}, items: [] } })).toBeNull();
  });

  it('reads a backup file from the old Data page', () => {
    const b = backupStore({ app: 'Tidewick Tracker', character: 'Tidewick Grayholt', storage: OLD });
    if (!b.ok) throw new Error(b.error);
    expect(b.character).toBe('Tidewick Grayholt');
    expect(readOldData(tidewick(), b.store)?.tracker).toEqual(OLD['tidewick-tracker-level-3-storm-ui-v1']);
    expect(backupStore({ nope: 1 })).toMatchObject({ ok: false });
  });

  it('matches free-text conditions', () => {
    expect(matchConditions('exhaustion 1; Prone\nprone')).toEqual({ found: ['Exhaustion', 'Prone'], other: [] });
    expect(matchConditions('')).toEqual({ found: [], other: [] });
  });

  it('maps every old pip to a resource id', () => {
    for (const m of OLD_TRACKERS) {
      expect(m.resources.length).toBeGreaterThan(0);
      expect(m.keys.tracker).toMatch(/^[a-z]+-tracker-level-\d/);
    }
  });
});
