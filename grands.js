// Les deux grandes ouvertures, entre la déchirure et les cartes : l'or qui déborde du paquet doré, et le paquet divin.
// Tout ce qu'elles posent est dans « .grand », que l'ouverture retire à la fin ou si on passe.
import { photo } from "./cartes.js";
import { FX, SON, vib } from "./fx.js";
const app = document.getElementById("app"),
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
export async function orCoule({ d, p, w, q, an, flash, secoue, mid }) {
  const gr = pose(d, "grand or", '<div class="ombrage"></div><canvas></canvas>'), o = mer(gr.querySelector("canvas")), [cx, cy, , h] = mid(p);
  gr.firstChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: "forwards" });
  // la pièce : de plus en plus vite
  for (const ms of [620, 470, 340, 240, 170, 130]) {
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

// ---------- Le paquet divin : un paquet ordinaire, qui se fige, se brise, et révèle toute une famille ----------
const morceaux = () => {
  // des éclats en étoile autour du milieu
  const n = 11, l = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, pt = (t, r) => `${50 + Math.cos(t) * r}% ${46 + Math.sin(t) * r}%`;
    l.push([(a + b) / 2, `polygon(50% 46%,${pt(a, 95)},${pt(b, 95)})`]);
  }
  return l;
};
export async function divin({ d, p, theme, L, face, w, q, an, flash, secoue, mid }) {
  const K = theme.couleurs, [cx, cy, l, h] = mid(p), H = app.clientHeight, N = L.length;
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
  // 3. il grandit jusqu'à remplir l'écran, et la famille arrive, animal par animal
  SON.monte(0.4);
  await q(an(dessous, [{ transform: "scale(1.08) rotate(2deg)" }, { transform: "scale(4)", opacity: 0 }], 420, { easing: "ease-in" }));
  dessous.remove();
  flash(300);
  const seul = (i) => N % 2 && i === N - 1,
    mur = pose(gr, "mur"), bandes = L.map(({ x, v }, i) => pose(mur, "dalle", `<i style="${photo(x, v, true)}"></i>`, `left:${(i % 2) * 50}%;top:${(i >> 1) * 33.34}%;width:${seul(i) ? 100 : 50}%;visibility:hidden`));
  for (const [i, b] of bandes.entries()) {
    b.style.visibility = "";
    an(b, [{ transform: `translateX(${i % 2 ? 105 : -105}%)` }, { transform: `translateX(${i % 2 ? -3 : 3}%)`, offset: 0.75 }, { transform: "none" }], 300, { easing: "cubic-bezier(.2,.9,.4,1)" });
    an(b.firstChild, [{ transform: "scale(1.5)" }, { transform: "scale(1.04)" }], 1600);
    await w(190);
    SON.tampon();
    SON.fil(i + 3);
    vib(35);
    secoue(7 + i * 2, 220);
    FX.feu(app.clientWidth / 2, H * (0.17 + (i >> 1) * 0.33), 26, K, 560);
    await w(i === N - 1 ? 260 : 130);
  }
  const titre = pose(gr, "titre", `<small>Paquet divin</small><b>${theme.nom.split(" ").map((m) => `<span>${m}</span>`).join(" ")}</b>`);
  SON.boum();
  SON.gain(5);
  flash(260, 0.7);
  secoue(20, 460);
  vib([120, 40, 120]);
  an(titre, [{ transform: "translateY(-50%) rotate(-4deg) scale(2.6)", opacity: 0 }, { transform: "translateY(-50%) rotate(-4deg) scale(.94)", opacity: 1, offset: 0.7 }, { transform: "translateY(-50%) rotate(-4deg)", opacity: 1 }], 340);
  FX.pluie(140, [...K, "#fff"]);
  await w(2100);
  // 4. tout se resserre, et devient les cartes
  SON.vent();
  SON.monte(0.45);
  an(titre, [{ opacity: 1 }, { opacity: 0 }], 200);
  bandes.forEach((b, i) => an(b, [{ transform: "none", opacity: 1 }, { transform: `translate(${seul(i) ? 0 : i % 2 ? -50 : 50}%,${(1 - (i >> 1)) * 100}%) scale(.8)`, opacity: 1 }], 430, { easing: "cubic-bezier(.6,0,.8,.4)" }));
  await w(420);
  p.style.visibility = "";
  p.style.opacity = 0;
  flash(500);
  gr.remove();
}
