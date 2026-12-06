"use client";

import { useActionState, useState } from "react";
import { saveTeam } from "./actions";
import { Field, FormMessage, Select, SubmitButton, type FormState } from "@/components/form";
import { THREE_POINT_LINES, type ThreePointRule } from "@/lib/court";
import type { Team } from "@/lib/team";

export function TeamForm({ team }: { team: Team | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveTeam, {});
  const [primary, setPrimary] = useState(team?.primary_color ?? "#0b3d91");
  const [secondary, setSecondary] = useState(team?.secondary_color ?? "#ffffff");

  return (
    <form action={action} className="space-y-4">
      {team && <input type="hidden" name="team_id" value={team.id} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Team name" name="name" defaultValue={team?.name} required placeholder="Lincoln" />
        <Field label="Mascot" name="mascot" defaultValue={team?.mascot ?? ""} placeholder="Eagles" />
        <Field label="School" name="school" defaultValue={team?.school ?? ""} placeholder="Lincoln High School" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <ColorField label="Primary color" name="primary_color" value={primary} onChange={setPrimary} />
        <ColorField label="Secondary color" name="secondary_color" value={secondary} onChange={setSecondary} />
        <Select label="Three-point line" name="three_point_rule" defaultValue={team?.three_point_rule ?? "hs"}>
          {(Object.keys(THREE_POINT_LINES) as ThreePointRule[]).map((r) => (
            <option key={r} value={r}>
              {THREE_POINT_LINES[r].label}
            </option>
          ))}
        </Select>
      </div>

      <Field
        label="Logo URL (optional)"
        name="logo_url"
        type="url"
        defaultValue={team?.logo_url ?? ""}
        placeholder="https://…/logo.png"
      />

      {/* Live preview of the header */}
      <div
        className="flex items-center justify-between rounded-lg border-b-4 px-4 py-3 font-extrabold"
        style={{ backgroundColor: primary, borderColor: secondary, color: textColor(primary) }}
      >
        <span>Preview</span>
        <span className="rounded px-2 py-0.5 text-xs" style={{ backgroundColor: secondary, color: textColor(secondary) }}>
          W 60-48
        </span>
      </div>

      <FormMessage state={state} />
      <div className="sm:w-48">
        <SubmitButton pending={pending}>{team ? "Save team" : "Create team"}</SubmitButton>
      </div>
    </form>
  );
}

function ColorField({
  label,
  name,
  value,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <span className="flex gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-12 cursor-pointer rounded border border-zinc-300 dark:border-zinc-700"
          aria-label={`${label} picker`}
        />
        <input
          name={name}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          pattern="#[0-9a-fA-F]{6}"
          className="block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
      </span>
    </label>
  );
}

function textColor(hex: string) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return "#ffffff";
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 160 ? "#111111" : "#ffffff";
}
