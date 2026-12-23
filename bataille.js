// La bataille : trois manches, un animal par manche. Chacun choisit en secret, puis les vrais chiffres tombent. La base tire les règles et garde le secret.
import * as store from "./store.js";
import { niveau } from "./cartes.js";
import { FAITS } from "./faits.js";
import { CALME, FX, SON, vib } from "./fx.js";
import { cartesDe } from "./jeu.js";
import { an, app, att, dejaVu, demonter, dessin, grande, lAutre, lire, monter, pied, place, plusTard, surErreur, vu } from "./decor.js";
import { el, toast } from "./outils.js";

const REGLES = { "poids+": ["Le plus lourd", "poids"], "poids-": ["Le plus léger", "poids"], "vitesse+": ["Le plus rapide", "vitesse"], "vitesse-": ["Le plus lent", "vitesse"], "vie+": ["Vit le plus longtemps", "vie"], "vie-": ["Vit le moins longtemps", "vie"] };
const I = { poids: 0, vitesse: 1, vie: 2 }, n1 = (x) => x.toLocaleString("fr-FR", { maximumSignificantDigits: 3 });
const pl = (x, mot) => `${n1(x)} ${mot}${x >= 2 ? "s" : ""}`;
const dire = (stat, x) => stat === "poids" ? (x >= 1000 ? pl(x / 1000, "tonne") : x >= 1 ? `${n1(x)} kg` : x >= 0.001 ? `${n1(x * 1000)} g` : `${n1(x * 1e6)} mg`) : stat === "vitesse" ? (x >= 1 ? `${n1(x)} km/h` : `${n1(x * 1000)} m/h`) : x >= 1 ? pl(x, "an") : x * 12 >= 1.9 ? `${n1(x * 12)} mois` : `${n1(Math.round(x * 52))} semaines`;
const vaut = (cle, stat) => FAITS[cle][I[stat]];
const gagnant = (regle, a, b) => { const [, stat] = REGLES[regle], d = (vaut(a, stat) - vaut(b, stat)) * (regle.endsWith("+") ? 1 : -1); return Math.sign(d); };

const enCours = (e) => e.duels.find((d) => d.etat === "attend");
export const aRepondre = (e) => { const d = enCours(e); return d && d.de !== e.moi && lAutre(e) ? 1 : 0; };
export const etat = (e) => { const d = enCours(e), autre = lAutre(e); return !d ? `Défie ${autre?.prenom || "l'autre"} avec trois animaux` : d.de === e.moi ? `Au tour de ${autre.prenom}` : `${autre.prenom} te défie !`; };
// La plus belle carte qu'on a de cet animal.
const belle = (e, qui, cle) => cartesDe(e, qui).filter((k) => k.carte.startsWith(cle + "-")).map((k) => k.carte).sort((a, b) => niveau(lire(b).x, lire(b).v) - niveau(lire(a).x, lire(a).v))[0] || cle + "-a";

let ouvre = false;
export async function ouvrir() {
  const e = store.etat(), autre = lAutre(e);
  if (enCours(e)?.de === e.moi) return toast(`Au tour de ${autre.prenom}. Le résultat arrivera tout seul.`);
  if (ouvre) return;
  ouvre = true;
  SON.pret();
  try {
    const d = await store.duel();
    if (d.de === e.moi) return toast(`Au tour de ${autre.prenom}.`);
    if (d.main.length < 3) return toast("Il te faut trois animaux différents. Ouvre quelques paquets !");
    choisir(d, autre);
  } catch (err) { surErreur(err); } finally { ouvre = false; }
}
// Placer un animal sur chaque manche.
function choisir({ id, regles, main, de }, autre) {
  const e = store.etat(), cartes = new Map(main.map((k) => [k, belle(e, e.moi, k)])), mis = [null, null, null], ecran = el("div", { id: "ou", className: "bt-choix", role: "dialog", ariaLabel: "Bataille" });
  let actif = 0;
  const envoyer = async (ev) => {
    ev.currentTarget.disabled = true;
    try {
      const d = await store.miser(id, mis);
      demonter(ecran);
      if (d.etat === "fini") { vu("duels", d.fini); await montrer(d); } else toast(`Défi envoyé à ${autre.prenom} !`);
    } catch (err) { demonter(ecran); err.code === "pas-assez" ? toast("Ce duel est déjà joué.") : surErreur(err); }
  };
  const dessiner = () => {
    const haut = ecran.scrollTop;
    ecran.replaceChildren(el("div", { className: "bt-tete" }, el("h1", { textContent: de ? `${autre.prenom} te défie !` : "Tes trois animaux" }), el("button", { type: "button", textContent: "Plus tard", onclick: () => demonter(ecran) })),
      el("div", { className: "manches" }, ...regles.map((r, i) => el("button", { type: "button", className: "manche" + (i === actif && !mis.every(Boolean) ? " on" : ""), onclick: () => { mis[i] = null; actif = i; dessiner(); } }, el("b", { textContent: REGLES[r][0] }), mis[i] ? dessin(cartes.get(mis[i])) : el("span", { className: "trou", textContent: i + 1 })))),
      el("p", { className: "aide", textContent: mis.every(Boolean) ? "Touche une carte posée pour la changer." : `Qui choisis-tu pour « ${REGLES[regles[actif]][0].toLowerCase()} » ?` }),
      el("div", { className: "gr" }, ...main.map((k) => el("button", { type: "button", ariaLabel: lire(k + "-a").x.nom, disabled: mis.includes(k), onclick: () => { if (mis[actif]) return; mis[actif] = k; SON.pret(); SON.tampon(); vib(12); const v = mis.indexOf(null); if (v >= 0) actif = v; dessiner(); } }, dessin(cartes.get(k))))),
      el("button", { type: "button", className: "bt", disabled: !mis.every(Boolean), textContent: de ? "Relever le défi" : "Lancer le défi", onclick: envoyer }));
    ecran.scrollTop = haut;
  };
  dessiner(); app.append(ecran);
}

export function annoncer(e) {
  const autre = lAutre(e), d = e.duels.filter((k) => (k.etat === "fini" ? Date.parse(k.fini) : k.etat === "attend" && k.de !== e.moi ? Date.parse(k.cree) : 0) > dejaVu(k.etat === "fini" ? "duels" : "defis"))[0];
  if (!d || !autre) return;
  if (d.etat === "attend") { vu("defis", d.cree); return toast(`${autre.prenom} te défie à la bataille !`); }
  if (d.de === e.moi && plusTard()) return;
  vu("duels", d.fini);
  if (d.de === e.moi) montrer(d);                          // l'autre a déjà vu le combat en jouant
}
const montrer = (d) => {
  const e = store.etat(), autre = lAutre(e), moi = d.de === e.moi, [miennes, siennes] = moi ? [d.cles_de, d.cles_a] : [d.cles_a, d.cles_de];
  return combattre({ regles: d.regles, miennes, siennes, lui: autre.prenom, prix: d.prix, vues: [(k) => belle(e, e.moi, k), (k) => belle(e, autre.user_id, k)] });
};

// Les trois manches, puis le bilan.
async function combattre({ regles, miennes, siennes, lui, prix, vues: [mienne, sienne] }) {
  const moi = "Toi", d = monter("duel", "Bataille"), sc = d.querySelector(".sc"), points = el("div", { className: "points" }), rond = () => el("i"), P = [[rond(), rond(), rond()], [rond(), rond(), rond()]];
  points.append(el("span", {}, el("b", { textContent: lui }), ...P[1]), el("span", {}, el("b", { textContent: moi }), ...P[0]));
  d.append(points);
  let score = [0, 0];
  try { for (const [i, r] of regles.entries()) {
    const [titre, stat] = REGLES[r], sens = gagnant(r, miennes[i], siennes[i]), chiffre = () => el("strong", { textContent: "?" });
    const cl = el("div", { className: "cb" }, grande(sienne(siennes[i]))), cm = el("div", { className: "cb" }, grande(mienne(miennes[i]))), vl = chiffre(), vm = chiffre(), bande = el("div", { className: "bande" }, el("small", { textContent: `Manche ${i + 1}` }), el("h1", { textContent: titre }));
    sc.replaceChildren(el("div", { className: "rg" }, cl, vl), bande, el("div", { className: "rg mien" }, vm, cm));
    d.style.setProperty("--h", "#fff");
    SON.vent();
    an(bande, [{ transform: "scale(1.9)", opacity: 0 }, { transform: "scale(.94)", opacity: 1, offset: 0.7 }, { transform: "none" }], 420).then(() => { SON.boum(); vib(40); });
    an(cl, [{ transform: "translateX(-120vw) rotate(-30deg)" }, { transform: "none" }], 520, { delay: 380, easing: "cubic-bezier(.2,1.2,.4,1)" });
    an(cm, [{ transform: "translateX(120vw) rotate(30deg)" }, { transform: "none" }], 520, { delay: 380, easing: "cubic-bezier(.2,1.2,.4,1)" });
    for (const v of [vl, vm]) an(v, [{ opacity: 0 }, { opacity: 1 }], 200, { delay: 800 });
    await att(1350);
    // les chiffres montent ensemble, puis se posent
    const A = vaut(siennes[i], stat), B = vaut(miennes[i], stat), t0 = performance.now(), D = CALME ? 1 : 1300;
    SON.monte(D / 1000);
    let cran = 0;
    await new Promise((ok) => { const f = (n) => { const k = Math.min(1, (n - t0) / D), m = k ** 3; vl.textContent = dire(stat, k < 1 ? A * Math.max(m, 0.01) : A); vm.textContent = dire(stat, k < 1 ? B * Math.max(m, 0.01) : B); if (k * 12 > cran) { cran++; SON.tic(); vib(5); } k < 1 ? requestAnimationFrame(f) : ok(); }; requestAnimationFrame(f); });
    await att(260);
    const [g, p, vg, vers] = sens >= 0 ? [cm, cl, vm, -1] : [cl, cm, vl, 1];
    if (sens) {
      // le gagnant prend son élan et bouscule l'autre
      const [gx, gy] = place(g), [px, py] = place(p), dx = px - gx, dy = py - gy;
      g.parentElement.style.zIndex = 5;
      an(g, [{ transform: "none" }, { transform: `translate(${-dx * 0.12}px,${-dy * 0.12}px) scale(1.12)`, offset: 0.4, easing: "ease-in" }, { transform: `translate(${dx * 0.72}px,${dy * 0.72}px) scale(1.1)`, offset: 0.6 }, { transform: "scale(1.08)" }], 760);
      await att(440);
      d.style.setProperty("--h", "#ffcf4a");
      SON.boum(); vib([90, 30, 60]);
      FX.anneau(px, py, "#fff", 300, 26); FX.feu(px, py, 90, ["#ffd24a", "#fff3b8", "#ff9d00", "#fff"], 1000);
      sc.animate(Array.from({ length: 10 }, (_, k) => ({ transform: k == 9 ? "none" : `translate(${(k % 2 ? 1 : -1) * (12 - k)}px,${((k % 3) - 1) * 7}px)` })), { duration: 380 });
      an(p, [{ transform: "none" }, { transform: `translate(${dx * 0.18}px,${dy * 0.12}px) rotate(${vers * 14}deg) scale(.82)`, filter: "brightness(.55)" }], 420, { easing: "cubic-bezier(.2,.9,.3,1)" });
      vg.className = "g";
      P[sens > 0 ? 0 : 1][score[sens > 0 ? 0 : 1]++].className = "on";
      SON.gain(2);
    } else { SON.tampon(); bande.querySelector("h1").textContent = "Égalité !"; }
    await att(1500);
    await Promise.all([an(sc, [{ opacity: 1 }, { opacity: 0 }], 200)]);
    sc.getAnimations().forEach((a) => a.cancel());
  } } catch (err) { console.error(err); }
  const e = Math.sign(regles.reduce((t, r, i) => t + gagnant(r, miennes[i], siennes[i]), 0)), g = regles.map((r, i) => gagnant(r, miennes[i], siennes[i])), n = [g.filter((x) => x > 0).length, g.filter((x) => x < 0).length];
  points.remove();
  d.style.setProperty("--h", "#ffcf4a");
  sc.className = "sc bilan-duel";
  sc.replaceChildren(el("div", { className: "tab" }, ...regles.flatMap((r, i) => { const [t, stat] = REGLES[r], k = (id, cle, on) => el("div", { className: "case" + (on ? " on" : "") }, dessin(id), el("small", { textContent: dire(stat, vaut(cle, stat)) })); return [k(mienne(miennes[i]), miennes[i], g[i] > 0), el("span", { textContent: t }), k(sienne(siennes[i]), siennes[i], g[i] < 0)]; })));
  SON.gain(4); FX.conf(app.clientWidth / 2, app.clientHeight * 0.2, 90, ["#ffd24a", "#fff", "#ff3d6e", "#3da5ff"], 1000, { a: -1.57, e: 2 });
  const gain = (x) => `${x > 0 ? 15 : x ? 8 : 10} croquettes`;
  await pied(d, e > 0 ? `Tu gagnes ${n[0]} à ${n[1]} !` : e ? `${lui} gagne ${n[1]} à ${n[0]}` : "Égalité, bien joué", prix ? `Toi : +${gain(e)}. ${lui} : +${gain(-e)}.` : "Trois batailles par jour rapportent des croquettes.", "Belle bataille !");
  demonter(d);
}
