"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { saveGame } from "./actions";
import { Field, FormMessage, Select, SubmitButton, type FormState } from "@/components/form";

type GameValues = {
  id: string;
  opponent: string;
  game_date: string;
  home_away: string;
  location: string | null;
  status: string;
  team_score: number | null;
  opp_score: number | null;
};

export function GameForm({ code, seasonId, game }: { code: string; seasonId: string; game?: GameValues }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveGame, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!game && state.message) formRef.current?.reset();
  }, [state, game]);

  return (
    <form ref={formRef} action={action} className="space-y-3">
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="season_id" value={seasonId} />
      {game && <input type="hidden" name="game_id" value={game.id} />}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
        <div className="col-span-2">
          <Field label="Opponent" name="opponent" required defaultValue={game?.opponent} placeholder="Central Tigers" />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <Field label="Date" name="game_date" type="date" required defaultValue={game?.game_date} />
        </div>
        <Select label="Site" name="home_away" defaultValue={game?.home_away ?? "home"}>
          <option value="home">Home</option>
          <option value="away">Away</option>
          <option value="neutral">Neutral</option>
        </Select>
        <div className="col-span-2">
          <Field label="Location (optional)" name="location" defaultValue={game?.location ?? ""} placeholder="Main gym" />
        </div>
      </div>

      {game && (
        <div className="grid grid-cols-3 gap-3 sm:w-1/2">
          <Select label="Status" name="status" defaultValue={game.status}>
            <option value="scheduled">Scheduled</option>
            <option value="live">Live</option>
            <option value="final">Final</option>
          </Select>
          <Field label="Our score" name="team_score" inputMode="numeric" defaultValue={game.team_score ?? ""} />
          <Field label="Opp score" name="opp_score" inputMode="numeric" defaultValue={game.opp_score ?? ""} />
        </div>
      )}

      <FormMessage state={state} />
      <div className="flex items-center gap-3">
        <div className="w-40">
          <SubmitButton pending={pending}>{game ? "Save game" : "Add game"}</SubmitButton>
        </div>
        {game && (
          <Link href={`/t/${code}/manage/games?season=${seasonId}`} className="text-sm text-zinc-500 hover:underline">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}
