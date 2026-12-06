"use client";

import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";

/** Switches the page's season through the ?season= search parameter. */
export function SeasonSelect({
  seasons,
  current,
}: {
  seasons: { id: string; label: string }[];
  current: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  if (seasons.length < 2) return null;

  return (
    <select
      aria-label="Season"
      value={current}
      disabled={pending}
      onChange={(e) => startTransition(() => router.push(`${pathname}?season=${e.target.value}`))}
      className="h-9 rounded-md border border-zinc-300 bg-white px-2 text-sm disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900"
    >
      {seasons.map((s) => (
        <option key={s.id} value={s.id}>
          {s.label}
        </option>
      ))}
    </select>
  );
}
