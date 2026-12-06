// Public values: the publishable key is designed to be exposed in the browser.
// Data is protected by Row Level Security in supabase/schema.sql.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://xaksikevcvulkpzjmcsi.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_iJUiEPgoB1YajtPORSZMrA_QKJuU8sF';
