/*
 * Sign-in is username and password, no email (SPEC section 1). Supabase Auth needs an email address,
 * so each username maps to a placeholder address that is never sent anything.
 */

/**
 * The placeholder domain. Never change it: existing accounts sign in with it. `.invalid` is reserved
 * (RFC 2606), so no mail can ever go anywhere.
 */
export const PLACEHOLDER_DOMAIN = 'players.invalid';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 24;
export const PASSWORD_MIN = 8;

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

/** What's wrong with a new password, or '' when it's fine. Signing in only needs one typed. */
export function passwordProblem(password: string, isNew: boolean): string {
  if (!password) return 'Enter a password.';
  if (isNew && password.length < PASSWORD_MIN) return `Passwords need at least ${PASSWORD_MIN} characters.`;
  return '';
}

/** Supabase's error messages, in the app's words. */
export function authErrorMessage(message: string, isNew: boolean): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return "That username and password don't match.";
  if (m.includes('already registered') || m.includes('already exists')) return 'That username is taken. Try another, or sign in.';
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return "New accounts can't be made right now.";
  if (m.includes('password')) return isNew ? `Choose a longer password (at least ${PASSWORD_MIN} characters).` : message;
  if (m.includes('fetch') || m.includes('network')) return "Couldn't reach the server. Check your connection and try again.";
  return message;
}
