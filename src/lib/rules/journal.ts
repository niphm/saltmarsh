/*
 * The journal: one entry per session played, newest first, with a search. Entries are part of the
 * character, so they save and sync with it and adding, editing or deleting one has Undo.
 */
import { newId } from '../model/character';
import { JOURNAL_PARTS, type Character, type JournalEntry, type JournalPart } from '../model/types';
import type { EditForm, FormField, FormValues } from './forms';
import { fail, ok, type Result } from './result';

/** What each part of an entry is called, on screen and in the form. */
export const JOURNAL_LABEL: Record<JournalPart, string> = {
  summary: 'Summary',
  events: 'Key events',
  npcs: 'NPCs',
  places: 'Places',
  quests: 'Quests and leads',
  loot: 'Loot and rewards',
  followUps: 'Follow-ups',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Today on this device, as YYYY-MM-DD. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "Dec 5, 2026" from "2026-12-05"; "No date" when unset. */
export function journalDate(iso: string): string {
  const m = DATE.exec(iso);
  if (!m) return 'No date';
  const month = MONTHS[Number(m[2]) - 1];
  return month ? `${month} ${Number(m[3])}, ${m[1]}` : iso;
}

/** Comma-separated tags as a list. */
export const journalTags = (tags: string): string[] =>
  tags
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

/** Newest first: by date played, then session number, then last edit. */
function newestFirst(a: JournalEntry, b: JournalEntry): number {
  return b.date.localeCompare(a.date) || b.session - a.session || b.updatedAt.localeCompare(a.updatedAt);
}

export interface JournalRow {
  id: string;
  title: string;
  /** "Session 3 · Dec 5, 2026" */
  meta: string;
  /** The start of the summary, for the closed row. */
  preview: string;
  parts: { label: string; text: string }[];
  tags: string[];
}

const PREVIEW = 150;

/** The Journal tab: the entries that match the search, newest first. */
export function journalView(c: Character, query = '') {
  const q = query.trim().toLowerCase();
  const matches = (e: JournalEntry) =>
    !q || [e.title, e.tags, journalDate(e.date), e.session ? `session ${e.session}` : '', ...JOURNAL_PARTS.map((k) => e[k])].some((s) => s.toLowerCase().includes(q));
  const rows: JournalRow[] = [...c.journal]
    .sort(newestFirst)
    .filter(matches)
    .map((e) => ({
      id: e.id,
      title: e.title,
      meta: [e.session ? `Session ${e.session}` : '', journalDate(e.date)].filter(Boolean).join(' · '),
      preview: e.summary.length > PREVIEW ? `${e.summary.slice(0, PREVIEW).trimEnd()}…` : e.summary,
      parts: JOURNAL_PARTS.filter((k) => e[k].trim()).map((k) => ({ label: JOURNAL_LABEL[k], text: e[k] })),
      tags: journalTags(e.tags),
    }));
  const n = c.journal.length;
  return {
    rows,
    count: `${n} ${n === 1 ? 'session' : 'sessions'}`,
    /** Shown when nothing is listed. */
    empty: n ? 'No entries match your search.' : 'No sessions written up yet.',
    /** Shown under the search while searching. */
    found: q ? `${rows.length} matching ${rows.length === 1 ? 'entry' : 'entries'}` : '',
  };
}

/* ---------- the entry form ---------- */

const SESSION_MAX = 9999;

export function journalForm(c: Character, id?: string): EditForm | null {
  const e = id ? c.journal.find((x) => x.id === id) : undefined;
  if (id && !e) return null;
  const fields: FormField[] = [
    { key: 'title', label: 'Title', type: 'text', required: true, wide: true },
    { key: 'session', label: 'Session number', type: 'number', min: 0, max: SESSION_MAX },
    { key: 'date', label: 'Date played', type: 'date' },
    ...JOURNAL_PARTS.map((k): FormField => ({ key: k, label: JOURNAL_LABEL[k], type: 'textarea' })),
    { key: 'tags', label: 'Tags (separate with commas)', type: 'text', wide: true },
  ];
  const values: FormValues = e
    ? { title: e.title, session: e.session || null, date: e.date, tags: e.tags, ...pick(e) }
    : { title: '', session: nextSession(c), date: today(), tags: '', ...Object.fromEntries(JOURNAL_PARTS.map((k) => [k, ''])) };
  return { title: e ? 'Edit journal entry' : 'New journal entry', message: '', canDelete: !!e, fields, values };
}

const pick = (e: JournalEntry): FormValues => Object.fromEntries(JOURNAL_PARTS.map((k) => [k, e[k]]));

/** One more than the highest session number so far, or empty when none are numbered. */
function nextSession(c: Character): number | null {
  const top = Math.max(0, ...c.journal.map((e) => e.session));
  return top ? top + 1 : null;
}

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

export function saveJournal(c: Character, id: string | undefined, v: FormValues, now = new Date().toISOString()): Result {
  const title = text(v.title);
  if (!title) return fail('Give the entry a title.');
  const date = text(v.date);
  if (date && !DATE.test(date)) return fail('Pick the date played.');
  const n = typeof v.session === 'number' ? v.session : text(v.session) ? Number(text(v.session)) : 0;
  if (!Number.isInteger(n) || n < 0 || n > SESSION_MAX) return fail(`Session number is a whole number up to ${SESSION_MAX}.`);
  const fields = {
    title,
    session: n,
    date,
    tags: journalTags(text(v.tags)).join(', '),
    ...(Object.fromEntries(JOURNAL_PARTS.map((k) => [k, text(v[k])])) as Record<JournalPart, string>),
    updatedAt: now,
  };
  const e = id ? c.journal.find((x) => x.id === id) : undefined;
  if (id && !e) return fail('That entry is gone.');
  if (e) Object.assign(e, fields);
  else c.journal.push({ id: newId(), createdAt: now, ...fields });
  return ok(`${e ? 'Saved' : 'Added'} ${title}.`);
}

export function deleteJournal(c: Character, id: string | undefined): Result {
  const i = c.journal.findIndex((x) => x.id === id);
  if (i < 0) return fail("That's already gone.");
  const [e] = c.journal.splice(i, 1);
  return ok(`Deleted ${e?.title ?? 'the entry'}.`);
}
