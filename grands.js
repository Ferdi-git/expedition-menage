// Les deux grandes ouvertures, entre la déchirure et les cartes : l'or qui déborde du paquet doré, et le paquet divin.
// Tout ce qu'elles posent est dans « .grand », que l'ouverture retire à la fin ou si on passe.
import { crier } from "./cris.js";
import { FX, SON, vib } from "./fx.js";
const app = document.getElementById("app"),
  PRISME = ["#b79bff", "#8ffff2", "#ff8fe0"],
  OR = ["#ffd24a", "#fff3b8", "#ff9d00"],
  hasard = (a, b) => a + Math.random() * (b - a);
const pose = (parent, classe, html = "", style = "") => {
  const e = document.createElement("div");
  e.className = classe;
  e.innerHTML = html;
  e.style.cssText = style;
  parent.append(e);
  return e;
};

// ---------- Le paquet doré : il tourne comme une pièce, puis l'or liquide déborde et noie l'écran ----------
function mer(cv) {
  const W = app.clientWidth, H = app.clientHeight, D = Math.min(2, devicePixelRatio || 1), g = cv.getContext("2d");
  cv.width = W * D;
  cv.height = H * D;
  const fond = g.createLinearGradient(0, 0, W * 0.6, H);
  [[0, "#fff6c8"], [0.12, "#ffd84a"], [0.45, "#f0a400"], [0.7, "#ffcf3d"], [1, "#b86a00"]].forEach(([k, c]) => fond.addColorStop(k, c));
  const pieces = Array.from({ length: 46 }, () => ({ x: hasard(0, W), y: hasard(-H, 0), v: hasard(H * 0.7, H * 1.3), r: hasard(9, 20), a: hasard(0, 6), w: hasard(4, 11) }));
  const o = { niveau: 0, but: 0, pluie: 0, vif: true };
  let av = performance.now();
  const vague = (y, t, amp, l) => { g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, y + Math.sin(x / l + t * 3.1) * amp + Math.sin(x / (l * 0.43) - t * 4.3) * amp * 0.45); g.lineTo(W, H); g.closePath(); };
  const tour = (n) => {
    if (!cv.isConnected || !o.vif) return;
    const dt = Math.min(0.04, (n - av) / 1000), t = n / 1000;
    av = n;
    o.niveau += (o.but - o.niveau) * Math.min(1, dt * 3.4);
    g.setTransform(D, 0, 0, D, 0, 0);
    g.clearRect(0, 0, W, H);
    const y = H * (1 - o.niveau) + 14;
    for (const p of pieces) {
      if (!o.pluie) break;
      p.y += p.v * dt;
      p.a += p.w * dt;
      if (p.y > y + 30) { p.y = hasard(-H * 0.4, -20); p.x = hasard(0, W); }
      const e = Math.abs(Math.cos(p.a)) * 0.9 + 0.1;
      g.fillStyle = "#9a5a00"; g.beginPath(); g.ellipse(p.x + 2, p.y + 2, p.r * e, p.r, 0, 0, 7); g.fill();
      g.fillStyle = e > 0.7 ? "#fff0a8" : "#ffc52e"; g.beginPath(); g.ellipse(p.x, p.y, p.r * e, p.r, 0, 0, 7); g.fill();
      g.strokeStyle = "#d98200"; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y, p.r * e * 0.68, p.r * 0.68, 0, 0, 7); g.stroke();
    }
    if (o.niveau > 0.005) {
      g.globalAlpha = 0.55; g.fillStyle = "#ffe98a"; vague(y - 16, t * 0.8 + 2, 15, 74); g.fill();
      g.globalAlpha = 1; g.fillStyle = fond; vague(y, t, 13, 58); g.fill();
      g.save(); g.clip(); g.globalAlpha = 0.5; g.strokeStyle = "#fffbe0"; g.lineWidth = 5; g.lineCap = "round";
      for (let k = 0; k < 9; k++) { const yy = y + 34 + k * H * 0.12, x0 = ((k * 97 + t * (38 + k * 7)) % (W + 160)) - 130; g.beginPath(); for (let x = 0; x <= 110; x += 10) g.lineTo(x0 + x, yy + Math.sin(x / 26 + t * 2 + k) * 6); g.stroke(); }
      g.restore();
    }
    requestAnimationFrame(tour);
  };
  requestAnimationFrame(tour);
  return o;
}
export async function orCoule({ d, p, peau, w, q, an, flash, secoue, mid }) {
  const gr = pose(d, "grand or", '<div class="ombrage"></div><canvas></canvas>'), o = mer(gr.querySelector("canvas")), [cx, cy, , h] = mid(p);
  gr.firstChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: "forwards" });
  // l'air ordinaire d'abord : à chaque tour, une couche d'or de plus le recouvre, du bas vers le haut
  const mue = peau && pose(p.querySelector(".bas"), "mue dore", peau), vitesses = [620, 470, 340, 240, 170, 130];
  // la pièce : de plus en plus vite
  for (const [i, ms] of vitesses.entries()) {
    if (mue) {
      const haut = (k) => `inset(${100 - (100 * k) / vitesses.length}% -20% -20% -20%)`;
      an(mue, [{ clipPath: haut(i) }, { clipPath: haut(i + 1) }], ms);
    }
    SON.tic();
    SON.vent();
    vib(12);
    FX.feu(cx, cy, 14, OR, 420);
    await q(an(p, [{ transform: "perspective(900px) scale(1.05) rotateY(0)" }, { transform: "perspective(900px) scale(1.09) rotateY(360deg)" }], ms, { easing: ms > 600 ? "ease-in" : "linear" }));
  }
  SON.boum();
  SON.gain(4);
  flash(320, 0.8);
  secoue(18, 480);
  vib([90, 40, 60]);
  OR.forEach((k, i) => FX.anneau(cx, cy, k, 300 + i * 80, 26, i * 0.08));
  FX.feu(cx, cy - h * 0.35, 110, OR, 1000, { a: -1.57, e: 1.2 });
  // l'or monte
  o.pluie = 1;
  o.but = 0.45;
  SON.monte(1.5);
  an(p, Array.from({ length: 24 }, (_, i) => ({ transform: `translate(${(i % 2 ? 1 : -1) * 2.5}px,${Math.sin(i) * 3}px) rotate(${Math.sin(i / 2) * 2}deg)` })), 1700);
  await w(850);
  o.but = 1.15;
  vib([20, 30, 20, 30, 30, 30, 40, 30, 50]);
  await w(950);
  p.style.visibility = "hidden";
  SON.coeur();
  await w(380);
  // et il se vide d'un coup, pour laisser jaillir les cartes
  flash(420);
  p.style.visibility = "";
  gr.firstChild.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: "forwards" });
  o.pluie = 0;
  o.but = -0.2;
  setTimeout(() => { o.vif = false; gr.remove(); }, 1400);
}

// ---------- Le paquet divin : un paquet ordinaire, qui se fige, se brise, et en révèle un autre. Rien ne dit ce qu'il contient : la surprise reste pour les cartes ----------
const morceaux = () => {
  // des éclats en étoile autour du milieu
  const n = 11, l = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, pt = (t, r) => `${50 + Math.cos(t) * r}% ${46 + Math.sin(t) * r}%`;
    l.push([(a + b) / 2, `polygon(50% 46%,${pt(a, 95)},${pt(b, 95)})`]);
  }
  return l;
};
export async function divin({ d, p, face, w, q, an, flash, secoue, mid }) {
  const K = PRISME, [cx, cy, l, h] = mid(p);
  const gr = pose(d, "grand divin", '<div class="ombrage"></div>', `--k1:${K[0]};--k2:${K[1]};--k3:${K[2]}`), noir = gr.firstChild;
  // 1. tout s'arrête
  await w(260);
  noir.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, fill: "forwards" });
  SON.coeur();
  await w(700);
  const place = `left:${cx - l / 2}px;top:${cy - h / 2}px;width:${l}px;height:${h}px`, dessous = pose(gr, "revele", `<span class="aur"></span><span class="pq divin">${face}</span>`, place), clair = pose(gr, "fente", '<svg viewBox="0 0 100 140" preserveAspectRatio="none"><path d="M50 64 L38 40 L46 22 L34 0"/><path d="M50 64 L70 48 L78 30 L100 20"/><path d="M50 64 L74 82 L82 108 L100 118"/><path d="M50 64 L48 92 L60 116 L54 140"/><path d="M50 64 L26 78 L20 100 L0 108"/><path d="M50 64 L24 56 L0 60"/></svg>', place);
  dessous.style.visibility = "hidden";
  const tr = [...clair.querySelectorAll("path")];
  tr.forEach((x) => x.setAttribute("pathLength", 1));
  for (let i = 0; i < 6; i++) {
    SON.fissure(i % 4);
    vib([20 + i * 9]);
    flash(90, 0.1 + i * 0.05);
    tr[i].animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 170, fill: "forwards" });
    FX.feu(cx, cy, 10 + i * 3, K, 420);
    an(p, [0, 1, 2, 3, 4].map((n) => ({ transform: n > 3 ? "none" : `translate(${hasard(-1, 1) * (3 + i)}px,${hasard(-1, 1) * (3 + i)}px)` })), 170);
    await w(i < 3 ? 330 : 190);
  }
  SON.monte(0.55);
  FX.aspire(cx, cy, 90, K, 0.5);
  await w(520);
  // 2. le papier vole en éclats : dessous, le vrai paquet
  const eclats = morceaux().map(([a, forme]) => {
    const e = pose(gr, "eclat", "", place);
    e.append(p.cloneNode(true));
    e.style.clipPath = forme;
    return [a, e];
  });
  p.style.visibility = "hidden";
  clair.remove();
  dessous.style.visibility = "";
  SON.boum();
  SON.gain(5);
  flash(620);
  secoue(32, 700);
  vib([160, 40, 90, 40, 200]);
  [...K, "#fff"].forEach((k, i) => FX.anneau(cx, cy, k, 340 + i * 90, 34, i * 0.08));
  FX.feu(cx, cy, 170, [...K, "#fff"], 1300);
  for (const [a, e] of eclats) an(e, [{ transform: "none", opacity: 1 }, { transform: `translate(${Math.cos(a) * l * 1.5}px,${Math.sin(a) * h * 1.1 + 60}px) rotate(${hasard(-160, 160)}deg) scale(.7)`, opacity: 0 }], 900, { easing: "cubic-bezier(.1,.7,.4,1)" }).then(() => e.remove());
  an(dessous, [{ transform: "scale(.7)" }, { transform: "scale(1.16)", offset: 0.35 }, { transform: "scale(1.04) rotate(-2deg)", offset: 0.6 }, { transform: "scale(1.08) rotate(2deg)" }], 1900);
  await w(1650);
  // 3. il fonce vers nous, et les deux mots tombent, l'un après l'autre
  SON.monte(0.4);
  await q(an(dessous, [{ transform: "scale(1.08) rotate(2deg)" }, { transform: "scale(4)", opacity: 0 }], 420, { easing: "ease-in" }));
  dessous.remove();
  flash(300);
  const ciel = pose(gr, "ciel", "<i></i><i></i>");
  FX.pluie(60, [...K, "#fff"]);
  await w(420);
  const mots = [];
  for (const [i, mot] of ["Paquet", "Divin"].entries()) {
    const m = pose(gr, "mot m" + i, `<b>${mot}</b>`);
    mots.push(m);
    an(m, [{ transform: "rotate(-5deg) scale(5)", opacity: 0 }, { transform: "rotate(-5deg) scale(.9)", opacity: 1, offset: 0.7 }, { transform: "rotate(-5deg)", opacity: 1 }], 330, { easing: "ease-in" });
    await w(240);
    SON.boum();
    SON.gain(3 + i * 2);
    flash(240, 0.5 + i * 0.3);
    secoue(18 + i * 14, 500);
    vib([110 + i * 60, 40, 80]);
    K.forEach((k, n) => FX.anneau(cx, app.clientHeight * (0.42 + i * 0.16), k, 320 + n * 80, 28, n * 0.07));
    FX.feu(cx, app.clientHeight * (0.42 + i * 0.16), 90 + i * 60, [...K, "#fff"], 1100);
    await w(i ? 300 : 480);
  }
  FX.pluie(140, [...K, "#fff"]);
  await w(1700);
  // 4. tout est aspiré au milieu, et devient les cartes
  SON.vent();
  SON.monte(0.5);
  FX.aspire(cx, cy, 110, K, 0.45);
  for (const m of mots) an(m, [{ transform: "rotate(-5deg)", opacity: 1 }, { transform: "rotate(8deg) scale(0)", opacity: 1 }], 420, { easing: "cubic-bezier(.6,-.3,.9,.5)" });
  an(ciel, [{ opacity: 1 }, { opacity: 0 }], 460);
  await w(460);
  p.style.visibility = "";
  p.style.opacity = 0;
  flash(500);
  gr.remove();
}

// ---------- Le paquet bébé : il éternue, rétrécit, se dandine, tombe, a le hoquet, gonfle, et se dégonfle comme un ballon ----------
const DOUX = ["#ffb3d1", "#ffe08a", "#a8f0d0", "#a9d4ff", "#fff"];
// Un petit mot au-dessus de lui, qui saute puis s'en va.
const bulle = (parent, an, mot, x, y, taille = 44) => {
  const b = pose(parent, "bulle", mot, `left:${Math.max(90, Math.min(app.clientWidth - 90, x))}px;top:${y}px;font-size:${taille}px`);
  an(b, [{ transform: "translate(-50%,0) scale(0) rotate(-14deg)" }, { transform: "translate(-50%,-50%) scale(1.2) rotate(5deg)", offset: 0.2 }, { transform: "translate(-50%,-60%) rotate(-4deg)", opacity: 1, offset: 0.75 }, { transform: "translate(-50%,-130%) rotate(-4deg)", opacity: 0 }], 950).then(() => b.remove());
};
export async function bebes({ d, p, face, w, q, an, flash, secoue, mid }) {
  const gr = pose(d, "grand bebes"), [cx, cy, l, h] = mid(p), H = app.clientHeight, bas = p.querySelector(".bas"), dit = (mot, x = cx, y = cy - h * 0.36, t) => bulle(gr, an, mot, x, y, t), RAS = "50% 100%";
  p.style.transformOrigin = RAS;
  await w(450);
  // 1. ça chatouille… et il éternue
  for (const [i, mot] of ["Ah…", "Aaah…", "Aaaaah…"].entries()) {
    SON.souffle(i);
    dit(mot, cx + (i - 1) * 40, cy - h * 0.4, 34 + i * 10);
    await q(an(p, [{ transform: `scale(${1 + i * 0.04})` }, { transform: `scale(${0.95 - i * 0.02},${1.08 + i * 0.05}) rotate(${(i % 2 ? 1 : -1) * 3}deg)`, offset: 0.7 }, { transform: `scale(${1.04 + i * 0.04})` }], 520));
    await w(i === 2 ? 420 : 130);
  }
  SON.tchoum();
  vib([180, 40, 60]);
  flash(260, 0.8);
  secoue(26, 520);
  dit("Atchoum !", cx, cy - h * 0.1, 66);
  FX.conf(cx, cy - h * 0.3, 90, DOUX, 1300, { a: -1.57, e: 1.5 });
  // le voilà tout petit
  p.classList.add("poupon");
  bas.innerHTML = face;
  bas.style.clipPath = "none";
  p.querySelectorAll(":scope > :not(.bas)").forEach((e) => (e.style.visibility = "hidden"));
  const sol = H * 0.8 - (cy + h / 2), a = (x, y, s, r = 0, sx = s) => `translate(${x}px,${y}px) rotate(${r}deg) scale(${sx},${s})`, P = 0.26, marge = app.clientWidth / 2 - l * P * 0.7;
  await q(an(p, [{ transform: "scale(1.1)" }, { transform: a(0, -h * 0.37, 0.5, 400), offset: 0.4 }, { transform: a(0, sol, P, 720), offset: 0.8, easing: "ease-out" }, { transform: a(0, sol, P * 0.6, 720, P * 1.35), offset: 0.88 }, { transform: a(0, sol, P, 720) }], 900, { easing: "ease-in" }));
  SON.couic(0);
  vib(20);
  await w(420);
  // 2. il se dandine, en faisant coin-coin
  const marche = async (de, vers, pas) => {
    for (let i = 0; i < pas; i++) {
      const x0 = de + ((vers - de) * i) / pas, x1 = de + ((vers - de) * (i + 1)) / pas, r = i % 2 ? 15 : -15;
      SON.tic();
      vib(8);
      await q(an(p, [{ transform: a(x0, sol, P, -r) }, { transform: a((x0 + x1) / 2, sol - 11, P * 1.05), offset: 0.5 }, { transform: a(x1, sol, P, r) }], 150, { easing: "linear" }));
    }
  };
  crier("canard", true);
  await marche(0, marge, 7);
  await w(260);
  await marche(marge, -marge, 11);
  // il trébuche
  SON.couic(3);
  await q(an(p, [{ transform: a(-marge, sol, P, -15) }, { transform: a(-marge + 26, sol - 34, P, 50), offset: 0.45 }, { transform: a(-marge + 52, sol, P, 92) }], 360, { easing: "ease-in" }));
  SON.tampon();
  vib(45);
  secoue(7, 200);
  dit("Oups.", cx - marge + 60, cy + h / 2 + sol - h * 0.3, 40);
  FX.conf(cx - marge + 60, cy + h / 2 + sol, 14, ["#fff", "#e9dcc6"], 320, { a: -1.57, e: 1.3 });
  await w(850);
  SON.couic(1);
  await q(an(p, [{ transform: a(-marge + 52, sol, P, 92) }, { transform: a(-marge * 0.4, sol - 70, P, 20), offset: 0.5 }, { transform: a(0, sol, P) }], 480));
  await w(260);
  // 3. le hoquet : à chaque fois, il gonfle
  const T = [P, 0.46, 0.72, 1.02], lieu = (i) => sol * (1 - i / 3);
  for (let i = 0; i < 3; i++) {
    SON.hic(i);
    vib([25 + i * 15]);
    dit("Hic !", cx + (i % 2 ? 1 : -1) * (30 + i * 20), cy + h / 2 + lieu(i) - h * T[i + 1] - 24, 40 + i * 10);
    await q(an(p, [{ transform: a(0, lieu(i), T[i]) }, { transform: a(0, lieu(i) - 60, T[i + 1] * 1.12, 0, T[i + 1] * 0.86), offset: 0.35 }, { transform: a(0, lieu(i + 1), T[i + 1] * 0.86, 0, T[i + 1] * 1.14), offset: 0.7 }, { transform: a(0, lieu(i + 1), T[i + 1]) }], 430));
    await w(i === 2 ? 200 : 330);
  }
  // il devient tout rond, et retient son souffle
  SON.souffle(4);
  await q(an(p, [{ transform: a(0, 0, 1.02), borderRadius: "0" }, { transform: a(0, 0, 1, 0, 1.24) }], 520));
  await q(an(p, Array.from({ length: 16 }, (_, i) => ({ transform: a((i % 2 ? 1 : -1) * 3, 0, 1, (i % 2 ? 1 : -1) * 1.2, 1.24) })), 620));
  // 4. et il se dégonfle dans tous les sens
  SON.prout(1.75);
  dit("Prrrrout", cx, cy - h * 0.2, 60);
  vib(Array(24).fill([30, 40]).flat().slice(0, 46));
  const X = app.clientWidth * 0.34, vol = [[0, 0, 1, 0], [X, -h * 0.55, 0.8, 130], [-X, -h * 0.25, 0.68, -110], [X * 0.9, h * 0.35, 0.58, 220], [-X * 0.8, h * 0.5, 0.5, 420], [-X, -h * 0.5, 0.44, 600], [X * 0.6, -h * 0.1, 0.4, 860], [0, 0, 0.4, 1080]];
  const suit = setInterval(() => { if (!p.isConnected || !gr.isConnected) return clearInterval(suit); const [x, y] = mid(p); FX.conf(x, y, 5, DOUX, 260); }, 70);
  try { await q(an(p, vol.map(([x, y, s, r]) => ({ transform: a(x, y, s, r) })), 1750, { easing: "linear" })); } finally { clearInterval(suit); }
  SON.pop();
  // il reprend sa taille, prêt à exploser
  bas.style.clipPath = "";
  await q(an(p, [{ transform: a(0, 0, 0.4) }, { transform: a(0, 0, 1.14), offset: 0.6 }, { transform: "none" }], 420));
  p.style.transformOrigin = "";
  gr.remove();
}
// Chaque bébé a sa façon de se retourner : le hoquet, la sieste, le rot.
export async function gag(i, { d, e, f, w, q, an, secoue, mid }) {
  const [cx, cy, , h] = mid(e), dit = (mot, x, y, t) => bulle(d, an, mot, x, y, t);
  const tourne = (ms) => {
    f.style.transform = "rotateY(180deg)";
    return an(f, [{ transform: "rotateY(0)" }, { transform: "rotateY(196deg)", offset: 0.75 }, { transform: "rotateY(180deg)" }], ms);
  };
  if (i === 0) {
    for (let k = 0; k < 3; k++) {
      SON.hic(k);
      vib(25);
      dit("Hic !", cx + (k % 2 ? 80 : -80), cy - h * 0.36, 38 + k * 6);
      an(e, [{ transform: "none" }, { transform: `translateY(${-36 - k * 14}px) scale(.94,1.08) rotate(${k % 2 ? 5 : -5}deg)`, offset: 0.35 }, { transform: "scale(1.07,.93)", offset: 0.75 }, { transform: "none" }], 360);
      if (k === 2) tourne(420);
      await w(k === 2 ? 420 : 520);
    }
  } else if (i === 1) {
    await q(an(e, [{ transform: "none" }, { transform: "rotate(9deg)", offset: 0.4 }, { transform: "rotate(7deg)", offset: 0.55 }, { transform: "rotate(20deg) translateY(14px)" }], 1050, { easing: "ease-in-out" }));
    dit("Zzz…", cx + 90, cy - h * 0.34, 46);
    SON.prout(0.5);
    await q(an(e, [{ transform: "rotate(20deg) translateY(14px)" }, { transform: "rotate(23deg) translateY(18px) scale(1.03)" }, { transform: "rotate(20deg) translateY(14px)" }], 950));
    dit("Hein ?!", cx - 70, cy - h * 0.36, 56);
    SON.couic(4);
    vib([60, 30, 60]);
    secoue(10, 260);
    an(e, [{ transform: "rotate(20deg) translateY(14px)" }, { transform: "translateY(-70px) rotate(-9deg) scale(1.1)", offset: 0.4 }, { transform: "scale(1.06,.94)", offset: 0.8 }, { transform: "none" }], 520);
    await q(tourne(480));
  } else {
    SON.souffle(2);
    await q(an(e, [{ transform: "none" }, { transform: "scale(1.2,.96)" }], 620));
    await q(an(e, Array.from({ length: 14 }, (_, k) => ({ transform: `scale(1.2,.96) rotate(${(k % 2 ? 1 : -1) * 2}deg)` })), 460));
    dit("Burp !", cx, cy - h * 0.3, 74);
    SON.prout(0.35);
    vib([140]);
    secoue(18, 420);
    an(e, [{ transform: "scale(1.2,.96)" }, { transform: "scale(.82,1.12) translateY(-26px)", offset: 0.4 }, { transform: "scale(1.06,.95)", offset: 0.75 }, { transform: "none" }], 520);
    await q(tourne(480));
  }
}
