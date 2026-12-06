"use client";

import { useActionState } from "react";
import { inviteStaff } from "./actions";
import { Field, FormMessage, Select, SubmitButton, type FormState } from "@/components/form";

export function InviteForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(inviteStaff, {});

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[2fr_2fr_1fr_auto] sm:items-end">
      <Field label="Email" name="email" type="email" required placeholder="coach@school.org" />
      <Field label="Name" name="display_name" placeholder="Coach Smith" />
      <Select label="Role" name="role" defaultValue="scorer">
        <option value="scorer">Scorer</option>
        <option value="admin">Admin</option>
      </Select>
      <div className="sm:w-32">
        <SubmitButton pending={pending}>Send invite</SubmitButton>
      </div>
      <div className="sm:col-span-4">
        <FormMessage state={state} />
      </div>
    </form>
  );
}
