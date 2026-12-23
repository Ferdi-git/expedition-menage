// Les effets posés sur les cartes et les nombres : flammes, éclairs, dos de carte, chiffres qui roulent.
import { FAITS } from "./faits.js";
import { FICHES, enPoids, enTaille, enVie, enVitesse } from "./fiches.js";
import { nomCarte } from "./cartes.js";
import { aUnCri, crier } from "./cris.js";
import { CALME, FX, SON, vib } from "./fx.js";
import { bouton, el } from "./outils.js";
const al = (a, b) => a + Math.random() * (b - a);

// ---------- Flammes et éclairs autour d'une carte (deux ouvertures de surprises.js) ----------
const MARGE = 0.36;              // ce qui dépasse autour de la carte, en part de sa largeur
export function aura(carte, sorte) {
  if (CALME || !sorte) return;
  const l = carte.offsetWidth, h = carte.offsetHeight, m = l * MARGE, D = Math.min(1.5, devicePixelRatio || 1), c = el("canvas", { className: "aura", ariaHidden: "true" }), g = c.getContext("2d");
  c.width = (l + 2 * m) * D; c.height = (h + 2 * m) * D;
  c.style.cssText = `left:${-m}px;top:${-m}px;width:${l + 2 * m}px;height:${h + 2 * m}px`;
  carte.append(c);
  g.setTransform(D, 0, 0, D, m * D, m * D);            // 0,0 = le coin de la carte
  const cadre = new Path2D(); cadre.rect(-m, -m, l + 2 * m, h + 2 * m); cadre.roundRect(l * 0.035, l * 0.035, l * 0.93, h - l * 0.07, l * 0.06);
  c.force = 0.15;                                       // monte pendant la scène, jusqu'à 1
  const pas = sorte === "flammes" ? flammes(g, l, h, m, c) : foudre(g, l, h, m, c);
  let der = 0;
  const tour = (n) => {
    if (!c.isConnected) return;
    if (n - der > 30) { der = n; g.clearRect(-m, -m, l + 2 * m, h + 2 * m); g.save(); if (c.montree) g.clip(cadre, "evenodd"); pas(n / 1000); g.restore(); }        // 30 images par seconde suffisent ; une fois la carte montrée, jamais sur la photo
    requestAnimationFrame(tour);
  };
  requestAnimationFrame(tour);
  return c;
}
// Une braise dessinée une fois par teinte, puis recopiée : bien plus léger qu'un dégradé par flamme.
let BRAISES;
const braises = () => (BRAISES ||= [[255, 236, 150], [255, 190, 60], [255, 120, 20], [235, 50, 10]].map((k) => {
  const c = el("canvas", { width: 48, height: 48 }), g = c.getContext("2d"), d = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  d.addColorStop(0, `rgba(${k},.9)`); d.addColorStop(0.5, `rgba(${k},.4)`); d.addColorStop(1, `rgba(${k},0)`);
  g.fillStyle = d; g.fillRect(0, 0, 48, 48);
  return c;
}));
function flammes(g, l, h, m, c) {
  const B = braises(); let F = [];
  return (t) => {
    for (let i = 0; i < c.force * 17; i++) {
      const s = Math.floor(al(0, 5)), u = Math.random();
      F.push({ x: s === 0 ? l * 0.02 : s === 1 ? l * 0.98 : u * l, y: s < 2 ? u * h : s < 4 ? h * 0.012 : h * 0.99, t, v: al(0.4, 0.9), s: al(0.05, 0.13) * l, d: al(-0.05, 0.05) * l });
    }
    F = F.filter((p) => t - p.t < p.v);
    g.globalCompositeOperation = "lighter";
    for (const p of F) {
      const q = (t - p.t) / p.v, r = p.s * (1 - q * 0.75);
      g.globalAlpha = 1 - q;
      g.drawImage(B[Math.min(3, Math.floor(q * 4.5))], p.x + p.d * q + Math.sin(t * 9 + p.y) * 4 * q - r, p.y - q * m * (0.5 + c.force * 0.6) - r, r * 2, r * 2.3);
    }
  };
}
function foudre(g, l, h, m, c) {
  let L = [];
  const bord = (s = Math.floor(al(0, 4)), u = Math.random()) => [s === 0 ? 0 : s === 1 ? l : u * l, s === 2 ? 0 : s === 3 ? h : u * h];
  return () => {
    for (let n = 0; n < 3; n++) if (Math.random() < c.force * 0.4) {
      const [a, b] = bord(), long = Math.random() < 0.65, [x, y] = long ? (!c.montree ? bord() : a === 0 || a === l ? [a, b + al(-0.45, 0.45) * h] : [a + al(-0.6, 0.6) * l, b]) : [a + al(-1, 1) * m, b + al(-1, 1) * m], p = [[a, b]], j = long ? m * 0.3 : m * 0.18;
      for (let i = 1; i < 10; i++) p.push([a + ((x - a) * i) / 10 + al(-j, j), b + ((y - b) * i) / 10 + al(-j, j)]);
      L.push({ p: [...p, [x, y]], v: 5 });
    }
    g.lineJoin = "round";
    for (const k of L) {
      for (const [e, s] of [[13, "#3da5ff50"], [6, "#8ccbffbb"], [2.4, "#fff"]]) {
        g.globalAlpha = k.v / 5; g.lineWidth = e; g.strokeStyle = s; g.beginPath();
        for (const q of k.p) g.lineTo(...q);
        g.stroke();
      }
      k.v--;
    }
    L = L.filter((k) => k.v > 0);
  };
}

// ---------- Le dos des cartes ----------
const part = (n, bas, haut) => Math.max(0.04, Math.min(1, Math.log(n / bas) / Math.log(haut / bas)));
export function dos(x, v) {
  const k = FICHES[x.cle], f = v === "e" ? null : FAITS[x.cle], ligne = (nom, valeur, p) => el("div", {}, el("span", { textContent: nom }), el("b", { textContent: valeur }), el("i", {}, el("i", { style: `--p:${p}` })));
  return el("div", { className: "dos" }, el("strong", { textContent: nomCarte(x, v) }),
    f ? [ligne("Taille", enTaille(k.taille), part(k.taille, 0.5, 1400)), ligne("Poids", enPoids(f[0]), part(f[0], 0.00002, 30000)), ligne("Vitesse", enVitesse(f[1]), part(f[1], 0.005, 320)), ligne("Vie", enVie(f[2]), part(f[2], 0.05, 120))] : el("p", { textContent: x.fait }),
    el("p", { className: "ou" }, el("small", { textContent: k.zone === "lg" ? "D'où il vient" : "Où le trouver" }), k.pays),
    aUnCri(x.cle) && v !== "e" ? bouton("Son vrai cri", (ev) => { ev.stopPropagation(); crier(x.cle); }) : "");
}
// Toucher la carte la retourne. `vue` contient déjà le devant.
export function retournable(vue, x, v) {
  const devant = vue.firstElementChild, f = el("div", { className: "tourne" }, devant, dos(x, v));
  vue.append(f);
  let x0 = 0, y0 = 0;
  f.addEventListener("pointerdown", (ev) => { x0 = ev.clientX; y0 = ev.clientY; });
  const tourner = () => { SON.vent(); vib(12); vue.classList.toggle("dedos"); bt.textContent = vue.classList.contains("dedos") ? "Voir la photo" : "Retourner la carte"; };
  f.onclick = (ev) => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 12) tourner(); };      // frotter une gravure n'est pas toucher
  const bt = bouton("Retourner la carte", tourner, { className: "lien" });
  return bt;
}

// ---------- Les chiffres qui roulent ----------
const connus = new Map();
// Un nombre qui roule depuis la dernière valeur montrée sous le même nom.
export function roule(nom, n) {
  const avant = connus.get(nom) ?? n, s = el("span", { className: "roule", role: "img", ariaLabel: String(n) });
  connus.set(nom, n);
  rouler(s, avant, n);
  return s;
}
export function rouler(s, avant, n, ms = 900) {
  const chiffres = [...String(n)], a = String(avant).padStart(chiffres.length, "0").slice(-chiffres.length);
  s.ariaLabel = String(n);
  s.replaceChildren(...chiffres.map((k, i) => {
    if (avant === n || CALME) return el("i", { textContent: k });
    const tours = avant < n ? 10 * Math.min(2, chiffres.length - 1 - i && i ? 1 : chiffres.length - 1 - i ? 0 : 2) : 0, de = Number(a[i]), vers = Number(k) + tours + (Number(k) + tours < de ? 10 : 0), r = el("i", {}, k), b = el("span", { ariaHidden: "true" }, ...Array.from({ length: vers + 1 }, (_, q) => el("span", { textContent: q % 10 })));
    r.append(b); r.className = "va";
    b.animate([{ transform: `translateY(${-de}em)` }, { transform: `translateY(${-vers}em)` }], { duration: ms + (chiffres.length - 1 - i) * -90, easing: "cubic-bezier(.3,.6,.2,1.04)", fill: "both" }).finished.then(() => { b.remove(); r.className = ""; }, () => {});
    return r;
  }));
}
// Des pièces qui volent d'un endroit à l'autre.
export function pieces(de, vers, n, couleur = "#ffc93c") {
  if (CALME || !de || !vers) return;
  const app = document.getElementById("app").getBoundingClientRect(), mi = (k) => { const r = k.getBoundingClientRect(); return [r.left - app.left + r.width / 2, r.top - app.top + r.height / 2]; };
  FX.vole(...mi(de), mi(vers), Math.min(30, 6 + n), couleur);
}
