// Garde l'app disponible hors ligne. Réseau d'abord, pour recevoir les mises à jour.
// Un fichier changé : monter la version.
const CACHE = "expedition-v1";
const FICHIERS = ["./", "index.html", "style.css", "app.js", "jeu.js", "outils.js", "regles.js", "catalogue.js", "store.js", "config.js", "supabase.js", "nunito.woff2",
  "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: "no-cache" })))).then(() => self.skipWaiting())));
// Le site partage son adresse avec d'autres apps : on ne supprime que NOS anciennes versions.
self.addEventListener("activate", (e) => e.waitUntil(caches.keys()
  .then((l) => Promise.all(l.filter((c) => c.startsWith("expedition-") && c !== CACHE).map((c) => caches.delete(c)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((rep) => {
    if (rep.ok) { const copie = rep.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copie))); }
    return rep;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
