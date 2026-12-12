// Garde l'interface disponible hors ligne ; les données passent toujours par le réseau.
const CACHE = "eugceo-v165";
const SHELL = ["./", "index.html", "vendor/supabase.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-180.png", "css/app.css", "js/noyau.js", "js/accueil.js", "js/argent.js", "js/rdv.js", "js/visuels.js", "js/reglages.js", "js/formulaires.js", "js/site-devis.js", "js/gestion.js", "js/demarrage.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((e.request.mode==="navigate"||u.pathname.endsWith(".html")||u.pathname.endsWith("/")?fetch(u.href,{cache:"no-store",credentials:"same-origin"}):fetch(e.request)).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});

// notifications (paiements, devis, demandes)
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "EUGCEO", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "EUGCEO", { body: d.body || "", tag: d.tag || undefined, icon: "icons/icon-192.png", badge: "icons/icon-192.png", data: { url: d.url || "./" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if ("focus" in c) { c.navigate ? c.navigate(url).catch(() => {}) : null; return c.focus(); } }
    return self.clients.openWindow ? self.clients.openWindow(url) : null;
  }));
});
