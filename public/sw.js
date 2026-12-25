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

// Notifications. A push carries nothing; ask the site what to say.
self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let notice = { title: "GDG on Campus", body: "There's news from the club.", url: "/events" };
      try {
        const sub = await self.registration.pushManager.getSubscription();
        const res = await fetch("/api/push", { method: "POST", body: JSON.stringify({ endpoint: sub.endpoint }) });
        if (res.ok) notice = await res.json();
      } catch {}
      await self.registration.showNotification(notice.title, { body: notice.body, icon: "/icon-192.png", data: notice.url });
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data || "/events", location.origin);
  // Only ever open this website.
  event.waitUntil(self.clients.openWindow(url.origin === location.origin ? url.href : "/events"));
});
