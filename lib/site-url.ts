import { headers } from "next/headers";

/** The deployed Cloudflare Worker; used when nothing better is known. */
const PRODUCTION_URL = "https://basketball-heatmap.black-pine-e5ad.workers.dev";

const isLocal = (url: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(url);

/**
 * Base URL (no trailing slash) used in auth email links and share links.
 *
 * Order: a non-local NEXT_PUBLIC_SITE_URL, then the address the request
 * came in on (so localhost links stay local and the Worker's own URL is
 * used in production), then the Cloudflare Worker URL.
 */
export async function getSiteUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (configured && !isLocal(configured)) return configured;

  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    if (host) {
      const local = isLocal(`http://${host}`);
      const proto = h.get("x-forwarded-proto") ?? (local ? "http" : "https");
      return `${proto}://${host}`;
    }
  } catch {
    // Not in a request scope
  }

  if (configured) return configured;
  return process.env.NODE_ENV === "production" ? PRODUCTION_URL : "http://localhost:3000";
}
