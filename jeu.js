// Les écrans du jeu : Paquets, Album, Bonus. Les cartes sont tirées par la base (store.ouvrirPaquet), jamais par le téléphone.
import * as store from "./store.js";
import * as r from "./regles.js";
import * as c from "./cartes.js";
import { ouvrir, gagne } from "./ouvre.js";
import { piocher } from "./pioche.js";
import { $, el, bouton, toast, taire, demander, ouvrirFeuille, fermerFeuille } from "./outils.js";

let redessiner = () => {}, aller = () => {};
export const brancher = (f, g) => { redessiner = f; aller = g; };

// Le rond de quelqu'un : sa photo, ou son initiale.
export const couleur = (m) => ["#3f62e0", "#c93a62"][m?.rang ?? 0];
export const avatar = (m, classe = "") => el("span", { className: "avatar " + classe, title: m?.prenom || "", style: `--c:${couleur(m)}` },
  el("i", { textContent: m?.photo ? "" : (m?.prenom || "?").charAt(0).toUpperCase(), style: m?.photo ? `background-image:url("${m.photo}")` : "" }));

export const pl = (n, mot) => `${n} ${mot}${r.s(n)}`;
export const html = (texte) => { const t = document.createElement("template"); t.innerHTML = texte; return t.content.firstElementChild; };   // seulement pour les dessins de cartes.js
export const joueur = (e) => e.joueurs.find((j) => j.user_id === e.moi) || { ouverts: 0, bonus: 3, holo: 0, croquettes: 0, cadeau: null, pris: [] };
export const cartesDe = (e, qui = e.moi) => e.cartes.filter((x) => x.qui === qui);      // chacun son album
const holos = (e) => joueur(e).holo || 0;
export const paquets = (e) => { const j = joueur(e); return Math.max(0, r.compte(e.taches, e.moi) + j.bonus - j.ouverts) + holos(e); };
const uids = (e) => e.membres.map((m) => m.user_id);
const ERREURS = { reseau: "Il faut du réseau pour ça. Réessaie dans un instant.", "pas-assez": "Pas encore possible." };
export const surErreur = (err) => toast(ERREURS[err.code] || "Ça n'a pas marché. Réessaie.");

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
      const e = store.etat(), n = joueur(e).ouverts, holo = holos(e) > 0, reste = paquets(e) - 1, avant = cartesDe(e).length, dessus = $(".pile .pq:last-child");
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
  const deux = (nom, liste, actuel, changer) => el("div", { className: "periode deux", role: "group", ariaLabel: nom, style: `--pos:${actuel === liste[0][0] ? 0 : 1}` }, ...liste.map(([k, texte]) => bouton(texte, () => { changer(k); redessiner(); }, { className: k === actuel ? "on" : "", ariaPressed: String(k === actuel) })));
  const autre = lAutre(e), qui = regarde(e), n = cartesDe(e, qui).length;
  return [autre ? deux("Album", [[e.moi, "Mon album"], [autre.user_id, autre.prenom]], qui, (k) => { album = k; }) : null, el("p", { className: "compte", textContent: `${n} cartes sur ${c.TOTAL}` }), jauge(n / c.TOTAL),
    deux("Vue", [["cartes", "Cartes"], ["pages", "Collections"]], vue, (k) => { vue = k; }), ...(vue === "cartes" ? toutesLesCartes(e, qui) : pagesCollections(e, qui))].filter(Boolean);
}
function pagesCollections(e, qui) {
  const moi = qui === e.moi, a = new Map(cartesDe(e, qui).map((x) => [x.carte, x.n])), ordre = (k) => (pret(k) ? 0 : k.pris ? 2 : 1);
  return collections(e, qui).sort((x, y) => ordre(x) - ordre(y)).map((k) => el("section", { className: "carte page" }, el("div", { className: "tete-page" }, el("h2", { textContent: k.nom }), moi && pret(k) ? el("button", { type: "button", className: "bt", onclick: (ev) => prendre(k, ev), textContent: `+${k.gain} Holo` }) : el("b", { textContent: k.pris ? "Complète ✓" : `${k.fait} / ${k.but}` })),
    el("div", { className: "six" }, ...k.animaux.map((x) => { const v = !a.has(x.cle + "-a") && a.has(x.cle + "-b") ? "b" : "a", n = a.get(`${x.cle}-${v}`) || 0; return el("button", { type: "button", onclick: () => fiche(`${x.cle}-${v}`, qui), ariaLabel: x.nom + (n ? "" : ", à trouver") }, html(n ? c.carte(x, v, false, n) : c.manquante(x, v))); })),
    !moi || k.pris || pret(k) ? "" : el("small", { textContent: `Page complète : +${k.gain} boosters Holo` })));
}
function toutesLesCartes(e, qui) {
  const a = new Map(cartesDe(e, qui).map((x) => [x.carte, x])), liste = c.ANIMAUX_LISTE.filter((x) => filtre === "tous" || x.groupe === filtre);
  const rangs = [5, 4, 3, 2, 1].map((rang) => {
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
export const jauge = (part) => el("div", { className: "ba" }, el("i", { style: `width:${Math.max(0, Math.min(1, part)) * 100}%` }));
function fiche(id, qui = store.etat().moi) {
  const e = store.etat(), moi = qui === e.moi, { x, v } = c.lireCarte(id), a = cartesDe(e, qui).find((k) => k.carte === id), prix = c.prixDe(x, v), sous = joueur(e).croquettes, autre = lAutre(e);
  const aussi = autre && cartesDe(e, moi ? autre.user_id : e.moi).some((k) => k.carte === id);          // l'autre l'a aussi
  const auteur = x.photo[v], flickr = auteur.endsWith("*");
  const choisir = async (ev) => {
    const b = ev.currentTarget;
    b.disabled = true;
    try { await store.choisirCarte(id); fermerFeuille(); toast(`${x.nom} rejoint l'album !`); } catch (err) { b.disabled = false; surErreur(err); }
  };
  const voeu = joueur(e).voeu === x.cle, connu = cartesDe(e).some((k) => k.carte.startsWith(x.cle + "-"));
  const souhaiter = async (ev) => {
    ev.currentTarget.disabled = true;
    try { await store.faireVoeu(voeu ? null : x.cle); fermerFeuille(); toast(voeu ? "Vœu retiré." : `Vœu fait : ${x.nom} sortira plus souvent.`); } catch (err) { fermerFeuille(); surErreur(err); }
  };
  const dessin = el("div", { className: "vue" });
  dessin.innerHTML = a ? c.carte(x, v, true, a.n) : c.manquante(x, v);
  ouvrirFeuille([dessin, el("h3", { className: "centre", textContent: x.nom + (v === "b" ? " ✦" : ""), tabIndex: -1, autofocus: true }), el("p", { className: "sous centre", textContent: c.RANGS[x.rang] + (v === "b" ? ", version brillante" : "") }),
    a ? [el("p", { className: "centre", textContent: x.fait }), el("p", { className: "sous centre", textContent: `${pl(a.n, "exemplaire")}${c.etoiles(a.n) < 3 ? `, encore ${c.manque(a.n)} pour ${c.etoiles(a.n) ? "une étoile de plus" : "la première étoile"}` : ", toutes les étoiles !"}` }), el("p", { className: "sous centre", textContent: `Photo : ${auteur.replace("*", "")}, ${flickr ? "Flickr, CC BY 2.0" : "Unsplash"}.` })]
      : !moi ? null : el("button", { type: "button", className: "bt", disabled: sous < prix, onclick: choisir }, "Choisir cette carte", el("small", { textContent: `${prix} croquettes, tu en as ${sous}` })),
    autre && (moi ? aussi : !a || !aussi) ? el("p", { className: "sous centre", textContent: moi ? `${autre.prenom} l'a${a ? " aussi" : ""}.` : a ? "Il manque à ton album." : `${autre.prenom} ne l'a pas encore.` }) : null,
    connu || !moi ? null : bouton(voeu ? "Retirer mon vœu" : "♥ Faire un vœu", souhaiter), connu || voeu || !moi ? null : el("p", { className: "sous centre", textContent: `Un seul vœu à la fois. Quand une carte ${c.RANGS[x.rang].toLowerCase()} sort, c'est lui une fois sur deux. S'il rate, il est sûr la fois d'après.` }),
    a || !moi ? null : el("p", { className: "sous centre", textContent: "Les cartes en double donnent des croquettes." }), bouton("Fermer", fermerFeuille)].flat());
}

// ---------- La route à deux ----------
const etapesFaites = (e) => Math.floor(e.taches.length / c.PAS);
export const etapePrete = (e) => etapesFaites(e) > (joueur(e).etapes || 0);
export function carteRoute(e) {
  const prise = joueur(e).etapes || 0, faites = etapesFaites(e), prete = faites > prise, reste = c.PAS - (e.taches.length % c.PAS), debut = Math.max(0, prise - 1);
  const rond = (k) => { const n = k + 1, holo = n % 5 === 0; return el("span", { className: "etape" + (n <= prise ? " prise" : n <= faites ? " prete" : "") + (holo ? " grande" : "") }, el("i", { style: c.image(c.IMAGES_ETAPES[k % c.ETAPES.length]) }), el("small", { textContent: holo ? "2 Holo" : c.ETAPES[k % c.ETAPES.length] })); };
  return el("section", { className: "carte route" }, el("div", { className: "tete-page" }, el("h2", { textContent: "Votre route" }), prete ? bouton("Prendre le cadeau", prendreEtape, { className: "bt" }) : el("small", { textContent: `Encore ${pl(reste, "tâche")}` })),
    el("div", { className: "chemin" }, ...[0, 1, 2, 3].map((k) => rond(debut + k))), jauge(prete ? 1 : (c.PAS - reste) / c.PAS));
}
async function prendreEtape(ev) {
  ev.currentTarget.disabled = true;
  try { const n = await store.prendreEtape(); await store.synchroniser(); aller("paquets"); gagne(); toast(`Étape ${n} : ${c.ETAPES[(n - 1) % c.ETAPES.length]} ! ${n % 5 ? "+1 paquet" : "+2 boosters Holo"}`); } catch (err) { surErreur(err); redessiner(); }
}

// ---------- Légendaire au choix ----------
function choisirLegendaire() {
  const e = store.etat(), a = new Map(cartesDe(e).map((x) => [x.carte, x.n]));
  const prendreLe = async (x) => {
    if (!await demander({ titre: `Prendre ${x.nom} ?`, texte: a.has(x.cle + "-a") ? "Tu l'as déjà : ce sera un double." : "Cette carte rejoint ton album.", oui: "Oui", non: "Non", danger: false })) return;
    try { await store.elire(x.cle); fermerFeuille(); toast(`${x.nom} rejoint l'album !`); } catch (err) { surErreur(err); }
  };
  ouvrirFeuille([el("h3", { textContent: "Choisis ton légendaire", tabIndex: -1, autofocus: true }), el("div", { className: "six" }, ...c.ANIMAUX_LISTE.filter((x) => x.rang === 4).sort((x, y) => a.has(x.cle + "-a") - a.has(y.cle + "-a")).map((x) => {
    const b = el("button", { type: "button", onclick: () => prendreLe(x), ariaLabel: x.nom, className: a.has(x.cle + "-a") ? "deja" : "" }); b.innerHTML = c.carte(x, "a", false, a.get(x.cle + "-a") || 1); return b; })), bouton("Plus tard", fermerFeuille)]);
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
export const bonusPrets = (e) => { const l = listeBonus(e); return [l.jour, ...l.semaine, ...l.badges].filter(pret).length + (piocheEtat(e) === "prete" ? 1 : 0) + (joueur(e).choix >= c.AU_CHOIX ? 1 : 0); };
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
  const nj = (joueur(e).jours || 0) - (l.jour.pris ? 1 : 0), ici = nj % 7, nc = joueur(e).choix || 0;
  const semaine7 = el("section", { className: "carte cadeaux" }, el("div", { className: "tete-page" }, el("h2", { textContent: "Cadeau du jour" }), el("button", { type: "button", className: "bt", disabled: !pret(l.jour), onclick: (ev) => prendre(l.jour, ev), textContent: l.jour.pris ? "Pris" : `+${c.CADEAUX[ici]} Holo` })),
    el("div", { className: "sept" }, ...c.CADEAUX.map((n, k) => el("span", { className: k < ici || (k === ici && l.jour.pris) ? "pris" : k === ici ? "ici" : "" }, String(n)))), el("small", { textContent: l.jour.pris ? "Reviens demain. Un jour manqué ne fait rien perdre." : "Sept cadeaux de suite, même si tu manques un jour." }));
  const elu = el("div", { className: "li" }, el("div", {}, el("span", { textContent: "Légendaire au choix" }), jauge(nc / c.AU_CHOIX), el("small", { textContent: `${Math.min(nc, c.AU_CHOIX)} paquets ouverts sur ${c.AU_CHOIX}` })), el("button", { type: "button", className: "bt", disabled: nc < c.AU_CHOIX, onclick: choisirLegendaire, textContent: "Choisir" }));
  return [semaine7, pioche, elu,
    el("h2", { className: "rang" }, el("span", { textContent: "Mes badges" }), el("span", { textContent: `${l.badges.filter((b) => b.pris).length} / ${l.badges.length}` })),
    el("p", { className: "sous", textContent: "Chaque badge donne un booster Holo." }), el("div", { className: "badges" }, ...l.badges.map(badge)),
    el("h2", { textContent: "Cette semaine, à deux" }), ...l.semaine.map((b) => ligne(b, b.nom, "+" + pl(b.gain, "paquet"))),
    bouton("Les chances de tirage", chances, { className: "lien" }), bouton("Les photographes", photographes, { className: "lien" })].filter(Boolean);
}
function chances() {
  const l = (nom, a, b) => el("p", { className: "chance" }, el("b", { textContent: nom }), el("span", { textContent: a }), el("span", { textContent: b }));
  ouvrirFeuille([el("h3", { textContent: "Chaque carte", tabIndex: -1, autofocus: true }), l("", "Paquet", "Holo"), ...[5, 4, 3, 2, 1].map((x) => l(c.RANGS[x], `${c.CHANCE[x]} %`, `${c.CHANCE_HOLO[x]} %`)), l("Brillante", `${c.BRILLANTES} %`, `${c.BRILLANTES_HOLO} %`),
    el("p", { textContent: `La dernière carte est au moins rare, ou épique dans un Holo. Un légendaire est sûr en ${c.SUR_LEGENDAIRE} paquets, un chat ou un chien en ${c.SUR_MYTHIQUE}.` }),
    el("p", { textContent: `Un paquet sur 100 est doré (2 sur 100 pour les Holo) : trois cartes légendaires ou mythiques.` }),
    el("p", { textContent: "Les paquets se gagnent avec le ménage, jamais avec de l'argent." }), bouton("Compris", fermerFeuille, { className: "principal" })]);
}
function photographes() {
  const noms = [...new Set(c.ANIMAUX_LISTE.flatMap((x) => [x.photo.a, x.photo.b]))], liste = (titre, l) => el("p", { className: "sous" }, el("b", { textContent: titre }), el("br"), l.map((n) => n.replace("*", "")).join(", "));
  ouvrirFeuille([el("h3", { textContent: "Les photographes", tabIndex: -1, autofocus: true }), liste("Unsplash", noms.filter((n) => !n.endsWith("*"))), liste("Flickr, licence CC BY 2.0, photos recadrées", noms.filter((n) => n.endsWith("*"))), bouton("Fermer", fermerFeuille)]);
}
