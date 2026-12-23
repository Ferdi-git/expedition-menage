// Garde l'app disponible hors ligne. Réseau d'abord, pour recevoir les mises à jour.
// Un fichier changé : monter la version.
const PHOTOS = "expedition-photos-1";      // les photos et les cris ne changent pas : gardées à part, une fois vues
const CACHE = "expedition-v10";
const FICHIERS = ["./", "index.html", "themes.js", "kiosque.css", "style.css", "jeu.css", "app.js", "jeu.js", "cartes.js", "animaux.js", "versions.js", "ouvre.js", "scenes.js", "echanges.js", "decor.js", "jouer.js", "bataille.js", "cachettes.js", "fusion.js", "souvenirs.js", "cris.js", "faits.js", "pioche.js", "fx.js", "outils.js", "regles.js", "store.js", "config.js", "supabase.js",
  "polices/fredoka5.woff2", "polices/fredoka7.woff2", "polices/unbounded.woff2",
  "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: "no-cache" })))).then(() => self.skipWaiting())));
// Le site partage son adresse avec d'autres apps : on ne supprime que NOS anciennes versions.
self.addEventListener("activate", (e) => e.waitUntil(caches.keys()
  .then((l) => Promise.all(l.filter((c) => c.startsWith("expedition-") && c !== CACHE && c !== PHOTOS).map((c) => caches.delete(c)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (/\/(animaux|polices|cris)\/[^/]+$/.test(url.pathname)) return e.respondWith(caches.open(PHOTOS).then(async (c) => {
    const la = await caches.match(e.request);
    if (la) return la;
    const rep = await fetch(e.request);
    if (rep.ok) e.waitUntil(c.put(e.request, rep.clone()));
    return rep;
  }));
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((rep) => {
    if (rep.ok) { const copie = rep.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copie))); }
    return rep;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
