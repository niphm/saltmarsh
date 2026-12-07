/** Placeholder name; David will rename the app. Also in index.html <title>. */
export const APP_NAME = 'Turnwise';

/**
 * Supabase project "DND Saltmarsh Character App". The publishable key is meant to be in the browser;
 * row-level security is what keeps each player's characters private. For local development,
 * `.env.local` points these at the local stack (see README in supabase/).
 */
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL || 'https://srrsipmhznzxrrpkfgfk.supabase.co';
export const SUPABASE_KEY: string = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_RHhZjAsKiuCNEcnMI5_YoA_xgy2EKbc';

/** Shown on the sign-in screen. Passwords are reset by hand in the Supabase dashboard. */
export const PASSWORD_HELP = 'Forgot your password? Ask David to reset it.';
