// Uses the (deprecated) `middleware.ts` convention on purpose: Next 16's
// `proxy.ts` always runs on Node.js, which OpenNext supports on Cloudflare only
// experimentally. Edge middleware is fully supported there.
import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except static files and images
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
