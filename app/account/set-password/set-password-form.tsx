"use client";

import { useActionState } from "react";
import { setPassword } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton, type FormState } from "@/components/form";

export function SetPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(setPassword, {});

  return (
    <form action={action} className="space-y-4">
      <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} required autoFocus />
      <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Save password</SubmitButton>
    </form>
  );
}
