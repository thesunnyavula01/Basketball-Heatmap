"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * For a live game: re-renders the page's server data whenever a shot, free
 * throw or the game row changes (Supabase Realtime; anyone can read).
 */
export function LiveRefresh({ gameId }: { gameId: string }) {
  const router = useRouter();
  const [state, setState] = useState<"connecting" | "live" | "offline">("connecting");

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 600);
    };
    const channel = supabase
      .channel(`public-game-${gameId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "shots", filter: `game_id=eq.${gameId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "free_throws", filter: `game_id=eq.${gameId}` }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "games", filter: `id=eq.${gameId}` }, refresh)
      .subscribe((s) =>
        setState(s === "SUBSCRIBED" ? "live" : s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED" ? "offline" : "connecting"),
      );
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [gameId, router]);

  return (
    <span className="inline-flex items-center gap-1.5 text-xs opacity-90">
      <span
        className={`inline-block h-2 w-2 rounded-full ${
          state === "live" ? "animate-pulse bg-emerald-400" : state === "offline" ? "bg-zinc-400" : "bg-amber-400"
        }`}
      />
      {state === "live" ? "Updating live" : state === "offline" ? "Live updates paused, refresh to update" : "Connecting…"}
    </span>
  );
}
