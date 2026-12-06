"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Registers the service worker (production only) and, on every page, tells it
 * which scripts this page needed so the page can reopen without a connection.
 */
export function ServiceWorkerRegister() {
  const pathname = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    void (async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
        const reg = await navigator.serviceWorker.ready;
        if (cancelled) return;
        const assets = performance
          .getEntriesByType("resource")
          .map((e) => e.name)
          .filter((n) => n.includes("/_next/static/"));
        reg.active?.postMessage({ type: "warm", page: window.location.href, assets });
      } catch {
        // Unsupported or blocked (e.g. private mode): the app still works online
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return null;
}
