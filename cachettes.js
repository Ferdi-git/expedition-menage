// La carte cachée : on met une de ses cartes dans une tâche, l'autre la trouve en faisant cette tâche. La base garde le secret jusque-là.
import * as store from "./store.js";
import * as r from "./regles.js";
import * as c from "./cartes.js";
import { CALME, FX, SON, vib } from "./fx.js";
import { COUL } from "./ouvre.js";
import { crier } from "./cris.js";
import { an, app, att, choisirCarte, dejaVu, demonter, dessin, grande, lAutre, lire, monter, nom, nombre, pied, place, plusTard, rangDe, surErreur, triees, vu } from "./decor.js";
import { el, bouton, toast, ouvrirFeuille, fermerFeuille } from "./outils.js";

const MAX = 3;
const miennes = (e) => e.cachettes.filter((k) => k.de === e.moi && !k.trouve);
export const surprises = (e) => e.joueurs.find((j) => j.user_id === e.moi)?.surprises || 0;
export const indice = (e) => { const n = surprises(e), autre = lAutre(e); return n && autre ? `${autre.prenom} a caché ${n > 1 ? `${n} cartes dans des tâches. Lesquelles ?` : "une carte dans une tâche. Laquelle ?"}` : ""; };
export const etat = (e) => { const n = miennes(e).length; return n ? `${n} carte${r.s(n)} cachée${r.s(n)}` : `Dans une tâche, pour ${lAutre(e)?.prenom || "l'autre"}`; };

export function ouvrir() {
  const e = store.etat(), l = miennes(e);
  if (!l.length) return choisir();
  const reprendre = (k) => async (ev) => {
    ev.currentTarget.disabled = true;
    try { const ok = await store.reprendreCarte(k.id); fermerFeuille(); toast(ok ? `${nom(k.carte)} revient dans ton album.` : "Trop tard, elle vient d'être trouvée !"); } catch (err) { fermerFeuille(); surErreur(err); }
  };
  ouvrirFeuille([el("h3", { className: "centre", textContent: "Tes cartes cachées", tabIndex: -1, autofocus: true }),
    ...l.map((k) => el("div", { className: "cache" }, dessin(k.carte), el("div", {}, el("b", { textContent: k.tache }), k.mot ? el("small", { textContent: `« ${k.mot} »` }) : ""), bouton("Reprendre", reprendre(k)))),
    l.length < MAX ? el("button", { type: "button", className: "bt", onclick: () => choisir(), textContent: "Cacher une autre carte" }) : el("p", { className: "sous centre", textContent: `${MAX} cartes cachées à la fois, pas plus.` }), bouton("Fermer", fermerFeuille)]);
}
function choisir() {
  const e = store.etat();
  choisirCarte({ titre: "Tu caches quoi ?", cartes: triees(e, e.moi), tri: (k) => k.n > 1, nomTri: "En double", videTri: "Pas encore de double. Regarde dans « Toutes ».", choisir: ou, retour: () => (miennes(e).length ? ouvrir() : fermerFeuille()) });
}
function ou(carte) {
  const e = store.etat(), autre = lAutre(e);
  let tache = "";
  const mot = el("input", { placeholder: `Un mot pour ${autre.prenom} (si tu veux)`, maxLength: 80, autocomplete: "off", enterKeyHint: "done", ariaLabel: "Un mot", onkeydown: (ev) => { if (ev.key === "Enter") { ev.preventDefault(); mot.blur(); } } }), puces = el("div", { className: "choix" });
  const cacher = el("button", { type: "button", className: "bt", disabled: true, textContent: "Cacher la carte", onclick: async () => {
    cacher.disabled = true;
    try { await store.cacherCarte(carte, tache, mot.value.trim()); fermerFeuille(); SON.pret(); SON.vent(); toast("C'est caché. Chut !"); } catch (err) { cacher.disabled = false; surErreur(err); }
  } });
  const liste = () => { puces.replaceChildren(...r.propositions(e.taches).map((t) => bouton(t, () => { tache = t; cacher.disabled = false; liste(); }, { className: t === tache ? "on" : "", ariaPressed: String(t === tache) }))); };
  liste();
  ouvrirFeuille([el("h3", { className: "centre", textContent: "Dans quelle tâche ?", tabIndex: -1, autofocus: true }), el("div", { className: "vue petite" }, dessin(carte)), puces, mot,
    el("p", { className: "sous centre", textContent: `${autre.prenom} saura qu'une carte est cachée, mais pas où.${nombre(e, e.moi, carte) === 1 ? " C'est ton seul exemplaire." : ""}` }), cacher, bouton("Retour", choisir)]);
}

export function annoncer(e) {
  const autre = lAutre(e);
  if (!autre) return;
  const cle = "em-surprises-" + e.moi, n = surprises(e), avant = Number(localStorage.getItem(cle)) || 0;
  if (n !== avant) c.garder(cle, n);
  if (n > avant) toast(indice(e));
  const k = e.cachettes.filter((x) => x.trouve && Date.parse(x.trouve) > dejaVu("cachettes")).sort((a, b) => Date.parse(a.trouve) - Date.parse(b.trouve))[0];
  if (!k) return;
  if (k.de !== e.moi) { if (plusTard()) return; vu("cachettes", k.trouve); return void scene(k, autre, nombre(e, e.moi, k.carte) <= 1); }
  vu("cachettes", k.trouve);
  toast(`${autre.prenom} a trouvé ta carte cachée : ${nom(k.carte)} !`);
}

// Dans le noir, on cherche la carte avec le doigt comme une lampe de poche.
async function scene(k, de, neuve) {
  const rang = rangDe(k.carte), C = COUL(rang), emoji = /^\p{Extended_Pictographic}/u.test(k.tache) ? r.emojiDe(k.tache) : "🧹", W = app.clientWidth, H = app.clientHeight;
  const px = W * (0.24 + Math.random() * 0.52), py = H * (0.32 + Math.random() * 0.4), g = grande(k.carte), noir = el("div", { className: "noir" }), dire = el("h1", { textContent: "Il y a quelque chose ici…" });
  const fouillis = Array.from({ length: 34 }, (_, i) => el("i", { textContent: emoji, ariaHidden: "true", style: `left:${((i % 5) + Math.random() * 0.7) * 20}%;top:${(Math.floor(i / 5) + Math.random() * 0.7) * 14}%;transform:rotate(${Math.random() * 90 - 45}deg)` }));
  g.classList.add("perdue"); g.style.cssText = `left:${px}px;top:${py}px`;
  const d = monter("lampe", "Une carte cachée"); d.append(...fouillis.slice(0, 28), g, ...fouillis.slice(28), noir, dire);
  const penchee = "translate(-50%,-50%) rotate(-14deg) scale(.42)";
  g.style.transform = penchee;
  let x = W / 2, y = H * 0.16;
  const eclaire = () => { noir.style.setProperty("--x", x + "px"); noir.style.setProperty("--y", y + "px"); };
  eclaire();
  SON.pret(); SON.vent();
  try {
    await an(noir, [{ opacity: 0 }, { opacity: 1 }], 500);
    if (!CALME) await new Promise((ok) => {
      let dessus = 0, bip = 0, tenu = false, avant = performance.now(), debut = avant, seul = false;
      d.onpointerdown = d.onpointermove = (ev) => { if (seul) return; tenu = true; const b = d.getBoundingClientRect(); x = ev.clientX - b.left; y = ev.clientY - b.top - 34; eclaire(); };   // un peu au-dessus du doigt, pour voir
      const tour = (t) => {
        if (!d.isConnected) return ok();
        const dt = t - avant, loin = Math.hypot(x - px, y - py); avant = t;
        // toujours rien après dix secondes : la lampe y va toute seule
        if (t - debut > 10000 || (!tenu && t - debut > 6000)) seul = true;
        if (seul) { x += (px - x) * 0.045; y += (py - y) * 0.045; eclaire(); }
        if ((bip -= dt) < 0 && (tenu || seul)) { bip = 130 + loin * 2.2; SON.tic(); vib(6); }                     // plus on est près, plus ça bat vite
        dessus = loin < 62 ? dessus + dt : 0;
        dessus > 380 ? ok() : requestAnimationFrame(tour);
      };
      requestAnimationFrame(tour);
    });
    d.onpointerdown = d.onpointermove = null;
    dire.remove();
    d.style.setProperty("--h", c.LUEURS[rang]);
    SON.boum(); vib([60, 30, 90]);
    FX.anneau(px, py, "#fff", 320, 24); FX.feu(px, py, 70, [...C, "#fff"], 900);
    an(noir, [{ opacity: 1 }, { opacity: 0.72 }], 400);
    noir.classList.add("jour"); g.style.zIndex = 4;
    await an(g, [{ transform: penchee }, { transform: "translate(-50%,-50%) rotate(8deg) scale(.6)", offset: 0.25 }, { left: W / 2 + "px", top: H * 0.38 + "px", transform: "translate(-50%,-50%) rotate(0) scale(1.06)", offset: 0.8 }, { left: W / 2 + "px", top: H * 0.38 + "px", transform: "translate(-50%,-50%)" }], 900, { easing: "cubic-bezier(.3,.8,.3,1)" });
    const [cx, cy] = place(g);
    SON.tampon(); SON.gain(Math.min(5, rang)); FX.conf(cx, cy, 60 + rang * 12, [...C, "#fff"], 1000, { a: -1.57, e: 1.6 });
    setTimeout(() => crier(lire(k.carte).x.cle, true), 700);
  } catch (err) { console.error(err); }
  if (k.mot) d.append(el("p", { className: "billet", textContent: k.mot }));
  await att(200);
  await pied(d, nom(k.carte), `${de.prenom} l'avait cachée dans « ${k.tache.replace(/^[^\p{L}\p{N}]+/u, "")} ».${neuve ? " Nouvelle dans ton album !" : ""}`, "Ranger dans l'album");
  demonter(d);
}
