"use client";

import { useActionState } from "react";
import { signUp } from "@/app/auth/actions";
import { Field, FormMessage, SubmitButton, type FormState } from "@/components/form";

export function SignupForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, {});

  if (state.message) {
    return (
      <div className="space-y-3">
        <FormMessage state={state} />
        <p className="text-sm text-zinc-500">
          Opened the link on another device? That works too. You&apos;ll be signed in there.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Your name" name="display_name" autoComplete="name" required autoFocus placeholder="Coach Smith" />
      <Field key={state.email} label="Email" name="email" type="email" autoComplete="email" defaultValue={state.email} required />
      <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Create account</SubmitButton>
    </form>
  );
}
