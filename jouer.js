// L'onglet Jouer : une porte par jeu à deux, et l'ordre dans lequel on annonce ce que l'autre a fait.
import * as store from "./store.js";
import * as c from "./cartes.js";
import * as bataille from "./bataille.js";
import * as echanges from "./echanges.js";
import * as cachettes from "./cachettes.js";
import * as fusion from "./fusion.js";
import * as souvenirs from "./souvenirs.js";
import { annoncerFetes } from "./jeu.js";
import { lAutre, occupe, suite } from "./decor.js";
import { el, toast } from "./outils.js";

export { indice } from "./cachettes.js";
export const aRepondre = (e) => echanges.aRepondre(e) + bataille.aRepondre(e);

const image = (cle) => { const i = el("i"); i.style.cssText = c.photo(c.lireCarte(cle + "-a").x, "a", true); return i; };
export function ecran(e) {
  const adeux = (f) => () => (lAutre(e) ? f(store.etat()) : toast("Invite d'abord ta moitié, dans l'onglet Ménage."));
  const porte = (nom, texte, images, onclick, classe = "") => el("button", { type: "button", className: "porte " + classe, onclick }, ...images, el("span", {}, el("b", { textContent: nom }), el("small", { textContent: texte })));
  const nos = image("koala"), d = fusion.combien(e);
  souvenirs.illustrer(nos, e);
  return [el("div", { className: "portes" }, porte("Bataille", bataille.etat(e), [image("tigre"), image("lion")], adeux(bataille.ouvrir), "large" + (bataille.aRepondre(e) ? " appel" : "")),
    porte("Échanger", echanges.etat(e), [image("dauphin")], adeux(echanges.ouvrir), echanges.aRepondre(e) ? "appel" : ""), porte("Cacher une carte", cachettes.etat(e), [image("herisson")], adeux(cachettes.ouvrir)),
    porte("Fusion", d < 5 ? `${d} double${d > 1 ? "s" : ""} sur 5` : `${d} doubles à fusionner`, [image("ara")], fusion.ouvrir), porte("Nos cartes", souvenirs.etat(e), [nos], souvenirs.ouvrir))];
}

// Une seule scène à la fois : à la fin de chacune, on regarde s'il reste quelque chose à montrer.
export function annoncer(e) {
  if (!e || document.hidden) return;
  for (const f of [{ annoncer: annoncerFetes }, cachettes, echanges, bataille, souvenirs]) { if (occupe()) return; f.annoncer(e); }
}
suite.quoi = () => annoncer(store.etat());
