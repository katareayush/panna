const CACHE = "panna-reader-v1";

self.addEventListener("install", event => { event.waitUntil(self.skipWaiting()); });
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("panna-reader-") && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data?.type !== "CACHE_READER") return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const urls = ["/read", ...new Set((event.data.assets || []).filter(url => typeof url === "string" && url.startsWith(`${self.location.origin}/_next/static/`)))];
    await Promise.allSettled(urls.map(async url => {
      const response = await fetch(url, { credentials: "same-origin" });
      if (response.ok) await cache.put(url, response);
    }));
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth")) return;
  if (request.mode === "navigate" && url.pathname === "/read") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) (await caches.open(CACHE)).put("/read", response.clone());
        return response;
      } catch {
        return (await caches.match("/read")) || Response.error();
      }
    })());
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
      return response;
    })());
  }
});
