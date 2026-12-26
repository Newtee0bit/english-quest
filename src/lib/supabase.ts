import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseEnvLike {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY?: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
}

function isValidSupabaseUrl(raw: string | undefined): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || (parsed.protocol === 'http:' && parsed.hostname === 'localhost');
  } catch {
    return false;
  }
}

export function resolveSupabaseConfig(env: SupabaseEnvLike): {
  url: string | null;
  anonKey: string | null;
  configured: boolean;
} {
  const url = (env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  const anonKey = (
    env.VITE_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
  const configured = Boolean(isValidSupabaseUrl(url) && anonKey.length > 10);
  return {
    url: configured ? url : null,
    anonKey: configured ? anonKey : null,
    configured,
  };
}

const resolved = resolveSupabaseConfig(import.meta.env);

export const isSupabaseConfigured = resolved.configured;

export const supabase: SupabaseClient | null =
  resolved.configured && resolved.url && resolved.anonKey
    ? createClient(resolved.url, resolved.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;
