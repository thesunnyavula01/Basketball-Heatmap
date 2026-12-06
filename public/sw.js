// Service worker: lets pages opened before (most importantly a game page in
// edit mode, the live tracker) load again with no connection. Shot entries themselves are queued in
// localStorage by the tracker (lib/tracker-store.ts) and upload when online.
//
// - /_next/static/*, icons: cache first (file names change on every deploy)
// - page navigations: network first; the last good copy is the offline fallback
// - Supabase and other cross-origin requests are not touched

const VERSION = "v2";
const STATIC_CACHE = `static-${VERSION}`;
const PAGE_CACHE = `pages-${VERSION}`;
const OFFLINE_URL = "/offline";
const MAX_PAGES = 40;
const MAX_STATIC = 400;

// Team management, account and sign-in flows need the server; never serve them
// from cache. A game page in edit mode (the tracker) IS cached so it reopens offline.
const NO_CACHE_PAGES = /^\/(account|auth|login|signup|forgot-password|join|teams)(\/|$)|^\/t\/[^/]+\/manage(\/|$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGE_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== STATIC_CACHE && k !== PAGE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function isStatic(url) {
  return url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname === "/favicon.ico";
}

function pageKey(url) {
  const u = new URL(url);
  u.searchParams.delete("_rsc");
  u.hash = "";
  return u.href;
}

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") {
    await cache.put(request, res.clone());
    trim(STATIC_CACHE, MAX_STATIC);
  }
  return res;
}

async function savePage(key, res) {
  const cache = await caches.open(PAGE_CACHE);
  await cache.delete(key);
  await cache.put(key, res);
  await trim(PAGE_CACHE, MAX_PAGES);
}

async function networkFirstPage(event) {
  const request = event.request;
  const url = new URL(request.url);
  const cacheable = !NO_CACHE_PAGES.test(url.pathname);
  try {
    const res = await fetch(request);
    if (cacheable && res.ok && res.type === "basic" && !res.redirected) {
      event.waitUntil(savePage(pageKey(request.url), res.clone()));
    }
    return res;
  } catch (err) {
    const cache = await caches.open(PAGE_CACHE);
    const cached = cacheable ? await cache.match(pageKey(request.url)) : undefined;
    if (cached) return cached;
    const offline = await cache.match(OFFLINE_URL);
    if (offline) return offline;
    throw err;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isStatic(url)) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(event));
  }
});

// The page tells us which scripts and styles it loaded (and its own URL) so the
// very first visit is available offline too, before this worker controlled it.
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type !== "warm") return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      for (const href of data.assets || []) {
        try {
          const url = new URL(href, self.location.origin);
          if (url.origin !== self.location.origin || !isStatic(url)) continue;
          if (await cache.match(url.href)) continue;
          const res = await fetch(url.href);
          if (res.ok) await cache.put(url.href, res);
        } catch {
          // offline or gone: skip
        }
      }
      if (data.page) {
        const url = new URL(data.page, self.location.origin);
        if (url.origin === self.location.origin && !NO_CACHE_PAGES.test(url.pathname)) {
          const pages = await caches.open(PAGE_CACHE);
          if (!(await pages.match(pageKey(url.href)))) {
            try {
              const res = await fetch(url.href, { credentials: "include" });
              if (res.ok && !res.redirected) await savePage(pageKey(url.href), res);
            } catch {
              // offline: the next navigation will save it
            }
          }
        }
      }
    })(),
  );
});
