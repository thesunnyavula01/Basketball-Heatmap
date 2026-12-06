"use client";

import { useActionState } from "react";
import { FormMessage, type FormState } from "@/components/form";
import { deleteTeam } from "./actions";

export function DeleteTeamForm({ code, teamName }: { code: string; teamName: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteTeam, {});
  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="code" value={code} />
      <label className="block">
        <span className="mb-1 block text-zinc-600 dark:text-zinc-400">
          Type <strong>{teamName}</strong> to confirm
        </span>
        <input
          name="confirm_name"
          autoComplete="off"
          className="block w-full max-w-xs rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>
      <FormMessage state={state} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-red-300 px-3 py-1.5 font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
      >
        {pending ? "Deleting…" : "Delete team forever"}
      </button>
    </form>
  );
}
