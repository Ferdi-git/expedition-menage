// Les ouvertures à faire de ses mains : balayer, tirer, ouvrir, chercher, charger, tourner, secouer.
// Rien n'avance sans le doigt, et le geste peut s'arrêter puis reprendre. Chaque scène finit avec la carte posée face visible.
import { FX, SON, vib } from "./fx.js";
import { aura } from "./effets.js";
import { suivre } from "./scenes.js";
import { arrive, boucle, pose } from "./surprises.js";
const app = document.getElementById("app"),
  al = (a, b) => a + Math.random() * (b - a),
  borne = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n)),
  dit = (inf, mot) => (inf.innerHTML = mot && `<p class="appel">${mot}</p>`);
// Suit le doigt jusqu'à ce que f rende true.
const geste = ({ d, q }, f) =>
  q(
    new Promise((ok) => {
      const fin = suivre(d, (...a) => {
        if (!f(...a)) return;
        fin();
        ok();
      });
    }),
  );
// Le dos tourne vite sur lui-même et montre la photo.
async function tourne({ f, w, an }) {
  SON.vent();
  an(f, [{ transform: "none" }, { transform: "rotateY(540deg)" }], 460, { easing: "cubic-bezier(.4,.1,.3,1)" });
  await w(370);
  f.style.transform = "rotateY(180deg)";
}

// Un tas de feuilles mortes à écarter.
export async function feuilles(o) {
  const { d, e, inf, w, lieu: [cx, cy, l, h] } = o, G = pose(d, "feuilles", `left:${cx}px;top:${cy}px`), T = l * 0.4, F = [];
  e.style.visibility = "";
  for (let i = 0; i < 48; i++) {
    const c = i % 6, r = Math.floor(i / 6), k = document.createElement("i");
    k.style.cssText = `width:${T}px;height:${T}px;margin:${-T / 2}px;--c:${["#d9622b", "#e89a2c", "#b5412a", "#c9802f", "#8f9a3a", "#a8552a"][Math.floor(al(0, 6))]}`;
    F.push({ k, x: ((c + 0.5) / 6 - 0.5) * l * 1.06 + al(-9, 9), y: ((r + 0.5) / 8 - 0.5) * h * 1.04 + al(-9, 9), r: al(0, 360), vx: 0, vy: 0, vr: 0, va: false });
  }
  F.sort(() => Math.random() - 0.5).forEach((k) => G.append(k.k));
  SON.vent();
  let av = 0;
  boucle(G, (t) => {
    const dt = Math.min(0.04, t - av), arrivee = borne(t / 0.5);
    av = t;
    for (const k of F) {
      if (k.va) {
        k.vy += 900 * dt;
        k.vx *= 1 - dt;
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.r += k.vr * dt;
      }
      k.k.style.transform = `translate(${k.x}px,${k.y - (1 - arrivee) ** 2 * app.clientHeight * 0.8}px) rotate(${k.r}deg)`;
    }
  });
  await w(520);
  SON.tampon();
  inf.style.transform = "translateY(34px)";                // sous le tas
  dit(inf, "Écarte les feuilles");
  let der = null, temps = 0, n = 0;
  await geste(o, (sorte, x, y) => {
    if (sorte === "haut") return void (der = null);
    const t = performance.now(), [a, b] = der || [x, y], dt = Math.max(8, t - temps) / 1000, vx = borne((x - a) / dt, -900, 900), vy = borne((y - b) / dt, -900, 900), L2 = (x - a) ** 2 + (y - b) ** 2;
    der = [x, y];
    temps = t;
    let touche = 0;
    for (const k of F) {
      if (k.va) continue;
      const X = k.x + cx, Y = k.y + cy, u = L2 ? borne(((X - a) * (x - a) + (Y - b) * (y - b)) / L2) : 0, ex = X - a - (x - a) * u, ey = Y - b - (y - b) * u, m = Math.hypot(ex, ey);
      if (m > l * 0.13) continue;
      Object.assign(k, { va: true, vx: vx * al(0.5, 0.9) + (ex / (m || 1)) * 260, vy: vy * al(0.5, 0.9) + (ey / (m || 1)) * 200 - 260, vr: al(-420, 420) });
      touche++;
    }
    if (touche) {
      n += touche;
      SON.dechire(al(0, 0.4));
      vib(8);
    }
    return n >= F.length - 4;
  });
  dit(inf, "");
  inf.style.transform = "";
  for (const k of F) if (!k.va) Object.assign(k, { va: true, vx: al(-500, 500), vy: al(-600, -250), vr: al(-400, 400) });
  SON.vent();
  setTimeout(() => G.remove(), 1300);
  await arrive(o, "scale(1)");
}

// Un cadeau : on tire sur le ruban, le nœud se défait.
export async function cadeau(o) {
  const { d, dk, e, inf, w, an, lieu: [cx, cy, l, h] } = o, sty = getComputedStyle(d), z = l / 300,
    b = pose(dk, "cadeau", `--pa:${sty.getPropertyValue("--pk").trim() || "#e8384f"}`, '<div></div><div></div><svg viewBox="0 0 300 400"><g class="ru"><path d="M150 0V400M0 170H300"/></g><path class="bout"/><path class="tire"/><g class="bo"><path d="M150 170C90 90 30 110 48 165C60 200 110 190 150 170Z"/><path d="M150 170C210 90 270 110 252 165C240 200 190 190 150 170Z"/></g><circle class="no" cx="150" cy="170" r="21"/><circle class="anse" r="19"/></svg>'),
    [g, r, svg] = b.children, S = (k) => svg.querySelector(k), repos = [196, 292];
  let x = repos[0], y = repos[1], t = 0, tenu = false, cran = 0;
  an(b, [{ transform: `translateY(${-app.clientHeight * 0.8}px) rotate(-8deg)` }, { transform: "scale(1.07,.92)", offset: 0.7 }, { transform: "none" }], 460, { easing: "ease-in" });
  await w(440);
  SON.tampon();
  vib(25);
  dit(inf, "Tire sur le ruban");
  boucle(svg, () => {
    if (!tenu) {
      x += (repos[0] - x) * 0.2;
      y += (repos[1] - y) * 0.2;
      t += (0 - t) * 0.2;
    }
    S(".bout").setAttribute("d", `M150 170Q118 220 ${104 + t * 30} ${282 - t * 90}`);
    S(".tire").setAttribute("d", `M150 170Q${(150 + x) / 2 + 20 * (1 - t)} ${(170 + y) / 2} ${x} ${y}`);
    S(".anse").setAttribute("cx", x);
    S(".anse").setAttribute("cy", y);
    S(".bo").style.transform = `scale(${1 - t * 0.85},${1 - t * 0.6})`;
    S(".no").setAttribute("r", 21 - t * 9);
  });
  let x0 = 0, y0 = 0;
  await geste(o, (sorte, X, Y) => {
    if (sorte === "haut") return void (tenu = false);
    if (sorte === "bas") {
      tenu = true;
      x0 = X - x * z;
      y0 = Y - y * z;
      cran = 0;
      return;
    }
    x = (X - x0) / z;
    y = (Y - y0) / z;
    t = borne((Math.hypot(x - 150, y - 170) - Math.hypot(repos[0] - 150, repos[1] - 170)) / 170);
    if (t * 9 > cran + 1) {
      cran = Math.floor(t * 9);
      SON.dechire(t * 0.6);
      vib(8 + cran * 2);
    }
    return t >= 1;
  });
  dit(inf, "");
  SON.pop();
  SON.vent();
  vib([40, 30, 40]);
  FX.conf(cx, cy - h * 0.08, 40, ["#ffc93c", "#fff3b8", "#fff"], 620);
  e.style.visibility = "";
  an(svg, [{ transform: "none", opacity: 1 }, { transform: `translate(${(x - 150) * z}px,${app.clientHeight * 0.7}px) rotate(50deg)`, opacity: 1 }], 620, { easing: "ease-in" });
  an(g, [{ transform: "none" }, { transform: "rotateY(-115deg)", opacity: 1, offset: 0.7 }, { transform: "rotateY(-130deg)", opacity: 0 }], 560);
  an(r, [{ transform: "none" }, { transform: "rotateY(115deg)", opacity: 1, offset: 0.7 }, { transform: "rotateY(130deg)", opacity: 0 }], 560).then(() => b.remove());
  await w(260);
  await arrive(o, "scale(.9)");
}

// Il fait nuit : la carte est cachée quelque part, deux yeux brillent, et le doigt tient la lampe.
export async function lampe(o) {
  const { d, e, w, an, lieu: [cx, cy, l, h] } = o, W = app.clientWidth, H = app.clientHeight, P = 0.46,
    px = W / 2 + (Math.random() < 0.5 ? -1 : 1) * (W / 2 - l * P * 0.5 - 20) * al(0.75, 1), py = Math.random() < 0.5 ? al(80 + h * P * 0.5, H * 0.3) : al(H * 0.66, H - 30 - h * P * 0.5), r0 = al(-14, 14),
    ici = `translate(${px - cx}px,${py - cy}px) rotate(${r0}deg) scale(${P})`, N = pose(d, "nuit", "", '<p class="appel">Trouve la carte dans le noir</p>'), Y = pose(d, "yeux", `left:${px}px;top:${py - h * P * 0.18}px`, "<i></i><i></i>");
  an(N, [{ opacity: 0 }, { opacity: 1 }], 380);
  await w(390);
  an(e, [{ transform: ici }, { transform: ici }], 1);
  e.style.visibility = "";
  SON.declic();
  let x = W / 2, y = H * 0.48, vu = 0, av = 0, pas = 0;
  const place = () => { N.style.setProperty("--x", x + "px"); N.style.setProperty("--y", y + "px"); };
  place();
  await new Promise((ok, non) => {
    let pose0 = false;
    const fin = suivre(d, (sorte, X, Y2) => {
      pose0 = sorte !== "haut";
      x = X;
      y = Y2 - 30;                                        // un peu au-dessus du doigt, pour voir ce qu'on éclaire
      place();
      N.classList.add("vue");
    });
    o.q(boucle(N, (t) => {
      const loin = Math.min(Math.hypot(x - px, y - py), Math.hypot(x - px, y + 30 - py));
      if (pose0 && loin < l * 0.27) vu += t - av;
      av = t;
      if (loin < l * 0.27 && t > pas) (pas = t + 0.3), SON.coeur(), vib(20);
      if (vu > 0.35) return false;
    })).then(() => (fin(), ok()), non);
  });
  SON.couic(3);
  vib([40, 30, 60]);
  Y.remove();
  an(N, [{ opacity: 1 }, { opacity: 0 }], 320).then(() => N.remove());
  await o.q(an(e, [{ transform: ici }, { transform: `translate(${(px - cx) * 0.4}px,${(py - cy) * 0.4 - 30}px) rotate(${-r0}deg) scale(.95)`, offset: 0.6 }, { transform: "none" }], 460));
  await arrive(o, "scale(1)");
}

// Une housse à fermeture éclair : on descend le curseur, et on peut le remonter.
export async function zip(o) {
  const { d, dk, e, inf, q, an, lieu: [cx, cy, l, h] } = o, c = pose(dk, "zip").appendChild(document.createElement("canvas")), g = c.getContext("2d"), ton = getComputedStyle(d).getPropertyValue("--pk").trim() || "#e8384f";
  c.width = 600;
  c.height = 840;                                         // la carte fait 600 sur 800, le reste laisse pendre la tirette
  const HZ = 790, DEB = 34;
  // l : jusqu'où la fermeture est ouverte ; large : ce qui s'écarte en haut
  const dessine = (t, large) => {
    const fond = DEB + t * (HZ - DEB - 30), bord = (y) => (y >= fond ? 0 : large * (1 - y / fond) ** 0.62);
    g.clearRect(0, 0, 600, 840);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(300 + s * bord(0), 0);
      for (let y = 0; y <= 800; y += 16) g.lineTo(300 + s * bord(y), y);
      g.lineTo(300 + s * 300, 800);
      g.lineTo(300 + s * 300, 0);
      g.closePath();
      g.save();
      g.fillStyle = ton;
      g.fill();
      g.clip();
      g.fillStyle = s > 0 ? "#0002" : "#fff2";
      for (let y = -600; y < 800; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(600, y + 600); g.lineTo(600, y + 626); g.lineTo(0, y + 26); g.fill(); }
      g.lineWidth = 46;
      g.strokeStyle = "#171226";
      g.beginPath();
      for (let y = 0; y <= 800; y += 16) g.lineTo(300 + s * bord(y), y);
      g.stroke();
      g.restore();
      g.fillStyle = "#f3d9a0";
      for (let y = 10 + (s > 0 ? 0 : 11); y < 800; y += 22) { const x = 300 + s * bord(y); g.fillRect(y >= fond ? x - 10 : x + (s > 0 ? 0 : -18), y - 5, y >= fond ? 20 : 18, 10); }
    }
    if (large > 290) return;
    g.fillStyle = "#ffc93c";
    g.strokeStyle = "#7a4a00";
    g.lineWidth = 5;
    g.beginPath(); g.roundRect(272, fond - 30, 56, 60, 14); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(284, fond + 16, 32, 84, 16); g.fill(); g.stroke();
    g.fillStyle = "#7a4a00";
    g.beginPath(); g.arc(300, fond + 78, 7, 0, 7); g.fill();
  };
  e.style.visibility = "";
  dessine(0, 0);
  an(c, [{ transform: "scale(.9)" }, { transform: "none" }], 260);
  SON.tampon();
  dit(inf, "Ouvre la fermeture");
  let t = 0, t0 = 0, y0 = 0, der = 0;
  await geste(o, (sorte, x, y) => {
    if (sorte === "haut") return;
    if (sorte === "bas") return void ((t0 = t), (y0 = y));
    t = borne(t0 + (y - y0) / (h * 0.86));
    dessine(t, 210 * Math.sqrt(t));
    if (Math.abs(t - der) > 0.035) {
      der = t;
      SON.dechire(t);
      vib(7);
      FX.feu(cx, cy - h / 2 + h * (0.06 + t * 0.9), 2, ["#ffc93c", "#fff"], 200);
    }
    return t > 0.985;
  });
  dit(inf, "");
  SON.vent();
  await q(boucle(c, (s) => (dessine(1, 210 + 400 * borne(s / 0.26) ** 2), s < 0.26)));
  c.parentNode.remove();
  await arrive(o, "scale(1)");
}

// On garde le doigt posé : l'énergie monte. Si on lâche, elle redescend.
export async function energie(o) {
  const { d, dk, e, f, inf, an, flash, secoue, lieu: [cx, cy, l, h] } = o, K = ["#8ffff2", "#b79bff", "#fff"], R = Math.hypot(l, h) * 0.56, A = pose(d, "jauge", `left:${cx - R}px;top:${cy - R}px;width:${2 * R}px;height:${2 * R}px`), b = pose(dk, "charge"), c = aura(b, "foudre");
  e.style.visibility = "";
  f.style.transform = "none";
  SON.cran(1);
  dit(inf, "Garde le doigt appuyé");
  let tenu = false, t = 0, av = 0, cran = 0, goutte = 0;
  const fin = suivre(d, (sorte) => {
    if (sorte === "bas") SON.pret(), vib(15);
    if (sorte !== "bouge") tenu = sorte === "bas";
  });
  await o.q(
    boucle(A, (n) => {
      const dt = Math.min(0.05, n - av);
      av = n;
      t = borne(t + (tenu ? dt / 1.9 : -dt / 0.7));
      A.style.setProperty("--t", t);
      c.force = 0.08 + t * 1.3;
      e.style.translate = t ? `${al(-1, 1) * t * 7}px ${al(-1, 1) * t * 7}px` : "";
      e.style.scale = 1 + t * 0.08;
      if (!tenu) cran = Math.min(cran, Math.floor(t * 8));
      else if (t * 8 > cran + 1) {
        cran = Math.floor(t * 8);
        SON.fil(cran);
        vib(10 + cran * 6);
      }
      if (tenu && n > goutte) (goutte = n + 0.16), FX.aspire(cx, cy, 5 + Math.round(t * 12), K, 0.45);
      return t < 1;
    }),
  );
  fin();
  dit(inf, "");
  A.remove();
  e.style.translate = e.style.scale = "";
  flash(240, 0.7);
  secoue(14, 380);
  vib([90, 30, 90]);
  K.forEach((k, i) => FX.anneau(cx, cy, k, 260 + i * 90, 24, i * 0.07));
  await tourne(o);
  c.montree = true;
  await arrive(o, "scale(1.15)");
  c.force = 0.3;
}

// Un coffre-fort : on tourne la molette, trois voyants s'allument, la porte s'ouvre.
export async function coffre(o) {
  const { dk, e, inf, w, q, an, secoue, lieu: [cx, cy, l, h] } = o,
    b = pose(dk, "coffre", `--l:${l}px`, `<div class="porte-c"><span><i></i><i></i><i></i></span><b>${Array.from({ length: 12 }, (_, i) => `<i style="rotate:${i * 30}deg"></i>`).join("")}<em></em></b></div>`), porte = b.firstChild, mol = porte.querySelector("b"), V = porte.querySelectorAll("span i"), TOUR = 6.283, BUT = TOUR * 1.5;
  an(b, [{ transform: `translateY(${-app.clientHeight * 0.8}px)` }, { transform: "none" }], 380, { easing: "ease-in" });
  await w(380);
  SON.boum();
  vib(60);
  secoue(12, 300);
  dit(inf, "Tourne la molette");
  const my = cy + h * 0.06;
  let a0 = null, a = 0, cran = 0, allumes = 0;
  await geste(o, (sorte, x, y) => {
    if (sorte === "haut" || Math.hypot(x - cx, y - my) < 16) return void (a0 = null);
    const n = Math.atan2(y - my, x - cx);
    if (a0 !== null) a += ((n - a0 + 3 * Math.PI) % TOUR) - Math.PI;
    a0 = n;
    mol.style.rotate = a + "rad";
    const k = Math.floor(Math.abs(a) / (TOUR / 12)), on = Math.min(3, Math.floor((Math.abs(a) / BUT) * 3));
    if (k !== cran) (cran = k), SON.tic(), vib(9);
    if (on !== allumes) {
      if (on > allumes) SON.cran(on), vib([40, 20, 40]);
      allumes = on;
      V.forEach((v, i) => v.classList.toggle("on", i < on));
    }
    return on === 3;
  });
  dit(inf, "");
  await w(220);
  SON.declic();
  SON.tampon();
  vib([60, 40, 90]);
  e.style.visibility = "";
  an(mol, [{ transform: "none" }, { transform: "rotate(200deg)" }], 300);
  await w(200);
  SON.monte(0.45);
  FX.feu(cx, cy, 70, ["#ffd24a", "#fff3b8", "#fff"], 700);
  await q(an(porte, [{ transform: "none", opacity: 1 }, { transform: "rotateY(-100deg)", opacity: 1, offset: 0.8 }, { transform: "rotateY(-125deg)", opacity: 0 }], 620, { easing: "ease-in-out" }));
  b.remove();
  await arrive(o, "scale(.85)");
}

// On attrape la carte et on la secoue dans tous les sens, jusqu'à ce qu'elle éclate.
export async function secouer(o) {
  const { d, dk, e, f, C, inf, q, an, flash, secoue, lieu: [cx, cy, l] } = o, b = pose(dk, "charge"), c = aura(b, "flammes");
  e.style.visibility = "";
  f.style.transform = "none";
  an(e, [{ transform: "scale(.8)" }, { transform: "scale(1.06)", offset: 0.6 }, { transform: "none" }], 320);
  c.force = 0;
  SON.couic(0);
  dit(inf, "Secoue la carte");
  let x = 0, y = 0, x0 = 0, y0 = 0, lx = 0, ly = 0, sens = 0, tenu = false, fort = 0, cran = 0;
  const BUT = l * 9;
  // elle revient à sa place quand on la lâche, et on peut la rattraper en route
  const place = () => {
    e.style.translate = b.style.translate = `${x}px ${y}px`;
    e.style.rotate = b.style.rotate = `${borne(x / l, -1, 1) * 16}deg`;
  };
  boucle(c, () => {
    if (!tenu && (x || y)) {
      x = Math.abs(x) < 0.5 ? 0 : x * 0.8;
      y = Math.abs(y) < 0.5 ? 0 : y * 0.8;
      place();
    }
    return !c.montree;
  });
  await geste(o, (sorte, X, Y) => {
    if (sorte === "haut") return void (tenu = false);
    if (sorte === "bas") {
      tenu = true;
      x0 = X - x;
      y0 = Y - y;
      lx = X;
      ly = Y;
      return;
    }
    const dx = X - lx, dy = Y - ly;
    x = X - x0;
    y = Y - y0;
    place();
    fort += Math.hypot(dx, dy);
    lx = X;
    ly = Y;
    const t = borne(fort / BUT), m = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (Math.abs(m) > 3 && Math.sign(m) !== sens) {
      sens = Math.sign(m);
      SON.vent();
      vib(12 + Math.round(t * 30));
      FX.feu(cx + x, cy + y, 6 + Math.round(t * 22), C, 300 + t * 300);
    }
    if (t * 8 > cran + 1) (cran = Math.floor(t * 8)), SON.fil(cran);
    c.force = t * 1.2;
    return t >= 1;
  });
  tenu = true;
  dit(inf, "");
  flash(260, 0.7);
  secoue(16, 420);
  SON.monte(0.35);
  const de = { translate: `${x}px ${y}px`, rotate: e.style.rotate };
  c.montree = true;
  e.style.translate = e.style.rotate = b.style.translate = b.style.rotate = "";
  an(b, [de, { translate: "0px 0px", rotate: "0deg" }], 300);
  an(e, [de, { translate: "0px 0px", rotate: "0deg" }], 300);
  await tourne(o);
  FX.feu(cx, cy, 80, C, 950);
  await arrive(o, "scale(1.12)");
  c.force = 0.3;
}
