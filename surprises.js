// Les ouvertures au hasard : quand une belle carte arrive, une de ces scènes est tirée au sort, jamais deux fois la même de suite.
// Chacune reçoit les outils de l'ouverture (voir scenes.js) et finit avec la carte posée face visible.
// Règle de Ferdi : si une scène demande un geste, elle attend ce geste, sans limite de temps. Jamais de fin toute seule.
import { ANIMAUX_LISTE, carte, fichier, garder, photo } from "./cartes.js";
import { CALME, FX, SON, vib } from "./fx.js";
import { charge, suivre, toileDe, toucher } from "./scenes.js";
import { aura } from "./effets.js";
import { cadeau, coffre, energie, feuilles, lampe, secouer, zip } from "./mains.js";
const app = document.getElementById("app"),
  RESS = "cubic-bezier(.3,1.7,.5,1)",
  al = (a, b) => a + Math.random() * (b - a),
  borne = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n)),
  DOS = '<div class="do">Animaux<br>du monde</div>';
// un élément posé sur la carte (nettoyé avec la scène)
export const pose = (parent, classe, style = "", dedans = "") => {
  const e = document.createElement("div");
  e.className = "sup " + classe;
  e.style.cssText = style;
  e.innerHTML = dedans;
  parent.append(e);
  return e;
};
// f(secondes) à chaque image, jusqu'à false ou jusqu'à ce que `tant` ait disparu
export const boucle = (tant, f) =>
  new Promise((ok) => {
    let t0;
    const tour = (n) => {
      t0 ??= n;
      if (!tant.isConnected || f((n - t0) / 1000) === false) return ok();
      requestAnimationFrame(tour);
    };
    requestAnimationFrame(tour);
  });
// La carte arrive : le bouquet entier pour un légendaire, plus court pour les autres.
export async function arrive({ e, r, C, w, an, flash, secoue, bouquet, lieu: [cx, cy] }, de = "scale(.7)") {
  e.style.visibility = "";
  an(e, [{ transform: de }, { transform: "scale(1.1)", offset: 0.55 }, { transform: "scale(.97)", offset: 0.8 }, { transform: "none" }], 480);
  if (r > 3) bouquet();
  else {
    SON.boum();
    SON.gain(r);
    vib([50, 30, 70]);
    flash(320, 0.6);
    secoue(11, 360);
    FX.anneau(cx, cy, C[0], 340, 22);
    FX.feu(cx, cy, 80, C, 820);
    FX.conf(cx, cy, 40, [...C, "#fff"], 820);
  }
  await w(330);
}

// Neuf morceaux qui s'assemblent.
async function puzzle(o) {
  const { dk, x, v, C, w, an, lieu: [cx, cy, l, h] } = o,
    M = Array.from({ length: 9 }, (_, i) => {
      const c = i % 3, g = Math.floor(i / 3),
        m = pose(dk, "mor", `left:${(c * 100) / 3}%;top:${(g * 100) / 3}%;width:${100 / 3 + 0.3}%;height:${100 / 3 + 0.3}%`, `<div style="left:${-c * 100}%;top:${-g * 100}%">${carte(x, v, true)}</div>`);
      m.de = `translate(${al(-0.42, 0.42) * l}px,${al(-0.45, 0.6) * h}px) rotate(${[-180, 90, 180, 270][Math.floor(al(0, 4))]}deg) scale(.7)`;
      an(m, [{ transform: m.de, opacity: 0 }, { transform: m.de, opacity: 1 }], 320);
      return m;
    });
  SON.vent();
  await w(520);
  for (const [k, i] of [6, 0, 8, 2, 7, 3, 1, 5, 4].entries()) {
    an(M[i], [{ transform: M[i].de }, { transform: "scale(1.12)", offset: 0.8 }, { transform: "none" }], 400).then(() => {
      if (!M[i].isConnected) return;
      SON.fil(k);
      vib(12);
      FX.feu(cx + ((i % 3) - 1) * (l / 3), cy + (Math.floor(i / 3) - 1) * (h / 3), 7, C, 220);
    });
    await w(i === 5 ? 480 : 200);
  }
  await w(430);
  M.forEach((m) => m.remove());
  await arrive(o, "scale(1)");
}

// Le dos est fait de lamelles qui pivotent.
async function store(o) {
  const { dk, x, v, w, an } = o, N = 9,
    face = (i, dedans, s = "") => `<div class="cote" style="${s}"><div style="top:${-i * 100}%;height:${N * 100}%">${dedans}</div></div>`,
    M = Array.from({ length: N }, (_, i) => pose(dk, "lam", `top:${(i * 100) / N}%;height:${100 / N + 0.7}%`, `<div>${face(i, DOS)}${face(i, carte(x, v, true), "transform:rotateX(180deg)")}</div>`));
  await w(450);
  for (const [i, m] of M.entries()) {
    an(m.firstChild, [{ transform: "rotateX(0)" }, { transform: "rotateX(-180deg)" }], 800, { easing: RESS });
    SON.fil(i);
    vib(9);
    await w(120);
  }
  await w(700);
  M.forEach((m) => m.remove());
  await arrive(o, "scale(1)");
}

// Un détail minuscule, puis l'image recule.
async function zoom(o) {
  const { e, fond, x, v, inf, w, q, lieu: [cx, cy, l, h] } = o,
    im = await q(charge(fichier(x, v)));
  if (!im) return arrive(o);
  const [sx, sy, sw, sh] = cadre(im, x, v), { g, W, H, anime } = toileDe(fond), px = al(0.36, 0.64), py = al(0.26, 0.46), t0 = performance.now();
  inf.innerHTML = '<p class="appel">Qui est-ce ?</p>';
  let recule = 0;
  anime((n) => {
    // z : largeur de la photo à l'écran, le point (px, py) glisse vers sa place
    const t = (n - t0) / 2900, k = recule ? 1 - (1 - borne((n - recule) / 420)) ** 3 : 0, z0 = l * (11 - 6 * borne(t)), z = z0 + (l - z0) * k, a = (z * 4) / 3,
      X = W / 2 + (cx - W / 2) * k - (px + (0.5 - px) * k) * z, Y = H * 0.45 + (cy - H * 0.45) * k - (py + (0.5 - py) * k) * a;
    g.drawImage(im, sx, sy, sw, sh, X, Y, z, a);
  });
  for (let i = 0; i < 4; i++) {
    SON.coeur();
    vib([25, 90, 30]);
    await w(700);
  }
  inf.innerHTML = "";
  recule = performance.now();
  SON.vent();
  await w(400);
  fond.querySelector("canvas").remove();
  await arrive(o, "scale(1)");
}
// Où est la photo d'une carte dans son fichier : [gauche, haut, largeur, hauteur]
export function cadre(im, x, v) {
  const seule = /^animaux\/g\d/.test(fichier(x, v)) ? 0 : 1, p = "123".indexOf(v);
  if (!seule) return [v === "b" ? im.width / 2 : 0, ((x.i % 3) * im.height) / 3, im.width / 2, im.height / 3];
  return p < 0 ? [0, 0, im.width, im.height] : [(p * im.width) / 3, 0, im.width / 3, im.height];
}

// La mise au point cherche l'animal dans le viseur, puis on appuie pour prendre la photo. Le flou est une photo minuscule agrandie : léger pour le téléphone.
async function appareil(o) {
  const { d, fond, x, v, inf, q, w, an, flash } = o, im = await q(charge(fichier(x, v)));
  if (!im) return arrive(o);
  const cad = cadre(im, x, v), petit = document.createElement("canvas"), { g, W, H, anime } = toileDe(fond), t0 = performance.now();
  petit.width = 15;
  petit.height = 20;
  petit.getContext("2d").drawImage(im, ...cad, 0, 0, 15, 20);
  const vis = pose(d, "viseur", "", "<i></i><i></i><i></i><i></i><b></b><em></em>"), rond = vis.querySelector("b");
  let flou = 1;
  anime((n) => {
    const t = (n - t0) / 1000;
    flou = t < 1 ? 1 - t * 0.75 : t < 1.6 ? 0.25 + (t - 1) * 0.9 : borne(0.79 - (t - 1.6) * 1.15);
    const h = Math.max(H, (W * 4) / 3) * (1.12 + flou * 0.12), l = (h * 3) / 4, X = (W - l) / 2 + Math.sin(t * 2.4) * 12, Y = (H - h) / 2 + Math.cos(t * 1.9) * 9;
    g.drawImage(im, ...cad, X, Y, l, h);
    g.globalAlpha = Math.sqrt(flou);
    if (flou) g.drawImage(petit, X, Y, l, h);
    rond.style.transform = `translate(-50%,-50%) scale(${1 + flou * 0.6})`;
    rond.classList.toggle("net", !flou);
  });
  for (const t of [0, 1000, 600]) {
    await w(t);
    SON.vent();
  }
  await w(720);
  SON.tic();
  await w(130);
  SON.tic();
  vis.classList.add("prete");
  inf.innerHTML = '<p class="appel">Prends la photo</p>';
  await toucher(o);
  inf.innerHTML = "";
  SON.declic();
  vib([30, 40, 60]);
  an(vis, [{ opacity: 1 }, { opacity: 0 }], 120);
  flash(480);
  fond.querySelector("canvas").remove();
  vis.remove();
  await arrive(o, "scale(1.5) rotate(5deg)");
}

// Du bruit doux, de 0 à 1, pour que le feu avance de façon irrégulière.
function bruit(l, h) {
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  c.width = l;
  c.height = h;
  for (const [k, a] of [[5, 1], [13, 0.42], [34, 0.24]]) {
    const p = document.createElement("canvas"), m = p.getContext("2d"), n = Math.round((k * h) / l), I = m.createImageData((p.width = k), (p.height = n));
    for (let i = 0; i < I.data.length; i += 4) I.data[i] = I.data[i + 1] = I.data[i + 2] = Math.random() * 255, (I.data[i + 3] = 255);
    m.putImageData(I, 0, 0);
    g.globalAlpha = a;
    g.drawImage(p, 0, 0, l, h);
  }
  const D = g.getImageData(0, 0, l, h).data, R = new Float32Array(l * h);
  let bas = 255, haut = 0;
  for (let i = 0; i < R.length; i++) (bas = Math.min(bas, D[i * 4])), (haut = Math.max(haut, D[i * 4]));
  for (let i = 0; i < R.length; i++) R[i] = (D[i * 4] - bas) / (haut - bas || 1);
  return R;
}
// Le dos se consume du bas vers le haut.
async function brule(o) {
  const { d, dk, e, w, q, lieu: [cx, cy, l, h] } = o, L = 165, H = 220, N = bruit(L, H), c = pose(dk, "feu").appendChild(document.createElement("canvas")), g = c.getContext("2d"), I = g.createImageData((c.width = L), (c.height = H)), sty = getComputedStyle(d);
  // le dos de la carte, redessiné en petit
  g.fillStyle = "#fff";
  g.fillRect(0, 0, L, H);
  const holo = d.classList.contains("holo"), fd = g.createLinearGradient(0, 0, L, H);
  (holo ? ["#bfd4ff", "#ffd0e4", "#c9ffe6"] : d.classList.contains("dore") ? ["#ffe98a", "#e89a00", "#fff3b8"] : [sty.getPropertyValue("--pk").trim() || "#e8384f"]).forEach((k, i, t) => fd.addColorStop(t.length > 1 ? i / 2 : 0, k));
  g.fillStyle = fd;
  g.fillRect(6, 6, L - 12, H - 12);
  g.fillStyle = holo || d.classList.contains("dore") ? "#231a10" : "#fff";
  g.font = "700 18px Fredoka";
  g.textAlign = "center";
  g.fillText("Animaux", L / 2, H / 2 - 4);
  g.fillText("du monde", L / 2, H / 2 + 16);
  const F = g.getImageData(0, 0, L, H).data, J = I.data;
  J.set(F);
  await w(350);
  SON.monte(2);
  e.style.visibility = "";
  let cran = 0;
  await q(
    boucle(c, (t) => {
      const s = -0.12 + (t / 2.2) * 1.32;
      for (let p = 0; p < N.length; p++) {
        const y = (p / L) | 0, k = N[p] * 0.62 + (1 - y / H) * 0.38 - s, i = p * 4;
        if (k < 0) J[i + 3] = 0;
        else if (k < 0.025) (J[i] = 255), (J[i + 1] = 230), (J[i + 2] = 130);
        else if (k < 0.1) {
          const b = 1 - k / 0.1, z = Math.max(0, 1 - Math.max(0, b - 0.25) * 1.5);
          J[i] = F[i] * z + 190 * b;
          J[i + 1] = F[i + 1] * z * (1 - b) + 95 * b * b;
          J[i + 2] = F[i + 2] * z * (1 - b);
        }
      }
      g.putImageData(I, 0, 0);
      if (t < 2.1) FX.feu(cx + al(-0.45, 0.45) * l, cy + h * (0.45 - (t / 2.2) * 0.85), 2, ["#ffb300", "#ff5a1f", "#fff"], 170, { a: -1.57, e: 0.8, g: -160 });
      if (t * 6 > cran) (cran = Math.floor(t * 6) + 1), vib(10 + cran);
      return t < 2.3;
    }),
  );
  c.parentNode.remove();
  await arrive(o, "scale(1)");
}

// Trois coups, et la vitre éclate. Les fissures partent de l'endroit du premier coup.
async function verre(o) {
  const { d, dk, inf, w, an, flash, secoue, lieu: [cx, cy, l, h] } = o, entiere = pose(dk, "vitre", "", DOS);
  inf.innerHTML = '<p class="appel">Casse la vitre</p>';
  const [ix, iy] = (await toucher(o)).map((n, i) => borne(n, [cx, cy][i] - [l, h][i] * 0.25, [cx, cy][i] + [l, h][i] * 0.25));
  const B = 11, R = [0, 0.17, 0.42, 2], A = Array.from({ length: B }, (_, i) => ((i + al(-0.3, 0.3)) / B) * 6.283), X = 50 + ((ix - cx) / l) * 100, Y = 50 + ((iy - cy) / h) * 100,
    pt = (i, r) => [X + Math.cos(A[i % B]) * R[r] * 100 * (1 + 0.25 * Math.sin((i % B) * 7 + r)), Y + Math.sin(A[i % B]) * R[r] * 75 * (1 + 0.25 * Math.sin((i % B) * 7 + r))],
    v = pose(dk, "vitre"), M = [];
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < B; i++) {
      const P = r ? [pt(i, r), pt(i + 1, r), pt(i + 1, r + 1), pt(i, r + 1)] : [[X, Y], pt(i, 1), pt(i + 1, 1)], m = document.createElement("div");
      m.style.clipPath = `polygon(${P.map((p) => p.map((z) => z.toFixed(1) + "%").join(" ")).join(",")})`;
      m.innerHTML = DOS + `<i style="background:linear-gradient(${al(0, 360)}deg,#fff5,#fff0 60%)"></i>`;
      m.c = [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length];
      v.append(m);
      M.push(m);
    }
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = l * 1.5;
  c.height = h * 1.5;
  v.append(c);
  g.scale(c.width / 100, c.height / 100);
  g.strokeStyle = "#fff";
  g.lineWidth = 0.55;
  entiere.remove();
  for (let k = 1; k < 4; k++) {
    if (k > 1) await toucher(o);
    SON.fissure(k - 1);
    vib([40 + k * 20, 30, 30]);
    secoue(6 + k * 6, 260);
    FX.feu(ix, iy, 12 * k, ["#fff", "#cfe8ff"], 280 + k * 60);
    if (k === 3) break;
    g.beginPath();
    for (let i = 0; i < B; i++) {
      g.moveTo(X, Y);
      g.lineTo(...pt(i, k));
      if (k > 1 || i % 2) g.lineTo(...pt(i + 1, k));
    }
    g.stroke();
    v.style.setProperty("--e", k * 0.3);
  }
  inf.innerHTML = "";
  c.remove();
  SON.fissure(3);
  flash(280);
  const fini = Promise.all(
    M.map((m) => {
      const x = m.c[0] - X, y = m.c[1] - Y, z = al(1.5, 3);
      m.style.transformOrigin = m.c.map((k) => k + "%").join(" ");
      return an(m, [{ transform: "none" }, { transform: `translate(${x * z * 1.6}px,${y * z * 1.3 - 40}px) rotate3d(${al(-1, 1)},${al(-1, 1)},.4,${al(120, 300)}deg)`, offset: 0.4 }, { transform: `translate(${x * z * 2.6}px,${app.clientHeight * 0.75}px) rotate3d(1,1,.4,500deg)` }], al(850, 1300), { easing: "cubic-bezier(.2,.6,.6,.9)" });
    }),
  );
  fini.then(() => v.remove());
  await arrive(o, "scale(1)");
}

const vignette = (x) => photo(x, "a", false),
  auHasard = (n, sauf) => ANIMAUX_LISTE.filter((k) => k.rang < 6 && k !== sauf).sort(() => Math.random() - 0.5).slice(0, n);
const planches = () => Promise.all(Array.from({ length: Math.ceil(ANIMAUX_LISTE.length / 30) }, (_, i) => charge(`animaux/v${i}.webp`)));

// Trois rouleaux qui s'arrêtent sur le même animal.
async function rouleaux(o) {
  const { d, x, C, w, q, an, lieu: [, cy] } = o;
  await q(planches());
  const W = app.clientWidth, L = Math.min(118, (W - 48) / 3), HA = L * 1.12, N = auHasard(11, x), boite = pose(d, "rouleaux", `top:${cy - HA * 1.5}px;height:${HA * 3}px;--l:${L}px;--ha:${HA}px`),
    R = [0, 1, 2].map((i) => {
      const n = 20 + i * 7, l = Array.from({ length: n }, () => N[Math.floor(Math.random() * N.length)]), c = document.createElement("div");
      l[2] = x;
      c.innerHTML = `<div>${l.map((k) => `<span><i style="${vignette(k)}"></i></span>`).join("")}</div>`;
      boite.append(c);
      return an(c.firstChild, [{ transform: `translateY(${-(n - 3) * HA}px)` }, { transform: `translateY(${-HA}px)` }], 1500 + i * 600, { easing: "cubic-bezier(.15,.5,.25,1.05)" }).then(() => {
        if (!c.isConnected) return;
        SON.cran(i + 1);
        vib(30);
        an(c, [{ transform: "none" }, { transform: "scale(1.07)" }, { transform: "none" }], 220);
        FX.feu(W / 2 + (i - 1) * (L + 8), cy, 18, C, 320);
      });
    });
  boite.append(document.createElement("b"));
  const tic = boucle(boite, (() => { let der = 0; return (t) => { if (t > der) { SON.tic(); der = t + 0.07 + t * 0.05; } return t < 2.3; }; })());
  await q(Promise.all([...R, tic]));
  await w(280);
  an(boite, [{ opacity: 1 }, { opacity: 0, transform: "scale(1.2)" }], 260).then(() => boite.remove());
  await arrive(o, "scale(0) rotate(-25deg)");
}

// Toutes les cartes tourbillonnent, une seule s'arrête.
async function tornade(o) {
  const { d, x, w, q, lieu: [cx, cy] } = o;
  await q(planches());
  const N = auHasard(42, x), W = app.clientWidth, H = app.clientHeight, B = pose(d, "tornade"), C = N.map((k, i) => {
    const c = document.createElement("i");
    c.style.cssText = vignette(k);
    B.append(c);
    return [c, i * 2.4, (i / N.length) * H * 0.86 - H * 0.43];
  });
  SON.monte(2.2);
  for (let i = 0; i < 4; i++) setTimeout(() => B.isConnected && (SON.vent(), vib(12)), i * 520);
  await q(
    boucle(B, (t) => {
      const s = borne(t / 0.7), k = t > 1.9 ? (t - 1.9) * 5 : 0;
      for (const [c, a0, y] of C) {
        const a = a0 + t * 4.6, r = (W * 0.15 + (y + H * 0.43) * 0.3) * s * (1 + k), z = Math.sin(a);
        c.style.transform = `translate(${cx + Math.cos(a) * r}px,${cy + y * s * (1 + k * 0.4)}px) translate(-50%,-50%) scale(${0.75 + z * 0.35}) rotateY(${Math.cos(a) * 60}deg)`;
        c.style.zIndex = z > 0 ? 2 : 1;
        c.style.opacity = borne(1 - k * 0.7);
      }
      return t < 2.3;
    }),
  );
  B.remove();
  await arrive(o, "scale(.2) rotate(200deg)");
}

// La carte arrive sous trois ballons à éclater, un par un, au doigt. À côté, ils se balancent.
async function ballons(o) {
  const { d, inf, w, q, an, lieu: [cx, cy, l, h] } = o, K = l * 0.27, haut = Math.max(cy - h * 0.1, l * 0.52 + K * 0.6 + 62), G = pose(d, "ballons", `left:${cx}px;top:${haut}px;--l:${l}px`, `<div class="dessous">${DOS}</div>`);      // jamais sous les boutons du haut
  inf.style.transform = `translateY(${haut - cy + h * 0.1}px)`;
  d.classList.add("ciel-bleu");
  // [couleur, x, y] du centre de chaque ballon, la ficelle rejoint le haut de la petite carte
  const N = [["#e8384f", -0.34, -0.52], ["#ffc93c", 0.02, -0.66], ["#3ddc84", 0.36, -0.5]].map(([c, bx, by]) => {
    const X = bx * l, Y = by * l, y1 = 0.12 * l, L = Math.hypot(X, y1 - Y - K * 0.6), b = document.createElement("div");
    b.style.cssText = `left:${X - K / 2}px;top:${Y - K * 0.6}px;width:${K}px;height:${K * 1.2}px;--c:${c}`;
    b.innerHTML = `<i style="height:${L}px;transform:rotate(${Math.atan2(X, y1 - Y - K * 0.6) * 57.3}deg)"></i><b></b>`;
    G.append(b);
    return { b, c };
  });
  SON.vent();
  boucle(G, (t) => {
    if (G.tombe) return false;
    G.style.transform = `translate(${Math.sin(t * 1.6) * 8}px,${borne(1 - t / 1) ** 2 * app.clientHeight * 0.9 + Math.sin(t * 2.4) * 8}px)`;
  });
  await w(1000);
  inf.innerHTML = '<p class="appel">Éclate les ballons</p>';
  const reste = [...N], ou = ({ b }) => { const r = b.getBoundingClientRect(), a = app.getBoundingClientRect(); return [r.left - a.left + r.width / 2, r.top - a.top + r.height / 2]; };
  while (reste.length) {
    let k;
    await toucher(o, (x, y) => {
      const loin = (n) => Math.hypot(x - ou(n)[0], y - ou(n)[1]);
      k = [...reste].sort((m, n) => loin(m) - loin(n))[0];
      if (loin(k) < K * 0.85) return true;
      SON.tic();
      reste.forEach(({ b }, i) => an(b, [{ rotate: "0deg" }, { rotate: `${i % 2 ? 9 : -9}deg` }, { rotate: `${i % 2 ? -5 : 5}deg` }, { rotate: "0deg" }], 420));
      return false;
    });
    const [x, y] = ou(k);
    reste.splice(reste.indexOf(k), 1);
    k.b.remove();
    SON.pop();
    vib(35);
    FX.conf(x, y, 30, [k.c, "#fff"], 460);
  }
  await w(120);
  inf.innerHTML = inf.style.transform = "";
  G.tombe = true;
  await q(an(G, [{ transform: "none" }, { transform: "translateY(-30px) rotate(20deg)", offset: 0.3 }, { transform: `translateY(${app.clientHeight}px) rotate(120deg)` }], 480, { easing: "ease-in" }));
  G.remove();
  d.classList.remove("ciel-bleu");
  await arrive(o, `translateY(${app.clientHeight * 0.7}px) rotate(-90deg)`);
}

// L'œuf : pour les oiseaux, les reptiles et les bébés.
async function oeuf(o) {
  const { d, dk, w, an, flash, inf, lieu: [cx, cy] } = o, Z = [[0, 52], [12, 44], [25, 54], [38, 43], [52, 55], [65, 44], [78, 53], [90, 44], [100, 51]], pts = (l) => l.map((p) => p.map((k) => k + "%").join(" ")).join(","),
    b = pose(dk, "oeuf", "", `<i style="clip-path:polygon(0 0,100% 0,${pts([...Z].reverse().map(([a, b]) => [a, b + 1.5]))})"></i><i style="clip-path:polygon(${pts(Z)},100% 100%,0 100%)"></i><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path fill="none"/></svg>`), [haut, bas, svg] = b.children;
  an(b, [{ transform: `translateY(${-app.clientHeight * 0.8}px)` }, { transform: "scale(1.08,.9)", offset: 0.7 }, { transform: "none" }], 480, { easing: "ease-in" });
  await w(500);
  SON.tampon();
  inf.innerHTML = '<p class="appel">Toque sur l’œuf</p>';
  for (let i = 1; i < 4; i++) {
    await toucher(o);
    const k = [0, 1, 2, 4][i];
    svg.firstChild.setAttribute("d", "M" + Z.slice(4 - k, 5 + k).map((p) => p.join(" ")).join("L"));
    an(b, [{ transform: "none" }, { transform: `rotate(${-5 * i}deg)` }, { transform: `rotate(${5 * i}deg)` }, { transform: `rotate(${-3 * i}deg)` }, { transform: "none" }], 380);
    SON.fissure(i - 1);
    SON.couic(i);
    vib([20 + i * 12, 40, 20]);
    FX.feu(cx, cy, 9 * i, ["#fff2d6", "#fff"], 230);
  }
  inf.innerHTML = "";
  await w(480);
  svg.remove();
  flash(300, 0.8);
  an(haut, [{ transform: "none", opacity: 1 }, { transform: "translate(70px,-300px) rotate(60deg)", opacity: 0 }], 650);
  an(bas, [{ transform: "none" }, { transform: `translateY(${app.clientHeight * 0.7}px)` }], 650, { easing: "ease-in" }).then(() => b.remove());
  await arrive(o, "translateY(24%) scale(.2)");
}

// La carte est prise sous le givre : on frotte pour la libérer.
async function glace(o) {
  const { d, dk, e, C, inf, q, an, w, lieu: [cx, cy, l, h] } = o, L = 300, M = 400, c = pose(dk, "givre").appendChild(document.createElement("canvas")), g = c.getContext("2d");
  c.width = L;
  c.height = M;
  const N = bruit(75, 100), p = document.createElement("canvas"), I = p.getContext("2d").createImageData((p.width = 75), (p.height = 100));
  N.forEach((k, i) => I.data.set([205 + k * 45, 228 + k * 24, 246 + k * 9, 248], i * 4));
  p.getContext("2d").putImageData(I, 0, 0);
  g.drawImage(p, 0, 0, L, M);
  g.strokeStyle = "#fffb";
  g.lineWidth = 1.3;
  const branche = (x, y, a, n, k) => {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * n, y + Math.sin(a) * n);
    g.stroke();
    if (k) for (let i = 0.3; i < 1; i += 0.23) for (const s of [-1, 1]) branche(x + Math.cos(a) * n * i, y + Math.sin(a) * n * i, a + s * 0.95, n * 0.42 * (1.1 - i * 0.5), k - 1);
  };
  for (let i = 0; i < 26; i++) branche(al(0, L), al(0, M), al(0, 6.28), al(28, 72), 2);
  e.style.visibility = "";
  an(dk, [{ transform: "scale(.9)" }, { transform: "none" }], 260);
  SON.cran(2);
  inf.innerHTML = '<p class="appel">Frotte la glace</p>';
  g.globalCompositeOperation = "destination-out";
  g.lineCap = "round";
  const vus = new Set();
  let der = null, note = 0;
  const frotte = (x, y) => {
    const [a, b] = der || [x, y];
    for (const [k, t] of [[84, 0.35], [58, 1]]) {
      g.globalAlpha = t;
      g.lineWidth = k;
      g.beginPath();
      g.moveTo(a, b);
      g.lineTo(x, y + 0.1);
      g.stroke();
    }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 12; j++) if (Math.hypot(i * 33 + 17 - x, j * 33 + 17 - y) < 40) vus.add(i * 12 + j);
    der = [x, y];
    if (Math.floor(vus.size / 8) > note) {
      note = Math.floor(vus.size / 8);
      SON.fil(note);
      vib(8);
      FX.ronds(cx + (x / L - 0.5) * l, cy + (y / M - 0.5) * h, 3, ["#fff", "#bfe3ff"], 200);
    }
  };
  await q(new Promise((ok) => {
    const fin = suivre(d, (sorte, x, y) => {
      if (sorte === "haut") return void (der = null);
      frotte(((x - cx) / l + 0.5) * L, ((y - cy) / h + 0.5) * M);
      if (vus.size < 108 * 0.74) return;
      fin();
      ok();
    });
  }));
  inf.innerHTML = "";
  an(c, [{ opacity: 1 }, { opacity: 0 }], 260).then(() => c.parentNode?.remove());
  FX.ronds(cx, cy, 40, ["#fff", "#bfe3ff", "#8ccbff"], 520);
  await arrive(o, "scale(1)");
}
// La carte s'embrase, ou se charge d'éclairs, de plus en plus fort, puis se retourne d'un coup. L'effet reste jusqu'à la carte suivante.
const charger = (sorte) => async (o) => {
  const { dk, e, f, C, w, an, flash, secoue, lieu: [cx, cy, l, h] } = o, feu = sorte === "flammes", K = feu ? ["#ffb300", "#ff5a1f", "#fff"] : ["#8ccbff", "#3da5ff", "#fff"], b = pose(dk, "charge"), c = aura(b, sorte);
  e.style.visibility = "";
  f.style.transform = "none";
  SON.monte(2.3);
  for (let i = 0; i < 6; i++) {
    c.force = 0.2 + i * 0.16;
    vib([12 + i * 7, 40, 12 + i * 5]);
    if (feu) FX.feu(cx + al(-0.4, 0.4) * l, cy + h * 0.45, 6 + i * 2, K, 260, { a: -1.57, e: 1, g: -200 });
    else {
      SON.fissure(i % 3);
      flash(110, 0.12 + i * 0.05);
      FX.feu(cx + (i % 2 ? 0.5 : -0.5) * l, cy + al(-0.4, 0.4) * h, 8 + i * 2, K, 300);
    }
    an(e, [0, 1, 2, 3, 4, 5].map((n) => ({ transform: n > 4 ? "none" : `translate(${al(-1, 1) * (i + 1) * 1.3}px,${al(-1, 1) * (i + 1)}px) scale(${1 + i * 0.012})` })), 380);
    await w(390);
  }
  c.force = 1.7;
  secoue(9, 320);
  SON.vent();
  an(f, [{ transform: "none" }, { transform: "rotateY(540deg)" }], 460, { easing: "cubic-bezier(.4,.1,.3,1)" });
  await w(370);
  f.style.transform = "rotateY(180deg)";
  c.montree = true;
  FX.feu(cx, cy, 60, K, 900);
  await arrive(o, "scale(1.12)");
  c.force = 0.35;
};

export const SURPRISES = { flammes: charger("flammes"), foudre: charger("foudre"), puzzle, store, zoom, appareil, brule, verre, rouleaux, tornade, ballons, oeuf, glace, feuilles, cadeau, lampe, zip, energie, coffre, secouer };
// Choix de Ferdi : les plus spectaculaires pour Légendaire, Mythique et Fantastique, les plus simples pour Épique et Rare.
export const GRANDES = ["flammes", "foudre", "brule", "verre", "tornade", "rouleaux", "glace", "energie", "coffre", "secouer"], SIMPLES = ["puzzle", "store", "zoom", "appareil", "ballons", "oeuf", "feuilles", "cadeau", "lampe", "zip"];
const nid = (x) => x.groupe === "o" || x.groupe === "r";
let recentes = [];
try { recentes = JSON.parse(localStorage.getItem("em-scenes")) || []; } catch { /* jamais rangé */ }
export const force = { nom: null };        // pour les tests : la prochaine scène
// Quelle scène pour cette carte ? null = son ouverture habituelle (les battements du Légendaire, la foule du Mythique, la légende du Fantastique, ou la carte qui se retourne).
// Alt art et panorama gardent toujours la leur ; un bébé sort d'un œuf une fois sur deux ; une carte rare a une surprise une fois sur quatre.
export function tirer(x, v, r) {
  if (CALME) return null;
  if (force.nom) { const n = force.nom; force.nom = null; return SURPRISES[n]; }
  if (v === "e") return Math.random() < 0.5 ? oeuf : null;
  if (v === "t" || (v > "0" && v < "4") || r < 2 || (r === 2 && Math.random() > 0.25)) return null;
  if (r > 4 && Math.random() < 0.35) return null;
  const l = (r > 3 ? [...GRANDES, ...(r === 4 ? ["battements"] : [])] : SIMPLES).filter((n) => !recentes.includes(n) && (n !== "oeuf" || nid(x))), n = l[Math.floor(Math.random() * l.length)];
  recentes = [n, ...recentes].slice(0, 5);           // pas deux fois la même de suite
  garder("em-scenes", JSON.stringify(recentes));
  return SURPRISES[n] || null;
}
