// Les écrans du jeu : Paquets, Album, Bonus. Les cartes sont tirées par la base (store.ouvrirPaquet), jamais par le téléphone.
import * as store from "./store.js";
import * as r from "./regles.js";
import * as c from "./cartes.js";
import { ouvrir, gagne } from "./ouvre.js";
import { pencher } from "./fx.js";
import { piocher } from "./pioche.js";
import { commencer } from "./echanges.js";
import { suite } from "./decor.js";
import { aUnCri, crier } from "./cris.js";
import { MOMENTS } from "./faits.js";
import { $, el, bouton, toast, taire, ouvrirFeuille, fermerFeuille } from "./outils.js";

let redessiner = () => {}, aller = () => {};
export const brancher = (f, g) => { redessiner = f; aller = g; };

// Le rond de quelqu'un : sa photo, ou son initiale.
export const couleur = (m) => ["#3f62e0", "#c93a62"][m?.rang ?? 0];
export const avatar = (m, classe = "") => el("span", { className: "avatar " + classe, title: m?.prenom || "", style: `--c:${couleur(m)}` },
  el("i", { textContent: m?.photo ? "" : (m?.prenom || "?").charAt(0).toUpperCase(), style: m?.photo ? `background-image:url("${m.photo}")` : "" }));

const pl = (n, mot) => `${n} ${mot}${r.s(n)}`;
const html = (texte) => { const t = document.createElement("template"); t.innerHTML = texte; return t.content.firstElementChild; };   // seulement pour les dessins de cartes.js
const joueur = (e) => e.joueurs.find((j) => j.user_id === e.moi) || { ouverts: 0, bonus: 3, holo: 0, croquettes: 0, cadeau: null, pris: [] };
export const cartesDe = (e, qui = e.moi) => e.cartes.filter((x) => x.qui === qui);      // chacun son album
const holos = (e) => joueur(e).holo || 0;
export const paquets = (e) => { const j = joueur(e); return Math.max(0, r.compte(e.taches, e.moi) + j.bonus - j.ouverts) + holos(e); };
const uids = (e) => e.membres.map((m) => m.user_id);
const ERREURS = { reseau: "Il faut du réseau pour ça. Réessaie dans un instant.", "pas-assez": "Pas encore possible." };
const surErreur = (err) => toast(ERREURS[err.code] || "Ça n'a pas marché. Réessaie.");

// ---------- Paquets ----------
let occupe = false;
export const signaturePaquets = (e) => `${paquets(e)}/${holos(e)}/${joueur(e).ouverts}/${joueur(e).voeu}/${joueur(e).sans}`;     // l'écran n'est refait que si ceci change
export function ecranPaquets(e, noter) {
  const p = paquets(e), h = holos(e), n = joueur(e).ouverts, pile = el("button", { type: "button", className: "pile", ariaLabel: "Ouvrir un paquet", disabled: !p, onclick: () => lancer(e.moi) });
  pile.innerHTML = (p > 2 ? c.paquet(n + 2, "so so2", h > 2 ? "holo" : "") : "") + (p > 1 ? c.paquet(n + 1, "so so1", h > 1 ? "holo" : "") : "") + c.paquet(n, p ? "fl" : "vide", h > 0 ? "holo" : "");   // les Holo d'abord
  const { voeu, sans } = joueur(e), reste = c.SUR_LEGENDAIRE - (sans || 0);
  const attente = !p ? "Une tâche faite, un paquet gagné." : reste < 2 ? "Légendaire sûr, là, maintenant !" : `Légendaire sûr d'ici ${reste} paquets`;
  const souhait = el("button", { type: "button", className: "voeu", onclick: () => (voeu ? fiche(voeu + "-a") : (vue = "cartes", album = null, aller("album"), toast("Touche une carte qui manque, puis « Faire un vœu ».")))}, voeu ? el("i", { style: c.image(voeu) }) : "", el("span", {}, el("small", { textContent: voeu ? "Mon vœu" : "" }), voeu ? c.nomDe(voeu) : "Faire un vœu"));
  return [el("div", { className: "sous-titre" }, el("p", { textContent: attente }), souhait), pile,
    p ? el("button", { type: "button", className: "bt", onclick: () => lancer(e.moi), textContent: h ? "Ouvrir le booster Holo" : "Ouvrir un paquet" }) : null,
    el("button", { type: "button", className: "bt" + (p ? " cl" : ""), onclick: noter }, "J'ai fait une tâche de ménage", el("small", { textContent: "+1 paquet" }))];
}
export const paquetGagne = gagne;
async function lancer(moi) {
  if (occupe) return;
  occupe = true;
  try {
    for (let encore = true; encore;) {
      const e = store.etat(), n = joueur(e).ouverts, holo = holos(e) > 0, reste = paquets(e) - 1, avant = c.classiques(cartesDe(e)), dessus = $(".pile .pq:last-child");
      const tremble = dessus?.animate([{ transform: "rotate(-2.5deg)" }, { transform: "rotate(2.5deg)" }], { duration: 90, direction: "alternate", iterations: Infinity });
      let cartes;
      try { cartes = await store.ouvrirPaquet(holo); } finally { tremble?.cancel(); }
      if (store.etat()?.moi !== moi) return;
      taire();
      encore = await ouvrir(cartes, { avant, reste, n, holo });
    }
  } catch (err) { surErreur(err); } finally { occupe = false; redessiner(); suite.quoi(); }
}

// Un bel animal trouvé par l'autre depuis la dernière fois.
export function annoncerTrouvailles(e) {
  const cle = "em-cartes-" + e.moi, vu = Number(localStorage.getItem(cle)), dernier = Math.max(0, ...e.cartes.map((x) => Date.parse(x.cree)));
  if (document.hidden || dernier <= vu) return;
  c.garder(cle, dernier);
  if (!vu) return;
  const belles = e.cartes.filter((k) => Date.parse(k.cree) > vu && k.qui && k.qui !== e.moi).map((k) => ({ qui: k.qui, ...c.lireCarte(k.carte) })).map((k) => ({ ...k, rang: k.x ? c.niveau(k.x, k.v) : 0 })).filter((k) => k.rang >= 4).sort((a, b) => b.rang - a.rang);
  if (!belles.length) return;
  const { qui, x, v } = belles[0], nom = e.membres.find((m) => m.user_id === qui)?.prenom || "L'autre";
  toast(belles.length > 1 ? `${nom} a trouvé ${belles.length} cartes très rares, dont ${c.nomCarte(x, v)} !` : `${nom} a trouvé une carte ${c.sorteDe(x, v).toLowerCase()} : ${c.nomCarte(x, v)} !`);
}

// ---------- Pioche merci : une par jour, après avoir dit merci ----------
export function piocheEtat(e) {
  const auj = r.iso(new Date());
  if (joueur(e).pioche === auj) return "prise";
  return e.taches.some((x) => x.qui !== e.moi && x.merci && r.iso(new Date(x.merci)) === auj) ? "prete" : "attend";
}
export async function lancerPioche() {
  if (occupe) return;
  occupe = true;
  try { const l = await store.piocher(); taire(); await piocher(l); } catch (err) { surErreur(err); } finally { occupe = false; redessiner(); }
}

// ---------- Album ----------
let filtre = "tous", vue = "cartes", album = null;      // album : de qui on regarde l'album (null = le mien)
const lAutre = (e) => e.membres.find((m) => m.user_id !== e.moi), regarde = (e) => (album && lAutre(e)?.user_id === album ? album : e.moi);
const collections = (e, qui = e.moi) => { const l = new Set(cartesDe(e, qui).map((x) => x.carte.split("-")[0])), pris = e.joueurs.find((x) => x.user_id === qui)?.pris || []; return c.COLLECTIONS.map((k) => ({ ...k, holo: true, but: k.animaux.length, fait: k.animaux.filter((x) => l.has(x.cle)).length, pris: pris.includes(k.id) })); };
export const collectionsPretes = (e) => collections(e).filter(pret).length;
export function ecranAlbum(e) {
  const deux = (nom, liste, actuel, changer) => el("div", { className: `periode${liste.length === 2 ? " deux" : ""}`, role: "group", ariaLabel: nom, style: `--pos:${liste.findIndex(([k]) => k === actuel)}` }, ...liste.map(([k, texte]) => bouton(texte, () => { changer(k); redessiner(); }, { className: k === actuel ? "on" : "", ariaPressed: String(k === actuel) })));
  const autre = lAutre(e), qui = regarde(e), n = c.classiques(cartesDe(e, qui));
  return [autre ? deux("Album", [[e.moi, "Mon album"], [autre.user_id, autre.prenom]], qui, (k) => { album = k; }) : null, el("p", { className: "compte", textContent: `${n} cartes sur ${c.TOTAL}` }), jauge(n / c.TOTAL),
    deux("Vue", [["cartes", "Cartes"], ["pages", "Collections"], ["rares", "Rares"]], vue, (k) => { vue = k; }), ...{ cartes: toutesLesCartes, pages: pagesCollections, rares: versionsRares }[vue](e, qui)].filter(Boolean);
}
function pagesCollections(e, qui) {
  const moi = qui === e.moi, a = new Map(cartesDe(e, qui).map((x) => [x.carte, x.n])), ordre = (k) => (pret(k) ? 0 : k.pris ? 2 : 1);
  return collections(e, qui).sort((x, y) => ordre(x) - ordre(y)).map((k) => el("section", { className: "carte page" }, el("div", { className: "tete-page" }, el("h2", { textContent: k.nom }), moi && pret(k) ? el("button", { type: "button", className: "bt", onclick: (ev) => prendre(k, ev), textContent: `+${k.gain} Holo` }) : el("b", { textContent: k.pris ? "Complète ✓" : `${k.fait} / ${k.but}` })),
    el("div", { className: "six" }, ...k.animaux.map((x) => { const v = [..."abte123dro"].find((v) => a.has(`${x.cle}-${v}`)) || "a", n = a.get(`${x.cle}-${v}`) || 0; return el("button", { type: "button", onclick: () => fiche(`${x.cle}-${v}`, qui), ariaLabel: x.nom + (n ? "" : ", à trouver") }, html(n ? c.carte(x, v, false, n) : c.manquante(x, v))); })),
    !moi || k.pris || pret(k) ? "" : el("small", { textContent: `Page complète : +${k.gain} boosters Holo` })));
}
// Les versions rares : celles qui ont leur photo, à trouver ou trouvées, puis les arcs-en-ciel et les cartes en or déjà trouvés.
function versionsRares(e, qui) {
  const a = new Map(cartesDe(e, qui).map((x) => [x.carte, x.n]));
  const case_ = (x, v) => { const id = `${x.cle}-${v}`, n = a.get(id) || 0; return el("button", { type: "button", onclick: () => fiche(id, qui), ariaLabel: `${c.nomCarte(x, v)}, ${c.rare(v).nom}${n ? "" : ", à trouver"}` }, html(n ? c.carte(x, v, false, n) : c.manquante(x, v))); };
  const titre = (k, compte) => el("h2", { className: "rang" }, el("span", { textContent: k.nom }), el("span", { textContent: compte })), eues = (l) => l.filter(({ x, v }) => a.has(`${x.cle}-${v}`)).length;
  const liste = (v) => c.RARES_LISTE.filter((k) => c.rare(k.v) === c.RARES[v]), pano = liste("p");
  return [...["t", "e", "d"].flatMap((v) => { const l = liste(v); return [titre(c.RARES[v], `${eues(l)} / ${l.length}`), el("div", { className: "gr" }, ...l.map((k) => case_(k.x, k.v)))]; }),
    titre(c.RARES.p, `${eues(pano)} / ${pano.length}`), ...pano.filter((k) => k.v === "1").map((k) => el("div", { className: "pano" }, el("b", { textContent: k.nom }), el("div", { className: "gr" }, ...["1", "2", "3"].map((v) => case_(k.x, v))))),
    ...["r", "o"].flatMap((v) => { const l = c.ANIMAUX_LISTE.filter((x) => a.has(`${x.cle}-${v}`)); return [titre(c.RARES[v], `${l.length} trouvée${r.s(l.length)}`), l.length ? el("div", { className: "gr" }, ...l.map((x) => case_(x, v))) : el("p", { className: "sous", textContent: "Tous les animaux peuvent sortir dans cette version." })]; })];
}
function toutesLesCartes(e, qui) {
  const a = new Map(cartesDe(e, qui).map((x) => [x.carte, x])), liste = c.ANIMAUX_LISTE.filter((x) => filtre === "tous" || x.groupe === filtre);
  const rangs = [6, 5, 4, 3, 2, 1].map((rang) => {
    const l = liste.filter((x) => x.rang === rang).flatMap((x) => [[x, "a"], [x, "b"]]);
    if (!l.length) return null;
    return [el("h2", { className: "rang" }, el("span", { textContent: c.RANGS[rang] }), el("span", { textContent: `${l.filter(([x, v]) => a.has(`${x.cle}-${v}`)).length} / ${l.length}` })),
      el("div", { className: "gr" }, ...l.map(([x, v]) => {
        const id = `${x.cle}-${v}`, n = a.get(id)?.n || 0;
        return el("button", { type: "button", onclick: () => fiche(id, qui), ariaLabel: `${x.nom}${v === "b" ? " brillant" : ""}${n ? "" : ", à trouver"}` }, html(n ? c.carte(x, v, false, n) : c.manquante(x, v)));
      }))];
  });
  return [el("div", { className: "fi", role: "group", ariaLabel: "Trier" }, ...c.GROUPES.map(([k, nom]) => bouton(nom, () => { filtre = k; redessiner(); }, { className: k === filtre ? "on" : "", ariaPressed: String(k === filtre) }))),
    ...rangs.flat().filter(Boolean)];
}
const QUAND = { nuit: "la nuit", matin: "le matin", hiver: "en hiver" }, quand = (cle) => QUAND[Object.keys(MOMENTS).find((k) => MOMENTS[k].includes(cle))];
const jauge = (part) => el("div", { className: "ba" }, el("i", { style: `width:${Math.min(1, part) * 100}%` }));
function fiche(id, qui = store.etat().moi) {
  const e = store.etat(), moi = qui === e.moi, { x, v } = c.lireCarte(id), a = cartesDe(e, qui).find((k) => k.carte === id), prix = c.prixDe(x, v), sous = joueur(e).croquettes, autre = lAutre(e);
  const aussi = autre && cartesDe(e, moi ? autre.user_id : e.moi).some((k) => k.carte === id);          // l'autre l'a aussi
  const sp = c.rare(v), auteur = c.rareDe(x, v)?.auteur || x.photo[v] || x.photo.a, flickr = auteur.endsWith("*"), nom = c.nomCarte(x, v);
  const choisir = async (ev) => {
    const b = ev.currentTarget;
    b.disabled = true;
    try { await store.choisirCarte(id); fermerFeuille(); toast(`${nom} rejoint l'album !`); } catch (err) { b.disabled = false; surErreur(err); }
  };
  const voeu = joueur(e).voeu === x.cle, connu = cartesDe(e).some((k) => k.carte.startsWith(x.cle + "-"));
  const souhaiter = async (ev) => {
    ev.currentTarget.disabled = true;
    try { await store.faireVoeu(voeu ? null : x.cle); fermerFeuille(); toast(voeu ? "Vœu retiré." : `Vœu fait : ${x.nom} sortira plus souvent.`); } catch (err) { fermerFeuille(); surErreur(err); }
  };
  const dessin = el("div", { className: "vue" });
  dessin.innerHTML = a ? c.carte(x, v, true, a.n) : c.manquante(x, v);
  if (a && v === "t") { dessin.classList.add("penche"); dessin.onpointermove = dessin.onpointerdown = pencher(dessin, dessin); }
  ouvrirFeuille([dessin, el("h3", { className: "centre", textContent: nom + (v === "b" ? " ✦" : ""), tabIndex: -1, autofocus: true }), el("p", { className: "sous centre", textContent: sp ? [sp.nom, v !== "e" && v !== "d" && c.rareDe(x, v)?.nom].filter(Boolean).join(" : ") : c.RANGS[x.rang] + (v === "b" ? ", version brillante" : "") }),
    a ? [el("p", { className: "centre", textContent: x.fait }), quand(x.cle) && el("p", { className: "sous centre", textContent: `Sort un peu plus souvent ${quand(x.cle)}.` }), el("p", { className: "sous centre", textContent: `${pl(a.n, "exemplaire")}${c.etoiles(a.n) < 3 ? `, encore ${c.manque(a.n)} pour ${c.etoiles(a.n) ? "une étoile de plus" : "la première étoile"}` : ", toutes les étoiles !"}` }), el("p", { className: "sous centre", textContent: v === "d" ? "Carte à collectionner Allen & Ginter, vers 1890. The Metropolitan Museum of Art, domaine public." : auteur === "The Met" ? "Tapisserie du Metropolitan Museum of Art, domaine public." : `Photo : ${auteur.replace("*", "")}, ${flickr ? "Flickr, CC BY 2.0" : "Unsplash"}.` })]
      : !moi || !prix ? null : el("button", { type: "button", className: "bt", disabled: sous < prix, onclick: choisir }, "Choisir cette carte", el("small", { textContent: `${prix} croquettes, tu en as ${sous}` })),
    autre && (moi ? aussi : !a || !aussi) ? el("p", { className: "sous centre", textContent: moi ? `${autre.prenom} l'a${a ? " aussi" : ""}.` : a ? "Il manque à ton album." : `${autre.prenom} ne l'a pas encore.` }) : null,
    a && aUnCri(x.cle) && v !== "e" ? bouton("Écouter son cri", () => crier(x.cle)) : null,
    a && autre && (moi ? cartesDe(e, autre.user_id).length : cartesDe(e).length) ? el("button", { type: "button", className: "bt", onclick: () => (moi ? commencer([id], []) : commencer([], [id])), textContent: moi ? "Échanger cette carte" : "Demander cette carte" }) : null,
    connu || !moi || sp ? null : bouton(voeu ? "Retirer mon vœu" : "♥ Faire un vœu", souhaiter), connu || voeu || !moi || sp ? null : el("p", { className: "sous centre", textContent: `Un seul vœu à la fois. Quand une carte ${c.RANGS[x.rang].toLowerCase()} sort, c'est lui ${c.VOEU} fois sur 100 au moins.` }),
    a || !moi ? null : el("p", { className: "sous centre", textContent: "Les cartes en double donnent des croquettes." }), bouton("Fermer", fermerFeuille)].flat());
}

// ---------- Bonus ----------
// Le cadeau du jour et les badges donnent un booster Holo ; les quêtes de la semaine, des paquets normaux.
function listeBonus(e) {
  const j = joueur(e), sem = r.lundi(new Date()), v = r.versDate(sem), avant = r.iso(new Date(v.getFullYear(), v.getMonth(), v.getDate() - 7)), miennes = e.taches.filter((x) => x.qui === e.moi);
  const semaine = (s, titre) => r.quetes(e.taches, uids(e), s).map((q) => ({ id: `s:${s}:${q.id}`, nom: q.nom + titre, fait: q.fait, but: q.but, gain: 2, pris: j.pris.includes(`s:${s}:${q.id}`) }));
  const menage = { "m:touche": () => new Set(miennes.map((x) => r.cle(x.tache))).size, "m:serie": () => r.recordSerie(e.taches), "m:mercis": () => miennes.filter((x) => x.merci).length };
  const fait = (b) => (b.id.startsWith("a:") ? c.trouves(cartesDe(e), b.espece) : (menage[b.id] || (() => miennes.length))());
  return {
    jour: { id: "jour", pris: j.cadeau === r.iso(new Date()), gain: 1, fait: 1, but: 1, holo: true },
    semaine: [...semaine(avant, ", semaine passée").filter((q) => q.fait >= q.but && !q.pris), ...semaine(sem, "")],
    badges: c.BADGES.map((b) => ({ ...b, holo: true, fait: Math.min(b.but, fait(b)), pris: j.pris.includes(b.id) })),
  };
}
const pret = (b) => !b.pris && b.fait >= b.but;
export const bonusPrets = (e) => { const l = listeBonus(e); return [l.jour, ...l.semaine, ...l.badges].filter(pret).length + (piocheEtat(e) === "prete" ? 1 : 0); };
async function prendre(b, ev) {
  const bt = ev.currentTarget;
  bt.disabled = true;
  try {
    const n = await store.prendreBonus(b.id);
    await store.synchroniser();
    aller("paquets"); gagne();          // le paquet tombe sur la pile
    toast(`${b.image ? `Badge « ${b.nom} » ! ` : b.animaux ? `Collection « ${b.nom} » ! ` : ""}+${b.holo ? pl(n, "booster") + " Holo" : pl(n, "paquet")}`);
  } catch (err) { surErreur(err); redessiner(); }
}
const ligne = (b, nom, gain) => el("div", { className: "li" }, el("div", {}, el("span", { textContent: nom }), b.but > 1 ? [jauge(b.fait / b.but), el("small", { textContent: `${b.fait} sur ${b.but}` })] : ""),
  el("button", { type: "button", className: "bt", disabled: !pret(b), onclick: (ev) => prendre(b, ev), textContent: b.pris ? "Pris" : gain }));
const badge = (b) => el("button", { type: "button", className: "badge" + (b.pris ? " gagne" : pret(b) ? " gagne pret" : ""), onclick: (ev) => (pret(b) ? prendre(b, ev) : toast(b.pris ? `Badge « ${b.nom} » gagné.` : `${b.nom} : ${b.fait} sur ${b.but}.`)) },
  el("span", {}, el("i", { style: c.image(b.image) })), b.nom, pret(b) ? el("b", { className: "bt-mini", textContent: "Prendre" }) : b.pris || b.but < 2 ? "" : el("small", { textContent: `${b.fait} sur ${b.but}` }));
export function ecranBonus(e) {
  const l = listeBonus(e), etat = piocheEtat(e), lui = e.membres.find((m) => m.user_id !== e.moi)?.prenom;
  const pioche = lui ? el("div", { className: "li" }, el("div", {}, el("span", { textContent: "Pioche merci" }), el("br"), el("small", { textContent: { prete: "Une carte cachée à choisir parmi cinq", prise: "Reviens demain", attend: `Dis merci à ${lui} pour une tâche` }[etat] })),
    el("button", { type: "button", className: "bt", disabled: etat !== "prete", onclick: lancerPioche, textContent: etat === "prise" ? "Prise" : "Piocher" })) : null;
  return [ligne(l.jour, l.jour.pris ? "Cadeau du jour : reviens demain" : "Cadeau du jour", "+1 Holo"), pioche,
    el("h2", { className: "rang" }, el("span", { textContent: "Mes badges" }), el("span", { textContent: `${l.badges.filter((b) => b.pris).length} / ${l.badges.length}` })),
    el("p", { className: "sous", textContent: "Chaque badge donne un booster Holo." }), el("div", { className: "badges" }, ...l.badges.map(badge)),
    el("h2", { textContent: "Cette semaine, à deux" }), ...l.semaine.map((b) => ligne(b, b.nom, "+" + pl(b.gain, "paquet"))),
    bouton("Les chances de tirage", chances, { className: "lien" }), bouton("Photos et sons", photographes, { className: "lien" })].filter(Boolean);
}
function chances() {
  const pc = (n) => `${String(n).replace(".", ",")} %`, l = (nom, a, b) => el("p", { className: "chance" }, el("b", { textContent: nom }), el("span", { textContent: a }), el("span", { textContent: b }));
  ouvrirFeuille([el("h3", { textContent: "Chaque carte", tabIndex: -1, autofocus: true }), l("", "Paquet", "Holo"), ...[6, 5, 4, 3, 2, 1].map((x) => l(c.RANGS[x], pc(c.CHANCE[x]), pc(c.CHANCE_HOLO[x]))), l("Brillante", `${c.BRILLANTES} %`, `${c.BRILLANTES_HOLO} %`),
    ...Object.values(c.RARES).map((x) => l(x.nom, pc(x.chance), pc(x.chance * 2))),
    el("p", { textContent: "Ces versions prennent la place d'une carte commune, rare ou épique, jamais d'une plus belle." }),
    el("p", { textContent: `La dernière carte est au moins rare, ou épique dans un Holo. Un légendaire est sûr en ${c.SUR_LEGENDAIRE} paquets, un chat ou un chien en ${c.SUR_MYTHIQUE}.` }),
    el("p", { textContent: `Un paquet sur 100 est doré (2 sur 100 pour les Holo) : trois cartes légendaires ou mythiques.` }),
    el("p", { textContent: "Certains animaux sortent un peu plus la nuit, le matin ou en hiver. Les chances de chaque rareté ne changent pas." }),
    el("p", { textContent: "Les paquets se gagnent avec le ménage, jamais avec de l'argent." }), bouton("Compris", fermerFeuille, { className: "principal" })]);
}
function photographes() {
  const noms = [...new Set([...c.ANIMAUX_LISTE.flatMap((x) => [x.photo.a, x.photo.b]), ...c.RARES_LISTE.map((k) => k.auteur)].filter((n) => n !== "The Met" && n !== "Allen & Ginter"))], liste = (titre, l) => el("p", { className: "sous" }, el("b", { textContent: titre }), el("br"), l.map((n) => n.replace("*", "")).join(", "));
  ouvrirFeuille([el("h3", { textContent: "Photos et sons", tabIndex: -1, autofocus: true }), liste("Unsplash", noms.filter((n) => !n.endsWith("*"))), liste("Flickr, licence CC BY 2.0, photos recadrées", noms.filter((n) => n.endsWith("*"))), el("p", { className: "sous", textContent: "Dessins et tapisseries : The Metropolitan Museum of Art, domaine public." }), el("p", { className: "sous", textContent: "Cris : Tux Paint Stamps (GPL) et ESC-50 (Creative Commons, usage non commercial)." }), bouton("Fermer", fermerFeuille)]);
}
