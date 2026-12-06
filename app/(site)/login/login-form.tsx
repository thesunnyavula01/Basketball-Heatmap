"use client";

import { useActionState } from "react";
import { signIn } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton, type FormState } from "@/components/form";

export function LoginForm({ next, initialError }: { next: string; initialError?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {
    error: initialError,
  });

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Field
        key={state.email}
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        defaultValue={state.email}
        required
        autoFocus
      />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Sign in</SubmitButton>
    </form>
  );
}
