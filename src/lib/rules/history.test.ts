import { describe, expect, it } from 'vitest';
import type { Character } from '../model/types';
import { changeCoins } from './coins';
import { addCondition } from './conditions';
import { toggleFavorite } from './favorites';
import { item, spell, tidewick } from './fixtures';
import { changeHp } from './hp';
import { changeText, historyChanges, historyEntry, historyView, partyHistoryEntry, type HistoryEntry } from './history';
import { longRest } from './rest';
import { castSpell } from './spells';
import type { Result } from './result';

const AT = new Date(2026, 11, 3, 19, 42);

/** Run a rules function on a copy, as app state does, and return the history entry for it. */
function record(c: Character, fn: (d: Character) => Result): HistoryEntry | null {
  const d = structuredClone(c);
  const r = fn(d);
  if (!r.ok) throw new Error(r.error);
  return historyEntry(c, d, r.message, 'id-1', AT);
}

const texts = (e: HistoryEntry | null) => e?.changes.map(changeText) ?? [];

describe('history entries', () => {
  it('records damage with the message as the headline', () => {
    const c = tidewick();
    c.concentration = '';
    c.effects = [];
    const e = record(c, (d) => changeHp(d, 'damage', 7));
    expect(e).toMatchObject({ id: 'id-1', characterId: c.id, at: AT.toISOString(), area: 'combat', summary: 'Took 7 damage.' });
    expect(texts(e)).toEqual(['Hit points: 22 → 15']);
  });

  it('names slots and resources by what is left', () => {
    const c = tidewick();
    const mm = spell(c, 'Magic Missile');
    const e = record(c, (d) => castSpell(d, mm.id, 1, 'action'));
    expect(e?.area).toBe('magic');
    expect(texts(e)).toContain(`1st-level slots left: ${c.slots[0]! - c.slotsUsed[0]!} → ${c.slots[0]! - c.slotsUsed[0]! - 1}`);
  });

  it('names things in lists by their names, and says what was added and removed', () => {
    const c = tidewick();
    const d = structuredClone(c);
    item(d, 'Rations').qty = 3;
    d.spells = d.spells.filter((s) => s.name !== 'Magic Missile');
    d.features.push({ id: 'f-new', name: 'Lucky', desc: '' });
    const lines = historyChanges(c, d).map(changeText);
    expect(lines).toContain(`Rations count: ${item(c, 'Rations').qty} → 3`);
    expect(lines).toContain('Removed spell: Magic Missile');
    expect(lines).toContain('Added feature: Lucky');
  });

  it('puts a change under the area it touches first', () => {
    const c = tidewick();
    expect(record(c, (d) => changeCoins(d, 'add', 5, 'gp'))?.area).toBe('items');
    expect(record(c, (d) => addCondition(d, 'Prone'))?.area).toBe('combat');
    expect(record(c, (d) => longRest(d))?.area).toBe('rest');
    const lv = structuredClone(c);
    lv.level += 1;
    lv.hp.max += 7;
    expect(historyEntry(c, lv, undefined, 'x', AT)?.area).toBe('edit');
  });

  it('skips favourites and changes that leave nothing different', () => {
    const c = tidewick();
    const mm = spell(c, 'Magic Missile');
    expect(record(c, (d) => toggleFavorite(d, 'spell', mm.id))).toBeNull();
    expect(historyEntry(c, structuredClone(c), undefined, 'x', AT)).toBeNull();
  });

  it('keeps an action that only marks the turn, when it has a message', () => {
    const c = tidewick();
    const d = structuredClone(c);
    d.turn.a = true;
    expect(historyEntry(c, d, 'Dodged.', 'x', AT)).toMatchObject({ area: 'combat', summary: 'Dodged.', changes: [] });
    expect(historyEntry(c, d, undefined, 'x', AT)).toBeNull();
  });

  it('makes a headline when the change has no message', () => {
    const c = tidewick();
    const d = structuredClone(c);
    d.ac = 17;
    d.speed = 25;
    expect(historyEntry(c, d, undefined, 'x', AT)?.summary).toBe(`Armor class: ${c.ac} → 17, and 1 more change.`);
  });

  it('keeps only the start of long text', () => {
    const c = tidewick();
    const d = structuredClone(c);
    d.notes = 'x'.repeat(500);
    const [ch] = historyChanges(c, d);
    expect(ch?.to.length).toBe(200);
    expect(ch?.to.endsWith('…')).toBe(true);
  });

  it('records a field the tables do not name, under its own name', () => {
    const c = tidewick();
    const d = structuredClone(c) as Character & { luckPoints?: number };
    d.luckPoints = 3;
    expect(historyChanges(c, d).map(changeText)).toEqual(['Luck points: none → 3']);
  });
});

describe('group inventory history', () => {
  const row = (kind: string, item: string, changes: Record<string, unknown>) => ({ id: 7, at: AT.toISOString(), username: 'tidewick', kind, item, changes });

  it('reads the rows the server writes', () => {
    expect(partyHistoryEntry(row('add', 'Rope', { qty: [null, 2] }))).toMatchObject({
      id: 'p7',
      area: 'items',
      by: 'tidewick',
      summary: 'Added Rope to the group inventory.',
      changes: [{ label: 'Count', from: '', to: '2' }],
    });
    expect(partyHistoryEntry(row('change', 'Rope', { qty: [2, 1] })).summary).toBe('Rope: 2 → 1.');
    expect(partyHistoryEntry(row('change', 'Rope', { description: ['', 'Fifty feet'] })).summary).toBe('Edited Rope in the group inventory.');
    expect(partyHistoryEntry(row('remove', 'Rope', { qty: [1, null] })).summary).toBe('Removed Rope from the group inventory.');
  });

  it('shows purse changes as coins', () => {
    const e = partyHistoryEntry(row('purse', '', { copper: [4250, 4400] }));
    expect(e.summary).toBe('Added 1 gp, 5 sp to the group purse.');
    expect(e.changes).toEqual([{ label: 'Group purse', from: '42 gp, 5 sp', to: '44 gp' }]);
    expect(partyHistoryEntry(row('purse', '', { copper: [4400, 4300] })).summary).toBe('Took 1 gp from the group purse.');
  });
});

describe('the History tab', () => {
  const entry = (id: string, at: Date, area: HistoryEntry['area'] = 'combat', summary = 'Took 7 damage.'): HistoryEntry => ({
    id,
    characterId: 'c',
    at: at.toISOString(),
    area,
    summary,
    changes: [{ label: 'Hit points', from: '31', to: '24' }],
  });

  it('groups by day, newest first, with a day running until 4 am', () => {
    const v = historyView(
      [
        entry('a', new Date(2026, 11, 3, 19, 5)),
        entry('b', new Date(2026, 11, 4, 0, 40)),
        entry('c', new Date(2026, 11, 4, 3, 59)),
        entry('d', new Date(2026, 11, 4, 4, 0)),
      ],
      'all',
      '',
      { now: new Date(2026, 11, 4, 12).getTime() },
    );
    expect(v.days.map((d) => [d.heading, d.rows.map((r) => r.id), d.today])).toEqual([
      ['Friday 4 December', ['d'], true],
      ['Thursday 3 December', ['c', 'b', 'a'], false],
    ]);
    expect(v.days[1]?.meta).toBe('3 changes · 7:05 pm – 3:59 am');
    expect(v.days[0]?.meta).toBe('1 change · 4:00 am');
    expect(v.count).toBe('4 changes');
  });

  it('shows the year for an earlier year', () => {
    const v = historyView([entry('a', new Date(2025, 0, 2, 20))], 'all', '', { now: new Date(2026, 11, 4).getTime() });
    expect(v.days[0]?.heading).toBe('Thursday 2 January 2025');
  });

  it('filters by area, searches the text, and shows an entry once', () => {
    const at = new Date(2026, 11, 3, 20);
    const list = [entry('a', at), entry('a', at), entry('b', at, 'items', 'Added 5 gold.')];
    expect(historyView(list, 'all', '').count).toBe('2 changes');
    expect(historyView(list, 'items', '').days[0]?.rows.map((r) => r.id)).toEqual(['b']);
    expect(historyView(list, 'all', 'took damage').days[0]?.rows.map((r) => r.id)).toEqual(['a']);
    expect(historyView(list, 'journal', '')).toMatchObject({ days: [], empty: 'Nothing matches.' });
    expect(historyView([], 'all', '').empty).toBe('');
  });

  it('shows test entries only in test mode, marked', () => {
    const at = new Date(2026, 11, 3, 20);
    const list = [entry('a', at), { ...entry('t', at), test: true }];
    expect(historyView(list, 'all', '').count).toBe('1 change');
    const v = historyView(list, 'all', '', { test: true });
    expect(v.days[0]?.rows.map((r) => [r.id, r.test])).toEqual([
      ['a', false],
      ['t', true],
    ]);
  });

  it("says who made an entry when it wasn't the viewer (an admin's edit)", () => {
    const at = new Date(2026, 11, 3, 20);
    const list = [{ ...entry('a', at), madeBy: 'kenpachi' }, { ...entry('b', at), madeBy: 'tidewick' }];
    const rows = historyView(list, 'all', '', { me: 'kenpachi' }).days[0]?.rows ?? [];
    expect(rows.map((r) => [r.id, r.by])).toEqual([
      ['a', ''],
      ['b', 'tidewick'],
    ]);
  });

  it('shows who made a group change, and lines for each change', () => {
    const e = partyHistoryEntry({ id: 1, at: new Date(2026, 11, 3, 20).toISOString(), username: '', kind: 'change', item: 'Rope', changes: { qty: [2, 1] } });
    const [r] = historyView([e], 'all', '').days[0]?.rows ?? [];
    expect(r).toMatchObject({ by: 'outside the app', area: '', lines: ['Count: 2 → 1'], time: '8:00 pm' });
  });
});
