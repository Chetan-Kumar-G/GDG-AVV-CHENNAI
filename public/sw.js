// Keeps the ticket page for when there is no signal. Nothing else is cached: no signed-in page
// is ever stored on the device.
const CACHE = "ticket-v1";
const PAGE = "/offline/ticket.html";
const FILES = [PAGE, "/offline/ticket.css", "/offline/ticket.js"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  const ours = FILES.includes(url.pathname);
  // Any page that can't load shows the tickets instead.
  if (!ours && request.mode !== "navigate") return;
  event.respondWith(fetch(request).catch(() => caches.match(ours ? url.pathname : PAGE)));
});
