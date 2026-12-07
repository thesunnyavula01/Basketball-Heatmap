import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth";

/**
 * Landing point for sign-up confirmation and password-reset email links.
 *
 * The Supabase email templates (see docs/SETUP.md) link here with
 * `token_hash` + `type`, which works on any device. A `code` param
 * (PKCE) is also accepted, for links opened in the same browser that
 * requested them.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const fallbackNext = type === "recovery" || type === "invite" ? "/account/set-password" : "/";
  const next = safeNextPath(searchParams.get("next"), fallbackNext);

  const supabase = await createClient();
  let ok = false;

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  if (!ok) return NextResponse.redirect(new URL("/login?error=link_invalid", origin));

  // Tell the landing page the email was confirmed (not for password resets)
  const target = new URL(next, origin);
  if (type !== "recovery" && type !== "invite" && next === "/") target.searchParams.set("confirmed", "1");
  return NextResponse.redirect(target);
}
