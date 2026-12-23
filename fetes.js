// Les grands moments : une page terminée, 100 cartes, et le lancement de l'app.
import * as c from "./cartes.js";
import { CALME, FX, SON, vib } from "./fx.js";
import { an, att, demonter, monter, pied, place } from "./decor.js";
import { ARC } from "./scenes.js";
import { el } from "./outils.js";
const app = document.getElementById("app"), al = (a, b) => a + Math.random() * (b - a), RESS = "cubic-bezier(.3,1.7,.5,1)";
const html = (t) => { const d = document.createElement("template"); d.innerHTML = t; return d.content.firstElementChild; };      // seulement les dessins de cartes.js

// ---------- Une page de l'album terminée ----------
export async function pageFinie(k) {
  const d = monter("fete", `Page ${k.nom} terminée`), sc = d.querySelector(".sc"), W = app.clientWidth, l = Math.min((W - 60) / 3, app.clientHeight * 0.2);
  const T = el("h1", { textContent: k.nom }), C = k.animaux.map((x) => el("div", { className: "tc" }, html(c.carte(x, k.versions?.get(x.cle) || "a", true)))), g = el("div", { className: "etal", style: `grid-template-columns:repeat(3,${l}px);gap:12px;font-size:${l / 8.5}px` }, ...C);
  d.prepend(el("i", { className: "flou", style: c.photo(k.animaux[0], "a", false) }));
  sc.append(T, g);
  SON.pret(); an(T, [{ transform: "scale(0)" }, { transform: "none" }], 420, { easing: RESS });
  C.forEach((e, i) => an(e, [{ transform: `translateY(${app.clientHeight}px) rotate(${al(-40, 40)}deg)` }, { transform: "none" }], 460, { delay: 150 + i * 80, easing: "cubic-bezier(.2,.8,.3,1.1)" }));
  await att(1050);
  for (const [i, j] of [0, 1, 2, 5, 4, 3].entries()) {
    const e = C[j]; if (!e) continue;
    SON.fil(i); vib(15 + i * 5); FX.anneau(...place(e), "#ffc93c", l); FX.feu(...place(e), 16, ["#ffc93c", "#fff"], 260);
    an(e, [{ transform: "scale(1)", filter: "brightness(1)" }, { transform: "scale(1.16)", filter: "brightness(1.8)" }, { transform: "scale(1)", filter: "brightness(1)" }], 420);
    await att(190);
  }
  await att(220);
  SON.boum(); SON.gain(4); vib([100, 40, 60, 40, 160]); FX.conf(W / 2, app.clientHeight * 0.4, 150, ARC, 1000); FX.pluie(80, ARC);
  if (!CALME) C.forEach((e, i) => e.animate([{ transform: "none" }, { transform: "translateY(-7px)" }], { duration: 620, delay: i * 90, direction: "alternate", iterations: Infinity, easing: "ease-in-out" }));
  await pied(d, "Page terminée !", `+${k.gain} boosters Holo à prendre dans l'album`, "Voir la page");
  demonter(d);
}

// ---------- 100, 200, 300, 400 cartes ----------
export async function cent(n, cles) {
  const d = monter("fete", `${n} cartes`), W = app.clientWidth, H = app.clientHeight, C = el("canvas", { width: 37, height: 22 }), g = C.getContext("2d", { willReadFrequently: true });
  SON.pret(); await document.fonts?.load("700 22px Fredoka").catch(() => {});
  g.font = "700 22px Fredoka"; g.textAlign = "center"; g.fillText(n, 18.5, 19);
  const D = g.getImageData(0, 0, 37, 22).data, P = [];
  for (let y = 0; y < 22; y++) for (let x = 0; x < 37; x++) if (D[(y * 37 + x) * 4 + 3] > 110) P.push([x, y]);
  const p = (W - 24) / 37, haut = H * 0.36 - 11 * p, E = P.map(([x, y], i) => {
    const k = c.lireCarte(cles[i % cles.length]), e = el("i", { className: "grain", style: `left:${12 + x * p}px;top:${haut + y * p}px;width:${p + 0.5}px;height:${p + 0.5}px` }, el("i", { style: c.photo(k.x, k.v, false) }));
    d.append(e);
    an(e, [{ transform: `translate(${al(-W, W)}px,${al(-H, H) * 0.8}px) scale(${al(4, 8)}) rotate(${al(-200, 200)}deg)`, opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: "none", opacity: 1 }], al(1300, 2300), { easing: "cubic-bezier(.5,0,.1,1)" });
    return e;
  });
  SON.monte(2.1);
  await att(2350);
  SON.boum(); SON.gain(5); vib([120, 40, 60, 40, 200]); FX.conf(W / 2, H * 0.36, 170, ARC, 1100); FX.pluie(100, ARC);
  if (!CALME) E.forEach((e, i) => e.animate([{ filter: "brightness(1.5)" }, { filter: "brightness(2.6)", offset: 0.15 }, { filter: "brightness(1.5)", offset: 0.4 }, { filter: "brightness(1.5)" }], { duration: 1500, delay: P[i][0] * 26, iterations: 4 }));
  await pied(d, `${n} cartes !`, "Toutes ces photos sont dans ton album.", "Continuer");
  demonter(d);
}

// ---------- Le lancement ----------
// Une fois par jour et par téléphone. On peut toucher pour passer.
export async function lancement(jour) {
  if (CALME) return;
  try { if (localStorage.getItem("em-lancement") === jour) return; } catch { return; }
  c.garder("em-lancement", jour);
  const N = "lion panda koala ara tigre ourspolaire girafe renard flamant zebre toucan loup".split(" "), L = N.map((k) => c.lireCarte(k + "-a").x);
  await Promise.race([Promise.all([...new Set(L.map((x) => Math.floor(x.i / 30)))].map((i) => { const m = new Image(); m.src = `animaux/v${i}.webp`; return m.decode(); })).catch(() => {}), new Promise((ok) => setTimeout(ok, 900))]);
  if (document.getElementById("ou")) return;
  const W = app.clientWidth, H = app.clientHeight, l = Math.min(W / 3.2, H / 5.6), d = el("div", { className: "lancement", ariaHidden: "true" });
  const C = L.map((x, i) => { const px = ((i % 3) + 0.5) * (W / 3), py = (Math.floor(i / 3) + 0.5) * (H / 4), r = al(-14, 14), e = el("div", { style: `width:${l}px;left:${px - l / 2}px;top:${py - l * 0.67}px` }, html(c.carte(x, "a", false)));
    an(e, [{ transform: `translate(${(px - W / 2) * 3}px,${(py - H / 2) * 3}px) rotate(${r * 6}deg) scale(1.7)`, opacity: 0 }, { transform: `rotate(${r}deg)`, opacity: 1 }], 480, { delay: i * 55 }); d.append(e); return e; });
  const T = el("h1", {}, "Expédition", el("br"), "Ménage"); d.append(T); app.append(d);
  an(T, [{ transform: "scale(0) rotate(-12deg)" }, { transform: "none" }], 460, { delay: 900, easing: RESS });
  setTimeout(() => d.isConnected && FX.conf(W / 2, H / 2, 90, ARC, 800), 1080);
  await Promise.race([att(2150), new Promise((ok) => (d.onclick = ok))]);
  C.forEach((e, i) => an(e, [{}, { transform: `translate(${((i % 3) - 1) * W}px,${(Math.floor(i / 3) - 1.5) * H * 0.7}px) rotate(${al(-60, 60)}deg)` }], 380, { easing: "ease-in", composite: "replace" }));
  await an(d, [{ opacity: 1 }, { opacity: 0 }], 380);
  d.remove();
}
