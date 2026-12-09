// Replace older workers and retire the cached dashboards from before state scoping.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("ecogene-watch-")).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
