// Les expéditions : trois animaux de l'album partent quelques heures et rapportent des croquettes. Une tâche = un départ.
import * as store from "./store.js";
import * as r from "./regles.js";
import * as c from "./cartes.js";
import { joueur, surErreur, html, jauge, pl } from "./jeu.js";
import { SON, vib } from "./fx.js";
import { $, el, bouton, toast, confettis, ouvrirFeuille, fermerFeuille } from "./outils.js";

let redessiner = () => {};
export const brancher = (f) => { redessiner = f; };
const mienne = (e) => e.expeditions.find((x) => x.user_id === e.moi), rentree = (x) => Date.parse(x.retour) <= Date.now();
const departs = (e) => Math.max(0, r.compte(e.taches, e.moi) + 1 - (joueur(e).departs || 0));
const possedes = (e) => { const l = new Set(e.cartes.map((x) => x.carte.split("-")[0])), pris = new Set(e.expeditions.flatMap((x) => x.animaux)); return c.ANIMAUX_LISTE.filter((x) => l.has(x.cle) && !pris.has(x.cle)); };
export const aFaire = (e) => { const x = mienne(e); return x ? Number(rentree(x)) : Number(departs(e) > 0 && possedes(e).length > 2); };
const duree = (ms) => { const m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, "0")}` : `${m} min`; };
const vignette = (cle, v = "a") => html(c.carte(c.animal(cle), v));

export function ecran(e) {
  const x = mienne(e), n = departs(e), autres = e.expeditions.filter((k) => k.user_id !== e.moi);
  return [x ? enRoute(x) : el("p", { textContent: n ? `Tu as ${pl(n, "départ")}. Où vont tes animaux ?` : "Fais une tâche de ménage pour gagner un départ." }),
    ...(x ? [] : c.LIEUX.map((l) => el("button", { type: "button", className: "lieu", disabled: !n, onclick: () => choisir(l), ariaLabel: `${l.nom}, ${l.heures} heures` }, el("i", { style: c.photo(c.animal(l.image), "a", true) }), el("span", {}, el("b", { textContent: l.nom }), el("small", { textContent: `${l.heures} heures, aime ${l.aime}` }), el("small", { textContent: `${l.holo} % de chances de booster Holo` }))))),
    ...autres.map((k) => enRoute(k, e.membres.find((m) => m.user_id === k.user_id)?.prenom || "L'autre")),
    el("p", { className: "sous", textContent: "Plus les animaux sont rares, plus ils rapportent de croquettes. Les croquettes servent à choisir une carte qui manque." })];
}
function enRoute(x, qui) {
  const lieu = c.LIEUX.find((l) => l.id === x.lieu), fini = rentree(x), a = Date.parse(x.depart), b = Date.parse(x.retour), animaux = x.animaux.map(c.animal);
  return el("section", { className: "carte page" }, el("div", { className: "tete-page" }, el("h2", { textContent: qui ? `${qui} : ${lieu.nom}` : lieu.nom }), el("b", { textContent: fini ? "De retour !" : duree(b - Date.now()) })),
    el("div", { className: "six" }, ...x.animaux.map((k) => vignette(k))), jauge((Date.now() - a) / (b - a)),
    qui ? "" : fini ? el("button", { type: "button", className: "bt", onclick: accueillir, textContent: "Ouvrir leurs sacs" }) : el("small", { textContent: `Ils rapporteront ${c.gainExpedition(lieu, animaux)} croquettes, et peut-être un booster Holo.` }));
}
async function accueillir(ev) {
  const b = ev.currentTarget;
  b.disabled = true;
  try {
    const { croquettes, holo } = await store.rentrer();
    SON.pret(); SON.gain(2); vib([30, 30, 60]); confettis(b, 40);
    toast(`+${croquettes} croquettes${holo ? " et un booster Holo !" : " !"}`);
    await store.synchroniser();
  } catch (err) { surErreur(err); redessiner(); }
}
function choisir(lieu) {
  const e = store.etat(), libres = possedes(e).sort((x, y) => (y.groupe === lieu.groupe) * 2 + y.rang - (x.groupe === lieu.groupe) * 2 - x.rang);
  if (libres.length < 3) return toast("Il faut au moins 3 animaux dans l'album.");
  let equipe = libres.slice(0, 3);          // la meilleure équipe, déjà prête
  const total = el("p", { className: "centre" }), grille = el("div", { className: "six equipe" }), partir = el("button", { className: "principal", textContent: "Partir" });
  const eux = new Set(e.cartes.map((x) => x.carte));
  const dessiner = () => {
    total.textContent = equipe.length === 3 ? `Ils rapporteront ${c.gainExpedition(lieu, equipe)} croquettes.` : `Choisis encore ${3 - equipe.length}.`;
    partir.disabled = equipe.length !== 3;
    libres.slice(0, 60).forEach((x, i) => { const on = equipe.includes(x); grille.children[i].className = on ? "on" : ""; grille.children[i].ariaPressed = String(on); });
  };
  grille.append(...libres.slice(0, 60).map((x) => el("button", { type: "button", ariaLabel: x.nom, onclick: () => { equipe = equipe.includes(x) ? equipe.filter((y) => y !== x) : [...equipe, x].slice(-3); dessiner(); } }, vignette(x.cle, eux.has(x.cle + "-a") ? "a" : "b"))));
  dessiner();
  ouvrirFeuille([el("h3", { textContent: `${lieu.nom}, ${lieu.heures} heures`, tabIndex: -1, autofocus: true }), total, el("div", { className: "actions" }, bouton("Annuler", fermerFeuille), partir), grille], async () => {
    partir.disabled = true;
    try { await store.partir(lieu.id, equipe.map((x) => x.cle)); fermerFeuille(); toast("Bon voyage !"); $("#ecran").scrollTop = 0; } catch (err) { partir.disabled = false; surErreur(err); }
  });
}
