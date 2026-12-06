import Link from "next/link";

export const metadata = { title: "Offline · Shot Chart" };

/**
 * Cached by the service worker and shown when a page that was never opened
 * on this device is requested without a connection.
 */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-2xl dark:bg-amber-950">⚡</div>
      <h1 className="text-2xl font-black tracking-tight">You&apos;re offline</h1>
      <p className="mt-2 text-sm text-zinc-500">
        This page hasn&apos;t been opened on this device yet, so it isn&apos;t saved for offline use. Pages you&apos;ve opened before, including a
        game in edit mode, still work without a connection.
      </p>
      <p className="mt-2 text-sm text-zinc-500">
        <strong>Scorers:</strong> open the game and tap <em>Track shots</em> once while you&apos;re online, before tip-off. After that it keeps working if the Wi-Fi drops.
      </p>
      <Link href="/" className="mt-6 rounded-md bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-text)] hover:opacity-90">
        Try the home page
      </Link>
    </main>
  );
}
