import { describe, expect, it } from 'vitest';
import { HANDOFF_MAX_AGE, authErrorMessage, emailToUsername, parseHandoff, passwordProblem, usernameProblem, usernameToEmail } from './account';
import { planSync, type LocalEntry } from './merge';

describe('usernames', () => {
  it('maps a username to a placeholder address, ignoring case and spaces', () => {
    expect(usernameToEmail('  Tidewick ')).toBe('tidewick@players.invalid');
    expect(emailToUsername('tidewick@players.invalid')).toBe('tidewick');
    expect(emailToUsername('someone@example.com')).toBe('');
  });

  it('checks usernames', () => {
    expect(usernameProblem('')).toBe('Enter a username.');
    expect(usernameProblem('ab')).toMatch(/3 to 24/);
    expect(usernameProblem('a'.repeat(25))).toMatch(/3 to 24/);
    expect(usernameProblem('sea dog')).toMatch(/letters, numbers/);
    expect(usernameProblem('_hidden')).toMatch(/starting with/);
    expect(usernameProblem('Tide.wick_2')).toBe('');
  });

  it('needs 8 characters for a new password, any for signing in', () => {
    expect(passwordProblem('')).toBe('Enter a password.');
    expect(passwordProblem('short')).toBe('');
  });

  it("puts Supabase's errors in plain words", () => {
    expect(authErrorMessage('Invalid login credentials')).toBe("That username and password don't match.");
    expect(authErrorMessage('Failed to fetch')).toMatch(/connection/);
  });
});

const entry = (id: string, dirty: boolean, syncedAt: string | null, example = false): LocalEntry => ({
  id,
  example,
  meta: { dirty, syncedAt },
});

describe('hand-off from the old tracker', () => {
  const now = 1_800_000_000_000;
  const h = (o: object) => JSON.stringify({ from: 'old', at: now - 1000, ...o });

  it('reads a session the old page signed in with', () => {
    expect(parseHandoff(h({ access_token: 'a', refresh_token: 'r' }), now)).toEqual({ session: { access_token: 'a', refresh_token: 'r' } });
  });

  it('still counts without a session (the old page could not sign in), so the import is offered after signing in', () => {
    expect(parseHandoff(h({}), now)).toEqual({ session: null });
    expect(parseHandoff(h({ access_token: 'a' }), now)).toEqual({ session: null });
  });

  it('ignores nothing, junk, other senders and stale or future hand-offs', () => {
    expect(parseHandoff(null, now)).toBeNull();
    expect(parseHandoff('{oops', now)).toBeNull();
    expect(parseHandoff('"old"', now)).toBeNull();
    expect(parseHandoff(JSON.stringify({ from: 'elsewhere', at: now }), now)).toBeNull();
    expect(parseHandoff(h({ at: now - HANDOFF_MAX_AGE - 1 }), now)).toBeNull();
    expect(parseHandoff(h({ at: now + 5 * 60_000 }), now)).toBeNull();
  });
});

describe('sync plan', () => {
  it('takes characters that are new in the cloud or changed there', () => {
    const plan = planSync([entry('a', false, 't1'), entry('b', false, 't1')], [
      { id: 'a', updated_at: 't1' },
      { id: 'b', updated_at: 't2' },
      { id: 'c', updated_at: 't1' },
    ]);
    expect(plan).toEqual({ take: ['b', 'c'], push: [], remove: [] });
  });

  it("keeps this device's unsaved changes and saves them over the cloud's copy (last write wins)", () => {
    expect(planSync([entry('a', true, 't1')], [{ id: 'a', updated_at: 't2' }])).toEqual({ take: [], push: ['a'], remove: [] });
  });

  it('uploads characters that have never been saved, but not the untouched example', () => {
    const plan = planSync([entry('mine', true, null), { id: 'ex', example: true, meta: undefined }], []);
    expect(plan).toEqual({ take: [], push: ['mine'], remove: [] });
  });

  it('drops the untouched example once the account has characters', () => {
    const plan = planSync([{ id: 'ex', example: true, meta: undefined }], [{ id: 'a', updated_at: 't1' }]);
    expect(plan).toEqual({ take: ['a'], push: [], remove: ['ex'] });
  });

  it('saves the example once it has been changed, rather than dropping the change', () => {
    const plan = planSync([entry('ex', true, null, true)], [{ id: 'a', updated_at: 't1' }]);
    expect(plan).toEqual({ take: ['a'], push: ['ex'], remove: [] });
  });

  it('removes a character deleted on another device, unless it has unsaved changes here', () => {
    const plan = planSync([entry('gone', false, 't1'), entry('edited', true, 't1')], []);
    expect(plan).toEqual({ take: [], push: ['edited'], remove: ['gone'] });
  });

  it("doesn't bring back a character this device is deleting", () => {
    expect(planSync([], [{ id: 'a', updated_at: 't1' }], ['a'])).toEqual({ take: [], push: [], remove: [] });
  });

  it('treats characters from before cloud save as unsaved', () => {
    expect(planSync([{ id: 'old', example: false, meta: undefined }], [])).toEqual({ take: [], push: ['old'], remove: [] });
  });
});
