import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type StaffRole = Database["public"]["Enums"]["staff_role"];

export type CurrentUser = {
  id: string;
  email: string;
  /** null when signed in but not on the staff list (e.g. access removed) */
  profile: { display_name: string; role: StaffRole } | null;
};

/** The signed-in user and their staff profile, once per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  // getUser() asks the Auth server, so a deleted or banned user is caught.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, role")
    .eq("id", user.id)
    .maybeSingle();

  return { id: user.id, email: user.email ?? "", profile };
});

/** For staff-only pages and actions: signed in and on the staff list. */
export async function requireStaff(nextPath = "/admin") {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (!user.profile) redirect("/login?error=not_staff");
  return user as CurrentUser & { profile: NonNullable<CurrentUser["profile"]> };
}

/** For admin-only pages and actions. Scorers are sent to the staff home. */
export async function requireAdmin(nextPath = "/admin") {
  const user = await requireStaff(nextPath);
  if (user.profile.role !== "admin") redirect("/admin?error=admin_only");
  return user;
}

/** Only allow redirects to paths on this site (no `//evil.com`). */
export function safeNextPath(next: FormDataEntryValue | string | null | undefined, fallback = "/admin") {
  const value = typeof next === "string" ? next : "";
  return value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")
    ? value
    : fallback;
}
