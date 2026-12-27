import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isFrontendSupabaseConfigured = Boolean(
  supabaseUrl && supabasePublishableKey
);

/**
 * Browser-safe Supabase client using ONLY the publishable/anon key.
 * Never place SUPABASE_SECRET_KEY in frontend environment variables.
 */
export const supabase = isFrontendSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
