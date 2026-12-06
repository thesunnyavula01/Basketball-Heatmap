"use client";

import { useEffect } from "react";
import "./globals.css";

/** Replaces the root layout if the layout itself fails (e.g. the team can't be loaded). */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center px-4 text-center font-sans">
        <title>Something went wrong · Shot Chart</title>
        <h1 className="text-2xl font-black tracking-tight">Something went wrong</h1>
        <p className="mt-2 max-w-md text-sm text-zinc-500">
          The app couldn&apos;t load. Check your connection, then try again.
        </p>
        <button
          onClick={() => retry()}
          className="mt-6 rounded-md bg-[#0b3d91] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
        >
          Try again
        </button>
      </body>
    </html>
  );
}
