// Échanger des cartes à deux : on compose, on propose, l'autre accepte ou non. La base fait passer les cartes, pas le téléphone.
import * as store from "./store.js";
import * as c from "./cartes.js";
import { FX, SON, vib } from "./fx.js";
import { COUL } from "./ouvre.js";
import { avatar } from "./jeu.js";
import { an, att, choisirCarte, dejaVu, demonter, dessin, grande, lAutre, monter, nom, nombre, occupe, pied, place, plusTard, rangDe, surErreur, triees, vu } from "./decor.js";
import { el, bouton, toast, ouvrirFeuille, fermerFeuille } from "./outils.js";

const MAX = 3;

export const enCours = (e) => (lAutre(e) && e.echanges?.find((k) => k.etat === "propose")) || null;
export const aRepondre = (e) => { const k = enCours(e); return k && k.de !== e.moi ? 1 : 0; };

// ---------- Composer ----------
let donne = [], veut = [];
// Depuis l'onglet Jouer : l'échange en attente, ou un nouveau.
export const ouvrir = (e) => { const k = enCours(e); k ? voir(k.id) : composer(); };
export const etat = (e) => { const k = enCours(e), autre = lAutre(e); return !k ? "Une carte contre une autre" : k.de === e.moi ? `En attente de ${autre.prenom}` : `${autre.prenom} te propose un échange`; };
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
    liste.length < MAX ? el("button", { type: "button", className: "ajout", ariaLabel: verbe, onclick: () => choisir(liste, change) }, el("b", { textContent: "+" })) : null);
  const proposer = async (ev) => {
    const b = ev.currentTarget;
    b.disabled = true;
    try { await store.proposerEchange(donne, veut); donne = []; veut = []; fermerFeuille(); toast(`Proposé à ${autre.prenom} !`); } catch (err) { b.disabled = false; surErreur(err); }
  };
  ouvrirFeuille([el("h3", { className: "centre", textContent: `Échange avec ${autre.prenom}`, tabIndex: -1, autofocus: true }),
    cote(donne, (l) => { donne = l; }, "Tu donnes", "Ajouter une carte à donner"), cote(veut, (l) => { veut = l; }, "Tu reçois", "Ajouter une carte à recevoir"), seules(e, donne),
    el("button", { type: "button", className: "bt", disabled: !donne.length || !veut.length, onclick: proposer, textContent: "Proposer l'échange" }), bouton("Fermer", fermerFeuille)]);
}
function choisir(liste, change) {
  const e = store.etat(), autre = lAutre(e), mien = liste === donne;
  choisirCarte({ titre: mien ? "Tu donnes quoi ?" : `Tu veux quoi de ${autre.prenom} ?`, cartes: triees(e, mien ? e.moi : autre.user_id).filter((k) => !liste.includes(k.carte)), tri: (k) => (mien ? k.n > 1 : !nombre(e, e.moi, k.carte)),
    nomTri: mien ? "En double" : "Qui me manquent", videTri: mien ? "Pas encore de double. Regarde dans « Toutes »." : `Tu as déjà tout ce que ${autre.prenom} possède.`, choisir: (id) => { change([...liste, id]); composer(); }, retour: () => composer() });
}

// ---------- Répondre ----------
function voir(id) {
  const e = store.etat(), k = e.echanges.find((x) => x.id === id), autre = lAutre(e);
  if (!k || k.etat !== "propose") return;
  const recu = k.de !== e.moi, jeDonne = recu ? k.veut : k.donne, jeRecois = recu ? k.donne : k.veut;
  const repondre = (oui) => async (ev) => {
    const f = ev.currentTarget.closest("form"), boutons = [...f.querySelectorAll("button")], avant = store.etat();
    boutons.forEach((b) => (b.disabled = true));
    try {
      const r = await store.repondreEchange(id, oui);
      fermerFeuille();
      if (r === "accepte" && oui) {
        vu("echanges", new Date().toISOString());
        await store.synchroniser().catch(() => {});
        const fait = store.etat()?.echanges.find((x) => x.id === id), recues = passees(fait, jeRecois);
        await scene(e, passees(fait, jeDonne), recues, recues.filter((x) => !nombre(avant, e.moi, x)));
      } else if (r === "perime") toast("Une de ces cartes n'est plus là. Échange annulé.");
      else toast(recu ? "C'est noté, les cartes ne bougent pas." : "Échange annulé.");
    } catch (err) { boutons.forEach((b) => (b.disabled = false)); surErreur(err); }
  };
  const montrer = (ids) => ids.map((x) => el("div", {}, dessin(x), recu && ids === jeRecois && !nombre(e, e.moi, x) ? el("i", { className: "combien", textContent: "Nouvelle" }) : ""));
  ouvrirFeuille([el("h3", { className: "centre", textContent: recu ? `${autre.prenom} te propose` : `Proposé à ${autre.prenom}`, tabIndex: -1, autofocus: true }),
    rangee("Tu reçois", montrer(jeRecois)), rangee("Tu donnes", montrer(jeDonne)), seules(e, jeDonne),
    ...(recu ? [el("button", { type: "button", className: "bt", onclick: repondre(true), textContent: "Accepter l'échange" }), bouton("Proposer autre chose", () => composer([...jeDonne], [...jeRecois])), bouton("Non merci", repondre(false))]
      : [bouton("Annuler l'échange", repondre(false)), bouton("Fermer", fermerFeuille)])]);
}

// Une carte échangée sur dix devient brillante : la base dit lesquelles.
const passees = (k, ids) => ids.map((x) => (k?.brille?.includes(x) ? x.replace(/-a$/, "-b") : x));

// ---------- Ce que l'autre a fait depuis la dernière fois ----------
export function annoncer(e) {
  const autre = lAutre(e);
  if (!autre) return;
  const faits = e.echanges.map((k) => (k.de === e.moi ? k.etat !== "propose" && k.etat !== "annule" && { k, quand: k.fini } : k.etat === "propose" && { k, quand: k.cree })).filter((f) => f && Date.parse(f.quand) > dejaVu("echanges")).sort((a, b) => Date.parse(a.quand) - Date.parse(b.quand));
  if (!faits.length) return;
  const { k, quand } = faits.at(-1);
  if (k.de === e.moi && k.etat === "accepte" && plusTard()) return;
  vu("echanges", quand);
  if (k.de !== e.moi) return toast(`${autre.prenom} te propose un échange de cartes !`);
  if (k.etat === "accepte") return void scene(e, passees(k, k.donne), passees(k, k.veut), passees(k, k.veut).filter((x) => nombre(e, e.moi, x) <= 1));
  toast(k.etat === "refuse" ? `${autre.prenom} garde ses cartes cette fois.` : "Une des cartes n'est plus là. Échange annulé.");
}

// ---------- L'échange se fait : les cartes se croisent en tournant ----------
async function scene(e, donnees, recues, neuves) {
  const autre = lAutre(e), moi = e.membres.find((m) => m.user_id === e.moi);
  const rang = Math.max(...recues.map(rangDe)), C = COUL(rang);
  const haut = recues.map(grande), bas = donnees.map(grande), titre = el("h1", { textContent: " " }), mots = el("p", { textContent: " " });
  const ligneH = el("div", { className: "tl", style: `--n:${haut.length}` }, ...haut), ligneB = el("div", { className: "tl", style: `--n:${bas.length}` }, ...bas), lui = el("div", { className: "tq" }, avatar(autre), autre.prenom), toi = el("div", { className: "tq" }, avatar(moi), "Toi");
  const d = monter("echangeur", "Échange", lui, ligneH, el("div", { className: "tm" }, titre, mots), ligneB, toi);
  d.style.setProperty("--h", c.LUEURS[rang]);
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
  await pied(d, "Échange fait !", neuves.length ? `Nouvelle${neuves.length > 1 ? "s" : ""} dans ton album : ${neuves.map(nom).join(", ")}` : recues.map(nom).join(", "), "Ranger dans l'album");
  demonter(d);
}
