import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config';

let browserClient: SupabaseClient | null = null;

/** One shared client in the browser. Sessions are stored in localStorage. */
export function supabase(): SupabaseClient {
  if (!browserClient) browserClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  return browserClient;
}

/** A fresh client for server code (API routes). Uses the publishable key unless a secret key is passed. */
export function serverClient(key?: string): SupabaseClient {
  return createClient(SUPABASE_URL, key || SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
