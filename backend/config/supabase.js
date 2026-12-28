import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

export function isSupabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_SECRET_KEY);
}

/**
 * Trusted backend admin client (used ONLY in server-side Express routes,
 * e.g., user registration via auth.admin or verifying JWTs).
 * NEVER expose SUPABASE_SECRET_KEY to frontend code.
 */
export const supabaseAdmin = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : null;

/**
 * Stateless per-request auth client used ONLY for signInWithPassword so
 * supabaseAdmin never mutates its Authorization header to an end-user JWT.
 */
export function createAuthClient() {
  if (!isSupabaseConfigured()) return null;
  return createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Creates a user-scoped client carrying the caller's JWT so PostgreSQL RLS
 * enforces row ownership policies for ordinary user operations.
 */
export function createUserSupabaseClient(accessToken) {
  if (!isSupabaseConfigured()) return null;
  return createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    },
  });
}

export function getSupabaseConfigInfo() {
  return {
    configured: isSupabaseConfigured(),
    url: SUPABASE_URL || null,
  };
}
