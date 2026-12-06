"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton, type FormState } from "@/components/form";
import { joinTeam } from "./actions";

export function JoinForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(joinTeam, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="code" value={code} />
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Join team</SubmitButton>
    </form>
  );
}
