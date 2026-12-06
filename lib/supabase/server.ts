import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import type { Database } from "@/types/database";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * Supabase client bound to the signed-in user's session cookies.
 * Use in Server Components, Server Actions and Route Handlers that need to
 * know who is signed in or write data as that user (RLS applies: members can
 * read and write their own teams).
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
          // The middleware refreshes the session, so this is safe to ignore.
        }
      },
    },
  });
}

/**
 * Anonymous, cookie-free client for a team's shared pages. It sends the
 * team's share code in the `x-share-code` header; RLS only returns that
 * team's rows, so a visitor needs the link to see anything.
 *
 * One client per code per request (React cache). Awaiting connection() keeps
 * these pages rendering per request, so they show live game data.
 */
export const createShareClient = cache(async (shareCode: string) => {
  await connection();
  return createSupabaseClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-share-code": shareCode } },
  });
});

/** Anonymous client with no team access (join-link previews). */
export async function createAnonClient() {
  await connection();
  return createSupabaseClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
