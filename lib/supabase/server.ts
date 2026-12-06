import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { Database } from "@/types/database";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * Supabase client bound to the signed-in user's session cookies.
 * Use in Server Components, Server Actions and Route Handlers that need to
 * know who is signed in or write data as that user (RLS applies).
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The proxy (Phase 3) refreshes the session, so this is safe to ignore.
        }
      },
    },
  });
}

/**
 * Anonymous, cookie-free client for public read-only pages (charts, box
 * scores). Awaiting connection() keeps those pages rendering per request, so
 * they show live game data instead of a snapshot taken at build time.
 */
export async function createPublicClient() {
  await connection();
  return createSupabaseClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
