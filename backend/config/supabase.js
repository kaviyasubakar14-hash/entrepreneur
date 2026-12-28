import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { createLocalSupabaseClient } from './localSupabaseAdapter.js';

dotenv.config();

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;
const SUPABASE_PUBLISHABLE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || '';

export function isRemoteSupabaseConfigured() {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_SECRET_KEY &&
      !/your-project-id|your_supabase_secret/i.test(
        SUPABASE_URL + SUPABASE_SECRET_KEY
      )
  );
}

/**
 * Returns true when either remote Supabase PostgreSQL OR the built-in
 * durable backend data store is active.
 */
export function isSupabaseConfigured() {
  return true;
}

const localFallbackClient = createLocalSupabaseClient();

/**
 * Trusted backend admin client (service-role key — strictly server-side only).
 * Uses remote Supabase when configured; otherwise uses the local
 * persistent JSON-based database.
 */
export const supabaseAdmin = isRemoteSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : localFallbackClient;

/**
 * Stateless per-request auth client used ONLY for signInWithPassword / refreshSession.
 * Uses the publishable/anon key when configured so secret keys remain isolated to admin actions.
 */
export function createAuthClient() {
  if (!isRemoteSupabaseConfigured()) return localFallbackClient;

  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY || SUPABASE_SECRET_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Creates a user-scoped client carrying the caller's JWT.
 * Uses the publishable/anon key so PostgreSQL RLS enforces row ownership and privacy policies.
 */
export function createUserSupabaseClient(accessToken) {
  if (!isRemoteSupabaseConfigured()) return localFallbackClient;

  const clientKey = SUPABASE_PUBLISHABLE_KEY || SUPABASE_SECRET_KEY;
  return createClient(SUPABASE_URL, clientKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      headers: accessToken
        ? { Authorization: `Bearer ${accessToken}` }
        : {},
    },
  });
}

/**
 * Returns information about the active database configuration.
 */
export function getSupabaseConfigInfo() {
  return {
    configured: isSupabaseConfigured(),
    mode: isRemoteSupabaseConfigured()
      ? 'supabase-cloud'
      : 'backend-persistent-store',
    url: isRemoteSupabaseConfigured()
      ? SUPABASE_URL
      : 'local://backend/data/udyora_db.json',
  };
}
