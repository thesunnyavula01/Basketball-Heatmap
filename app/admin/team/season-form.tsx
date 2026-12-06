"use client";

import { useActionState } from "react";
import { addSeason } from "./actions";
import { Field, FormMessage, type FormState } from "@/components/form";

export function SeasonForm({ teamId, suggested }: { teamId: string; suggested: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addSeason, {});

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="team_id" value={teamId} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-36">
          <Field label="New season" name="label" defaultValue={suggested} required />
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name="is_current" defaultChecked /> Make current
        </label>
        <button
          type="submit"
          disabled={pending}
          className="mb-0.5 rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          Add season
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
