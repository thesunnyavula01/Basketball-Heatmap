"use client";

import Link from "next/link";
import { useActionState } from "react";
import { sendPasswordReset } from "@/app/auth/actions";
import { AuthCard, Field, FormMessage, SubmitButton, type FormState } from "@/components/form";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState<FormState, FormData>(sendPasswordReset, {});

  return (
    <AuthCard title="Reset your password" subtitle="We'll email you a link to choose a new one.">
      <form action={action} className="space-y-4">
        <Field label="Email" name="email" type="email" autoComplete="email" required autoFocus />
        <FormMessage state={state} />
        <SubmitButton pending={pending}>Send reset link</SubmitButton>
      </form>
      <p className="mt-4 text-center text-sm">
        <Link href="/login" className="text-[var(--brand)] hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}
