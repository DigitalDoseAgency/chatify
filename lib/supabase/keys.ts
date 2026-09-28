/**
 * Universal Supabase Environment Key & URL Resolver
 * Normalizes differences between NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
 * NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_ANON_KEY across browser,
 * server, and edge middleware environments.
 */

export function getSupabaseUrl(): string {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    "";
  return url.trim();
}

export function getSupabaseAnonKey(): string {
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    "";
  return key.trim();
}
