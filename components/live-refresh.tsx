"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * For a live game: re-renders the page's server data whenever a shot, free
 * throw or the game row changes. The database sends a small "changed" ping
 * on a broadcast topic named after the game (see the multi_team migration),
 * so this works for visitors who aren't signed in.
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
      .channel(`game:${gameId}`, { config: { private: false } })
      .on("broadcast", { event: "change" }, refresh)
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
