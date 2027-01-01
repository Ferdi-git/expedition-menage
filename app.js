// L'écran principal, la fiche d'une tâche, le profil et la connexion.
import * as store from "./store.js";
import * as r from "./regles.js";
import * as jeu from "./jeu.js";
import * as jouer from "./jouer.js";
import { maintenir } from "./gestes.js";
import { ouvrirListe } from "./taches.js";
import { lancement } from "./fetes.js";
import * as soir from "./soir.js";
import { icone } from "./icones.js";
import { $, el, bouton, toast, demander, ouvrirFeuille, fermerFeuille, confettis, calme, photoCarree, glisserChoix } from "./outils.js";
import { occupe as enScene } from "./decor.js";
import { vib } from "./fx.js";

let e = null;                   // l'état affiché (voir store.js) : { moi, email, membres, taches, cartes, joueurs, code, attente }
let onglet = "paquets";
// Ouverte par un raccourci de l'icône ou par un widget : « ?aller=tache ». Lu une seule fois.
let demande = new URLSearchParams(location.search).get("aller");
if (demande) history.replaceState(null, "", location.pathname + location.hash);
let periode = "tout", combien = 20;
const PERIODES = [["semaine", "Semaine"], ["mois", "Mois"], ["tout", "En tout"]];
const VIDES = { semaine: "Rien de noté cette semaine.", mois: "Rien de noté ce mois-ci.", tout: "Rien de noté pour l'instant." };
const uids = () => e.membres.map((m) => m.user_id);
const membre = (uid) => e.membres.find((m) => m.user_id === uid);
const prenom = (uid) => membre(uid)?.prenom || "L'autre";
const lautre = () => e.membres.find((m) => m.user_id !== e.moi);
const ms = (d) => Date.parse(d) || 0;
const avatar = (uid, classe) => jeu.avatar(membre(uid), classe);

function dateCourte(jour) {
  const d = r.versDate(jour), t = new Date(), n = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - d) / 864e5);
  if (n <= 0) return "aujourd'hui";
  if (n === 1) return "hier";
  if (n < 7) return d.toLocaleDateString("fr-FR", { weekday: "long" });
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", ...(d.getFullYear() !== t.getFullYear() ? { year: "numeric" } : {}) });
}

// ---------- « nouveau » : notée par l'autre depuis ma dernière visite ----------
let visite = null;              // moment de la tâche la plus récente vue à ma dernière visite
const cleVu = () => "em-vu-" + e.moi;
const estNouveau = (x) => x.auteur && x.auteur !== e.moi && ms(x.cree) > visite;
function noterVisite() {
  const derniere = Math.max(0, ...e.taches.filter((x) => !x.attente).map((x) => ms(x.cree)));
  if (visite === null) visite = Number(localStorage.getItem(cleVu()) ?? derniere);
  if (!document.hidden) localStorage.setItem(cleVu(), derniere);
}

// ---------- Les cinq écrans ----------
const ONGLETS = [["paquets", "Paquets"], ["menage", "Ménage"], ["album", "Album"], ["jouer", "Jouer"], ["bonus", "Bonus"]];
const hauteurs = {};             // où on en était dans chaque onglet
function aller(o) { hauteurs[onglet] = $("#ecran").scrollTop; onglet = o; combien = 20; afficher(true); $("#ecran").scrollTop = 0; retenir(); }
// Les onglets du bas : on retrouve l'écran où on l'avait laissé. Toucher l'onglet déjà ouvert remonte en haut.
function toucherOnglet(o) {
  const ecran = $("#ecran");
  if (o === onglet) return ecran.scrollTo({ top: 0, behavior: calme() ? "auto" : "smooth" });
  hauteurs[onglet] = ecran.scrollTop; onglet = o;
  afficher(true); ecran.scrollTop = hauteurs[o] || 0; retenir();
}
// Le bouton retour du téléphone ramène à Paquets, puis quitte l'app. Une seule étape dans l'historique, quel que soit l'onglet.
let enRetour = false;
function retenir() {
  if (enRetour) return;
  const la = !!history.state?.onglet;
  if (onglet !== "paquets" && !la) history.pushState({ onglet: true }, "");
  else if (onglet === "paquets" && la) { enRetour = true; history.back(); }
}
addEventListener("popstate", () => {
  if (enRetour) { enRetour = false; return retenir(); }
  if (!e || $("#app").hidden || onglet === "paquets") return;
  const fenetre = [...document.querySelectorAll("dialog[open]")].at(-1);
  if (fenetre || enScene()) { fenetre?.close(); return retenir(); }           // d'abord ce qui est par-dessus
  toucherOnglet("paquets");
});
$("#ecran").addEventListener("scroll", () => $("#app").classList.toggle("defile", $("#ecran").scrollTop > 4), { passive: true });
// Les cinq boutons restent les mêmes : seuls le choix et le nombre changent.
const BOUTONS = ONGLETS.map(([o, nom]) => el("button", { type: "button", onclick: () => toucherOnglet(o) }, el("span", { className: "ico" }, icone(o)), nom));
$("nav").append(...BOUTONS);
function marquerOnglets(nombres) {
  ONGLETS.forEach(([o, nom], i) => {
    const b = BOUTONS[i], n = nombres[o], avant = Number(b.dataset.n || 0);
    b.className = o === onglet ? "on" : ""; b.ariaCurrent = o === onglet ? "page" : null; b.ariaLabel = n ? `${nom}, ${n}` : nom;
    if (n === avant) return;
    b.dataset.n = n; b.querySelector("i")?.remove();
    if (!n) return;
    const rond = el("i", { textContent: n > 99 ? "99+" : n });
    b.append(rond);
    if (n > avant && !calme()) rond.animate([{ transform: "scale(.7)" }, { transform: "scale(1.15)", offset: 0.5 }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.23, 1, .32, 1)" });
  });
}
let signature = "";
function afficher(anime) {
  if (jeu.boosterFerme() && !anime) return;          // redessiné dès que les cartes sont vues
  noterVisite();
  const ecran = $("#ecran"), p = jeu.paquets(e), b = jeu.bonusPrets(e), pages = jeu.collectionsPretes(e), neuves = onglet === "menage" ? 0 : e.taches.filter(estNouveau).length;
  ecran.className = onglet;
  $("#titre").textContent = onglet === "paquets" ? (p ? `${p} paquet${r.s(p)} à ouvrir` : "Plus de paquet") : { menage: "Ménage", album: "Album", jouer: "Jouer", bonus: "Bonus" }[onglet];
  // Paquets : on ne refait l'écran que s'il change, pour ne pas couper une animation.
  const horsLigne = !navigator.onLine, sig = onglet === "paquets" ? `${jeu.signaturePaquets(e)} ${horsLigne && e.attente}` : "";
  if (!sig || sig !== signature || anime) glisserChoix(ecran, () => ecran.replaceChildren(...[
    e.attente && (horsLigne || !sig) ? el("p", { className: "attente", textContent: !horsLigne ? "Envoi en cours…" : `Hors ligne : ${e.attente} changement${r.s(e.attente)} partir${e.attente > 1 ? "ont" : "a"} au retour du réseau.` }) : null,
    ...{ paquets: () => jeu.ecranPaquets(e, () => ouvrirTache()), menage: ecranMenage, album: () => jeu.ecranAlbum(e), jouer: () => jouer.ecran(e), bonus: () => jeu.ecranBonus(e) }[onglet](),
  ].filter(Boolean)));
  signature = sig;
  $("#jeton").replaceChildren(...(onglet === "album" ? jeu.croquettes(e) : []));
  $("#btn-profil").replaceChildren(avatar(e.moi, "moyen"));
  marquerOnglets({ paquets: p, menage: neuves, album: pages, jouer: jouer.aRepondre(e), bonus: b });
}
jeu.brancher(() => afficher(), aller);

function ecranMenage() {
  const faites = r.historique(r.dansPeriode(e.taches, periode)), sc = r.scores(faites, uids()), total = faites.length, serie = r.serie(e.taches);
  const choix = el("div", { className: "periode", role: "group", ariaLabel: "Période", style: `--pos:${PERIODES.findIndex(([p]) => p === periode)}` },
    ...PERIODES.map(([p, nom]) => bouton(nom, () => { periode = p; combien = 20; afficher(); }, { className: p === periode ? "on" : "", ariaPressed: String(p === periode) })));
  return [bouton("J'ai fait une tâche", () => ouvrirTache(), { className: "principal gros" }), jouer.indice(e) ? el("p", { className: "indice", textContent: jouer.indice(e) }) : null, lautre() ? null : carteInvitation(), choix, carteScores(sc, total),
    ...(e.taches.length ? carteJours(serie) : []), ...carteTitres(),
    ...(total ? [el("h2", { textContent: "Qui fait quoi" }), carteQuiFaitQuoi(faites), el("h2", { textContent: "Historique" }), ...lignesHistorique(faites)]
      : [el("p", { className: "rien", textContent: VIDES[periode] })])];
}

function carteScores(sc, total) {
  return el("section", { className: "carte bilan" },
    el("div", { className: "scores" + (sc.length < 2 ? " seul" : "") }, ...sc.map((x) => {
      const m = membre(x.uid);
      return el("div", { className: "score" + (x.tete ? " tete" : "") }, el("span", { className: "portrait" }, avatar(x.uid, "grand"), x.tete && el("span", { className: "couronne", role: "img", ariaLabel: "En tête" }, icone("couronne"))),
        el("b", { className: "nombre", textContent: x.n }), el("b", { className: "prenom", textContent: m.prenom }));
    })),
    total && sc.length > 1 ? el("div", { className: "partage" }, ...sc.filter((x) => x.n).map((x) => el("i", { style: `flex:${x.n};background:${jeu.couleur(membre(x.uid))}`, textContent: x.pct < 12 ? "" : `${x.pct} %` }))) : "",
    el("p", { className: "verdict", textContent: r.verdict(sc, e.moi, prenom) }));
}

// L'emoji d'une tâche, dans la couleur de qui l'a faite.
const pastille = (x) => el("i", { className: "pastille", style: `--c:${jeu.couleur(membre(x.qui))}`, ariaHidden: "true", textContent: r.emojiDe(x.tache) });
// Les sept derniers jours, le plus récent à droite. Quatre pastilles par jour, puis « +2 ».
function carteJours(serie) {
  const t = new Date(), jours = Array.from({ length: 7 }, (_, i) => new Date(t.getFullYear(), t.getMonth(), t.getDate() - 6 + i));
  const colonnes = jours.map((d, i) => {
    const l = r.historique(e.taches.filter((x) => x.jour === r.iso(d))).reverse(), trop = l.length > 4 ? l.length - 3 : 0, nom = i === 6 ? "auj." : d.toLocaleDateString("fr-FR", { weekday: "short" });
    return el("div", { className: "colonne" + (i === 6 ? " auj" : ""), role: "img", ariaLabel: `${i === 6 ? "Aujourd'hui" : d.toLocaleDateString("fr-FR", { weekday: "long" })} : ${l.map((x) => `${x.tache}, ${prenom(x.qui)}`).join(" ; ") || "rien"}` },
      trop ? el("small", { textContent: `+${trop}` }) : "", l.length ? l.slice(0, trop ? 3 : 4).map(pastille) : el("i", { className: "vide" }), el("b", { textContent: nom }));
  });
  return [el("div", { className: "entete" }, el("h2", { textContent: "Vos 7 derniers jours" }), serie > 1 ? el("b", { textContent: `${serie} jours d'affilée` }) : ""), el("section", { className: "carte jours" }, ...colonnes)];
}

function carteTitres() {
  const d = new Date(), avant = new Date(d.getFullYear(), d.getMonth() - 1, 1), nomMois = (x) => x.toLocaleDateString("fr-FR", { month: "long" });
  const titres = r.titresDu(r.iso(d).slice(0, 7), e.taches, uids(), e.liste), gagnes = titres.filter((t) => t.premiers.length).sort((a, b) => !!b.porteur - !!a.porteur || b.n - a.n);
  const libres = titres.filter((t) => !t.premiers.length), passes = r.titresDu(r.iso(avant).slice(0, 7), e.taches, uids(), e.liste).filter((t) => t.porteur), moi = membre(e.moi);
  return [el("div", { className: "entete" }, el("h2", { textContent: `Titres ${/^[ao]/.test(nomMois(d)) ? "d'" : "de "}${nomMois(d)}` }), bouton(moi.titre ? `Je suis ${moi.titre} ›` : "Roi, Reine ou As ? ›", choisirMot, { className: "lien" })),
    el("section", { className: "carte titres" },
      gagnes.length ? el("div", { className: "medailles" }, ...gagnes.map((t) => el("div", { className: "medaille" + (t.porteur ? "" : " egalite") }, el("span", { className: "emoji", textContent: r.emojiDe(t.tache), ariaHidden: "true" }),
        el("b", { textContent: `${t.porteur ? r.mot(membre(t.porteur)) : "Titre"} ${t.suite}` }), el("small", {}, ...t.premiers.map((u) => avatar(u)), t.porteur ? `${t.n} fois` : "égalité")))) : "",
      libres.length ? el("div", { className: "a-prendre" }, el("b", { textContent: "Encore à prendre" }), ...libres.map((t) => el("i", { className: "pastille libre", role: "img", ariaLabel: r.decouper(t.tache)[1], title: r.decouper(t.tache)[1], textContent: r.emojiDe(t.tache) }))) : "",
      el("p", { className: "sous", textContent: `Fais une tâche plus souvent que l'autre ce mois-ci, au moins ${r.MINIMUM} fois, et son titre est à toi. Tout repart à zéro le 1er.` }),
      passes.length ? el("div", { className: "passes" }, el("small", { textContent: `En ${nomMois(avant)}` }), ...passes.map((t) => el("span", { role: "img", ariaLabel: `${r.mot(membre(t.porteur))} ${t.suite} : ${prenom(t.porteur)}` }, r.emojiDe(t.tache), avatar(t.porteur)))) : "")];
}
function choisirMot() {
  const moi = membre(e.moi);
  ouvrirFeuille([el("h3", { textContent: "Quand je gagne, je suis…", tabIndex: -1, autofocus: true }), choixMot(moi.titre, (m) => { store.modifierMoi({ titre: m }); fermerFeuille(); }),
    el("p", { className: "sous", textContent: "Par exemple « Reine de la lessive » ou « As du balai »." }), bouton("Annuler", fermerFeuille)]);
}
const choixMot = (actuel, choisir) => el("div", { className: "puces trois" }, ...r.MOTS.map((m) => bouton(m, () => choisir(m), { className: m === actuel ? "on" : "", ariaPressed: String(m === actuel) })));

// Chacun de son côté, comme les scores : son nombre, et sa part de la barre.
const carteQuiFaitQuoi = (faites) => el("section", { className: "carte qui" + (uids().length < 2 ? " seul" : "") }, ...r.quiFaitQuoi(faites, uids()).map((l) => el("div", { className: "ligne-tache" },
  el("div", {}, el("span", { textContent: l.tache }), el("div", { className: "partage fine" }, ...l.fois.filter((x) => x.n).map((x) => el("i", { style: `flex:${x.n};background:${jeu.couleur(membre(x.uid))}` })))),
  ...l.fois.map((x) => el("span", { className: "fois" + (x.n ? "" : " zero"), role: "img", ariaLabel: `${prenom(x.uid)} : ${x.n} fois`, style: `--c:${jeu.couleur(membre(x.uid))}`, textContent: x.n })))));

function lignesHistorique(faites) {
  const jours = new Map();        // rangées par jour
  for (const x of faites.slice(0, combien)) {
    const nouveau = estNouveau(x);
    const l = el("div", { className: "ligne" + (nouveau ? " nouvelle" : "") },
      el("button", { type: "button", className: "ouvrir", onclick: () => ouvrirTache(x) }, pastille(x), el("span", {}, el("b", { textContent: r.decouper(x.tache)[1] }), el("small", {}, prenom(x.qui), nouveau && el("span", { className: "nouveau", textContent: "nouveau" })))));
    // Le cœur : un bouton sur les tâches de l'autre, un simple signe sur les miennes quand j'ai été remercié.
    if (x.qui !== e.moi) l.append(bouton(x.merci ? "♥" : "♡", (ev) => direMerci(x, ev.currentTarget), { className: "merci" + (x.merci ? " on" : ""), ariaPressed: String(!!x.merci), ariaLabel: `Dire merci à ${prenom(x.qui)} pour ${x.tache}` }));
    else if (x.merci) l.append(el("span", { className: "merci-recu", textContent: "merci ♥" }));
    if (!jours.has(x.jour)) jours.set(x.jour, []);
    jours.get(x.jour).push(l);
  }
  const lignes = [el("div", { className: "carte historique" }, ...[...jours].map(([jour, l]) => el("section", { className: "jour" }, el("h3", { textContent: r.majuscule(dateCourte(jour)) }), ...l)))];
  if (faites.length > combien) lignes.push(bouton("Voir plus", () => { combien += 50; afficher(); }));
  return lignes;
}

// ---------- Les mercis ----------
function direMerci(x, b) {
  if (x.merci) return store.modifierTache(x.id, { merci: null });
  confettis(b); vib(12);
  toast(`Merci envoyé à ${prenom(x.qui)} ♥`);
  store.modifierTache(x.id, { merci: new Date().toISOString() });
  if (navigator.onLine && jeu.piocheEtat(store.etat()) === "prete") jeu.lancerPioche();
}
// Les mercis reçus depuis la dernière fois. « Déjà fêté » est rangé dans la base : une seule fois, même avec deux téléphones.
function feterMercis() {
  const moi = membre(e.moi), recus = document.hidden ? [] : e.taches.filter((x) => x.qui === e.moi && ms(x.merci) > ms(moi.merci_vu));
  if (!recus.length) return;
  const dernier = recus.reduce((a, x) => (ms(x.merci) > ms(a) ? x.merci : a), recus[0].merci);
  toast(`${lautre()?.prenom || "L'autre"} te dit merci pour ${recus.length > 1 ? `${recus.length} tâches` : `« ${recus[0].tache} »`} ♥`);
  confettis($("header"), 40);
  store.modifierMoi({ merci_vu: dernier });
}

// ---------- Noter ou corriger une tâche ----------
function ouvrirTache(faite) {
  let tache = faite?.tache || "", qui = faite?.qui || e.moi;
  const proposees = r.propositions(e.liste), aujourdhui = r.iso(new Date());
  const autre = el("input", { placeholder: "Autre tâche (ex. 🪟 Vitres)", maxLength: 40, autocomplete: "off", enterKeyHint: "done", ariaLabel: "Autre tâche" });
  const puces = el("div", { className: "choix tuiles" }), detail = el("p", { className: "sous detail" }), quiEst = el("div", { className: "puces deux" }), quand = el("div", { className: "puces trois" });
  const dessiner = () => {
    detail.textContent = r.detail(tache);
    puces.replaceChildren(...proposees.map((t) => { const on = !!tache && r.cle(t) === r.cle(tache); const [dessus, nom] = r.decouper(t); return el("button", { type: "button", className: on ? "on" : "", ariaPressed: String(on), onclick: () => { tache = on ? "" : t; autre.value = ""; dessiner(); } }, el("span", { className: "emoji", ariaHidden: "true", textContent: dessus }), nom); }));
    quiEst.replaceChildren(...[e.moi, ...uids().filter((u) => u !== e.moi)].map((u) => bouton(u === e.moi ? "Moi" : prenom(u), () => { qui = u; dessiner(); }, { className: qui === u ? "on" : "", ariaPressed: String(qui === u) })));
  };
  // Une tâche tapée qui existe déjà reprend le nom de la liste, pour être comptée avec les autres.
  autre.oninput = () => { const t = autre.value.trim(); tache = t && (proposees.find((p) => r.cle(p) === r.cle(t)) || r.majuscule(t)); dessiner(); };
  autre.onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); autre.blur(); } };
  dessiner();
  // Presque toujours aujourd'hui ou hier : un seul toucher. Sinon, la date.
  const hier = new Date(), date = el("input", { type: "date", value: faite?.jour || aujourdhui, max: aujourdhui, required: true, ariaLabel: "Un autre jour" });
  hier.setDate(hier.getDate() - 1);
  const jours = [["Aujourd'hui", aujourdhui], ["Hier", r.iso(hier)]].map(([nom, j]) => [j, bouton(nom, () => { date.value = j; marquer(); })]);
  const marquer = () => { for (const [j, b] of jours) { const on = date.value === j; b.className = on ? "on" : ""; b.ariaPressed = String(on); } date.className = jours.some(([j]) => j === date.value) ? "" : "on"; };
  date.oninput = marquer;
  quand.append(...jours.map(([, b]) => b), date);
  marquer();
  ouvrirFeuille([el("div", { className: "tete-feuille" }, el("h3", { textContent: faite ? "Tâche faite" : "On vient de faire…", tabIndex: -1, autofocus: true }), faite ? "" : el("button", { type: "button", className: "modifier", onclick: () => ouvrirListe(() => ouvrirTache()) }, icone("crayon"), "Modifier")), puces, detail, autre,
    uids().length > 1 && el("div", { className: "groupe" }, "Par qui", quiEst), el("div", { className: "groupe" }, "Quand", quand),
    el("div", { className: "actions colle" }, bouton("Annuler", fermerFeuille), faite ? el("button", { className: "principal", textContent: "Enregistrer" }) : maintenir("C'est fait !", () => { if (!tache) toast("Choisis une tâche."); return !!tache; })),
    faite && bouton("Supprimer", async () => {
      if (!await demander({ titre: "Supprimer cette tâche ?", texte: "Elle ne comptera plus, chez l'autre non plus.", oui: "Supprimer", non: "Garder" })) return;
      store.supprimerTache(faite.id); fermerFeuille();
    }, { className: "supprimer" })], () => {
    if (!tache) return toast("Choisis une tâche.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.value)) return toast("Choisis un jour.");
    if (date.value > r.iso(new Date())) return toast("Ce jour n'est pas encore arrivé.");
    const v = { tache, qui, jour: date.value };
    fermerFeuille();
    if (faite) {
      const changes = Object.fromEntries(Object.entries(v).filter(([k, x]) => x !== faite[k]));
      if (Object.keys(changes).length) { store.modifierTache(faite.id, changes); toast("C'est corrigé."); }
      return;
    }
    const mois = r.iso(new Date()).slice(0, 7), t1 = r.titresDu(mois, e.taches, uids(), e.liste), pourMoi = qui === e.moi;
    store.creerTache(v);
    const gagne = r.titresDu(mois, store.etat().taches, uids(), store.etat().liste).find((t) => t.porteur === qui && t1.find((x) => x.tache === t.tache)?.porteur !== qui);
    if (gagne) toast(`${pourMoi ? "Te voilà" : prenom(qui) + " devient"} ${r.mot(membre(qui))} ${gagne.suite} !`);
    toast(pourMoi ? "Merci ! Tu gagnes un booster Holo." : `Noté. ${prenom(qui)} gagne un booster Holo.`);
    if (pourMoi) { aller("paquets"); jeu.paquetGagne(); }
  });
}

// ---------- Profil ----------
// La couleur change tout de suite, sur ce téléphone seulement.
function choixTheme() {
  const { liste, actuel, choisir } = window.themes, ronds = liste.map((t) => el("button", { type: "button", onclick: () => { choisir(t.cle); marquer(); } }, el("i", { style: `background:${t.fond}` }), t.nom));
  const marquer = () => ronds.forEach((b, i) => { const on = liste[i].cle === actuel(); b.className = on ? "on" : ""; b.setAttribute("aria-pressed", on); });
  marquer();
  return el("div", { className: "groupe" }, "Couleur de l'app", el("div", { className: "themes", role: "group", ariaLabel: "Couleur de l'app" }, ...ronds));
}
function ouvrirProfil() {
  const moi = membre(e.moi);
  let photo = moi.photo, mot = moi.titre;
  const nom = el("input", { value: moi.prenom, maxLength: 30, autocomplete: "given-name", required: true });
  const fichier = el("input", { type: "file", accept: "image/*", hidden: true }), tete = el("div", { className: "tete-profil" }), mots = el("div");
  const dessiner = () => {
    tete.replaceChildren(jeu.avatar({ ...moi, photo }, "geant"), el("div", { className: "photo" }, bouton(photo ? "📷 Changer la photo" : "📷 Ajouter une photo", () => fichier.click()), photo && bouton("Retirer", () => { photo = null; dessiner(); })));
    mots.replaceChildren(choixMot(mot, (m) => { mot = m; dessiner(); }));
  };
  fichier.onchange = async () => {
    const f = fichier.files?.[0];
    fichier.value = "";
    if (!f) return;
    try { photo = await photoCarree(f); dessiner(); } catch { toast("Impossible de lire cette photo. Essaie avec une autre."); }
  };
  dessiner();
  ouvrirFeuille([el("h3", { textContent: "Mon profil", tabIndex: -1, autofocus: true }), tete, fichier, el("label", {}, "Mon prénom", nom), el("div", { className: "groupe" }, "Quand je gagne un titre, je suis…", mots), choixTheme(), bouton("Changer nos tâches", () => ouvrirListe()), soir.reglage(e.moi),
    installee() ? null : bouton("📲 Installer l'app sur ce téléphone", installer),
    el("p", { className: "sous centre", textContent: e.email || "" }),
    bouton("Se déconnecter", async () => {
      const texte = e.attente ? "Des changements ne sont pas encore partis. Ils attendront que tu te reconnectes sur ce téléphone." : "Il faudra remettre ton e-mail et ton mot de passe.";
      if (await demander({ titre: "Se déconnecter ?", texte, oui: "Déconnexion" })) { fermerFeuille(); store.deconnecter(); }
    }, { className: "supprimer" }), el("div", { className: "actions colle" }, bouton("Annuler", fermerFeuille), el("button", { className: "principal", textContent: "Enregistrer" }))], () => {
    const c = {}, n = nom.value.trim();
    if (!n) return toast("Il faut un prénom.");
    if (n !== moi.prenom) c.prenom = n;
    if (photo !== moi.photo) c.photo = photo;
    if (mot !== moi.titre) c.titre = mot;
    if (Object.keys(c).length) store.modifierMoi(c);
    fermerFeuille();
  });
}

// ---------- Installer sur l'écran d'accueil ----------
const installee = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let invitation = null;          // la fenêtre d'installation fournie par Chrome
addEventListener("beforeinstallprompt", (ev) => { ev.preventDefault(); invitation = ev; });
addEventListener("appinstalled", () => { invitation = null; });
async function installer() {
  if (invitation) { const i = invitation; invitation = null; i.prompt(); return; }
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const etapes = ios ? ["Ouvre cette page dans Safari.", "Touche le bouton Partager (le carré avec une flèche).", "Choisis « Sur l'écran d'accueil », puis « Ajouter »."]
    : ["Ouvre cette page dans Chrome.", "Touche les trois points en haut à droite.", "Choisis « Ajouter à l'écran d'accueil », puis « Installer »."];
  ouvrirFeuille([el("h3", { textContent: "Installer l'app", tabIndex: -1, autofocus: true }), el("ol", {}, ...etapes.map((t) => el("li", { textContent: t }))), bouton("J'ai compris", fermerFeuille, { className: "principal" })]);
}

// ---------- Inviter, rejoindre ----------
const codeRecu = new URLSearchParams(location.search).get("code") || sessionStorage.getItem("em-code") || "";
if (codeRecu) { sessionStorage.setItem("em-code", codeRecu); history.replaceState(null, "", location.pathname); }
const joli = (c) => c.slice(0, 4) + "-" + c.slice(4);
function carteInvitation() {
  if (!e.code) return el("section", { className: "carte invitation" }, el("p", { textContent: "Tu es seul(e) pour l'instant." }));
  const partager = async () => {
    const lien = `${location.origin}${location.pathname}?code=${e.code}`, text = `Rejoins-moi sur Expédition Ménage ! Notre code : ${joli(e.code)}`;
    try { if (navigator.share) await navigator.share({ text, url: lien }); else { await navigator.clipboard.writeText(`${text}\n${lien}`); toast("Invitation copiée !"); } } catch { /* partage annulé */ }
  };
  return el("section", { className: "carte invitation" }, el("h2", { textContent: "Invite ta moitié" }), el("p", { className: "sous", textContent: "Envoie-lui ce code : vous partagerez les mêmes tâches." }),
    el("b", { className: "code", textContent: joli(e.code) }), bouton("Envoyer l'invitation", partager, { className: "principal" }), bouton("J'ai reçu un code ›", ouvrirCode, { className: "lien" }));
}
const champCode = () => el("input", { placeholder: "ABCD-EFGH", value: codeRecu, maxLength: 12, autocapitalize: "characters", autocomplete: "off", spellcheck: false, className: "saisie-code", ariaLabel: "Code d'invitation" });
const erreurCode = (err) => toast({ reseau: "Pas de réseau : réessaie dans un instant.", "code-inconnu": "Ce code n'existe pas, ou il a déjà servi." }[err.code] || r.majuscule(err.code) + ".");
function ouvrirCode() {
  const code = champCode();
  ouvrirFeuille([el("h3", { textContent: "J'ai reçu un code", tabIndex: -1, autofocus: true }), code, el("div", { className: "actions" }, bouton("Annuler", fermerFeuille), el("button", { className: "principal", textContent: "Rejoindre" }))], async () => {
    try { await store.rejoindre(code.value, membre(e.moi).prenom); sessionStorage.removeItem("em-code"); fermerFeuille(); toast("Vous voilà deux ♥"); } catch (err) { erreurCode(err); }
  });
}

// ---------- Avant l'écran principal : connexion, puis couple ----------
let etape = "";
function accueil(nom, ...contenu) {
  montrer("accueil");
  if (etape === nom) return;    // déjà affiché : on n'efface pas ce qui est en train d'être tapé
  etape = nom;
  $("#accueil").replaceChildren(el("img", { className: "logo", src: "icon-192.png", alt: "" }), ...contenu.flat());
}
function occupe(form, faire) {
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const b = [...form.querySelectorAll("button")];
    b.forEach((x) => (x.disabled = true));
    try { await faire(form.elements, ev.submitter); } catch (err) { form.surErreur(err); } finally { b.forEach((x) => (x.disabled = false)); }
  };
  return form;
}
const ERREURS = { reseau: "Pas de réseau : réessaie dans un instant.", invalid_credentials: "E-mail ou mot de passe incorrect.", user_already_exists: "Un compte existe déjà avec cet e-mail : connecte-toi.",
  email_not_confirmed: "Touche d'abord le lien reçu par e-mail.", weak_password: "Choisis un mot de passe plus long (8 signes au moins).", email_address_invalid: "Cet e-mail n'a pas l'air juste.", email_address_not_authorized: "Les nouveaux comptes ne sont pas encore ouverts.", over_email_send_rate_limit: "Trop d'essais : attends une heure, puis recommence.", over_request_rate_limit: "Trop d'essais : attends quelques minutes." };
function ecranConnexion(nouveau = false) {
  const f = el("form", {}, el("label", {}, "E-mail", el("input", { name: "email", type: "email", autocomplete: "username", required: true })),
    el("label", {}, "Mot de passe", el("input", { name: "mdp", type: "password", autocomplete: nouveau ? "new-password" : "current-password", minLength: nouveau ? 8 : 1, required: true })),
    el("button", { className: "principal", textContent: nouveau ? "Créer mon compte" : "Se connecter" }));
  f.surErreur = (err) => toast(ERREURS[err.code] || "Impossible : " + err.code);
  occupe(f, async ({ email, mdp }) => {
    if (!nouveau) return store.connecter(email.value, mdp.value);
    if (!await store.inscrire(email.value, mdp.value)) { ecranConnexion(false); toast("Touche le lien reçu par e-mail, puis connecte-toi ici."); }
  });
  accueil(nouveau ? "inscription" : "connexion", el("h1", { textContent: "Expédition Ménage" }), el("p", { className: "sous centre", textContent: "Le ménage à deux, l'aventure en plus ♥" }), nouveau ? "" : el("p", { className: "astuce", textContent: "Tu as déjà Nous Deux ? Utilise le même e-mail et le même mot de passe." }), f,
    bouton(nouveau ? "J'ai déjà un compte" : "Créer un compte", () => ecranConnexion(!nouveau), { className: "lien" }), installee() ? "" : bouton("📲 Installer l'app sur ton téléphone", installer, { className: "lien" }));
}
function ecranCouple() {
  const code = champCode();
  const f = el("form", {}, el("label", {}, "Ton prénom", el("input", { name: "prenom", maxLength: 30, autocomplete: "given-name", required: true })),
    el("button", { className: "principal", value: "creer", textContent: "Commencer et inviter ma moitié" }), el("p", { className: "ou", textContent: "ou, si tu as reçu un code" }), code, el("button", { value: "code", textContent: "Rejoindre avec ce code" }));
  if (codeRecu) { f.querySelector("[value=code]").className = "principal"; f.querySelector("[value=creer]").className = ""; }
  f.surErreur = erreurCode;
  occupe(f, async ({ prenom: p }, b) => {
    if (b?.value !== "code" && !(codeRecu && !b)) return store.creerCouple(p.value.trim() || "Moi");
    if (!code.value.trim()) return toast("Tape le code reçu.");
    await store.rejoindre(code.value, p.value.trim());
    sessionStorage.removeItem("em-code");
  });
  accueil("couple", el("h1", { textContent: "Bienvenue !" }), f, bouton("Se déconnecter", store.deconnecter, { className: "supprimer" }));
}

// ---------- Démarrage ----------
function montrer(id) { for (const x of ["chargement", "accueil", "app"]) $("#" + x).hidden = x !== id; if (id !== "accueil") etape = ""; }
let dernierMoi = null;
store.demarrer({
  surEtat(u, etat) {
    e = etat;
    if (u?.uid !== dernierMoi) { dernierMoi = u?.uid; visite = null; onglet = "paquets"; for (const o in hauteurs) delete hauteurs[o]; for (const d of document.querySelectorAll("dialog[open]")) d.close(); }
    if (!u) return ecranConnexion();
    if (!e) return montrer("chargement");
    if (!membre(e.moi)) return ecranCouple();
    const premier = $("#app").hidden;
    const but = demande;
    demande = null;
    if (["menage", "album", "bonus"].includes(but)) onglet = but;
    montrer("app");
    afficher(premier);
    if (premier) retenir();
    if (but === "tache") ouvrirTache();         // on vient pour ça : pas d'animation avant
    else if (premier) lancement(r.iso(new Date())).finally(() => jouer.annoncer(e));
    feterMercis();
    jeu.annoncerTrouvailles(e);
    jeu.annoncerChance(e);
    jouer.annoncer(e);
  },
  surRefus: () => toast("Un changement n'a pas pu être enregistré."),
});
$("#btn-profil").onclick = ouvrirProfil;
document.addEventListener("visibilitychange", () => {
  if (!e || !membre(e.moi) || document.hidden) return;
  visite = null;                // une nouvelle visite commence
  afficher(); feterMercis();    // le jour a pu changer aussi
});
addEventListener("offline", () => e && membre(e.moi) && afficher());

if ("serviceWorker" in navigator) {
  // Quand une nouvelle version de l'app arrive, on recharge une fois pour l'afficher tout de suite.
  const avait = !!navigator.serviceWorker.controller;
  let recharge = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (avait && !recharge) { recharge = true; location.reload(); } });
  navigator.serviceWorker.register("sw.js").then((x) => x.update()).catch(() => {});
}
