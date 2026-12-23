// La fusion : cinq doubles deviennent une carte un cran plus rare. La base choisit la carte.
import * as store from "./store.js";
import * as c from "./cartes.js";
import { FX, SON, vib } from "./fx.js";
import { COUL } from "./ouvre.js";
import { crier } from "./cris.js";
import { an, app, att, caseCarte, demonter, dessin, grande, lire, monter, nom, pied, place, rangDe, surErreur, triees } from "./decor.js";
import { el, bouton, ouvrirFeuille, fermerFeuille } from "./outils.js";

const N = 5;
let mises = [];
// Ce qu'on peut donner : tout sauf le dernier exemplaire. Les plus communes d'abord.
const doubles = (e) => triees(e, e.moi).map((k) => ({ ...k, n: k.n - 1 - mises.filter((x) => x === k.carte).length })).filter((k) => k.n > 0).reverse();
export const combien = (e) => { mises = []; return doubles(e).reduce((t, k) => t + k.n, 0); };
export function ouvrir() { mises = []; dessiner(); }
function dessiner() {
  const l = doubles(store.etat()), reste = l.reduce((t, k) => t + k.n, 0), plein = mises.length === N, rang = Math.min(6, 1 + Math.min(...mises.map(rangDe)));
  const remplir = () => { for (const k of l) for (let i = 0; i < k.n && mises.length < N; i++) mises.push(k.carte); SON.pret(); SON.tampon(); dessiner(); };
  const fusionner = async (ev) => {
    const b = ev.currentTarget, donnees = [...mises];
    b.disabled = true;
    SON.pret();
    try { const r = await store.fusionner(donnees); fermerFeuille(); mises = []; await scene(donnees, r); } catch (err) { mises = []; dessiner(); surErreur(err); }
  };
  ouvrirFeuille([el("h3", { className: "centre", textContent: "Fusion", tabIndex: -1, autofocus: true }),
    el("div", { className: "cinq" }, ...Array.from({ length: N }, (_, i) => (mises[i] ? el("button", { type: "button", ariaLabel: `Retirer ${nom(mises[i])}`, onclick: () => { mises.splice(i, 1); dessiner(); } }, dessin(mises[i])) : el("span", { className: "trou" })))),
    el("p", { className: "centre", textContent: plein ? `Elles deviennent une carte ${c.RANGS[rang].toLowerCase()}.` : reste + mises.length < N ? `Il faut ${N} doubles, tu en as ${reste + mises.length}.` : `${N} doubles deviennent une carte plus rare.` }),
    plein ? el("button", { type: "button", className: "bt", onclick: fusionner, textContent: "Fusionner" }) : reste + mises.length >= N ? el("button", { type: "button", className: "bt", onclick: remplir, textContent: "Remplir tout seul" }) : null,
    l.length && !plein ? el("div", { className: "gr" }, ...l.map((k) => caseCarte(k, () => { mises.push(k.carte); dessiner(); }))) : null,
    el("p", { className: "sous centre", textContent: "Tu gardes toujours un exemplaire de chaque carte. La plus commune des cinq décide de la rareté." }), bouton("Fermer", fermerFeuille)]);
}

// Les cinq cartes tournent, se resserrent, et n'en font plus qu'une.
async function scene(donnees, { carte, rang, nouv, don }) {
  const C = COUL(rang), roue = el("div", { className: "roue" }, ...donnees.map(grande)), d = monter("fusion", "Fusion", roue), cartes = [...roue.children], R = Math.min(app.clientWidth * 0.33, 150);
  const pose = (i, r, t = 0, z = 1) => `rotate(${i * 72 + t}deg) translateY(${-r}px) rotate(${-i * 72 - t}deg) scale(${z})`;
  new Image().src = c.fichier(lire(carte).x, lire(carte).v);
  try {
    const [cx, cy] = place(roue);
    cartes.forEach((n, i) => { an(n, [{ transform: pose(i, app.clientHeight * 0.8, -90) }, { transform: pose(i, R) }], 620, { delay: i * 90, easing: "cubic-bezier(.2,1.1,.4,1)" }); setTimeout(() => { SON.tampon(); vib(14); }, 420 + i * 90); });
    await att(1150);
    d.style.setProperty("--h", c.LUEURS[rang]);
    SON.monte(1.7); vib([20, 60, 20, 50, 25, 40, 30, 30, 40, 20, 60]);
    FX.aspire(cx, cy, 110, C, 1.7);
    // chaque image de la spirale est calculée : une rotation simple entre deux poses couperait au plus court
    const tours = cartes.map((n, i) => an(n, Array.from({ length: 25 }, (_, k) => { const p = k / 24; return { transform: pose(i, R * (1 - p ** 2.4), 900 * p ** 2.2, 1 - 0.75 * p ** 3) }; }), 1750, { easing: "linear" }));
    await Promise.all(tours);
    roue.style.visibility = "hidden";
    SON.boum(); vib([90, 30, 120]);
    [0, 0.1, 0.2].forEach((t, i) => FX.anneau(cx, cy, i ? C[i % C.length] : "#fff", 420 - i * 60, 34 - i * 8, t));
    FX.feu(cx, cy, 90 + rang * 10, [...C, "#fff"], 1100);
    const g = grande(carte);
    g.classList.add("fruit");
    roue.after(g);
    await an(g, [{ transform: "perspective(900px) scale(.1) rotateY(-900deg)" }, { transform: "perspective(900px) scale(1.18) rotateY(0)", offset: 0.75 }, { transform: "perspective(900px) scale(1)" }], 950, { easing: "cubic-bezier(.2,.7,.3,1)" });
    SON.tampon(); SON.gain(Math.min(5, rang)); vib([40, 30, 90]);
    FX.conf(cx, cy, 50 + rang * 14, [...C, "#fff"], 1000, { a: -1.57, e: 1.6 });
    setTimeout(() => crier(lire(carte).x.cle, true), 700);
  } catch (err) { console.error(err); }
  const { x, v } = lire(carte);
  await pied(d, nom(carte), `${c.sorteDe(x, v)}, ${nouv ? "nouvelle dans ton album !" : `déjà dans ton album : +${don} croquette${don > 1 ? "s" : ""}`}`, "Ranger dans l'album");
  demonter(d);
}
