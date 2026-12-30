// Expédition Ménage : les widgets pour iPhone, dans l'app gratuite Scriptable.
// Lancer ce script une fois dans Scriptable pour se connecter. Ensuite, un widget Scriptable par sujet, choisi dans « Parameter » :
// fait, paquets, cadeau, animal, carte, album, semaine, merci, quete. Pour « carte », on peut ajouter l'animal : « carte loup ».
const SITE = "https://ferdi-git.github.io/expedition-menage/", BASE = "https://hnjrhlxzijhdilonhplb.supabase.co";
const CLE = "sb_publishable__xjL5uGsGcXXVWJu9x72_w_0iVpWDnc";            // publique : c'est la base qui protège les données
const JETON = "expedition-menage";
const F = FileManager.local(), DOSSIER = F.joinPath(F.documentsDirectory(), "expedition");
if (!F.fileExists(DOSSIER)) F.createDirectory(DOSSIER, true);
const chemin = (nom) => F.joinPath(DOSSIER, nom);
const lire = (nom, sinon) => { try { return F.fileExists(chemin(nom)) ? JSON.parse(F.readString(chemin(nom))) : sinon; } catch { return sinon; } };
const garder = (nom, x) => F.writeString(chemin(nom), JSON.stringify(x));

const C = (h, a) => new Color(h, a), JAUNE = C("#ffc93c"), ENCRE = C("#231a10"), ROUGE = C("#e8384f"), CASE = C("#e9b01f"), BLANC = C("#ffffff"), MEMBRES = [C("#3f62e0"), C("#c93a62")];
const gras = (n) => Font.heavyRoundedSystemFont(n), moyen = (n) => Font.mediumRoundedSystemFont(n);
const SORTES = ["fait", "paquets", "cadeau", "animal", "carte", "album", "semaine", "merci", "quete"];
// La place dans un widget dépend de l'iPhone : un peu moins que la vraie taille, pour ne jamais déborder.
const MOYEN = Math.min(372, Math.floor(Device.screenSize().width * 0.845)), COTE = Math.floor(MOYEN * 0.46), estPetit = () => config.widgetFamily === "small", largeur = () => (estPetit() ? COTE - 30 : MOYEN - 34);
const sansAccent = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// ---------- La base ----------
const refus = (code, statut) => Object.assign(new Error(code), { code, statut });
async function appel(methode, url, jeton, corps) {
  const r = new Request(BASE + url);
  r.method = methode; r.timeoutInterval = 12;
  r.headers = { apikey: CLE, "Content-Type": "application/json", ...(jeton ? { Authorization: "Bearer " + jeton } : {}) };
  if (corps) r.body = JSON.stringify(corps);
  const t = await r.loadString(), s = r.response.statusCode;
  let x = null;
  try { x = t ? JSON.parse(t) : null; } catch { /* réponse vide */ }
  if (s >= 400) throw refus(x?.error_code || x?.code || "inconnu", s);
  return x;
}
const session = () => { try { return Keychain.contains(JETON) ? JSON.parse(Keychain.get(JETON)) : null; } catch { return null; } };
const garderSession = (s) => Keychain.set(JETON, JSON.stringify({ jeton: s.access_token, renouveler: s.refresh_token, moi: s.user.id, fin: Date.now() + (s.expires_in || 3600) * 1000 }));
async function jeton() {
  const s = session();
  if (!s) throw refus("deconnecte", 401);
  if (s.fin - 60000 > Date.now()) return s.jeton;
  try { garderSession(await appel("POST", "/auth/v1/token?grant_type=refresh_token", null, { refresh_token: s.renouveler })); }
  catch (e) {
    const autre = session();                       // un autre widget vient peut-être de le renouveler
    if (autre && autre.renouveler !== s.renouveler) return autre.jeton;
    if (e.statut === 400 || e.statut === 403) Keychain.remove(JETON);
    throw e;
  }
  return session().jeton;
}
async function toutes(table, suite) {
  const l = [];
  for (;;) {
    const p = await appel("GET", `/rest/v1/menage_${table}?${suite}&limit=1000&offset=${l.length}`, await jeton());
    l.push(...p);
    if (p.length < 1000) return l;
  }
}
// Ce qui a été noté depuis un widget attend ici jusqu'à ce que la base l'ait reçu.
async function vider() {
  for (let l; (l = lire("file.json", [])).length; ) {
    const o = l[0], t = "/rest/v1/menage_taches";
    try {
      if (o.quoi === "creer") await appel("POST", t, await jeton(), o.champs);
      else if (o.quoi === "supprimer") await appel("DELETE", `${t}?id=eq.${o.id}`, await jeton());
      else await appel("PATCH", `${t}?id=eq.${o.id}`, await jeton(), { merci: new Date().toISOString() });
    } catch (e) { if (!e.statut || e.statut >= 500 || [401, 408, 429].includes(e.statut) || !session()) throw e; }   // sinon : déjà reçu, ou vrai refus
    garder("file.json", lire("file.json", []).filter((x) => x.n !== o.n));
  }
}
const ajouter = (o) => garder("file.json", [...lire("file.json", []), { n: UUID.string(), ...o }]);
async function recevoir() {
  const moi = session()?.moi;
  try {
    await vider();
    const [membres, taches, cartes, joueurs] = await Promise.all([toutes("membres", "select=user_id,rang,prenom,photo&order=rang"), toutes("taches", "select=id,tache,qui,jour,cree,merci&order=id"),
      toutes("cartes", `select=carte,n,cree&order=carte&qui=eq.${moi}`), toutes("joueurs", `select=*&user_id=eq.${moi}`)]);
    garder("copie.json", { moi, membres, taches, cartes, joueur: joueurs[0] || { bonus: 3, ouverts: 0, holo: 0 } });
  } catch (e) { console.log("réseau : " + e.message); }
  if (!session()) return null;
  const e = lire("copie.json", null);
  if (!e || e.moi !== moi) return null;
  for (const o of lire("file.json", [])) {         // pas encore parti : affiché quand même
    if (o.quoi === "creer" && !e.taches.some((t) => t.id === o.id)) e.taches.push({ ...o.champs, cree: new Date().toISOString(), merci: null });
    else if (o.quoi === "supprimer") e.taches = e.taches.filter((t) => t.id !== o.id);
    else if (o.quoi === "merci") for (const t of e.taches) if (t.id === o.id) t.merci = "x";
  }
  return e;
}

// ---------- Les règles et les animaux viennent du site : toujours les mêmes que dans l'app ----------
async function module(nom, noms) {
  const f = chemin(nom), vieux = !F.fileExists(f) || Date.now() - F.modificationDate(f).getTime() > 864e5;
  if (vieux) try {
    const r = new Request(SITE + nom); r.timeoutInterval = 12;
    const t = await r.loadString();
    if (r.response.statusCode === 200 && t.includes("export const " + noms[0])) F.writeString(f, t);
  } catch { /* on garde l'ancien */ }
  return new Function(F.readString(f).replace(/^export /gm, "") + `\nreturn { ${noms.join(", ")} };`)();
}
let r, ANIMAUX, VERSIONS;
async function charger() {
  r = await module("regles.js", ["iso", "lundi", "cle", "TACHES", "compte", "quetes", "dansPeriode"]);
  ({ ANIMAUX } = await module("animaux.js", ["ANIMAUX"]));
  ({ VERSIONS } = await module("versions.js", ["VERSIONS"]));
}
// « lion-t » : son nom, et la place de sa photo dans les planches du site.
function carteDe(id) {
  const [cle, v] = id.split("-"), i = ANIMAUX.findIndex((a) => a[0] === cle);
  if (i < 0) return null;
  const a = ANIMAUX[i], pano = "123".includes(v), k = { id, nom: a[1], niveau: a[3], fait: a[4], auteur: v === "b" ? a[6] : a[5] };
  if (!pano && !"ted".includes(v)) return { ...k, niveau: "ro".includes(v) ? 5 : a[3], fichier: `g${Math.floor(i / 3)}.webp`, x: v === "b" ? 0.5 : 0, y: (i % 3) / 3, l: 0.5, h: 1 / 3 };
  const sorte = pano ? "p" : v, s = VERSIONS.find((x) => x[0] === cle && x[1] === sorte);
  return s ? { ...k, nom: v === "e" ? s[2] : a[1], niveau: "te".includes(v) ? 4 : 3, auteur: s[3], fichier: `${cle}-${sorte}.webp`, x: pano ? "123".indexOf(v) / 3 : 0, y: 0, l: pano ? 1 / 3 : 1, h: 1 } : null;
}
// Un widget a peu de mémoire : la photo est découpée une fois, puis gardée en petit. Au plus deux nouvelles par passage.
let neuves = 0;
async function photo(id) {
  const k = carteDe(id), f = chemin(`photo-${id}.jpg`);
  if (!k) return null;
  if (F.fileExists(f)) return F.readImage(f);
  if (config.runsInWidget && neuves >= 2) return null;
  neuves++;
  try {
    const q = new Request(`${SITE}animaux/${k.fichier}`); q.timeoutInterval = 15;
    const im = await q.loadImage(), d = new DrawContext(), W = 480, H = 640;
    d.size = new Size(W, H);
    d.drawImageInRect(im, new Rect((-k.x / k.l) * W, (-k.y / k.h) * H, W / k.l, H / k.h));
    const p = d.getImage();
    F.write(f, Data.fromJPEG(p));
    return p;
  } catch { return null; }
}
// La photo remplit w × h ; cy : la hauteur de la photo à garder au milieu (0 à 1). `ombre` assombrit le bas, pour lire le texte.
function recadrer(im, w, h, cy = 0.38, ombre = false) {
  const d = new DrawContext(), k = Math.max(w / 480, h / 640), W = 480 * k, H = 640 * k;
  d.size = new Size(w, h); d.respectScreenScale = true;
  d.setFillColor(CASE); d.fillRect(new Rect(0, 0, w, h));
  if (im) d.drawImageInRect(im, new Rect((w - W) / 2, Math.min(0, Math.max(h - H, h / 2 - cy * H)), W, H));
  if (ombre) for (let y = Math.ceil(h * 0.35); y < h; y++) { d.setFillColor(C("#000000", ((y - h * 0.35) / (h * 0.65)) * 0.72 + 0.001)); d.fillRect(new Rect(0, y, w, 1)); }
  return d.getImage();
}

// ---------- Les calculs ----------
// Tout ce que le ménage rapporte est Holo ; les boosters gratuits sont des paquets normaux.
const holo = (e) => Math.max(0, r.compte(e.taches, e.moi) + e.joueur.bonus - e.joueur.ouverts) + (e.joueur.holo || 0);
const paquets = (e) => holo(e) + (e.joueur.normaux || 0);
const autre = (e) => e.membres.find((m) => m.user_id !== e.moi);
const nu = (t) => t.replace(/^[^\p{L}\p{N}]+/u, "") || t, emoji = (t) => (/^[\p{L}\p{N}]/u.test(t) ? "✨" : t.split(" ")[0]);
const COURTS = { "faire a manger": "À manger", "faire la vaisselle": "Vaisselle", "passer le balai": "Balai", "faire la lessive": "Lessive", "ranger la vaisselle": "Ranger", "nettoyer la cuisine": "Cuisine", "nettoyer la salle de bain": "S. de bain", "passer la serpilliere": "Serpillière", "faire les courses": "Courses" };
const court = (t) => COURTS[r.cle(t)] || nu(t);
const ilYA = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return r.iso(d); };
// Les quatre tâches que je note le plus depuis deux mois, complétées par les plus courantes.
function boutons(e) {
  const m = new Map([0, 1, 5, 7, 2, 3, 4, 6, 8].map((i) => r.TACHES[i]).filter(Boolean).map((t) => [r.cle(t.nom), { nom: t.nom, n: 0 }]));
  for (const t of e.taches) if (t.qui === e.moi && t.jour >= ilYA(60)) { const k = r.cle(t.tache); if (!m.has(k)) m.set(k, { nom: t.tache, n: 0 }); m.get(k).n++; }
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, 4).map((x) => x.nom);
}
const annulable = () => { const d = lire("derniere.json", null); return d && Date.now() - d.quand < 120000 ? d : null; };
const aRemercier = (e) => e.taches.filter((t) => t.qui !== e.moi && t.jour >= ilYA(7)).sort((a, b) => !!a.merci - !!b.merci || (b.jour + b.cree).localeCompare(a.jour + a.cree))[0];
function duJour(plus = 0) {
  const pgcd = (a, b) => (b ? pgcd(b, a % b) : a), n = ANIMAUX.length, [a, m, j] = r.iso(new Date(Date.now() + plus * 864e5)).split("-").map(Number);
  let pas = 97;
  while (pgcd(pas, n) !== 1) pas++;
  return ANIMAUX[((Date.UTC(a, m - 1, j) / 864e5) * pas) % n][0] + "-a";
}
const recentes = (e) => [...e.cartes].sort((a, b) => b.cree.localeCompare(a.cree)).map((x) => x.carte).filter(carteDe);
function preferee(e, demande) {
  const l = recentes(e).map(carteDe), voulue = demande && l.filter((k) => sansAccent(k.nom).includes(demande) || k.id.startsWith(demande));
  return [...(voulue?.length ? voulue : l)].sort((a, b) => b.niveau - a.niveau)[0];
}

// ---------- Un toucher sur un bouton ----------
function agir(a, e) {
  if (!a?.id || !session()) return;
  const [quoi, ...x] = a.id.split(":"), valeur = x.join(":"), d = lire("derniere.json", null);
  if (quoi === "fait") {
    if (d && d.tache === valeur && Date.now() - d.quand < 1500) return;          // deux touchers de suite : un seul compte
    const id = UUID.string().toLowerCase(), t = new Date(), jour = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    ajouter({ quoi: "creer", id, champs: { id, tache: valeur, qui: session().moi, jour } });
    garder("derniere.json", { id, tache: valeur, quand: Date.now() });
  } else if (quoi === "annuler" && d) { ajouter({ quoi: "supprimer", id: d.id }); garder("derniere.json", null); }
  else if (quoi === "merci") ajouter({ quoi: "merci", id: valeur });
}
// Un bloc à toucher. Avec un vieux Scriptable, il ouvre l'app à la place.
const toucher = (s, titre, id, aller) => { if (typeof s.setAction === "function") s.setAction(titre, { id }); else s.url = `${SITE}?aller=${aller}`; };

// ---------- Les neuf widgets ----------
const ecrire = (s, t, police, couleur = ENCRE, lignes = 1) => { const x = s.addText(String(t)); x.font = police; x.textColor = couleur; x.lineLimit = lignes; x.minimumScaleFactor = 0.6; return x; };
const ligne = (s) => { const l = s.addStack(); l.centerAlignContent(); return l; };
function barre(w, t) {
  const l = ligne(w); l.backgroundColor = ENCRE; l.cornerRadius = 15; l.setPadding(8, 6, 8, 6);
  l.addSpacer(null); t instanceof Date ? compte(l, t) : ecrire(l, t, gras(15), BLANC); l.addSpacer(null);
}
function compte(l, t) { const x = l.addDate(t); x.applyTimerStyle(); x.font = gras(15); x.textColor = BLANC; x.lineLimit = 1; x.centerAlignText(); }
function image(s, im, w, h, rayon, cy) { const i = s.addImage(recadrer(im, w, h, cy)); i.imageSize = new Size(w, h); i.cornerRadius = rayon; return i; }
const centre = (w, faire) => { const l = ligne(w); l.addSpacer(null); faire(l); l.addSpacer(null); };
function degrade(couleurs) { const g = new LinearGradient(); g.colors = couleurs.map((x) => C(x)); g.locations = couleurs.map((_, i) => i / (couleurs.length - 1)); g.startPoint = new Point(0, 0); g.endPoint = new Point(1, 1); return g; }

async function dessinPaquet(e) {
  const d = new DrawContext(), W = 84, H = 98;
  d.size = new Size(W, H); d.opaque = false; d.respectScreenScale = true;
  const p = new Path(); p.move(new Point(0, 6));
  for (let i = 0; i < 9; i++) { p.addLine(new Point(((i + 0.5) * W) / 9, 0)); p.addLine(new Point(((i + 1) * W) / 9, 6)); }
  p.addLine(new Point(W, H)); p.addLine(new Point(0, H)); p.closeSubpath();
  d.addPath(p); d.setFillColor(holo(e) ? C("#d9c8ff") : ROUGE); d.fillPath();
  d.drawImageInRect(recadrer(await photo("panda-a"), W / 2, 70, 0.42), new Rect(0, 15, W / 2, 70));
  d.drawImageInRect(recadrer(await photo("roux-a"), W / 2, 70, 0.42), new Rect(W / 2, 15, W / 2, 70));
  return d.getImage();
}
const W9 = {
  async paquets(w, e) {
    const n = paquets(e), im = await dessinPaquet(e);
    w.setPadding(12, 12, 12, 12);
    centre(w, (l) => { const i = l.addImage(im); const h = Math.min(98, COTE - 66); i.imageSize = new Size((84 * h) / 98, h); i.imageOpacity = n ? 1 : 0.4; });
    w.addSpacer(null);
    barre(w, n ? `${n} à ouvrir` : "Plus de paquet");
  },
  async cadeau(w, e) {
    const le = e.joueur.cadeau_le, t = new Date(le ? Date.parse(le) + 12 * 3600e3 : 0), pret = t <= new Date(), im = await photo(pret ? "ara-a" : "koala-a");
    if (pret) w.backgroundColor = ROUGE;
    w.setPadding(12, 12, 12, 12);
    centre(w, (l) => { const c = Math.min(92, COTE - 66), i = image(l, im, c, c, c / 2, 0.36); i.borderWidth = 3; i.borderColor = ENCRE; });
    w.addSpacer(null);
    if (pret) return barre(w, "Booster prêt");
    barre(w, t);                                             // le téléphone fait avancer le temps qui reste
    w.refreshAfterDate = new Date(Math.min(+w.refreshAfterDate, +t + 1000));
  },
  async fait(w, e) {
    const d = annulable(), t = ligne(w);
    ecrire(t, d ? (estPetit() ? "Noté !" : `${court(d.tache)} : noté !`) : "J’ai fait…", gras(estPetit() ? 15 : 18));
    t.addSpacer(null);
    if (d) { const b = ligne(t); b.backgroundColor = ENCRE; b.cornerRadius = 13; b.setPadding(5, estPetit() ? 8 : 14, 5, estPetit() ? 8 : 14); ecrire(b, "Annuler", gras(estPetit() ? 12 : 14), BLANC); toucher(b, "Annuler", "annuler", "menage"); }
    else if (!estPetit()) ecrire(t, "+1 booster", gras(16));
    w.addSpacer(9);
    const petit = estPetit(), noms = boutons(e);
    for (const rang of petit ? [noms.slice(0, 2), noms.slice(2)] : [noms]) {
      const l = ligne(w); l.spacing = 7;
      for (const x of rang) {
        const b = l.addStack(); b.layoutVertically(); b.backgroundColor = BLANC; b.cornerRadius = petit ? 12 : 15; b.setPadding(petit ? 5 : 11, 3, petit ? 5 : 10, 3);
        centre(b, (y) => ecrire(y, emoji(x), Font.systemFont(petit ? 18 : 28)));
        if (!petit) b.addSpacer(5);
        centre(b, (y) => ecrire(y, court(x), moyen(petit ? 11 : 13)));
        toucher(b, "J’ai fait : " + nu(x), "fait:" + x, "tache");
      }
      if (petit && rang[0] === noms[0]) w.addSpacer(6);
    }
    if (d) w.refreshAfterDate = new Date(d.quand + 125000);
  },
  async animal(w) {
    const k = carteDe(duJour()), petit = estPetit();
    w.backgroundImage = recadrer(await photo(k.id), petit ? 170 : 364, config.widgetFamily === "large" ? 382 : 170, petit ? 0.36 : 0.45, true);
    if (k.auteur !== "The Met") { const c = ligne(w); c.addSpacer(null); ecrire(c, `Photo : ${k.auteur.replace("*", "")}${k.auteur.endsWith("*") ? ", CC BY 2.0" : ""}`, moyen(9), BLANC); }
    w.addSpacer(null);
    ecrire(w, k.nom, gras(petit ? 17 : 22), BLANC);
    ecrire(w, k.fait, moyen(petit ? 12 : 14), BLANC, 2);
  },
  async carte(w, e, demande) {
    const k = preferee(e, demande), petit = estPetit();
    if (!k) return message(w, "Ouvre un paquet !");
    w.backgroundImage = recadrer(await photo(k.id), petit ? 170 : 364, config.widgetFamily === "large" ? 382 : 170, petit ? 0.38 : 0.47, true);
    if (k.auteur !== "The Met") { const c = ligne(w); c.addSpacer(null); ecrire(c, `Photo : ${k.auteur.replace("*", "")}`, moyen(9), BLANC); }
    w.addSpacer(null);
    ecrire(w, k.nom + (k.id.endsWith("-b") ? " ✦" : ""), gras(20), BLANC);
    const s = w.addStack(); s.size = new Size(44, 5); s.cornerRadius = 2.5;
    s.backgroundGradient = degrade([, ["#a9a196", "#a9a196"], ["#2f8fff", "#2f8fff"], ["#a63df0", "#a63df0"], ["#ffe98a", "#e89a00"], ["#ff3d6e", "#ffe14d", "#3ddc84", "#3da5ff"], ["#5b2bd6", "#19e0d0"]][k.niveau]);
  },
  async album(w, e) {
    const n = e.cartes.filter((x) => /-[ab]$/.test(x.carte)).length, total = ANIMAUX.length * 2, petit = estPetit(), large = largeur();
    w.setPadding(13, 13, 13, 13);
    const t = ligne(w); ecrire(t, n, gras(26)); t.addSpacer(5); ecrire(t, `sur ${total}`, moyen(14));
    w.addSpacer(5);
    const b = w.addStack(); b.size = new Size(large, 10); b.backgroundColor = CASE; b.cornerRadius = 5;
    const p = b.addStack(); p.size = new Size(Math.max(10, (large * n) / total), 10); p.backgroundColor = ROUGE; p.cornerRadius = 5; b.addSpacer(null);
    w.addSpacer(9);
    const l = ligne(w), c = petit ? 2 : 4; l.spacing = 7;
    for (const k of recentes(e).slice(0, c)) image(l, await photo(k), (large - 7 * (c - 1)) / c, Math.min(82, COTE - 88), 12, 0.38);
  },
  async semaine(w, e) {
    const l = r.dansPeriode(e.taches, "semaine"), n = e.membres.map((m) => r.compte(l, m.user_id)), petit = estPetit();
    const t = ligne(w); ecrire(t, petit ? "Semaine" : "Cette semaine", gras(18)); t.addSpacer(null); if (!petit) ecrire(t, `${l.length} tâche${l.length > 1 ? "s" : ""}`, gras(16));
    w.addSpacer(10);
    // Chacun garde assez de place pour son prénom, même à zéro.
    const x = w.addStack(), large = largeur(), part = l.length ? Math.max(0.32, Math.min(0.68, n[0] / l.length)) : 0.5;
    if (petit) x.layoutVertically(); x.spacing = 6;
    e.membres.forEach((m, i) => {
      const b = ligne(x), fin = i && !petit; b.backgroundColor = MEMBRES[m.rang]; b.cornerRadius = 15; b.setPadding(0, 13, 0, 13);
      b.size = petit ? new Size(large, 40) : new Size(e.membres.length < 2 ? large : (large - 6) * (i ? 1 - part : part), Math.min(80, COTE - 74));
      if (fin) { b.addSpacer(null); ecrire(b, m.prenom, gras(16), BLANC); b.addSpacer(8); }
      ecrire(b, n[i], gras(petit ? 20 : 28), BLANC);
      if (!fin) { b.addSpacer(8); ecrire(b, m.prenom, gras(16), BLANC); b.addSpacer(null); }
    });
  },
  async merci(w, e) {
    const lui = autre(e), t = aRemercier(e);
    if (!lui || !t) return message(w, lui ? `Rien de nouveau de ${lui.prenom}` : "Invite ta moitié dans l’app");
    const petit = estPetit(), l = ligne(w);
    const rond = l.addStack(); rond.size = new Size(44, 44); rond.cornerRadius = 22; rond.backgroundColor = MEMBRES[lui.rang]; rond.centerAlignContent();
    const im = lui.photo?.startsWith("data:image/jpeg;base64,") ? Image.fromData(Data.fromBase64String(lui.photo.slice(23))) : null;
    if (im) { const i = rond.addImage(im); i.imageSize = new Size(44, 44); i.applyFillingContentMode(); } else { rond.addSpacer(null); ecrire(rond, [...lui.prenom][0]?.toUpperCase() || "?", gras(21), BLANC); rond.addSpacer(null); }
    l.addSpacer(10);
    const v = l.addStack(); v.layoutVertically();
    ecrire(v, lui.prenom, gras(18)); ecrire(v, nu(t.tache), moyen(14), ENCRE, 2);
    l.addSpacer(null);
    if (petit) w.addSpacer(null);
    const ou = petit ? ligne(w) : l;
    if (t.merci) return void ecrire(ou, "Merci dit ♥\uFE0E", gras(15));
    const b = ligne(ou); b.backgroundColor = ENCRE; b.cornerRadius = 18; b.setPadding(12, 16, 12, 16); ecrire(b, "Merci ♥\uFE0E", gras(16), BLANC);
    toucher(b, `Dire merci à ${lui.prenom}`, "merci:" + t.id, "menage");
  },
  async quete(w, e) {
    const q = r.quetes(e.taches, e.membres.map((m) => m.user_id), r.lundi(new Date())).filter((x) => !x.ok && (e.membres.length > 1 || ["dix", "jours"].includes(x.id))).sort((a, b) => b.fait / b.but - a.fait / a.but)[0];
    if (!q) return message(w, "Quêtes finies, bravo à vous deux !");
    const petit = estPetit(), large = largeur(), col = petit ? Math.min(3, q.but) : q.but > 6 ? 5 : q.but, rangs = Math.ceil(q.but / col), h = Math.floor((Math.min(82, COTE - 74) - 6 * (rangs - 1)) / rangs);
    const t = ligne(w); ecrire(t, q.nom, gras(petit ? 14 : 16), ENCRE, 2); if (!petit) { t.addSpacer(null); ecrire(t, `${q.fait} sur ${q.but}`, gras(15)); }
    w.addSpacer(9);
    for (let i = 0; i < rangs; i++) {
      const l = ligne(w); l.spacing = 6;
      for (let j = i * col; j < Math.min(q.but, (i + 1) * col); j++) {
        const lc = (large - 6 * (col - 1)) / col;
        if (j < q.fait) image(l, await photo(TROUPE[j]), lc, h, 11, 0.34); else { const c = l.addStack(); c.size = new Size(lc, h); c.backgroundColor = CASE; c.cornerRadius = 11; }
      }
      if (i < rangs - 1) w.addSpacer(6);
    }
  },
};
const TROUPE = ["renard-b", "koala-a", "golden-a", "pandaroux-a", "lion-a", "manchot-a", "husky-a", "girafe-a", "hibou-a", "tigre-a"];
function message(w, t) { w.addSpacer(null); ecrire(w, "Expédition", gras(20)); ecrire(w, t, moyen(14), ENCRE, 3); w.addSpacer(null); }
const ALLER = { fait: "tache", paquets: "paquets", cadeau: "bonus", animal: "album", carte: "album", album: "album", semaine: "menage", merci: "menage", quete: "bonus" };

async function widget(parametre, action) {
  const w = new ListWidget(), [mot, ...reste] = sansAccent(String(parametre || "")).split(/\s+/);
  const sorte = SORTES.includes(mot) ? mot : estPetit() ? "paquets" : "fait";
  w.backgroundColor = JAUNE; w.setPadding(14, 15, 14, 15);
  w.url = `${SITE}?aller=${ALLER[sorte]}`;
  w.refreshAfterDate = new Date(Date.now() + 20 * 60000);
  agir(action);
  if (!session()) { message(w, "Lance le script dans Scriptable pour te connecter."); w.url = URLScheme.forRunningScript(); return w; }
  try {
    await charger();
    const e = await recevoir();
    if (e) { const milieu = ["fait", "semaine", "merci", "quete", "album"].includes(sorte); if (milieu) w.addSpacer(null); await W9[sorte](w, e, reste.join(" ")); if (milieu) w.addSpacer(null); } else message(w, session() ? "Pas de réseau pour l’instant." : "Lance le script dans Scriptable pour te connecter.");
  } catch (x) { console.log(String(x)); message(w, "Pas de réseau pour l’instant."); }
  return w;
}

// ---------- Dans Scriptable ----------
async function dire(titre, texte, ...choix) { const a = new Alert(); a.title = titre; a.message = texte; for (const c of choix) a.addAction(c); a.addCancelAction("Fermer"); return a.presentSheet(); }
async function connexion() {
  for (let erreur = ""; ; ) {
    const a = new Alert();
    a.title = "Expédition Ménage"; a.message = erreur || "Le même e-mail et le même mot de passe que dans l’app.";
    a.addTextField("E-mail").setEmailAddressKeyboard?.(); a.addSecureTextField("Mot de passe");
    a.addAction("Se connecter"); a.addCancelAction("Annuler");
    if (await a.presentAlert() < 0) return false;
    try { garderSession(await appel("POST", "/auth/v1/token?grant_type=password", null, { email: a.textFieldValue(0).trim(), password: a.textFieldValue(1) })); return true; }
    catch (e) { erreur = e.code === "invalid_credentials" ? "E-mail ou mot de passe incorrect." : e.statut === 429 ? "Trop d’essais : attends quelques minutes." : e.statut ? `Impossible pour l’instant (${e.statut}).` : "Pas de réseau : réessaie dans un instant."; }
  }
}
async function dansLApp() {
  if (!session() && !await connexion()) return;
  await charger();
  const e = await recevoir();
  if (!e) return dire("Pas de réseau", "Réessaie dans un instant.");
  // Les photos sont préparées ici, où il y a de la place : celles qui servent toujours, mes dernières cartes, et deux semaines d'animaux du jour.
  const k = preferee(e), l = new Set(["panda-a", "roux-a", "ara-a", "koala-a", ...TROUPE, ...recentes(e).slice(0, 4), ...(k ? [k.id] : []), ...Array.from({ length: 14 }, (_, i) => duJour(i))]);
  for (const id of l) await photo(id);
  const n = await dire("C’est prêt !", "Pose un widget Scriptable sur l’écran d’accueil, puis écris un de ces mots dans « Parameter » :\n" + SORTES.join(", "), "Voir un exemple", "Se déconnecter");
  if (n === 0) { config.widgetFamily = "medium"; await (await widget("fait")).presentMedium(); }
  if (n === 1) { Keychain.remove(JETON); for (const f of ["copie.json", "file.json", "derniere.json"]) if (F.fileExists(chemin(f))) F.remove(chemin(f)); }
}

if (config.runsInWidget || args.widgetAction) Script.setWidget(await widget(args.widgetParameter, args.widgetAction));
else await dansLApp();
Script.complete();
