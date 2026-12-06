"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { savePlayer } from "./actions";
import { Field, FormMessage, Select, SubmitButton, type FormState } from "@/components/form";

type PlayerValues = {
  id: string;
  first_name: string;
  last_name: string;
  jersey_number: number | null;
  position: string | null;
  grade: number | null;
  height: string;
};

const POSITIONS = ["PG", "SG", "SF", "PF", "C", "G", "F"];

export function PlayerForm({ code, player }: { code: string; player?: PlayerValues }) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePlayer, {});
  const formRef = useRef<HTMLFormElement>(null);
  const showDuplicateBox = state.error?.includes("Allow duplicate number");

  // After adding a player, clear the form for the next one
  useEffect(() => {
    if (!player && state.message) {
      formRef.current?.reset();
      formRef.current?.querySelector<HTMLInputElement>("input[name=jersey_number]")?.focus();
    }
  }, [state, player]);

  return (
    <form ref={formRef} action={action} className="space-y-3">
      <input type="hidden" name="code" value={code} />
      {player && <input type="hidden" name="player_id" value={player.id} />}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
        <Field label="#" name="jersey_number" inputMode="numeric" pattern="\d{1,2}" defaultValue={player?.jersey_number ?? ""} />
        <div className="col-span-1 sm:col-span-2">
          <Field label="First name" name="first_name" required defaultValue={player?.first_name} />
        </div>
        <div className="col-span-2 sm:col-span-3">
          <Field label="Last name" name="last_name" required defaultValue={player?.last_name} />
        </div>
        <Select label="Position" name="position" defaultValue={player?.position ?? ""}>
          <option value="">—</option>
          {POSITIONS.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </Select>
        <Select label="Grade" name="grade" defaultValue={player?.grade?.toString() ?? ""}>
          <option value="">—</option>
          <option value="9">9 (Fr)</option>
          <option value="10">10 (So)</option>
          <option value="11">11 (Jr)</option>
          <option value="12">12 (Sr)</option>
          <option value="8">8</option>
          <option value="7">7</option>
          <option value="6">6</option>
        </Select>
        <Field label="Height" name="height" placeholder={`6'2"`} defaultValue={player?.height ?? ""} />
      </div>
      {showDuplicateBox && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="allow_duplicate" /> Allow duplicate number
        </label>
      )}
      <FormMessage state={state} />
      <div className="flex items-center gap-3">
        <div className="w-40">
          <SubmitButton pending={pending}>{player ? "Save player" : "Add player"}</SubmitButton>
        </div>
        {player && (
          <Link href={`/t/${code}/manage/roster`} className="text-sm text-zinc-500 hover:underline">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}
