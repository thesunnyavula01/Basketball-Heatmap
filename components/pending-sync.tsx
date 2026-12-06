"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

type Item = { gameId: string; count: number; href?: string };

/**
 * If the scorer left the tracker with entries still saved on this device
 * (e.g. the gym Wi-Fi was down), keep uploading them from any page and say so.
 * Does nothing (and loads nothing) on devices with an empty outbox.
 */
export function PendingSync() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [items, setItems] = useState<Item[]>([]);
  // A game page in edit mode is the tracker
  const onTracker = /^\/t\/[^/]+\/games\/[^/]+$/.test(pathname) && searchParams.get("edit") === "1";

  useEffect(() => {
    if (onTracker) return; // the tracker uploads its own game
    let cancelled = false;
    const cleanups: (() => void)[] = [];

    void (async () => {
      const { gamesWithPendingEntries, TrackerStore, pendingCount } = await import("@/lib/tracker-store");
      const pending = gamesWithPendingEntries();
      if (cancelled) return;
      setItems(pending);
      if (!pending.length) return;

      const { createClient } = await import("@/lib/supabase/client");
      if (cancelled) return;
      const supabase = createClient();
      const counts = new Map(pending.map((p) => [p.gameId, p.count]));
      const hrefs = new Map(pending.map((p) => [p.gameId, p.href]));
      for (const { gameId } of pending) {
        const store = new TrackerStore(supabase, gameId, null, 0);
        const unsubscribe = store.subscribe(() => {
          counts.set(gameId, pendingCount(store.getSnapshot().outbox));
          setItems([...counts].filter(([, n]) => n > 0).map(([id, n]) => ({ gameId: id, count: n, href: hrefs.get(id) })));
        });
        store.start();
        cleanups.push(() => {
          unsubscribe();
          store.stop();
        });
      }
    })();

    return () => {
      cancelled = true;
      cleanups.forEach((c) => c());
    };
  }, [onTracker]);

  if (onTracker || items.length === 0) return null;
  const total = items.reduce((n, i) => n + i.count, 0);

  return (
    <div
      role="status"
      className="fixed bottom-3 left-1/2 z-50 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-3 rounded-full bg-zinc-900 px-4 py-2 text-sm text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900"
    >
      <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-amber-400" />
      <span>
        Uploading {total} saved {total === 1 ? "entry" : "entries"} from this device…
      </span>
      {items.length === 1 && items[0].href && (
        <Link href={items[0].href} className="font-semibold underline">
          Open tracker
        </Link>
      )}
    </div>
  );
}
