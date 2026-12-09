const CACHE = "roadtrip-shell-v1";
const ASSETS = ["/","/styles.css","/app.js","/config.js","/manifest.webmanifest","/icon.svg"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).pathname.startsWith("/api/")) return;
  e.respondWith(fetch(e.request).then(response => {
    const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(e.request, copy)); return response;
  }).catch(() => caches.match(e.request).then(cached => cached || caches.match("/"))));
});