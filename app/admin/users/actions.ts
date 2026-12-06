"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, type StaffRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { SITE_URL } from "@/lib/env";
import type { FormState } from "@/components/form";

const ROLES: StaffRole[] = ["admin", "scorer"];

function parseRole(value: FormDataEntryValue | null): StaffRole | null {
  return ROLES.includes(value as StaffRole) ? (value as StaffRole) : null;
}

export async function inviteStaff(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin("/admin/users");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const displayName = String(formData.get("display_name") ?? "").trim();
  const role = parseRole(formData.get("role"));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email." };
  if (!role) return { error: "Pick a role." };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${SITE_URL}/auth/confirm?next=/account/set-password`,
    data: { display_name: displayName },
  });
  if (error || !data.user) {
    return {
      error: /already.*registered|exists/i.test(error?.message ?? "")
        ? "That email already has an account."
        : `Invite failed: ${error?.message ?? "unknown error"}`,
    };
  }

  const { error: profileError } = await admin
    .from("profiles")
    .upsert({ id: data.user.id, display_name: displayName, role });
  if (profileError) return { error: `Invite sent, but saving the role failed: ${profileError.message}` };

  revalidatePath("/admin/users");
  return { message: `Invite sent to ${email}.` };
}

export async function changeRole(formData: FormData) {
  const me = await requireAdmin("/admin/users");
  const userId = String(formData.get("user_id") ?? "");
  const role = parseRole(formData.get("role"));
  // Admins can't demote themselves, so there is always at least one admin.
  if (!userId || !role || userId === me.id) return;

  await createAdminClient().from("profiles").update({ role }).eq("id", userId);
  revalidatePath("/admin/users");
}

export async function removeStaff(formData: FormData) {
  const me = await requireAdmin("/admin/users");
  const userId = String(formData.get("user_id") ?? "");
  if (!userId || userId === me.id) return;

  // Deleting the auth user cascades to their profile. Shots they logged stay.
  await createAdminClient().auth.admin.deleteUser(userId);
  revalidatePath("/admin/users");
}

export async function resendInvite(formData: FormData) {
  await requireAdmin("/admin/users");
  const email = String(formData.get("email") ?? "");
  if (!email) return;

  await createAdminClient().auth.admin.inviteUserByEmail(email, {
    redirectTo: `${SITE_URL}/auth/confirm?next=/account/set-password`,
  });
  revalidatePath("/admin/users");
}
