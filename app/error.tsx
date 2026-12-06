"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** Shown when a page fails to load, most often because Supabase couldn't be reached. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const offline = useSyncExternalStore(subscribeOnline, () => !navigator.onLine, () => false);
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest = error instanceof Error && "digest" in error ? String((error as { digest?: string }).digest ?? "") : "";

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-2xl text-red-600 dark:bg-red-950">!</div>
      <h1 className="text-2xl font-black tracking-tight">This page didn&apos;t load</h1>
      <p className="mt-2 text-sm text-zinc-500">
        {offline
          ? "You appear to be offline. Check your connection and try again."
          : "We couldn't get the latest data. This is usually temporary, so try again in a moment."}
      </p>
      <div className="mt-6 flex gap-3">
        <button
          onClick={() => retry()}
          className="rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-text)] hover:opacity-90"
        >
          Try again
        </button>
        <Link href="/" className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900">
          Team home
        </Link>
      </div>
      {digest && <p className="mt-6 font-mono text-xs text-zinc-400">Error reference: {digest}</p>}
    </main>
  );
}
