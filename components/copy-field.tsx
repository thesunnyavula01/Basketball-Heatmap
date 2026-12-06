"use client";

import { useState, useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/** A read-only link with Copy (and Share, where the device supports it). */
export function CopyField({ value, label, shareTitle }: { value: string; label: string; shareTitle?: string }) {
  const [copied, setCopied] = useState(false);
  // false on the server, so the first render matches; true on phones that can share
  const canShare = useSyncExternalStore(noSubscribe, () => typeof navigator.share === "function", () => false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: select the text so it can be copied by hand
      document.getElementById(label)?.focus();
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <input
        id={label}
        aria-label={label}
        readOnly
        value={value}
        onFocus={(e) => e.currentTarget.select()}
        className="min-w-0 flex-1 basis-64 rounded-md border border-zinc-300 bg-zinc-50 px-3 py-2 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-900"
      />
      <button
        type="button"
        onClick={copy}
        className="rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-text)] hover:opacity-90"
      >
        {copied ? "Copied!" : "Copy"}
      </button>
      {canShare && (
        <button
          type="button"
          onClick={() => navigator.share({ title: shareTitle, url: value }).catch(() => {})}
          className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          Share
        </button>
      )}
    </div>
  );
}
