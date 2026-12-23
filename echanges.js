// Échanger des cartes à deux : on compose, on propose, l'autre accepte ou non. La base fait passer les cartes, pas le téléphone.
import * as store from "./store.js";
import * as c from "./cartes.js";
import { CALME, FX, SON, vib } from "./fx.js";
import { COUL } from "./ouvre.js";
import { cartesDe, avatar } from "./jeu.js";
import { el, bouton, toast, taire, ouvrirFeuille, fermerFeuille } from "./outils.js";

const app = document.getElementById("app"), MAX = 3;
const lAutre = (e) => e.membres.find((m) => m.user_id !== e.moi);
const lire = (id) => ({ id, ...c.lireCarte(id) });
const nom = (id) => { const { x, v } = lire(id); return c.nomCarte(x, v) + (v === "b" ? " ✦" : ""); };
const dessin = (id, n = 1) => { const { x, v } = lire(id), t = document.createElement("template"); t.innerHTML = c.carte(x, v, false, n); return t.content.firstElementChild; };
const nombre = (e, qui, id) => cartesDe(e, qui).find((k) => k.carte === id)?.n || 0;
const surErreur = (err) => toast({ reseau: "Il faut du réseau pour ça. Réessaie dans un instant.", absente: "Une de ces cartes n'est plus dans l'album." }[err.code] || "Ça n'a pas marché. Réessaie.");

export const enCours = (e) => (lAutre(e) && e.echanges?.find((k) => k.etat === "propose")) || null;
export const aRepondre = (e) => { const k = enCours(e); return k && k.de !== e.moi ? 1 : 0; };

// ---------- Composer ----------
let donne = [], veut = [];
// En haut de l'album : l'échange en attente, ou le bouton pour en proposer un.
export function bandeau(e) {
  const autre = lAutre(e), k = enCours(e);
  if (!autre) return null;
  if (!k) return el("button", { type: "button", className: "bt cl", onclick: () => composer([], []), textContent: `Échanger avec ${autre.prenom}` });
  const recu = k.de !== e.moi;
  return el("div", { className: "li echange" + (recu ? " recu" : "") }, avatar(recu ? autre : e.membres.find((m) => m.user_id === e.moi)), el("div", { textContent: recu ? `${autre.prenom} te propose un échange` : `En attente de ${autre.prenom}` }), el("button", { type: "button", className: "bt", onclick: () => voir(k.id), textContent: "Voir" }));
}
// Depuis la fiche d'une carte. Un échange déjà en route passe d'abord.
export function commencer(d, v) {
  const k = enCours(store.etat());
  if (k) { voir(k.id); toast("Il y a déjà un échange en cours."); } else composer(d, v);
}
const rangee = (titre, cartes, suite) => el("div", { className: "troc" }, el("b", { textContent: titre }), el("div", { className: "gr" }, ...cartes, suite || ""));
const seules = (e, ids) => { const l = ids.filter((id) => nombre(e, e.moi, id) === 1); return l.length ? el("p", { className: "sous centre", textContent: `${l.map(nom).join(", ")} : ${l.length > 1 ? "tes seuls exemplaires, ils quitteront" : "ton seul exemplaire, il quittera"} ton album.` }) : null; };
function composer(d = donne, v = veut) {
  donne = d; veut = v;
  const e = store.etat(), autre = lAutre(e);
  const cote = (liste, change, quoi, verbe) => rangee(quoi, liste.map((id) => el("button", { type: "button", ariaLabel: `Retirer ${nom(id)}`, onclick: () => { change(liste.filter((k) => k !== id)); composer(); } }, dessin(id), el("i", { className: "oter", textContent: "×", ariaHidden: "true" }))),
    liste.length < MAX ? el("button", { type: "button", className: "ajout", ariaLabel: verbe, onclick: () => choisir(liste, change, verbe) }, el("b", { textContent: "+" })) : null);
  const proposer = async (ev) => {
    const b = ev.currentTarget;
    b.disabled = true;
    try { await store.proposerEchange(donne, veut); donne = []; veut = []; fermerFeuille(); toast(`Proposé à ${autre.prenom} !`); } catch (err) { b.disabled = false; surErreur(err); }
  };
  ouvrirFeuille([el("h3", { className: "centre", textContent: `Échange avec ${autre.prenom}`, tabIndex: -1, autofocus: true }),
    cote(donne, (l) => { donne = l; }, "Tu donnes", "Ajouter une carte à donner"), cote(veut, (l) => { veut = l; }, "Tu reçois", "Ajouter une carte à recevoir"), seules(e, donne),
    el("button", { type: "button", className: "bt", disabled: !donne.length || !veut.length, onclick: proposer, textContent: "Proposer l'échange" }), bouton("Fermer", fermerFeuille)]);
}
function choisir(liste, change, titre, tout = false) {
  const e = store.etat(), autre = lAutre(e), mien = liste === donne, qui = mien ? e.moi : autre.user_id;
  const a = cartesDe(e, qui).filter((k) => !liste.includes(k.carte) && c.lireCarte(k.carte).x).map((k) => ({ ...k, ...lire(k.carte) })).sort((p, q) => c.niveau(q.x, q.v) - c.niveau(p.x, p.v) || p.x.nom.localeCompare(q.x.nom));
  const tri = a.filter((k) => (mien ? k.n > 1 : !nombre(e, e.moi, k.carte))), l = tout ? a : tri;
  const vues = [[false, mien ? "En double" : "Qui me manquent"], [true, "Toutes"]];
  ouvrirFeuille([el("h3", { className: "centre", textContent: mien ? "Tu donnes quoi ?" : `Tu veux quoi de ${autre.prenom} ?`, tabIndex: -1, autofocus: true }),
    el("div", { className: "periode deux", role: "group", ariaLabel: "Trier", style: `--pos:${+tout}` }, ...vues.map(([k, texte]) => bouton(texte, () => choisir(liste, change, titre, k), { className: k === tout ? "on" : "", ariaPressed: String(k === tout) }))),
    l.length ? el("div", { className: "gr" }, ...l.map((k) => el("button", { type: "button", ariaLabel: nom(k.carte), onclick: () => { change([...liste, k.carte]); composer(); } }, dessin(k.carte, k.n), k.n > 1 ? el("i", { className: "combien", textContent: `×${k.n}` }) : "")))
      : el("p", { className: "sous centre", textContent: tout ? "Aucune carte ici." : mien ? "Pas encore de double. Regarde dans « Toutes »." : `Tu as déjà tout ce que ${autre.prenom} possède.` }),
    bouton("Retour", () => composer())]);
}

// ---------- Répondre ----------
function voir(id) {
  const e = store.etat(), k = e.echanges.find((x) => x.id === id), autre = lAutre(e);
  if (!k || k.etat !== "propose") return;
  const recu = k.de !== e.moi, jeDonne = recu ? k.veut : k.donne, jeRecois = recu ? k.donne : k.veut;
  const repondre = (oui) => async (ev) => {
    const f = ev.currentTarget.closest("form"), boutons = [...f.querySelectorAll("button")], neuves = jeRecois.filter((x) => !nombre(store.etat(), e.moi, x));
    boutons.forEach((b) => (b.disabled = true));
    try {
      const r = await store.repondreEchange(id, oui);
      fermerFeuille();
      if (r === "accepte" && oui) { vu(new Date().toISOString()); await scene(e, jeDonne, jeRecois, neuves); }
      else if (r === "perime") toast("Une de ces cartes n'est plus là. Échange annulé.");
      else toast(recu ? "C'est noté, les cartes ne bougent pas." : "Échange annulé.");
    } catch (err) { boutons.forEach((b) => (b.disabled = false)); surErreur(err); }
  };
  const montrer = (ids) => ids.map((x) => el("div", {}, dessin(x), recu && ids === jeRecois && !nombre(e, e.moi, x) ? el("i", { className: "combien", textContent: "Nouvelle" }) : ""));
  ouvrirFeuille([el("h3", { className: "centre", textContent: recu ? `${autre.prenom} te propose` : `Proposé à ${autre.prenom}`, tabIndex: -1, autofocus: true }),
    rangee("Tu reçois", montrer(jeRecois)), rangee("Tu donnes", montrer(jeDonne)), seules(e, jeDonne),
    ...(recu ? [el("button", { type: "button", className: "bt", onclick: repondre(true), textContent: "Accepter l'échange" }), bouton("Proposer autre chose", () => composer([...jeDonne], [...jeRecois])), bouton("Non merci", repondre(false))]
      : [bouton("Annuler l'échange", repondre(false)), bouton("Fermer", fermerFeuille)])]);
}

// ---------- Ce que l'autre a fait depuis la dernière fois ----------
const cleVu = () => "em-echanges-" + store.etat().moi;
const vu = (quand) => c.garder(cleVu(), String(Math.max(Date.parse(quand), Number(localStorage.getItem(cleVu())) || 0)));
export function annoncer(e) {
  const autre = lAutre(e);
  if (document.hidden || !autre || !e.echanges || document.getElementById("ou")) return;
  const avant = localStorage.getItem(cleVu());
  const faits = e.echanges.map((k) => (k.de === e.moi ? k.etat !== "propose" && k.etat !== "annule" && { k, quand: k.fini } : k.etat === "propose" && { k, quand: k.cree })).filter((f) => f && Date.parse(f.quand) > (Number(avant) || 0)).sort((a, b) => Date.parse(a.quand) - Date.parse(b.quand));
  if (!faits.length) return;
  const { k, quand } = faits.at(-1), feuille = document.getElementById("fiche");
  if (k.de === e.moi && k.etat === "accepte" && feuille.open) return void feuille.addEventListener("close", () => setTimeout(() => annoncer(store.etat())), { once: true });     // on ne coupe pas ce qui est en train d'être écrit
  vu(quand);
  if (k.de !== e.moi) return toast(`${autre.prenom} te propose un échange de cartes !`);
  if (k.etat === "accepte") return void scene(e, k.donne, k.veut, k.veut.filter((x) => nombre(e, e.moi, x) <= 1));
  toast(k.etat === "refuse" ? `${autre.prenom} garde ses cartes cette fois.` : "Une des cartes n'est plus là. Échange annulé.");
}

// ---------- L'échange se fait : les cartes se croisent en tournant ----------
async function scene(e, donnees, recues, neuves) {
  const autre = lAutre(e), moi = e.membres.find((m) => m.user_id === e.moi), att = (ms) => new Promise((ok) => setTimeout(ok, CALME ? Math.min(ms, 60) : ms));
  const grande = (id) => { const { x, v } = lire(id), t = document.createElement("template"); t.innerHTML = `<span class="tc">${c.carte(x, v, true)}</span>`; return t.content.firstElementChild; };
  const rang = Math.max(...recues.map((id) => { const { x, v } = lire(id); return c.niveau(x, v); })), C = COUL(rang);
  const haut = recues.map(grande), bas = donnees.map(grande), titre = el("h1", { textContent: " " }), mots = el("p", { textContent: " " });
  const ligneH = el("div", { className: "tl", style: `--n:${haut.length}` }, ...haut), ligneB = el("div", { className: "tl", style: `--n:${bas.length}` }, ...bas), lui = el("div", { className: "tq" }, avatar(autre), autre.prenom), toi = el("div", { className: "tq" }, avatar(moi), "Toi");
  const d = el("div", { id: "ou", className: "echangeur", role: "dialog", ariaLabel: "Échange" }, el("div", { className: "ha" }), el("div", { className: "sc" }, lui, ligneH, el("div", { className: "tm" }, titre, mots), ligneB, toi));
  taire();
  app.append(d);
  d.style.setProperty("--h", c.LUEURS[rang]);
  const place = (n) => { const r = n.getBoundingClientRect(), a = app.getBoundingClientRect(); return [r.left - a.left + r.width / 2, r.top - a.top + r.height / 2]; };
  const an = (n, k, ms, o = {}) => n.animate(k, { duration: CALME ? 1 : ms, fill: "both", easing: "ease-out", ...o }).finished.catch(() => {});
  try {
    SON.pret(); SON.vent();
    haut.forEach((n, i) => an(n, [{ transform: "translateY(-70vh) rotate(-12deg)" }, { transform: "none" }], 520, { delay: i * 90, easing: "cubic-bezier(.2,1.3,.4,1)" }));
    bas.forEach((n, i) => an(n, [{ transform: "translateY(70vh) rotate(12deg)" }, { transform: "none" }], 520, { delay: i * 90, easing: "cubic-bezier(.2,1.3,.4,1)" }));
    await att(1250);
    const [mx, my] = place(titre.parentElement), dy = place(ligneB)[1] - place(ligneH)[1];
    SON.monte(0.55); vib([20, 30, 20, 30, 40]);
    FX.aspire(mx, my, 60, C, 0.55);
    for (const n of [...haut, ...bas]) an(n, [{ transform: "none" }, { transform: "scale(.93) rotate(-3deg)" }, { transform: "scale(.93) rotate(3deg)" }, { transform: "scale(.9)" }], 560);
    await att(560);
    // les deux rangées se croisent, chacune par son côté
    const croise = (l, sens) => l.map((n, i) => an(n, [{ transform: "perspective(900px) scale(.9)" }, { transform: `perspective(900px) translate(${sens * 34}vw,${(sens * dy) / 2}px) rotateY(${sens * 180}deg) scale(.72)`, offset: 0.5 }, { transform: `perspective(900px) translateY(${sens * dy}px) rotateY(${sens * 360}deg) scale(1)` }], 900, { delay: i * 70, easing: "cubic-bezier(.5,0,.3,1)" }));
    SON.vent();
    const fini = [...croise(haut, 1), ...croise(bas, -1)];
    await att(430);
    SON.boum(); vib([60, 30, 60]);
    FX.anneau(mx, my, "#fff", 300, 22); FX.feu(mx, my, 80, [...C, "#fff"], 900);
    await Promise.all(fini);
    SON.tampon();
    // les miennes viennent au milieu, les autres repartent avec lui
    an(ligneB, [{ opacity: 1 }, { transform: "translateY(-60vh)", opacity: 0 }], 420, { easing: "ease-in" });
    an(lui, [{ opacity: 1 }, { transform: "translateY(-40vh)", opacity: 0 }], 420, { easing: "ease-in" }); an(toi, [{ opacity: 1 }, { opacity: 0 }], 250);
    await att(260);
    const vers = d.clientHeight * 0.4 - (place(ligneH)[1] + dy);
    await an(ligneH, [{ transform: "none" }, { transform: `translateY(${vers}px) scale(${haut.length > 1 ? 1.06 : 1.5})` }], 460, { easing: "cubic-bezier(.2,1.4,.4,1)" });
    SON.gain(Math.min(5, rang)); vib([40, 30, 90]);
    FX.conf(mx, d.clientHeight * 0.4, 60 + rang * 12, [...C, "#fff"], 1000, { a: -1.57, e: 1.5 });
  } catch (err) { console.error(err); }
  const pied = el("div", { className: "tf" }, el("h1", { textContent: "Échange fait !" }), el("p", { textContent: neuves.length ? `Nouvelle${neuves.length > 1 ? "s" : ""} dans ton album : ${neuves.map(nom).join(", ")}` : recues.map(nom).join(", ") }), el("button", { type: "button", className: "bt", textContent: "Ranger dans l'album" }));
  d.append(pied);
  an(pied, [{ transform: "translateY(40px)", opacity: 0 }, { transform: "none", opacity: 1 }], 300);
  await new Promise((ok) => (pied.querySelector("button").onclick = ok));
  d.remove(); FX.vide();
}
