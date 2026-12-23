// L'app prend les couleurs d'une carte : la teinte la plus présente de la photo donne le fond, une autre teinte de la photo donne les boutons vifs.
// Clarté et force sont fixées ici, pour que tout reste lisible quelle que soit la photo. Rangé sur le téléphone (themes.js).
import { fichier } from "./cartes.js";
import { charge } from "./scenes.js";
import { cadre } from "./surprises.js";
function teintes(im, x, v) {
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }), H = new Float32Array(36);
  c.width = 30; c.height = 40;
  g.drawImage(im, ...cadre(im, x, v), 0, 0, 30, 40);
  const D = g.getImageData(0, 0, 30, 40).data;
  let gris = 0;
  for (let i = 0; i < D.length; i += 4) {
    const [r, b, l] = [D[i], D[i + 1], D[i + 2]].map((k) => k / 255), M = Math.max(r, b, l), m = Math.min(r, b, l), d = M - m, s = M ? d / M : 0;
    if (s < 0.22 || M < 0.18) { gris++; continue; }
    const h = (M === r ? ((b - l) / d + 6) % 6 : M === b ? (l - r) / d + 2 : (r - b) / d + 4) * 60, px = (i / 4) % 30, py = Math.floor(i / 120), milieu = 1.4 - Math.hypot(px / 15 - 1, py / 20 - 1) * 0.7;
    H[Math.floor(h / 10) % 36] += s * s * M * milieu;        // les couleurs vives et l'animal, au milieu, comptent plus
  }
  const doux = [...H].map((n, i) => n + (H[(i + 1) % 36] + H[(i + 35) % 36]) * 0.6), a = doux.indexOf(Math.max(...doux)), ecart = (i) => Math.min(Math.abs(i - a), 36 - Math.abs(i - a));
  const loin = doux.map((n, i) => (ecart(i) >= 5 ? n : 0)), b = loin.indexOf(Math.max(...loin));
  return { h: a * 10 + 5, h2: loin[b] > doux[a] * 0.06 ? b * 10 + 5 : (a * 10 + 185) % 360, terne: gris / 1200 > 0.93 || doux[a] < 2 };
}
const hsl = (h, s, l) => { const f = (n) => { const k = (n + h / 30) % 12, c = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, "0"); }; return "#" + f(0) + f(8) + f(4); };
export async function couleursDe(x, v) {
  const im = await charge(fichier(x, v));
  if (!im) return null;
  const { h, h2, terne } = teintes(im, x, v), s = terne ? 0.12 : 0.95, e = hsl(h, terne ? 0.1 : 0.6, 0.12), clair = h > 40 && h < 190 ? 0.64 : 0.77;
  return { "--bg": hsl(h, s, clair), "--ink": e, "--pi": e, "--bt": e, "--b2i": e, "--nuit": e, "--gr": hsl(h, terne ? 0.04 : 0.16, 0.4), "--pu": hsl(h, s, 0.88), "--slot": hsl(h, s * 0.8, clair - 0.12), "--sli": hsl(h, terne ? 0.15 : 0.7, 0.2), "--vif": hsl(h, s, clair), "--ac": hsl(h2, 0.72, h2 > 40 && h2 < 200 ? 0.27 : 0.42), "--pk": hsl(h2, 0.72, h2 > 40 && h2 < 200 ? 0.27 : 0.42) };
}
