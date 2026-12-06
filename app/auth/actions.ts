"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth";
import { getSiteUrl } from "@/lib/site-url";
import type { FormState } from "@/components/form";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { email, error: "Confirm your email first: open the link we sent when you signed up." };
    }
    // Don't reveal whether the email exists
    return { email, error: "That email and password don't match. Try again or reset your password." };
  }
  redirect(safeNextPath(formData.get("next")));
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const displayName = String(formData.get("display_name") ?? "").trim().slice(0, 80);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(formData.get("next"));
  if (!displayName) return { email, error: "Enter your name." };
  if (!EMAIL.test(email)) return { email, error: "Enter a valid email." };
  if (password.length < 8) return { email, error: "Use a password of at least 8 characters." };

  const siteUrl = await getSiteUrl();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/confirm?next=${encodeURIComponent(next)}`,
      data: { display_name: displayName },
    },
  });
  if (error) {
    if (error.code === "over_email_send_rate_limit") {
      return { email, error: "Too many sign-ups right now. Wait a few minutes and try again." };
    }
    if (error.code === "weak_password") return { email, error: error.message };
    if (error.code === "signup_disabled") return { email, error: "Sign-ups are turned off right now." };
    return { email, error: error.message };
  }

  // Email confirmation off: signed in already
  if (data.session) redirect(next);

  // Same message whether or not the email already had an account
  return {
    email,
    message: `Check ${email} for a link to confirm your account. It can take a minute; check spam too.`,
  };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function sendPasswordReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Enter your email." };

  const siteUrl = await getSiteUrl();
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/confirm?next=/account/set-password`,
  });
  // Same message whether or not the account exists
  return { message: "If that email has an account, a reset link is on its way." };
}

export async function setPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters." };
  if (password !== confirm) return { error: "The two passwords don't match." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  redirect("/?welcome=1");
}
