// Toutes les règles de l'app, sans écran ni réseau : scores, titres, niveaux, or, quêtes.
// Tout se calcule à partir des tâches : corriger ou supprimer une tâche met donc tout à jour.
// Une tâche : { id, tache, qui, jour: "AAAA-MM-JJ", auteur, cree, merci }.

// Pour changer les tâches proposées : modifier cette liste. Celles tapées à la main s'y ajoutent toutes seules.
export const TACHES = [
  { nom: "🍳 Faire à manger", titre: "des fourneaux" },
  { nom: "🍽️ Faire la vaisselle", titre: "de la vaisselle" },
  { nom: "🗄️ Ranger la vaisselle", titre: "des placards" },
  { nom: "🧽 Nettoyer la cuisine", titre: "de la cuisine", detail: "Table, plaques et murs" },
  { nom: "🚿 Nettoyer la salle de bain", titre: "de la salle de bain" },
  { nom: "🧹 Passer le balai", titre: "du balai", detail: "Partout" },
  { nom: "🪣 Passer la serpillière", titre: "de la serpillière", detail: "Partout" },
  { nom: "🧺 Faire la lessive", titre: "de la lessive", detail: "Et l'étendre" },
  { nom: "🛒 Faire les courses", titre: "des courses", detail: "Seul(e)" },
];
export const MOTS = ["Roi", "Reine", "As"];
export const MINIMUM = 2;          // nombre de fois dans le mois pour gagner un titre

// ---------- Outils ----------
const deux = (n) => String(n).padStart(2, "0");
export const iso = (d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
export const versDate = (j) => { const [a, m, d] = j.split("-").map(Number); return new Date(a, m - 1, d); };
export const lundi = (d) => iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)));
export const s = (n) => (n > 1 ? "s" : "");
export const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// « passer le balai » = « 🧹 Passer le balai » : sans l'emoji du début, les accents ni les majuscules.
export const cle = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/^[^\p{L}\p{N}]+/u, "").replace(/\s+/g, " ").trim() || t.trim();
export const emojiDe = (t) => t.split(" ")[0];

// Les tâches proposées : la liste ci-dessus, puis celles que vous avez ajoutées.
export function propositions(taches) {
  const vues = new Map(TACHES.map((t) => [cle(t.nom), t.nom]));
  for (const t of taches.map((x) => x.tache).sort((a, b) => a.localeCompare(b, "fr"))) if (!vues.has(cle(t))) vues.set(cle(t), t);
  return [...vues.values()];
}
export const detail = (tache) => TACHES.find((t) => cle(t.nom) === cle(tache))?.detail || "";

// ---------- Période et scores ----------
export function debut(periode, d = new Date()) {
  if (periode === "semaine") return lundi(d);
  if (periode === "mois") return iso(new Date(d.getFullYear(), d.getMonth(), 1));
  return "";
}
export const dansPeriode = (taches, periode, d) => taches.filter((x) => x.jour >= debut(periode, d));
export const compte = (taches, uid) => taches.filter((x) => x.qui === uid).length;
export function scores(taches, uids) {
  const l = uids.map((uid) => ({ uid, n: compte(taches, uid) })), total = l.reduce((t, x) => t + x.n, 0);
  const max = Math.max(...l.map((x) => x.n)), seul = l.filter((x) => x.n === max).length === 1;
  // Deux arrondis séparés pourraient donner 101 % : le second est le reste du premier.
  const premier = total ? Math.round((l[0].n / total) * 100) : 0;
  return l.map((x, i) => ({ ...x, pct: total ? (i ? 100 - premier : premier) : null, tete: l.length > 1 && total > 0 && seul && x.n === max }));
}
export function verdict(l, moi, prenom) {
  if (l.length < 2 || !l.some((x) => x.n)) return "";
  const [plus, moins] = [...l].sort((a, b) => b.n - a.n), ecart = plus.n - moins.n;
  if (!ecart) return "Égalité parfaite, bravo vous deux ♥";
  const avance = `${ecart} tâche${s(ecart)} de plus`;
  return plus.uid === moi ? `Tu as fait ${avance} que ${prenom(moins.uid)}.` : `${majuscule(prenom(plus.uid))} a fait ${avance} que toi. La prochaine est pour toi 😉`;
}
// Une ligne par tâche, la plus fréquente en haut.
export function quiFaitQuoi(taches, uids) {
  const m = new Map();
  for (const x of taches) { const k = cle(x.tache); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  const officiel = (k, l) => TACHES.find((t) => cle(t.nom) === k)?.nom || l[0].tache;
  return [...m].map(([k, l]) => ({ tache: officiel(k, l), n: l.length, fois: uids.map((uid) => ({ uid, n: compte(l, uid) })) }))
    .sort((a, b) => b.n - a.n || a.tache.localeCompare(b.tache, "fr"));
}
export const historique = (taches) => [...taches].sort((a, b) => b.jour.localeCompare(a.jour) || Date.parse(b.cree) - Date.parse(a.cree));

// ---------- Titres du mois ----------
// Le titre va à qui a fait la tâche le plus souvent dans le mois, au moins 2 fois. À égalité, personne ne l'a.
export function titresDu(mois, taches, uids) {
  const duMois = taches.filter((x) => x.jour.startsWith(mois));
  return TACHES.map((t) => {
    const l = duMois.filter((x) => cle(x.tache) === cle(t.nom)), sc = uids.map((uid) => ({ uid, n: compte(l, uid) }));
    const n = Math.max(0, ...sc.map((x) => x.n)), premiers = n >= MINIMUM ? sc.filter((x) => x.n === n).map((x) => x.uid) : [];
    return { tache: t.nom, suite: t.titre, n, premiers, porteur: premiers.length === 1 ? premiers[0] : null };
  });
}
export const mot = (membre) => (MOTS.includes(membre?.titre) ? membre.titre : "As");

// ---------- Le jeu ----------
// Chaque tâche rapporte pareil, quelle qu'elle soit. La base refait ce calcul avant un achat (fonction menage_or) :
// si tu changes un chiffre ici, change-le aussi là-bas.
export const XP_TACHE = 10, OR_TACHE = 10, OR_NIVEAU = 20, OR_QUETE = 30, OR_TOUTES = 50;
export const seuil = (niveau) => 5 * (niveau - 1) * (niveau + 2);        // expérience totale pour atteindre ce niveau
export const niveauDe = (xp) => Math.floor((-1 + Math.sqrt(9 + (4 * xp) / 5)) / 2);
const LIEUX = [[20, "Dans les étoiles", "🌌"], [16, "Au sommet", "🏔️"], [12, "Sur le glacier", "🧊"], [8, "Sur les crêtes", "⛰️"], [5, "Dans la forêt", "🌲"], [3, "Sur le sentier", "🥾"], [1, "Au camp de base", "⛺"]];
export const lieu = (niveau) => { const [, nom, emoji] = LIEUX.find(([n]) => niveau >= n); return { nom, emoji }; };

// Le coffre du jour : un par jour où j'ai fait au moins une tâche. Son contenu est une surprise, mais toujours la même pour un jour donné.
export function coffre(uid, jour) {
  let h = 0;
  for (const c of uid + jour) h = (h * 31 + c.charCodeAt(0)) % 1000003;
  const p = h % 100;
  return p < 45 ? 5 : p < 75 ? 10 : p < 92 ? 20 : p < 99 ? 40 : 100;
}

// Les quêtes de la semaine se gagnent à deux, et rapportent à tous les deux.
export function quetes(taches, uids, sem) {
  const fin = iso(new Date(versDate(sem).setDate(versDate(sem).getDate() + 7)));
  const l = taches.filter((x) => x.jour >= sem && x.jour < fin);
  const q = [
    { id: "dix", emoji: "🏕️", nom: "10 tâches à vous deux", fait: l.length, but: 10 },
    { id: "chacun", emoji: "🤝", nom: "3 tâches chacun", fait: uids.length < 2 ? Math.min(3, l.length) : uids.reduce((t, u) => t + Math.min(3, compte(l, u)), 0), but: 6 },
    { id: "jours", emoji: "📅", nom: "Une tâche sur 5 jours différents", fait: new Set(l.map((x) => x.jour)).size, but: 5 },
    { id: "mercis", emoji: "💌", nom: "3 mercis échangés", fait: l.filter((x) => x.merci).length, but: 3 },
  ];
  return q.map((x) => ({ ...x, fait: Math.min(x.fait, x.but), ok: x.fait >= x.but }));
}

// Tout ce que quelqu'un a gagné et dépensé.
export function bilan(uid, taches, uids, achats = []) {
  const miennes = taches.filter((x) => x.qui === uid), xp = miennes.length * XP_TACHE, niveau = niveauDe(xp);
  let or = miennes.length * OR_TACHE + (niveau - 1) * OR_NIVEAU;
  for (const j of new Set(miennes.map((x) => x.jour))) or += coffre(uid, j);
  const parSemaine = Map.groupBy ? Map.groupBy(taches, (x) => lundi(versDate(x.jour))) : grouper(taches);
  for (const [sem, l] of parSemaine) {
    const k = quetes(l, uids, sem).filter((q) => q.ok).length;
    or += k * OR_QUETE + (k === 4 ? OR_TOUTES : 0);
  }
  for (const a of achats) if (a.user_id === uid) or -= a.prix;
  // Une tâche supprimée après un achat peut rendre le compte négatif : on affiche 0, et on ne reprend rien.
  return { xp, niveau, dans: xp - seuil(niveau), besoin: seuil(niveau + 1) - seuil(niveau), or: Math.max(0, or) };
}
function grouper(taches) {
  const m = new Map();
  for (const x of taches) { const k = lundi(versDate(x.jour)); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); }
  return m;
}

// Jours d'affilée où l'un de vous deux a fait une tâche. Tant que la journée n'est pas finie, elle ne casse rien.
export function serie(taches, d = new Date()) {
  const jours = new Set(taches.map((x) => x.jour));
  const c = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (!jours.has(iso(c))) c.setDate(c.getDate() - 1);
  let n = 0;
  while (jours.has(iso(c))) { n++; c.setDate(c.getDate() - 1); }
  return n;
}
