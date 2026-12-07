import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from '../config';

/** The one Supabase client. The session is kept in this browser so the app opens signed in, even offline. */
export const db: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storageKey: 'turnwise.v2.auth',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
  // Cloud save retries on its own schedule (sync.ts). The client's own retries would hold the status
  // at "Connecting" for several seconds before it could say "Offline".
  db: { retry: false },
});

/** True for failures that mean "couldn't reach the server" rather than "the server said no". */
export function isNetworkError(e: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const text = e instanceof Error ? `${e.name} ${e.message}` : typeof e === 'object' && e ? JSON.stringify(e) : String(e);
  return /fetch|network|load failed|timed? ?out|AuthRetryableFetchError/i.test(text);
}
