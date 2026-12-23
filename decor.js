// Ce que partagent les écrans de l'onglet Jouer : dessiner une carte, choisir dans un album, monter une scène, retenir ce qui a déjà été annoncé.
import * as store from "./store.js";
import * as c from "./cartes.js";
import { CALME, FX } from "./fx.js";
import { cartesDe } from "./jeu.js";
import { el, bouton, toast, taire, ouvrirFeuille } from "./outils.js";

export const app = document.getElementById("app");
export const lAutre = (e) => e.membres.find((m) => m.user_id !== e.moi);
export const lire = (id) => ({ id, ...c.lireCarte(id) });
export const rangDe = (id) => { const { x, v } = lire(id); return c.niveau(x, v); };
export const nom = (id) => { const { x, v } = lire(id); return c.nomCarte(x, v) + (v === "b" ? " ✦" : ""); };
const html = (texte) => { const t = document.createElement("template"); t.innerHTML = texte; return t.content.firstElementChild; };      // seulement pour les dessins de cartes.js
export const dessin = (id, n = 1) => { const { x, v } = lire(id); return html(c.carte(x, v, false, n)); };
export const grande = (id) => { const { x, v } = lire(id); return html(`<span class="tc">${c.carte(x, v, true)}</span>`); };
export const nombre = (e, qui, id) => cartesDe(e, qui).find((k) => k.carte === id)?.n || 0;
export const surErreur = (err) => toast({ reseau: "Il faut du réseau pour ça. Réessaie dans un instant.", absente: "Une de ces cartes n'est plus dans l'album." }[err.code] || "Ça n'a pas marché. Réessaie.");
// Les cartes de quelqu'un, les plus belles d'abord.
export const triees = (e, qui) => cartesDe(e, qui).filter((k) => c.lireCarte(k.carte).x).sort((p, q) => rangDe(q.carte) - rangDe(p.carte) || nom(p.carte).localeCompare(nom(q.carte)));
export const caseCarte = (k, onclick) => el("button", { type: "button", ariaLabel: nom(k.carte), onclick }, dessin(k.carte, k.n), k.n > 1 ? el("i", { className: "combien", textContent: `×${k.n}` }) : "");
// Une feuille pour choisir une carte : la vue triée d'abord, ou toutes.
export function choisirCarte({ titre, tri, nomTri, videTri, cartes, choisir, retour }, tout = false) {
  const l = tout ? cartes : cartes.filter(tri);
  ouvrirFeuille([el("h3", { className: "centre", textContent: titre, tabIndex: -1, autofocus: true }),
    el("div", { className: "periode deux", role: "group", ariaLabel: "Trier", style: `--pos:${+tout}` }, ...[[false, nomTri], [true, "Toutes"]].map(([k, texte]) => bouton(texte, () => choisirCarte({ titre, tri, nomTri, videTri, cartes, choisir, retour }, k), { className: k === tout ? "on" : "", ariaPressed: String(k === tout) }))),
    l.length ? el("div", { className: "gr" }, ...l.map((k) => caseCarte(k, () => choisir(k.carte)))) : el("p", { className: "sous centre", textContent: tout ? "Aucune carte ici." : videTri }), bouton("Retour", retour)]);
}

// ---------- Scènes ----------
export const att = (ms) => new Promise((ok) => setTimeout(ok, CALME ? Math.min(ms, 60) : ms));
export const an = (n, k, ms, o = {}) => n.animate(k, { duration: CALME ? 1 : ms, fill: "both", easing: "ease-out", ...o, ...(CALME ? { delay: 0 } : {}) }).finished.catch(() => {});
export const place = (n) => { const r = n.getBoundingClientRect(), a = app.getBoundingClientRect(); return [r.left - a.left + r.width / 2, r.top - a.top + r.height / 2]; };
export const occupe = () => !!document.getElementById("ou");
export const suite = { quoi: () => {} };                 // ce qu'on annonce une fois la scène finie
export function monter(classe, titre, ...contenu) {
  taire();
  const d = el("div", { id: "ou", className: classe, role: "dialog", ariaLabel: titre }, el("div", { className: "ha" }), el("div", { className: "sc" }, ...contenu));
  app.append(d);
  return d;
}
export function demonter(d) { d.remove(); FX.vide(); setTimeout(() => suite.quoi()); }
// Le bas d'une scène : un titre, une phrase, un bouton. Attend qu'on le touche.
export async function pied(d, titre, texte, dire) {
  const p = el("div", { className: "tf" }, el("h1", { textContent: titre }), texte ? el("p", { textContent: texte }) : "", el("button", { type: "button", className: "bt", textContent: dire }));
  d.append(p);
  an(p, [{ transform: "translateY(40px)", opacity: 0 }, { transform: "none", opacity: 1 }], 300);
  await new Promise((ok) => (p.querySelector("button").onclick = ok));
}

// ---------- Déjà annoncé ? ----------
// Rangé sur le téléphone, avec l'heure du serveur.
const cleVu = (quoi) => `em-${quoi}-${store.etat().moi}`;
export const dejaVu = (quoi) => Number(localStorage.getItem(cleVu(quoi))) || 0;
export const vu = (quoi, quand) => c.garder(cleVu(quoi), String(Math.max(Date.parse(quand), dejaVu(quoi))));
// Une feuille est ouverte : on ne coupe pas ce qui est en train d'être écrit, on attend qu'elle se ferme.
export function plusTard() {
  const f = document.getElementById("fiche");
  if (f.open) f.addEventListener("close", () => setTimeout(() => suite.quoi()), { once: true });
  return f.open;
}
