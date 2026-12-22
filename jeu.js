// Les écrans du jeu : Paquets, Album, Bonus. Les cartes sont tirées par la base (store.ouvrirPaquet), jamais par le téléphone.
import * as store from "./store.js";
import * as r from "./regles.js";
import * as c from "./cartes.js";
import { ouvrir, gagne } from "./ouvre.js";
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
const holos = (e) => joueur(e).holo || 0;
export const paquets = (e) => { const j = joueur(e); return Math.max(0, r.compte(e.taches, e.moi) + j.bonus - j.ouverts) + holos(e); };
const uids = (e) => e.membres.map((m) => m.user_id);
const ERREURS = { reseau: "Il faut du réseau pour ça. Réessaie dans un instant.", "pas-assez": "Pas encore possible." };
const surErreur = (err) => toast(ERREURS[err.code] || "Ça n'a pas marché. Réessaie.");

// ---------- Paquets ----------
let occupe = false;
export const signaturePaquets = (e) => `${paquets(e)}/${holos(e)}/${joueur(e).ouverts}`;     // l'écran n'est refait que si ceci change
export function ecranPaquets(e, noter) {
  const p = paquets(e), h = holos(e), n = joueur(e).ouverts, pile = el("button", { type: "button", className: "pile", ariaLabel: "Ouvrir un paquet", disabled: !p, onclick: () => lancer(e.moi) });
  pile.innerHTML = (p > 2 ? c.paquet(n + 2, "so so2", h > 2) : "") + (p > 1 ? c.paquet(n + 1, "so so1", h > 1) : "") + c.paquet(n, p ? "fl" : "vide", h > 0)   // les Holo d'abord;
  return [el("p", { className: "sous-titre", textContent: h ? "Booster Holo : de bien meilleures chances !" : p ? "Plus un animal est connu, plus il est rare." : "Une tâche faite, un paquet gagné." }), pile,
    p ? el("button", { type: "button", className: "bt", onclick: () => lancer(e.moi), textContent: h ? "Ouvrir le booster Holo" : "Ouvrir un paquet" }) : null,
    el("button", { type: "button", className: "bt" + (p ? " cl" : ""), onclick: noter }, "J'ai fait une tâche de ménage", el("small", { textContent: "+1 paquet" }))];
}
export const paquetGagne = gagne;
async function lancer(moi) {
  if (occupe) return;
  occupe = true;
  try {
    for (let encore = true; encore;) {
      const e = store.etat(), n = joueur(e).ouverts, holo = holos(e) > 0, reste = paquets(e) - 1, avant = e.cartes.length, dessus = $(".pile .pq:last-child");
      const tremble = dessus?.animate([{ transform: "rotate(-2.5deg)" }, { transform: "rotate(2.5deg)" }], { duration: 90, direction: "alternate", iterations: Infinity });
      let cartes;
      try { cartes = await store.ouvrirPaquet(holo); } finally { tremble?.cancel(); }
      if (store.etat()?.moi !== moi) return;
      taire();
      encore = await ouvrir(cartes, { avant, reste, n, holo });
    }
  } catch (err) { surErreur(err); } finally { occupe = false; redessiner(); }
}

// Un bel animal trouvé par l'autre depuis la dernière fois.
export function annoncerTrouvailles(e) {
  const cle = "em-cartes-" + e.moi, vu = Number(localStorage.getItem(cle)), dernier = Math.max(0, ...e.cartes.map((x) => Date.parse(x.cree)));
  if (document.hidden || dernier <= vu) return;
  c.garder(cle, dernier);
  if (!vu) return;
  const belles = e.cartes.filter((k) => Date.parse(k.cree) > vu && k.qui && k.qui !== e.moi).map((k) => ({ qui: k.qui, x: c.lireCarte(k.carte).x })).filter((k) => k.x?.rang >= 4).sort((a, b) => b.x.rang - a.x.rang);
  if (!belles.length) return;
  const { qui, x } = belles[0], nom = e.membres.find((m) => m.user_id === qui)?.prenom || "L'autre";
  toast(belles.length > 1 ? `${nom} a trouvé ${belles.length} cartes très rares, dont ${x.nom} !` : `${nom} a trouvé une carte ${c.RANGS[x.rang].toLowerCase()} : ${x.nom} !`);
}

// ---------- Album ----------
let filtre = "tous";
export function ecranAlbum(e) {
  const a = new Map(e.cartes.map((x) => [x.carte, x])), liste = c.ANIMAUX_LISTE.filter((x) => filtre === "tous" || x.groupe === filtre);
  const rangs = [5, 4, 3, 2, 1].map((rang) => {
    const l = liste.filter((x) => x.rang === rang).flatMap((x) => [[x, "a"], [x, "b"]]);
    if (!l.length) return null;
    return [el("h2", { className: "rang" }, el("span", { textContent: c.RANGS[rang] }), el("span", { textContent: `${l.filter(([x, v]) => a.has(`${x.cle}-${v}`)).length} / ${l.length}` })),
      el("div", { className: "gr" }, ...l.map(([x, v]) => {
        const id = `${x.cle}-${v}`, n = a.get(id)?.n || 0;
        return el("button", { type: "button", onclick: () => fiche(id), ariaLabel: `${x.nom}${v === "b" ? " brillant" : ""}${n ? "" : ", à trouver"}` }, html(n ? c.carte(x, v) : c.manquante(x, v)), n > 1 ? el("span", { className: "nb", textContent: `×${n}` }) : "");
      }))];
  });
  return [el("p", { className: "compte", textContent: `${e.cartes.length} cartes sur ${c.TOTAL}, à vous deux` }), jauge(e.cartes.length / c.TOTAL),
    el("div", { className: "fi", role: "group", ariaLabel: "Trier" }, ...c.GROUPES.map(([k, nom]) => bouton(nom, () => { filtre = k; redessiner(); }, { className: k === filtre ? "on" : "", ariaPressed: String(k === filtre) }))),
    ...rangs.flat().filter(Boolean)];
}
const jauge = (part) => el("div", { className: "ba" }, el("i", { style: `width:${Math.min(1, part) * 100}%` }));
function fiche(id) {
  const e = store.etat(), { x, v } = c.lireCarte(id), a = e.cartes.find((k) => k.carte === id), prix = c.prixDe(x, v), sous = joueur(e).croquettes, qui = e.membres.find((m) => m.user_id === a?.qui);
  const auteur = x.photo[v], flickr = auteur.endsWith("*");
  const choisir = async (ev) => {
    const b = ev.currentTarget;
    b.disabled = true;
    try { await store.choisirCarte(id); fermerFeuille(); toast(`${x.nom} rejoint l'album !`); } catch (err) { b.disabled = false; surErreur(err); }
  };
  const vue = el("div", { className: "vue" });
  vue.innerHTML = a ? c.carte(x, v, true) : c.manquante(x, v);
  ouvrirFeuille([vue, el("h3", { className: "centre", textContent: x.nom + (v === "b" ? " ✦" : ""), tabIndex: -1, autofocus: true }), el("p", { className: "sous centre", textContent: c.RANGS[x.rang] + (v === "b" ? ", version brillante" : "") }),
    a ? [el("p", { className: "centre", textContent: x.fait }), el("p", { className: "sous centre", textContent: `${qui ? `Trouvé par ${qui.prenom}. ` : ""}Photo : ${auteur.replace("*", "")}, ${flickr ? "Flickr, CC BY 2.0" : "Unsplash"}.` })]
      : el("button", { type: "button", className: "bt", disabled: sous < prix, onclick: choisir }, "Choisir cette carte", el("small", { textContent: `${prix} croquettes, tu en as ${sous}` })),
    a ? null : el("p", { className: "sous centre", textContent: "Les cartes en double donnent des croquettes." }), bouton("Fermer", fermerFeuille)].flat());
}

// ---------- Bonus ----------
// Le cadeau du jour et les badges donnent un booster Holo ; les quêtes de la semaine, des paquets normaux.
function listeBonus(e) {
  const j = joueur(e), sem = r.lundi(new Date()), v = r.versDate(sem), avant = r.iso(new Date(v.getFullYear(), v.getMonth(), v.getDate() - 7)), miennes = e.taches.filter((x) => x.qui === e.moi);
  const semaine = (s, titre) => r.quetes(e.taches, uids(e), s).map((q) => ({ id: `s:${s}:${q.id}`, nom: q.nom + titre, fait: q.fait, but: q.but, gain: 2, pris: j.pris.includes(`s:${s}:${q.id}`) }));
  const menage = { "m:touche": () => new Set(miennes.map((x) => r.cle(x.tache))).size, "m:serie": () => r.recordSerie(e.taches), "m:mercis": () => miennes.filter((x) => x.merci).length };
  const fait = (b) => (b.id.startsWith("a:") ? c.trouves(e.cartes, b.espece) : (menage[b.id] || (() => miennes.length))());
  return {
    jour: { id: "jour", pris: j.cadeau === r.iso(new Date()), gain: 1, fait: 1, but: 1, holo: true },
    semaine: [...semaine(avant, ", semaine passée").filter((q) => q.fait >= q.but && !q.pris), ...semaine(sem, "")],
    badges: c.BADGES.map((b) => ({ ...b, holo: true, fait: Math.min(b.but, fait(b)), pris: j.pris.includes(b.id) })),
  };
}
const pret = (b) => !b.pris && b.fait >= b.but;
export const bonusPrets = (e) => { const l = listeBonus(e); return [l.jour, ...l.semaine, ...l.badges].filter(pret).length; };
async function prendre(b, ev) {
  const bt = ev.currentTarget;
  bt.disabled = true;
  try {
    const n = await store.prendreBonus(b.id);
    await store.synchroniser();
    aller("paquets"); gagne();          // le paquet tombe sur la pile
    toast(`${b.image ? `Badge « ${b.nom} » ! ` : ""}+${b.holo ? pl(n, "booster") + " Holo" : pl(n, "paquet")}`);
  } catch (err) { surErreur(err); redessiner(); }
}
const ligne = (b, nom, gain) => el("div", { className: "li" }, el("div", {}, el("span", { textContent: nom }), b.but > 1 ? [jauge(b.fait / b.but), el("small", { textContent: `${b.fait} sur ${b.but}` })] : ""),
  el("button", { type: "button", className: "bt", disabled: !pret(b), onclick: (ev) => prendre(b, ev), textContent: b.pris ? "Pris" : gain }));
const badge = (b) => el("button", { type: "button", className: "badge" + (b.pris ? " gagne" : pret(b) ? " gagne pret" : ""), onclick: (ev) => (pret(b) ? prendre(b, ev) : toast(b.pris ? `Badge « ${b.nom} » gagné.` : `${b.nom} : ${b.fait} sur ${b.but}.`)) },
  el("span", {}, el("i", { style: c.image(b.image) })), b.nom, pret(b) ? el("b", { className: "bt-mini", textContent: "Prendre" }) : b.pris || b.but < 2 ? "" : el("small", { textContent: `${b.fait} sur ${b.but}` }));
export function ecranBonus(e) {
  const l = listeBonus(e);
  return [ligne(l.jour, l.jour.pris ? "Cadeau du jour : reviens demain" : "Cadeau du jour", "+1 Holo"),
    el("h2", { className: "rang" }, el("span", { textContent: "Mes badges" }), el("span", { textContent: `${l.badges.filter((b) => b.pris).length} / ${l.badges.length}` })),
    el("p", { className: "sous", textContent: "Chaque badge donne un booster Holo." }), el("div", { className: "badges" }, ...l.badges.map(badge)),
    el("h2", { textContent: "Cette semaine, à deux" }), ...l.semaine.map((b) => ligne(b, b.nom, "+" + pl(b.gain, "paquet"))),
    bouton("Les chances de tirage", chances, { className: "lien" }), bouton("Les photographes", photographes, { className: "lien" })];
}
function chances() {
  const l = (nom, a, b) => el("p", { className: "chance" }, el("b", { textContent: nom }), el("span", { textContent: a }), el("span", { textContent: b }));
  ouvrirFeuille([el("h3", { textContent: "Chaque carte", tabIndex: -1, autofocus: true }), l("", "Paquet", "Holo"), ...[5, 4, 3, 2, 1].map((x) => l(c.RANGS[x], `${c.CHANCE[x]} %`, `${c.CHANCE_HOLO[x]} %`)), l("Brillante", `${c.BRILLANTES} %`, `${c.BRILLANTES_HOLO} %`),
    el("p", { textContent: `La dernière carte est au moins rare, ou épique dans un Holo. Un légendaire est sûr en ${c.SUR_LEGENDAIRE} paquets, un chat ou un chien en ${c.SUR_MYTHIQUE}.` }),
    el("p", { textContent: "Les paquets se gagnent avec le ménage, jamais avec de l'argent." }), bouton("Compris", fermerFeuille, { className: "principal" })]);
}
function photographes() {
  const noms = [...new Set(c.ANIMAUX_LISTE.flatMap((x) => [x.photo.a, x.photo.b]))], liste = (titre, l) => el("p", { className: "sous" }, el("b", { textContent: titre }), el("br"), l.map((n) => n.replace("*", "")).join(", "));
  ouvrirFeuille([el("h3", { textContent: "Les photographes", tabIndex: -1, autofocus: true }), liste("Unsplash", noms.filter((n) => !n.endsWith("*"))), liste("Flickr, licence CC BY 2.0, photos recadrées", noms.filter((n) => n.endsWith("*"))), bouton("Fermer", fermerFeuille)]);
}
