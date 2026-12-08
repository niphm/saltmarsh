import { describe, expect, it } from 'vitest';
import { normalize } from '../model/character';
import { tidewick } from './fixtures';
import { deleteEdit, editForm, saveEdit } from './forms';
import { journalDate, journalTags, journalView, saveJournal, today } from './journal';

const NOW = '2026-12-08T20:00:00.000Z';

function withEntries() {
  const c = tidewick();
  saveJournal(c, undefined, { title: 'The haunted house', session: 1, date: '2026-11-01', summary: 'We explored the old house on the cliff.', npcs: 'Ned' }, NOW);
  saveJournal(c, undefined, { title: 'Smugglers', session: 2, date: '2026-11-15', summary: 'Caught the smugglers.', tags: 'sea devils,  ,smugglers ' }, NOW);
  saveJournal(c, undefined, { title: 'Undated notes', session: null, date: '', summary: '' }, NOW);
  return c;
}

describe('journal', () => {
  it('lists newest first, with session and date', () => {
    const v = journalView(withEntries());
    expect(v.rows.map((r) => r.title)).toEqual(['Smugglers', 'The haunted house', 'Undated notes']);
    expect(v.rows[0]).toMatchObject({ meta: 'Session 2 · Nov 15, 2026', preview: 'Caught the smugglers.', tags: ['sea devils', 'smugglers'] });
    expect(v.rows[1]?.parts).toEqual([
      { label: 'Summary', text: 'We explored the old house on the cliff.' },
      { label: 'NPCs', text: 'Ned' },
    ]);
    expect(v.rows[2]?.meta).toBe('No date');
    expect(v).toMatchObject({ count: '3 sessions', found: '' });
  });

  it('searches every part, case ignored', () => {
    const c = withEntries();
    expect(journalView(c, 'NED').rows.map((r) => r.title)).toEqual(['The haunted house']);
    expect(journalView(c, 'session 2').rows.map((r) => r.title)).toEqual(['Smugglers']);
    expect(journalView(c, 'nothing like this')).toMatchObject({ rows: [], found: '0 matching entries', empty: 'No entries match your search.' });
    expect(journalView(tidewick()).empty).toBe('No sessions written up yet.');
  });

  it('shortens a long summary for the closed row', () => {
    const c = tidewick();
    saveJournal(c, undefined, { title: 'Long', summary: 'word '.repeat(60) }, NOW);
    expect(journalView(c).rows[0]?.preview).toHaveLength(150);
  });

  it('adds through the form with the next session number and today', () => {
    const c = withEntries();
    const f = editForm(c, { kind: 'journal' });
    expect(f).toMatchObject({ title: 'New journal entry', canDelete: false });
    expect(f?.values).toMatchObject({ session: 3, date: today(), title: '' });
    expect(f?.fields.find((x) => x.key === 'date')?.type).toBe('date');
    expect(saveEdit(c, { kind: 'journal' }, { ...f?.values, title: 'Session three' })).toEqual({ ok: true, message: 'Added Session three.' });
    expect(c.journal).toHaveLength(4);
  });

  it('edits and deletes', () => {
    const c = withEntries();
    const id = c.journal[0]?.id ?? '';
    const f = editForm(c, { kind: 'journal', id });
    expect(f).toMatchObject({ title: 'Edit journal entry', canDelete: true, values: { title: 'The haunted house', session: 1, npcs: 'Ned' } });
    expect(saveJournal(c, id, { ...f?.values, title: 'The house', session: 4 }, '2026-12-09T00:00:00.000Z')).toEqual({ ok: true, message: 'Saved The house.' });
    expect(c.journal[0]).toMatchObject({ title: 'The house', session: 4, createdAt: NOW, updatedAt: '2026-12-09T00:00:00.000Z' });
    expect(deleteEdit(c, { kind: 'journal', id })).toEqual({ ok: true, message: 'Deleted The house.' });
    expect(deleteEdit(c, { kind: 'journal', id })).toEqual({ ok: false, error: "That's already gone." });
    expect(editForm(c, { kind: 'journal', id })).toBeNull();
  });

  it('checks the title, date and session number', () => {
    const c = tidewick();
    expect(saveJournal(c, undefined, { title: ' ' })).toEqual({ ok: false, error: 'Give the entry a title.' });
    expect(saveJournal(c, undefined, { title: 'x', date: '5 Dec' })).toEqual({ ok: false, error: 'Pick the date played.' });
    expect(saveJournal(c, undefined, { title: 'x', session: -1 })).toMatchObject({ ok: false });
    expect(saveJournal(c, 'gone', { title: 'x' })).toEqual({ ok: false, error: 'That entry is gone.' });
    expect(c.journal).toEqual([]);
  });

  it('formats dates and tags, and normalizes saved entries', () => {
    expect(journalDate('2026-01-31')).toBe('Jan 31, 2026');
    expect(journalDate('nonsense')).toBe('No date');
    expect(today(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(journalTags(' a, ,b ')).toEqual(['a', 'b']);
    const c = normalize({ ...tidewick(), journal: [{ title: 'Kept', date: 'bad', session: '3' }, 'junk', { title: 'Dated', date: '2026-11-22' }] });
    expect(c.journal).toHaveLength(2);
    expect(c.journal[1]?.date).toBe('2026-11-22');
    expect(c.journal[0]).toMatchObject({ title: 'Kept', date: '', session: 3, summary: '', loot: '' });
  });
});
