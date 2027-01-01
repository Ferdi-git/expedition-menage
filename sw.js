// Garde l'app disponible hors ligne. Réseau d'abord, pour recevoir les mises à jour.
// Un fichier changé : monter la version.
const PHOTOS = "expedition-photos-1";      // les photos et les cris changent rarement : gardés à part, une fois vues
// Photos recadrées le 30/12/2026 : un téléphone qui a gardé les anciennes les reprend sur le site, une seule fois (LOT le retient). Pour un autre lot : changer LOT et la liste.
const LOT = "lot-2026-12-30";
const CHANGEES = [..."4 5 6 7 8 9 10 11 12 14 15 17 18 19 20 21 22 23 24 25 26 27 28 29 30 32 33 34 35 36 37 38 39 40 41 42 43 44 46 47 50 51 53 55 56 57 58 61 63 64 65 66 67 69 71 75 76 77 79 80 81 83 85 86 87 88 89 90 91 92 93 94 95 96 97 98 99".split(" ").map((n) => `g${n}`), ..."0123456789".split("").map((n) => `v${n}`), "w0", "cheval-p", "renne-p"].map((n) => `animaux/${n}.webp`);
const CACHE = "expedition-v29";
const FICHIERS = ["./", "index.html", "themes.js", "kiosque.css", "style.css", "jeu.css", "surprises.css", "grands.css", "app.js", "jeu.js", "cartes.js", "animaux.js", "versions.js", "ouvre.js", "scenes.js", "surprises.js", "mains.js", "grands.js", "effets.js", "fiches.js", "fetes.js", "couleurs.js", "gestes.js", "icones.js", "taches.js", "soir.js", "echanges.js", "decor.js", "jouer.js", "bataille.js", "cachettes.js", "fusion.js", "souvenirs.js", "cris.js", "faits.js", "pioche.js", "fx.js", "outils.js", "regles.js", "store.js", "config.js", "supabase.js",
  "polices/fredoka5.woff2", "polices/fredoka7.woff2", "polices/unbounded.woff2",
  "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: "no-cache" })))).then(() => self.skipWaiting())));
// Le site partage son adresse avec d'autres apps : on ne supprime que NOS anciennes versions.
self.addEventListener("activate", (e) => e.waitUntil(caches.keys()
  .then((l) => Promise.all(l.filter((c) => c.startsWith("expedition-") && c !== CACHE && c !== PHOTOS).map((c) => caches.delete(c))))
  .then(() => caches.open(PHOTOS)).then(async (c) => { if (await c.match(LOT)) return; await Promise.all(CHANGEES.map((f) => c.delete(f))); await c.put(LOT, new Response("ok")); }).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.endsWith(".apk")) return;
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

// ---------- Le message du soir (réglé dans le profil, envoyé par supabase/functions/menage-soir) ----------
// [titre, numéro de l'animal dans animaux.js, le petit fait de sa carte]. Un animal différent chaque soir, jamais un reproche.
const SOIRS = [
  ["Le hibou est réveillé", 169, "Il tourne la tête aux trois quarts d’un tour."],
  ["Le renard sort de sa cachette", 158, "Il entend une souris bouger sous la neige."],
  ["Le hérisson commence sa promenade", 172, "Il porte plusieurs milliers de piquants."],
  ["La loutre se met sur le dos", 179, "La loutre de mer fait la sieste sur le dos."],
  ["Le koala ouvre un œil", 156, "Il a des empreintes digitales, comme nous."],
  ["Le panda a fini son bambou", 148, "Il mange du bambou plus de dix heures par jour."],
  ["Le lynx ouvre l’œil", 205, "Ses larges pattes lui servent de raquettes."],
  ["Le raton laveur est de sortie", 190, "Ses doigts sont assez agiles pour ouvrir des poubelles."],
  ["Le blaireau quitte son terrier", 33, "Il change souvent la litière de son terrier."],
  ["La chauve-souris s’envole", 112, "Le seul mammifère qui vole vraiment."],
  ["Le porc-épic part se balader", 25, "Ses piquants sont des poils très durs."],
  ["Les manchots se serrent", 155, "Certains offrent un caillou pour séduire."],
  ["Le phoque bâille", 180, "Il peut dormir sous l’eau."],
  ["L’ours polaire te salue", 154, "Sous sa fourrure blanche, sa peau est noire."],
  ["Le cerf écoute la nuit", 174, "Ses bois tombent et repoussent chaque année."],
  ["La genette sort sur la pointe des pattes", 139, "Elle ressemble à un chat, mais n’en est pas un."],
  ["Le furet a envie de jouer", 101, "Il dort la plus grande partie de la journée."],
  ["Le panda roux s’étire", 178, "Il n’est pas de la famille du grand panda."],
  ["Le paresseux a presque fini de se lever", 192, "Il descend de son arbre environ une fois par semaine."],
  ["Le capybara prend son bain", 209, "Le plus gros rongeur du monde, ami de tous."],
  ["Le flamant dort sur une patte", 175, "Il naît gris et devient rose en mangeant."],
  ["L’éléphant te dit bonsoir", 149, "Sa trompe compte des dizaines de milliers de muscles."],
  ["La girafe a vu les étoiles en premier", 150, "Son cou a sept vertèbres, comme le nôtre."],
  ["La tortue rejoint la plage", 170, "Elle revient pondre dans la région où elle est née."],
  ["La rainette chante", 194, "Elle ouvre ses yeux rouges d’un coup pour surprendre."],
  ["Le husky est prêt à partir", 8, "Il préfère hurler comme un loup plutôt qu’aboyer."],
  ["Le chat réclame une caresse", 0, "Le chat de gouttière, le plus courant dans nos maisons."],
  ["Le golden remue la queue", 6, "Doux et patient, c’est souvent un chien d’assistance."],
  ["Le lapin remue le nez", 157, "Content, il saute et se tortille en l’air."],
  ["Le loup salue la lune", 153, "Une meute, c’est surtout une famille."],
  ["Le dauphin fait un dernier saut", 151, "Chaque dauphin a un sifflement qui lui sert de nom."]
];
// La photo de l'animal, découpée dans sa planche de trois. Sans elle, le message part quand même.
async function photoDuSoir(i, haut) {
  try {
    const url = `animaux/g${Math.floor(i / 3)}.webp`, r = (await caches.match(url)) || (await fetch(url)), im = await createImageBitmap(await r.blob()), l = im.width / 2, h = im.height / 3;
    const c = new OffscreenCanvas(haut ? 192 : 720, haut ? 192 : 360), g = c.getContext("2d"), k = c.height / c.width;
    g.drawImage(im, 0, (i % 3) * h + (h - l * k) * 0.36, l, l * k, 0, 0, c.width, c.height);
    const o = new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality: 0.82 })).arrayBuffer());
    let t = "";
    for (let n = 0; n < o.length; n += 8192) t += String.fromCharCode(...o.subarray(n, n + 8192));
    return "data:image/jpeg;base64," + btoa(t);
  } catch { return undefined; }
}
async function bonsoir(paquets) {
  const [titre, i, fait] = SOIRS[Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) % SOIRS.length], [image, icon] = await Promise.all([photoDuSoir(i), photoDuSoir(i, true)]);
  await self.registration.showNotification(titre, { body: paquets > 0 ? `${paquets > 1 ? `${paquets} paquets t’attendent` : "Un paquet t’attend"}, quand tu veux.` : fait, image, icon: icon || "icon-192.png", tag: "soir", lang: "fr", silent: false });
}
self.addEventListener("push", (e) => { let m = {}; try { m = e.data.json(); } catch { /* vide */ } e.waitUntil(bonsoir(Number(m.paquets) || 0)); });
self.addEventListener("message", (e) => { if (e.data?.soir) e.waitUntil(bonsoir(Number(e.data.paquets) || 0)); });
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((l) => { const f = l.find((c) => c.url.startsWith(self.registration.scope)); return f ? f.focus() : self.clients.openWindow("./"); }));
});
