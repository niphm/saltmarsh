/*
 * Sign-in is username and password, no email (SPEC section 1). Supabase Auth needs an email address,
 * so each username maps to a placeholder address that is never sent anything. Players can't make
 * their own accounts: David creates each login in the Supabase dashboard (supabase/README.md).
 */

/**
 * The placeholder domain. Never change it: existing accounts sign in with it. `.invalid` is reserved
 * (RFC 2606), so no mail can ever go anywhere.
 */
export const PLACEHOLDER_DOMAIN = 'players.invalid';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 24;

/** Usernames are case-insensitive: "Tidewick" and "tidewick" are the same account. */
export const normalizeUsername = (raw: string): string => raw.trim().toLowerCase();

export const usernameToEmail = (raw: string): string => `${normalizeUsername(raw)}@${PLACEHOLDER_DOMAIN}`;

/** The username behind a placeholder address ('' for any other address). */
export function emailToUsername(email: string | undefined): string {
  const suffix = `@${PLACEHOLDER_DOMAIN}`;
  return email && email.endsWith(suffix) ? email.slice(0, -suffix.length) : '';
}

/** What's wrong with a username, or '' when it's fine. */
export function usernameProblem(raw: string): string {
  const u = normalizeUsername(raw);
  if (!u) return 'Enter a username.';
  if (u.length < USERNAME_MIN || u.length > USERNAME_MAX) return `Usernames are ${USERNAME_MIN} to ${USERNAME_MAX} characters.`;
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(u)) return 'Use letters, numbers, dots, dashes or underscores, starting with a letter or number.';
  return '';
}

/** What's wrong with a typed password, or '' when there is one. */
export const passwordProblem = (password: string): string => (password ? '' : 'Enter a password.');

/** What the old tracker's "New" button left: a session to sign in with, if it got one. */
export interface Handoff {
  session: { access_token: string; refresh_token: string } | null;
}

/** A hand-off counts for 10 minutes: one found later is from a visit that never got here. */
export const HANDOFF_MAX_AGE = 10 * 60 * 1000;

/** The old tracker's hand-off (turnwise.v2.handoff), or null when there is none, it's stale or it's unreadable. */
export function parseHandoff(raw: string | null, now: number): Handoff | null {
  if (!raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (o.from !== 'old' || typeof o.at !== 'number' || now - o.at > HANDOFF_MAX_AGE || o.at > now + 60_000) return null;
  const ok = typeof o.access_token === 'string' && typeof o.refresh_token === 'string' && !!o.access_token && !!o.refresh_token;
  return { session: ok ? { access_token: o.access_token as string, refresh_token: o.refresh_token as string } : null };
}

/** Supabase's error messages, in the app's words. */
export function authErrorMessage(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return "That username and password don't match.";
  if (m.includes('fetch') || m.includes('network')) return "Couldn't reach the server. Check your connection and try again.";
  return message;
}
