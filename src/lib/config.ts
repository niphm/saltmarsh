/**
 * The app's name, chosen by David in Phase 6. Also in index.html <title>. Storage keys and the local
 * Supabase project still say "turnwise" (the working name) so nobody's saved data is lost.
 */
export const APP_NAME = 'Oar Else Crew';

/**
 * Supabase project "DND Saltmarsh Character App". The publishable key is meant to be in the browser;
 * row-level security is what keeps each player's characters private. For local development,
 * `.env.local` points these at the local stack (see README in supabase/).
 */
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL || 'https://srrsipmhznzxrrpkfgfk.supabase.co';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_RHhZjAsKiuCNEcnMI5_YoA_xgy2EKbc';

/** Shown on the sign-in screen. David makes each login and resets passwords (supabase/README.md). */
export const ACCOUNT_HELP = 'David makes the logins. Ask David for yours, or to reset a forgotten password.';
