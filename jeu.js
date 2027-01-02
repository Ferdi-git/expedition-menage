// Les écrans du jeu : Paquets, Album, Bonus. Les cartes sont tirées par la base (store.ouvrirPaquet), jamais par le téléphone.
import * as store from "./store.js";
import * as r from "./regles.js";
import * as c from "./cartes.js";
import { ouvrir, gagne } from "./ouvre.js";
import { pencher } from "./fx.js";
import { piocher } from "./pioche.js";
import { commencer } from "./echanges.js";
import { plusTard, suite } from "./decor.js";
import { retournable, roule } from "./effets.js";
import { FICHES, ZONES } from "./fiches.js";
import { cent, pageFinie } from "./fetes.js";
import { couleursDe } from "./couleurs.js";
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
// Tout ce que le ménage rapporte est Holo : une tâche, une quête, un badge. Seuls les boosters gratuits (normaux) ne le sont pas.
const holos = (e) => { const j = joueur(e); return Math.max(0, r.compte(e.taches, e.moi) + j.bonus - j.ouverts) + (j.holo || 0); };
export const paquets = (e) => holos(e) + (joueur(e).normaux || 0);
const uids = (e) => e.membres.map((m) => m.user_id);
const ERREURS = { reseau: "Il faut du réseau pour ça. Réessaie dans un instant.", "pas-assez": "Pas encore possible." };
const surErreur = (err) => toast(ERREURS[err.code] || "Ça n'a pas marché. Réessaie.");

// ---------- Paquets ----------
let occupe = false;
// De la demande du booster jusqu'à sa dernière carte vue. L'app ne change rien à l'écran : un vœu qui disparaît ou un compteur de légendaire qui repart dirait ce qu'il y a dedans.
let ferme = false;
export const boosterFerme = () => ferme;
// Le prochain paquet : doré un jour de chance ; sinon les Holo d'abord, puis les normaux.
const dores = (e) => joueur(e).surs || 0;
export const signaturePaquets = (e) => `${paquets(e)}/${holos(e)}/${joueur(e).ouverts}/${joueur(e).voeu}/${joueur(e).sans}/${dores(e)}`;     // l'écran n'est refait que si ceci change
export function ecranPaquets(e, noter) {
  const p = paquets(e), h = holos(e), n = joueur(e).ouverts, pile = el("button", { type: "button", className: "pile", ariaLabel: "Ouvrir un paquet", disabled: !p, onclick: () => lancer(e.moi) });
  pile.innerHTML = (p > 2 ? c.paquet(n + 2, "so so2", h > 2 ? "holo" : "") : "") + (p > 1 ? c.paquet(n + 1, "so so1", h > 1 ? "holo" : "") : "") + c.paquet(n, p ? "fl" : "vide", dores(e) ? "dore" : h || !p ? "holo" : "");
  if (p) pencher(pile, pile);          // le paquet penche avec le téléphone
  const { voeu, sans } = joueur(e), reste = c.SUR_LEGENDAIRE - (sans || 0);
  const attente = dores(e) ? `Jour de chance à deux : ${p ? "ce paquet est doré !" : "ton prochain paquet sera doré !"}` : !p ? "Une tâche faite, un booster Holo gagné." : reste < 2 ? "Légendaire sûr, là, maintenant !" : (sans || 0) >= c.MONTE_LEGENDAIRE ? `Ta chance monte : légendaire sûr d'ici ${reste} paquets` : `Légendaire sûr d'ici ${reste} paquets`;
  const souhait = el("button", { type: "button", className: "voeu", onclick: () => (voeu ? fiche(voeu + "-a") : (vue = "cartes", album = null, aller("album"), toast("Touche une carte qui manque, puis « Faire un vœu ».")))}, voeu ? el("i", { style: c.image(voeu) }) : "", el("span", {}, el("small", { textContent: voeu ? "Mon vœu" : "" }), voeu ? c.nomDe(voeu) : "Faire un vœu"));
  return [el("div", { className: "sous-titre" }, el("p", { textContent: attente }), souhait), pile,
    p ? el("button", { type: "button", className: "bt", onclick: () => lancer(e.moi), textContent: dores(e) ? "Ouvrir le paquet doré" : h ? "Ouvrir le booster Holo" : "Ouvrir un paquet" }) : null,
    el("button", { type: "button", className: "bt" + (p ? " cl" : ""), onclick: noter }, "J'ai fait une tâche de ménage", el("small", { textContent: "+1 booster Holo" }))];
}
export const paquetGagne = gagne;
async function lancer(moi) {
  if (occupe) return;
  occupe = true;
  try {
    for (let encore = true; encore;) {
      const e = store.etat(), n = joueur(e).ouverts, su = dores(e) > 0, enReserve = joueur(e).holo > 0, holo = holos(e) > 0, reste = paquets(e) - 1, avant = c.classiques(cartesDe(e)), dessus = $(".pile .pq:last-child");
      const tremble = dessus?.animate([{ transform: "rotate(-2.5deg)" }, { transform: "rotate(2.5deg)" }], { duration: 90, direction: "alternate", iterations: Infinity });
      let cartes;
      ferme = true;
      try { cartes = await store.ouvrirPaquet(enReserve); } finally { tremble?.cancel(); }
      if (store.etat()?.moi !== moi) return;
      taire();
      encore = await ouvrir(cartes, { avant, reste, n, holo, su, vues: finirBooster });
      ferme = false;
      redessiner();
    }
  } catch (err) { surErreur(err); } finally { occupe = ferme = false; redessiner(); suite.quoi(); }
}

// Les deux ont fait une tâche aujourd'hui, et la base a tiré un jour de chance. Rangé sur le téléphone, pour ne le dire qu'une fois.
export function annoncerChance(e) {
  const cle = "em-chance-" + e.moi, n = dores(e), vu = Number(localStorage.getItem(cle));
  if (document.hidden || n === vu) return;
  c.garder(cle, n);
  if (n > vu) toast("Jour de chance ! Un paquet doré pour chacun de vous.");
}
// Dire à la base que j'ai vu toutes les cartes de mon booster. Sans réseau, on le redira au prochain changement.
let aRedire = false;
const finirBooster = async () => { aRedire = false; aRedire = !await store.toutVu(); };
// Le booster que quelqu'un est en train d'ouvrir : l'heure où il l'a commencé, ou 0. Au bout d'une heure, il ne reviendra plus le finir.
const HEURE = 3600e3, enOuverture = (j) => { const le = Date.parse(j?.ouvert_le) || 0; return le > (Date.parse(j?.vu_le) || 0) && Date.now() < le + HEURE ? le : 0; };
// Un bel animal trouvé par l'autre depuis la dernière fois : on attend qu'il ait vu toutes les cartes de son booster, pour ne pas le savoir avant lui.
let bientot = 0;
export const annoncerTrouvailles = (e) => {
  // J'avais fermé l'app au milieu d'un booster : ses cartes sont déjà dans mon album, il est fini.
  const mien = enOuverture(joueur(e));
  if (!occupe && (aRedire || (mien && mien < performance.timeOrigin))) finirBooster();
  clearTimeout(bientot); bientot = setTimeout(trouvailles, 1200, e);
};
function trouvailles(e) {
  const ouvre = Math.max(0, ...e.joueurs.filter((j) => j.user_id !== e.moi).map(enOuverture));
  if (ouvre) bientot = setTimeout(() => store.etat() && trouvailles(store.etat()), Math.max(1000, ouvre + HEURE - Date.now() + 500));
  const siennes = e.cartes.filter((k) => k.qui && k.qui !== e.moi && !(ouvre && Date.parse(k.cree) >= ouvre));
  const cle = "em-cartes-" + e.moi, garde = localStorage.getItem(cle), vu = Number(garde), dernier = Math.max(0, ...siennes.map((x) => Date.parse(x.cree)));
  if (document.hidden || (garde !== null && dernier <= vu)) return;
  c.garder(cle, dernier);
  if (garde === null) return;
  const neuves = siennes.filter((k) => Date.parse(k.cree) > vu);
  const belles = neuves.map((k) => ({ qui: k.qui, ...c.lireCarte(k.carte) })).map((k) => ({ ...k, rang: k.x ? c.niveau(k.x, k.v) : 0 })).filter((k) => k.rang >= 4).sort((a, b) => b.rang - a.rang);
  if (!belles.length) return;
  // toute une famille, dont au moins trois cartes d'un coup : c'était un paquet divin
  const a = (l, x) => l.some((k) => k.carte === x), divin = Object.values(c.THEMES).find((t) => t.cartes.every((x) => a(siennes, x)) && t.cartes.filter((x) => a(neuves, x)).length > 2);
  const { qui, x, v } = belles[0], nom = e.membres.find((m) => m.user_id === qui)?.prenom || "L'autre";
  toast(divin ? `${nom} a ouvert un paquet divin !` : belles.length > 1 ? `${nom} a trouvé ${belles.length} cartes très rares, dont ${c.nomCarte(x, v)} !` : `${nom} a trouvé une carte ${c.sorteDe(x, v).toLowerCase()} : ${c.nomCarte(x, v)} !`);
}

// ---------- Les grands moments : une page terminée, une centaine de cartes ----------
// Déjà fêté ? Rangé sur le téléphone. La première fois, ce qui est déjà fait est noté sans fête.
export function annoncerFetes(e) {
  if (occupe || document.getElementById("ou")) return;
  const cle = "em-fetes-" + e.moi, miennes = cartesDe(e), n = Math.floor(c.classiques(miennes) / 100) * 100, l = collections(e), faites = l.filter((k) => k.fait >= k.but);
  let vu = null;
  try { vu = JSON.parse(localStorage.getItem(cle)); } catch { /* illisible : comme la première fois */ }
  const noter = (pages, cent) => c.garder(cle, JSON.stringify({ pages, cent }));
  if (!Array.isArray(vu?.pages)) return noter(faites.map((k) => k.id), n);
  const page = faites.find((k) => !vu.pages.includes(k.id) && !k.pris);
  if (!page && n <= vu.cent) return;
  if (plusTard()) return;
  if (page) {
    noter(faites.map((k) => k.id), vu.cent);          // plusieurs d'un coup : une seule fête
    const a = new Set(miennes.map((k) => k.carte));
    return pageFinie({ ...page, versions: new Map(page.animaux.map((x) => [x.cle, VUES.find((v) => a.has(`${x.cle}-${v}`)) || "a"])) }).then(() => { vue = "pages"; album = null; aller("album"); });
  }
  noter(vu.pages, n);
  cent(n, miennes.filter((k) => /-[ab]$/.test(k.carte)).map((k) => k.carte));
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
const VUES = [..."abte123dro"];                          // la version montrée sur une page : la première qu'on a
let filtre = "tous", tri = "rang", vue = "cartes", album = null, rangeeA = 0;      // rangeeA : où on en était dans la rangée des familles ; album : de qui on regarde l'album (null = le mien)
const lAutre = (e) => e.membres.find((m) => m.user_id !== e.moi), regarde = (e) => (album && lAutre(e)?.user_id === album ? album : e.moi);
const collections = (e, qui = e.moi) => { const l = new Set(cartesDe(e, qui).map((x) => x.carte.split("-")[0])), pris = e.joueurs.find((x) => x.user_id === qui)?.pris || []; return c.COLLECTIONS.map((k) => ({ ...k, croq: true, but: k.animaux.length, fait: k.animaux.filter((x) => l.has(x.cle)).length, pris: pris.includes(k.id) })); };
export const collectionsPretes = (e) => collections(e).filter(pret).length;
export function ecranAlbum(e) {
  const deux = (nom, liste, actuel, changer, classe = "") => el("div", { className: `periode${liste.length === 2 ? " deux" : ""}${classe}`, role: "group", ariaLabel: nom, style: `--pos:${liste.findIndex(([k]) => k === actuel)}` }, ...liste.map(([k, texte]) => bouton(texte, () => { changer(k); redessiner(); }, { className: k === actuel ? "on" : "", ariaPressed: String(k === actuel) })));
  const autre = lAutre(e), qui = regarde(e);
  // Chaque album porte son compte et sa jauge ; seul, il n'y a rien à choisir.
  const compte = (uid) => { const n = c.classiques(cartesDe(e, uid)); return [el("small", { className: uid === qui ? "compte" : "" }, roule("cartes" + uid, n), ` cartes sur ${c.TOTAL}`), jauge(n / c.TOTAL)]; };
  const albums = autre ? deux("Album", [[e.moi, "Mon album"], [autre.user_id, autre.prenom]], qui, (k) => { album = k; }, " albums") : null;
  albums?.querySelectorAll("button").forEach((b, i) => b.append(...compte([e.moi, autre.user_id][i])));
  return [...(albums ? [albums] : compte(e.moi)),
    deux("Vue", [["cartes", "Cartes"], ["pages", "Collections"], ["rares", "Rares"]], vue, (k) => { vue = k; }, " sommaire"), ...{ cartes: toutesLesCartes, pages: pagesCollections, rares: versionsRares }[vue](e, qui)].filter(Boolean);
}
export const croquettes = (e) => regarde(e) !== e.moi ? [] : [roule("croquettes", joueur(e).croquettes || 0), " croquettes"].map((x, i) => (i ? x : el("b", {}, x)));
const DECOR = { ferme: 5, foret: 1, jungle: 5, ocean: 1, papillons: 1, canape: 5, bassecour: 0, montagne: 1 };        // la photo floue derrière la page, choisie pour ses couleurs
// Une planche de l'album : le nom, la couleur du cadre, le compte, puis les cartes. Celles qui manquent gardent leur case numérotée.
const planche = (nom, compte, classe, ...contenu) => el("section", { className: "carte planche" }, el("h2", { className: "rang" }, classe && el("i", { className: classe }), el("span", { textContent: nom }), el("span", { textContent: compte })), ...contenu);
function pagesCollections(e, qui) {
  const moi = qui === e.moi, a = new Map(cartesDe(e, qui).map((x) => [x.carte, x.n])), ordre = (k) => (pret(k) ? 0 : k.pris ? 2 : 1);
  return collections(e, qui).sort((x, y) => ordre(x) - ordre(y)).map((k) => el("section", { className: "carte page" }, el("i", { className: "flou", style: c.photo(k.animaux[DECOR[k.id] || 0], "a", false) }), el("div", { className: "tete-page" }, el("h2", { textContent: k.nom }), moi && pret(k) ? el("button", { type: "button", className: "bt", onclick: (ev) => prendre(k, ev), textContent: `+${k.gain} croquettes` }) : el("b", { textContent: k.pris ? "Complète ✓" : `${k.fait} / ${k.but}` })),
    el("div", { className: "six" }, ...k.animaux.map((x) => { const v = VUES.find((v) => a.has(`${x.cle}-${v}`)) || "a", n = a.get(`${x.cle}-${v}`) || 0; return el("button", { type: "button", onclick: () => fiche(`${x.cle}-${v}`, qui), ariaLabel: x.nom + (n ? "" : ", à trouver") }, html(n ? c.carte(x, v, false, n) : c.manquante(x, v))); })),
    !moi || k.pris || pret(k) ? "" : el("small", { textContent: `Page complète : +${k.gain} croquettes` })));
}
// Les versions rares : celles qui ont leur photo, à trouver ou trouvées, puis les arcs-en-ciel et les cartes en or déjà trouvés.
function versionsRares(e, qui) {
  const a = new Map(cartesDe(e, qui).map((x) => [x.carte, x.n]));
  const case_ = (x, v) => { const id = `${x.cle}-${v}`, n = a.get(id) || 0; return el("button", { type: "button", onclick: () => fiche(id, qui), ariaLabel: `${c.nomCarte(x, v)}, ${c.rare(v).nom}${n ? "" : ", à trouver"}` }, html(n ? c.carte(x, v, false, n) : c.manquante(x, v))); };
  const page = (v, compte, ...contenu) => planche(c.RARES[v].nom, compte, "v" + v, ...contenu), eues = (l) => l.filter(({ x, v }) => a.has(`${x.cle}-${v}`)).length;
  const liste = (v) => c.RARES_LISTE.filter((k) => c.rare(k.v) === c.RARES[v]), pano = liste("p");
  return [...["t", "e", "d"].flatMap((v) => { const l = liste(v); return page(v, `${eues(l)} / ${l.length}`, el("div", { className: "gr" }, ...l.map((k) => case_(k.x, k.v)))); }),
    page("p", `${eues(pano)} / ${pano.length}`, ...pano.filter((k) => k.v === "1").map((k) => el("div", { className: "pano" }, el("b", { textContent: k.nom }), el("div", { className: "gr" }, ...["1", "2", "3"].map((v) => case_(k.x, v)))))),
    ...["r", "o"].flatMap((v) => { const l = c.ANIMAUX_LISTE.filter((x) => a.has(`${x.cle}-${v}`)); return page(v, `${l.length} trouvée${r.s(l.length)}`, l.length ? el("div", { className: "gr" }, ...l.map((x) => case_(x, v))) : el("p", { className: "sous", textContent: "Tous les animaux peuvent sortir dans cette version." })); })];
}
// Chercher (le nom, le pays ou la région) et ranger par rareté, nom ou pays.
const simple = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/[’']/g, " ").toLowerCase();
const REGIONS = Object.keys(ZONES), champ = el("input", { type: "search", placeholder: "Chercher un animal, un pays…", ariaLabel: "Chercher dans l'album", autocomplete: "off", enterKeyHint: "search", maxLength: 30 });
champ.onkeydown = (ev) => { if (ev.key === "Enter") champ.blur(); };
const groupesDe = (l) => {
  const alpha = (x, y) => x.nom.localeCompare(y.nom, "fr");
  if (tri === "nom") return [["De A à Z", [...l].sort(alpha)]];
  if (tri === "pays") return REGIONS.map((z) => [ZONES[z], l.filter((x) => FICHES[x.cle].zone === z).sort((x, y) => FICHES[x.cle].pays.localeCompare(FICHES[y.cle].pays, "fr") || alpha(x, y))]);
  return [6, 5, 4, 3, 2, 1].map((rang) => [c.RANGS[rang], l.filter((x) => x.rang === rang), "r" + rang]);
};
function toutesLesCartes(e, qui) {
  const a = new Map(cartesDe(e, qui).map((x) => [x.carte, x])), zone = el("div", { className: "resultats" });
  const remplir = () => {
    const mots = simple(champ.value).split(/\s+/).filter(Boolean), cherche = mots.length > 0;
    const l = c.ANIMAUX_LISTE.filter((x) => (cherche ? mots.every((m) => ` ${simple(`${x.nom} ${FICHES[x.cle].pays} ${ZONES[FICHES[x.cle].zone]}`)}`.includes(" " + m)) || simple(x.nom).includes(mots.join(" ")) : filtre === "tous" || x.groupe === filtre));
    zone.replaceChildren(...groupesDe(l).filter(([, g]) => g.length).map(([nom, g, classe]) => {
      const cartes = g.flatMap((x) => ["a", "b", ...(cherche ? VUES.slice(2).filter((v) => a.has(`${x.cle}-${v}`)) : [])].map((v) => [x, v]));
      return planche(nom, `${cartes.filter(([x, v]) => a.has(`${x.cle}-${v}`)).length} / ${cartes.length}`, classe,
        el("div", { className: "gr" }, ...cartes.map(([x, v]) => {
          const id = `${x.cle}-${v}`, n = a.get(id)?.n || 0, b = el("button", { type: "button", onclick: () => fiche(id, qui), ariaLabel: `${c.nomCarte(x, v)}${v === "b" ? " brillant" : c.rare(v) ? `, ${c.rare(v).nom}` : ""}${n ? "" : ", à trouver"}` }, html(n ? c.carte(x, v, false, n) : c.manquante(x, v)));
          b.dataset.id = id;
          return b;
        })));
    }));
    if (!l.length) zone.replaceChildren(el("p", { className: "rien", textContent: "Aucun animal ne porte ce nom." }));
    trier.hidden = cherche;
  };
  const trier = el("div", { className: "fi", role: "group", ariaLabel: "Quels animaux" }, ...c.GROUPES.map(([k, nom]) => bouton(nom, () => { filtre = k; redessiner(); }, { className: k === filtre ? "on" : "", ariaPressed: String(k === filtre) })));
  const ordre = el("select", { ariaLabel: "Ranger par", onchange: () => { tri = ordre.value; ranger(zone, remplir); } }, ...[["rang", "Rareté"], ["nom", "Nom"], ["pays", "Pays"]].map(([k, nom]) => el("option", { value: k, textContent: nom, selected: k === tri })));
  const doux = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  queueMicrotask(() => { const b = trier.querySelector(".on"); trier.scrollLeft = rangeeA; trier.onscroll = () => { rangeeA = trier.scrollLeft; }; if (b) trier.scrollTo({ left: b.offsetLeft - (trier.clientWidth - b.offsetWidth) / 2, behavior: doux ? "smooth" : "auto" }); });       // le choix en cours reste visible
  // L'écran est refait quand l'autre note une tâche : on ne perd pas ce qui est en train d'être tapé.
  if (document.activeElement === champ) queueMicrotask(() => champ.isConnected && champ.focus());
  champ.oninput = remplir;
  remplir();
  return [el("div", { className: "chercher" }, champ, ordre), trier, zone];
}
// Les cartes visibles glissent jusqu'à leur nouvelle place.
function ranger(zone, changer) {
  const H = innerHeight, visibles = () => [...zone.querySelectorAll("button[data-id]")].map((b) => [b, b.getBoundingClientRect()]).filter(([, r]) => r.bottom > 0 && r.top < H), avant = new Map(visibles().map(([b, r]) => [b.dataset.id, r]));
  changer();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  visibles().forEach(([b, r], i) => {
    const d = avant.get(b.dataset.id);
    b.animate([d ? { transform: `translate(${d.left - r.left}px,${d.top - r.top}px)` } : { transform: "translateY(60px) scale(.8)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, delay: i * 18, fill: "backwards", easing: "cubic-bezier(.2,.8,.3,1)" });
  });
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
  const tourner = a ? retournable(dessin, x, v) : null;
  const habiller = async (ev) => {
    const b = ev.currentTarget;
    if (window.themes.carte() === id) { window.themes.remettre(); b.textContent = "L'app prend ses couleurs"; return; }
    b.disabled = true;
    const k = await couleursDe(x, v);
    b.disabled = false;
    if (!k) return surErreur({ code: "reseau" });
    window.themes.deCarte(id, x.nom, k); b.textContent = "Remettre les couleurs d'avant";
  };
  if (a && v === "t") { dessin.classList.add("penche"); dessin.onpointermove = dessin.onpointerdown = pencher(dessin, dessin); }
  ouvrirFeuille([dessin, el("h3", { className: "centre", textContent: nom + (v === "b" ? " ✦" : ""), tabIndex: -1, autofocus: true }), el("p", { className: "rarete" }, el("i", { className: sp ? "v" + (sp === c.RARES.p ? "p" : v) : "r" + x.rang }), sp ? [sp.nom, v !== "e" && v !== "d" && c.rareDe(x, v)?.nom].filter(Boolean).join(" : ") : c.RANGS[x.rang] + (v === "b" ? ", version brillante" : "")), tourner,
    a ? [el("p", { className: "centre", textContent: x.fait }), quand(x.cle) && el("p", { className: "sous centre", textContent: `Sort un peu plus souvent ${quand(x.cle)}.` }), el("p", { className: "sous centre", textContent: `${pl(a.n, "exemplaire")}${c.etoiles(a.n) < 3 ? `, encore ${c.manque(a.n)} pour ${c.etoiles(a.n) ? "une étoile de plus" : "la première étoile"}` : ", toutes les étoiles !"}` })]
      : !moi || !prix ? null : el("button", { type: "button", className: "bt", disabled: sous < prix, onclick: choisir }, "Choisir cette carte", el("small", { textContent: `${prix} croquettes, tu en as ${sous}` })),
    autre && (moi ? aussi : !a || !aussi) ? el("p", { className: "sous centre", textContent: moi ? `${autre.prenom} l'a${a ? " aussi" : ""}.` : a ? "Il manque à ton album." : `${autre.prenom} ne l'a pas encore.` }) : null,
    a && autre && (moi ? cartesDe(e, autre.user_id).length : cartesDe(e).length) ? el("button", { type: "button", className: "bt", onclick: () => (moi ? commencer([id], []) : commencer([], [id])), textContent: moi ? "Échanger cette carte" : "Demander cette carte" }) : null,
    a ? el("div", { className: "duo" }, aUnCri(x.cle) && v !== "e" ? bouton("Écouter son cri", () => crier(x.cle)) : null, moi ? bouton(window.themes.carte() === id ? "Remettre les couleurs d'avant" : "L'app prend ses couleurs", habiller) : null) : null,
    connu || !moi || sp ? null : bouton(voeu ? "Retirer mon vœu" : "♥ Faire un vœu", souhaiter), connu || voeu || !moi || sp ? null : el("p", { className: "sous centre", textContent: `Un seul vœu à la fois. Quand une carte ${c.RANGS[x.rang].toLowerCase()} sort, c'est lui ${c.VOEU} fois sur 100 au moins.` }),
    a || !moi ? null : el("p", { className: "sous centre", textContent: "Les cartes en double donnent des croquettes." }), bouton("Fermer", fermerFeuille), a && el("p", { className: "credit", textContent: v === "d" ? "Carte à collectionner Allen & Ginter, vers 1890. The Metropolitan Museum of Art, domaine public." : auteur === "The Met" ? "Tapisserie du Metropolitan Museum of Art, domaine public." : `Photo : ${auteur.replace("*", "")}, ${flickr ? "Flickr, CC BY 2.0" : "Unsplash"}.` })].flat());
}

// ---------- Bonus ----------
// Le booster gratuit (toutes les 12 heures) est un paquet normal ; les quêtes de la semaine et les badges du ménage donnent des boosters Holo, l'album des croquettes.
// L'heure du prochain booster gratuit, ou null s'il est prêt.
const DOUZE = 12 * 3600e3;
function prochainGratuit(e) { const le = joueur(e).cadeau_le, t = le ? Date.parse(le) + DOUZE : 0; return t > Date.now() ? new Date(t) : null; }
// Le temps qui reste : « 11 h 05 », puis « 12 min 08 s » dans la dernière heure. Il avance tout seul à l'écran.
export const tempsRestant = (ms) => { const s = Math.max(1, Math.ceil(ms / 1000)), m = Math.ceil(s / 60), d = (n) => String(n).padStart(2, "0"); return s >= 3600 ? `${Math.floor(m / 60)} h ${d(m % 60)}` : s >= 60 ? `${Math.floor(s / 60)} min ${d(s % 60)} s` : `${s} s`; };
function rebours(fin) {
  const b = el("b", { className: "rebours" }), h = setInterval(() => (b.isConnected ? avance() : clearInterval(h)), 1000), avance = () => { const t = tempsRestant(fin - Date.now()); if (b.textContent !== t) b.textContent = t; };
  avance(); return b;
}
let reveil;
function listeBonus(e) {
  const j = joueur(e), sem = r.lundi(new Date()), v = r.versDate(sem), avant = r.iso(new Date(v.getFullYear(), v.getMonth(), v.getDate() - 7)), miennes = e.taches.filter((x) => x.qui === e.moi);
  const semaine = (s, titre) => r.quetes(e.taches, uids(e), s).map((q) => ({ id: `s:${s}:${q.id}`, nom: q.nom + titre, fait: q.fait, but: q.but, gain: 1, holo: true, pris: j.pris.includes(`s:${s}:${q.id}`) }));
  const menage = { "m:touche": () => new Set(miennes.map((x) => r.cle(x.tache))).size, "m:serie": () => r.recordSerie(e.taches), "m:mercis": () => miennes.filter((x) => x.merci).length };
  const fait = (b) => (b.id.startsWith("a:") ? c.trouves(cartesDe(e), b.espece) : (menage[b.id] || (() => miennes.length))());
  return {
    jour: { id: "jour", pris: !!prochainGratuit(e), gain: 1, fait: 1, but: 1 },
    semaine: [...semaine(avant, ", semaine passée").filter((q) => q.fait >= q.but && !q.pris), ...semaine(sem, "")],
    badges: c.BADGES.map((b) => ({ ...b, holo: b.id.startsWith("m:"), croq: b.id.startsWith("a:"), fait: Math.min(b.but, fait(b)), pris: j.pris.includes(b.id) })),
  };
}
const pret = (b) => !b.pris && b.fait >= b.but;
export const bonusPrets = (e) => {
  const l = listeBonus(e), t = prochainGratuit(e);
  clearTimeout(reveil); if (t) reveil = setTimeout(redessiner, t - Date.now() + 1000);      // il s'allume tout seul
  return [l.jour, ...l.semaine, ...l.badges].filter(pret).length + (piocheEtat(e) === "prete" ? 1 : 0);
};
async function prendre(b, ev) {
  const bt = ev.currentTarget;
  bt.disabled = true;
  try {
    const n = await store.prendreBonus(b.id);
    await store.synchroniser();
    if (b.croq) { redessiner(); return toast(`${b.image ? "Badge" : "Collection"} « ${b.nom} » ! +${n} croquettes pour choisir une carte.`); }
    aller("paquets"); gagne();          // le paquet tombe sur la pile
    toast(`${b.image ? `Badge « ${b.nom} » ! ` : ""}+${b.holo ? pl(n, "booster") + " Holo" : pl(n, "paquet") + " normal"}`);
  } catch (err) { surErreur(err); redessiner(); }
}
const mini = (sorte) => { const p = html(c.paquet(1, "mini", sorte)); p.ariaHidden = "true"; return p; };
const ligne = (b, nom, gain) => el("div", { className: "li" }, mini(b.holo ? "holo" : ""), el("div", {}, el("span", {}, ...[nom].flat())),
  el("button", { type: "button", className: "bt", disabled: !pret(b), onclick: (ev) => prendre(b, ev), textContent: b.pris ? "Pris" : gain }));
// Une quête de la semaine : son avancée, et le bouton seulement quand il y a quelque chose à prendre.
const quete = (b) => el("div", { className: "li" + (b.pris ? " pris" : "") }, el("div", {}, el("span", { textContent: b.nom }), el("small", { textContent: b.pris ? "Pris ✓" : `${b.fait} sur ${b.but}` }), jauge(b.fait / b.but)),
  pret(b) ? el("button", { type: "button", className: "bt", onclick: (ev) => prendre(b, ev), textContent: `+${b.gain} Holo` }) : null);
const badge = (b) => el("button", { type: "button", className: "badge" + (b.pris ? " gagne" : pret(b) ? " gagne pret" : ""), onclick: (ev) => (pret(b) ? prendre(b, ev) : toast(b.pris ? `Badge « ${b.nom} » gagné.` : `${b.nom} : ${b.fait} sur ${b.but}.`)) },
  el("span", {}, el("i", { style: c.image(b.image) })), b.nom, pret(b) ? el("b", { className: "bt-mini", textContent: "Prendre" }) : b.pris || b.but < 2 ? "" : el("small", { textContent: `${b.fait} sur ${b.but}` }));
export function ecranBonus(e) {
  const l = listeBonus(e), etat = piocheEtat(e), lui = e.membres.find((m) => m.user_id !== e.moi)?.prenom;
  const pioche = lui ? el("div", { className: "li" }, el("span", { className: "do mini", ariaHidden: "true", textContent: "?" }), el("div", {}, el("span", { textContent: "Pioche merci" }), el("small", { textContent: { prete: "Une carte cachée à choisir parmi cinq", prise: "Reviens demain", attend: `Dis merci à ${lui} pour une tâche` }[etat] })),
    el("button", { type: "button", className: "bt", disabled: etat !== "prete", onclick: lancerPioche, textContent: etat === "prise" ? "Prise" : "Piocher" })) : null;
  return [el("div", { className: "offres" }, ligne(l.jour, l.jour.pris ? ["Booster gratuit dans ", rebours(prochainGratuit(e))] : "Booster gratuit", "+1 paquet"), pioche),
    el("h2", { className: "rang" }, el("span", { textContent: "Mes badges" }), el("span", { textContent: `${l.badges.filter((b) => b.pris).length} / ${l.badges.length}` })),
    el("p", { className: "sous", textContent: "Ceux du ménage donnent un booster Holo, ceux de l'album des croquettes." }), el("div", { className: "badges" }, ...l.badges.map(badge)),
    el("h2", { textContent: "Cette semaine, à deux" }), el("p", { className: "sous", textContent: "Chaque quête finie donne un booster Holo à chacun." }), el("section", { className: "carte semaine" }, ...l.semaine.map(quete)),
    bouton("Les chances de tirage", chances, { className: "lien" }), bouton("Photos et sons", photographes, { className: "lien" })].filter(Boolean);
}
function chances() {
  const pc = (n) => `${String(n).replace(".", ",")} %`, l = (nom, a, b) => el("p", { className: "chance" }, el("b", { textContent: nom }), el("span", { textContent: a }), el("span", { textContent: b }));
  ouvrirFeuille([el("h3", { textContent: "Chaque carte", tabIndex: -1, autofocus: true }), el("p", { textContent: "Une tâche, une quête ou un badge du ménage donne un booster Holo, de trois cartes. Le booster gratuit, toutes les 12 heures, est un paquet normal, de deux cartes. Les collections et les badges de l'album donnent des croquettes, pour choisir une carte." }), l("", "Normal", "Holo"), ...[6, 5, 4, 3, 2, 1].map((x) => l(c.RANGS[x], pc(c.CHANCE[x]), pc(c.CHANCE_HOLO[x]))), l("Brillante", `${c.BRILLANTES} %`, `${c.BRILLANTES_HOLO} %`),
    ...Object.values(c.RARES).map((x) => l(x.nom, pc(x.chance), pc(x.chance * 2))),
    el("p", { textContent: "Ces versions prennent la place d'une carte commune, rare ou épique, jamais d'une plus belle." }),
    el("p", { textContent: `La dernière carte est au moins rare, ou épique dans un Holo. Un légendaire est sûr en ${c.SUR_LEGENDAIRE} paquets, un chat ou un chien en ${c.SUR_MYTHIQUE}. La chance monte avant : dès ${c.MONTE_LEGENDAIRE} paquets sans légendaire, dès ${c.MONTE_MYTHIQUE} sans mythique.` }),
    el("p", { textContent: "Un animal qui te manque sort un peu plus souvent, surtout s'il est rare, si tu n'as rien eu de nouveau, ou s'il finit une page. Jamais deux fois le même animal dans un paquet." }),
    el("p", { textContent: "La chance s'équilibre entre vous deux : celui qui a eu moins de belles cartes, de paquets dorés ou d'animaux en a un peu plus." }),
    el("p", { textContent: `Un paquet sur ${1 / (c.DIVIN / 100)} est divin : une famille entière d'un coup, rien que des versions rares ou brillantes.` }),
    el("p", { textContent: `Environ un paquet sur ${Math.round(100 / c.BEBES)} est un paquet bébé : trois bébés, et une ouverture un peu ridicule.` }),
    el("p", { textContent: `Un paquet sur 100 au moins est doré (2 sur 100 pour les Holo) : trois cartes légendaires ou mythiques. Cette chance monte à chaque paquet. Et les jours où vous faites tous les deux une tâche, vous pouvez en gagner un chacun.` }),
    el("p", { textContent: "De temps en temps, une carte échangée devient brillante." }),
    el("p", { textContent: "Certains animaux sortent un peu plus la nuit, le matin ou en hiver. Les chances de chaque rareté ne changent pas." }),
    el("p", { textContent: "Les paquets se gagnent avec le ménage, jamais avec de l'argent." }), bouton("Compris", fermerFeuille, { className: "principal" })]);
}
function photographes() {
  const noms = [...new Set([...c.ANIMAUX_LISTE.flatMap((x) => [x.photo.a, x.photo.b]), ...c.RARES_LISTE.map((k) => k.auteur)].filter((n) => n !== "The Met" && n !== "Allen & Ginter"))], liste = (titre, l) => el("p", { className: "sous" }, el("b", { textContent: titre }), el("br"), l.map((n) => n.replace("*", "")).join(", "));
  ouvrirFeuille([el("h3", { textContent: "Photos et sons", tabIndex: -1, autofocus: true }), liste("Unsplash", noms.filter((n) => !n.endsWith("*"))), liste("Flickr, licence CC BY 2.0, photos recadrées", noms.filter((n) => n.endsWith("*"))), el("p", { className: "sous", textContent: "Dessins et tapisseries : The Metropolitan Museum of Art, domaine public." }), el("p", { className: "sous", textContent: "Cris : Tux Paint Stamps (GPL) et ESC-50 (Creative Commons, usage non commercial)." }), bouton("Fermer", fermerFeuille)]);
}
