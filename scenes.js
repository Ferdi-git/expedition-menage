// Les ouvertures à part : le panorama se traverse, le bébé joue à cache-cache, l'alt art se révèle en frottant,
// le mythique sort de la foule de tous les animaux, le fantastique vole en éclats et se reforme.
// Chaque scène reçoit les outils de l'ouverture, et finit avec la carte posée face visible.
import { fichier } from "./cartes.js";
import { CALME, FX, SON, vib } from "./fx.js";
const app = document.getElementById("app"),
  borne = (n, a, b) => Math.max(a, Math.min(b, n)),
  DOUX = ["#ffb3d1", "#ffe08a", "#a8f0d0", "#a9d4ff", "#fff"],
  IRIS = ["#ff6fc4", "#ffd84a", "#ffffff", "#5dffc9", "#55a8ff"];
const pose = (parent, classe, style = "") => {
  const e = document.createElement("div");
  e.className = classe;
  e.style.cssText = style;
  parent.append(e);
  return e;
};

// Le doigt sur l'écran : f("bas" | "bouge" | "haut", x, y), dans les mesures de l'app. Un seul doigt compte. Rend de quoi arrêter.
export function suivre(d, f) {
  let id = null;
  const va = (sorte) => (ev) => {
    if (sorte === "bas") {
      if (id !== null || ev.target.closest(".hb")) return;
      id = ev.pointerId;
    } else if (ev.pointerId !== id) return;
    if (sorte === "haut") id = null;
    const b = app.getBoundingClientRect();
    f(sorte, ev.clientX - b.left, ev.clientY - b.top);
  };
  d.onpointerdown = va("bas");
  d.onpointermove = va("bouge");
  d.onpointerup = d.onpointercancel = va("haut");
  return () => {
    if (id !== null) avaler(d);
    d.onpointerdown = d.onpointermove = d.onpointerup = d.onpointercancel = null;
  };
}
// Attend un vrai toucher au bon endroit, aussi longtemps qu'il faut. Rien ne se passe tout seul.
export const toucher = ({ d, q }, bon = () => true) =>
  q(
    new Promise((ok) => {
      const fin = suivre(d, (sorte, x, y) => {
        if (sorte !== "bas" || !bon(x, y)) return;
        fin();
        ok([x, y]);
      });
    }),
  );
// Le doigt encore posé ne doit pas renvoyer la carte en se levant.
export function avaler(d) {
  const non = (ev) => ev.stopPropagation();
  d.addEventListener("click", non, { capture: true, once: true });
  d.addEventListener("pointerdown", () => d.removeEventListener("click", non, true), { capture: true, once: true });
}

export const ARC = ["#ff3d6e", "#ff9a3d", "#ffe14d", "#3ddc84", "#3da5ff", "#b44dff"],
  CIEL = ["#ffffff", "#19e0d0", "#b79bff", "#ff8fe0"];
export const charge = (u) => {
  const i = new Image();
  i.src = u;
  return i.decode().then(() => i, () => null);
};

// Le panorama : on parcourt tout le paysage en plein écran, on recule, et la photo se prend.
async function panorama({ d, e, x, v, fond, w, q, an, flash, secoue, lieu: [cx, cy, l, h] }) {
  const p = "123".indexOf(v),
    W = app.clientWidth,
    H = app.clientHeight,
    G = cx - l / 2 - p * l,
    T = cy - h / 2,
    S = (H / h) * 1.03,
    url = `url(${fichier(x, v)})`;
  fond.style.backgroundImage = url;
  fond.style.backgroundPosition = `${p * 50}% 50%`;
  const vue = pose(d, "pan", `left:${G}px;top:${T}px;width:${l * 3}px;height:${h}px;background-image:${url}`);
  const bord = W / 2 / (3 * l * S),
    // le point u du paysage (0 à gauche, 1 à droite) au milieu de l'écran, agrandi s fois
    a = (u, s) => `translate(${W / 2 - G - borne(u, bord, 1 - bord) * 3 * l * s}px,${H / 2 - T - (h / 2) * s}px) scale(${s})`,
    but = (p + 0.5) / 3,
    sens = p === 2 ? [0, 1] : [1, 0];
  SON.vent();
  flash(300, 0.7);
  const voyage = an(vue, [{ transform: a(sens[0], S * 1.25) }, { transform: a(sens[0] + (sens[1] - sens[0]) * 0.08, S * 1.08), offset: 0.14 }, ...(p === 1 ? [{ transform: a(0, S), offset: 0.72 }] : []), { transform: a(but, S) }], 2700, { easing: "cubic-bezier(.45,.05,.55,.95)" });
  for (const t of [450, 650, 650]) {
    await w(t);
    SON.vent();
    vib(10);
  }
  await q(voyage);
  // on recule : la carte apparaît dans son paysage, entre les coins du viseur
  const vis = pose(d, "vis", `left:${cx - l / 2}px;top:${T}px;width:${l}px;height:${h}px`);
  an(vis, [{ transform: "scale(1.5)", opacity: 0 }, { transform: "scale(1.06)", opacity: 1 }], 560);
  await q(an(vue, [{ transform: a(but, S) }, { transform: "none" }], 620, { easing: "cubic-bezier(.5,0,.2,1)" }));
  SON.tic();
  await w(110);
  SON.tic();
  an(vis, [{ transform: "scale(1.06)" }, { transform: "none" }], 120);
  await w(260);
  SON.declic();
  vib([30, 40, 60]);
  flash(520);
  vue.remove();
  vis.remove();
  e.style.visibility = "";
  secoue(8, 260);
  an(e, [{ transform: "scale(1.16) rotate(-3deg)" }, { transform: "scale(.96) rotate(1deg)", offset: 0.6 }, { transform: "none" }], 420);
  await w(240);
}

// Le bébé : il passe la tête par les bords de l'écran, se cache, et recommence jusqu'à ce qu'on l'attrape. Alors il arrive en sautant.
async function bebe({ d, e, inf, w, q, an, flash, lieu: [cx, cy, l, h] }) {
  const W = app.clientWidth,
    H = app.clientHeight,
    bas = H - (cy - h / 2);
  d.classList.add("bebe");
  FX.bulles(26, DOUX, 4);
  await w(350);
  e.style.visibility = "";
  // [caché, coucou] : en bas, à droite, à gauche
  const C = [
    [`translate(-14%,${bas + 40}px) rotate(-9deg)`, `translate(-14%,${bas - h * 0.55}px) rotate(-9deg)`],
    [`translate(${W - cx + l * 0.75}px,-16%) rotate(-16deg)`, `translate(${W - cx - l * 0.1}px,-16%) rotate(-16deg)`],
    [`translate(${-cx - l * 0.75}px,12%) rotate(16deg)`, `translate(${-cx + l * 0.1}px,12%) rotate(16deg)`],
  ];
  let pris = false,
    eu;
  const attrape = new Promise((ok) => (eu = ok)),
    M = 34, // un toucher juste à côté compte aussi
    fin = suivre(d, (sorte, x, y) => {
      const b = e.getBoundingClientRect(),
        a = app.getBoundingClientRect();
      if (pris || sorte !== "bas" || x < b.left - a.left - M || x > b.right - a.left + M || y < b.top - a.top - M || y > b.bottom - a.top + M) return;
      pris = true;
      fin();
      eu();
    });
  for (let i = 0; !pris; i++) {
    const [cache, la] = C[i % 3],
      ms = Math.min(2600, 1250 + i * 150); // il se laisse attraper de plus en plus facilement
    SON.couic(i % 3);
    vib(18);
    inf.style.transform = i % 3 ? "" : "translateY(-34vh)";
    inf.innerHTML = `<p class="appel">${["Coucou !", "Par ici !", "Attrape-moi !"][Math.min(i, 2)]}</p>`;
    const va = e.animate([{ transform: cache, easing: "cubic-bezier(.2,1.5,.4,1)" }, { transform: la, offset: 0.36 }, { transform: la + " rotate(5deg)", offset: 0.5 }, { transform: la + " rotate(-4deg)", offset: 0.62 }, { transform: la, offset: 0.72, easing: "ease-in" }, { transform: cache }], { duration: ms, fill: "forwards" });
    await q(Promise.race([w(ms + 30), attrape]));
    va.commitStyles?.();
    va.cancel();
  }
  inf.innerHTML = inf.style.transform = "";
  const de = e.style.transform || "none";
  e.style.transform = "";
  SON.couic(3);
  vib([20, 60, 20, 60, 40]);
  // deux petits sauts qui s'écrasent un peu à chaque fois
  an(
    e,
    [
      { transform: de, easing: "ease-out" },
      { transform: "translateY(-34%) scale(.9,1.12)", offset: 0.3, easing: "ease-in" },
      { transform: "translateY(5%) scale(1.14,.84)", offset: 0.5, easing: "ease-out" },
      { transform: "translateY(-13%) scale(.96,1.06) rotate(4deg)", offset: 0.68, easing: "ease-in" },
      { transform: "translateY(2%) scale(1.06,.93)", offset: 0.84, easing: "ease-out" },
      { transform: "none" },
    ],
    1050,
    { easing: "linear" },
  );
  await w(525);
  SON.pop();
  FX.bulles(30, DOUX, 1.2);
  FX.ronds(cx, cy + h / 2, 34, DOUX, 520);
  await w(355);
  SON.couic(4);
  flash(260, 0.4);
  FX.ronds(cx, cy, 60, DOUX, 760);
  await w(170);
}

// L'alt art : la carte est noire, le doigt fait apparaître la gravure ; quand assez de lignes brillent, la photo éclot.
async function altart({ d, dk, e, x, v, inf, fond, q, flash, secoue, lieu: [cx, cy] }) {
  const L = 450,
    M = 600,
    toile = () => Object.assign(document.createElement("canvas"), { width: L, height: M }),
    gu = `animaux/${x.cle}-g.webp`,
    [grav, ph] = await q(Promise.all([charge(gu), charge(fichier(x, v))]));
  if (!grav || !ph) return void (e.style.visibility = "");
  fond.innerHTML = `<i style="--g:url(${gu})"></i>`;
  const vue = toile(),
    trace = toile(),
    lignes = toile(),
    mel = toile(),
    g = vue.getContext("2d"),
    t = trace.getContext("2d"),
    m = mel.getContext("2d"),
    k = lignes.getContext("2d");
  const deg = k.createLinearGradient(0, 0, L, M);
  IRIS.concat(IRIS[0]).forEach((c, i) => deg.addColorStop(i / 5, c));
  k.drawImage(grav, 0, 0, L, M);
  k.globalCompositeOperation = "source-in";
  k.fillStyle = deg;
  k.fillRect(0, 0, L, M);
  vue.className = "frotte";
  dk.append(vue);
  inf.innerHTML = "<p class=\"appel\">Frotte la carte</p>";
  SON.cran(3);
  const vus = new Set(),
    R = 74;
  let der = null,
    note = 0,
    fini = 0;
  const passe = (px, py) => {
    const [ax, ay] = der || [px, py],
      n = Math.max(1, Math.ceil(Math.hypot(px - ax, py - ay) / 18));
    for (let i = 1; i <= n; i++) {
      const X = ax + ((px - ax) * i) / n,
        Y = ay + ((py - ay) * i) / n,
        b = t.createRadialGradient(X, Y, 0, X, Y, R);
      b.addColorStop(0, "#fff");
      b.addColorStop(0.55, "#fffa");
      b.addColorStop(1, "#fff0");
      t.fillStyle = b;
      t.fillRect(X - R, Y - R, 2 * R, 2 * R);
      for (let c = 0; c < 9; c++) for (let r = 0; r < 12; r++) if (Math.hypot(c * 50 + 25 - X, r * 50 + 25 - Y) < R * 0.85) vus.add(c * 12 + r);
    }
    der = [px, py];
    const N = Math.floor((vus.size / 108) * 14);
    if (N > note) {
      note = N;
      SON.fil(note);
      vib(8);
      const z = dk.offsetWidth / L;
      FX.feu(cx + (px - L / 2) * z, cy + (py - M / 2) * z, 6, IRIS, 260);
    }
  };
  const arret = suivre(d, (sorte, x, y) => {
    if (sorte === "haut") return void (der = null);
    if (fini) return;
    const b = vue.getBoundingClientRect(),
      o = app.getBoundingClientRect();
    passe(((x + o.left - b.left) / b.width) * L, ((y + o.top - b.top) / b.height) * M);
  });
  const dessine = () => {
    m.globalCompositeOperation = "copy";
    m.drawImage(trace, 0, 0);
    m.globalCompositeOperation = "source-in";
    m.drawImage(lignes, 0, 0);
    g.globalAlpha = 1;
    g.fillStyle = "#0c0913";
    g.fillRect(0, 0, L, M);
    g.globalAlpha = 0.1;
    g.drawImage(lignes, 0, 0);
    g.globalAlpha = 1;
    g.drawImage(mel, 0, 0);
  };
  await q(
    new Promise((ok) => {
      const tour = (n) => {
        if (!vue.isConnected) return;
        if (!fini && vus.size > 108 * 0.72) {
          fini = n;
          inf.innerHTML = "";
          SON.monte(0.5);
          vib([15, 25, 20, 20, 30, 15, 50]);
          FX.aspire(cx, cy, 60, IRIS, 0.5);
        }
        dessine();
        if (fini) {
          const a = (n - fini) / 520,
            b = borne((n - fini - 520) / 620, 0, 1);
          g.globalAlpha = Math.min(1, a);
          g.drawImage(lignes, 0, 0);
          if (a >= 1 && !vue.dataset.eclot) {
            vue.dataset.eclot = 1;
            SON.boum();
            flash(260, 0.45);
            secoue(16, 500);
            vib([90, 40, 140]);
            IRIS.forEach((c, i) => FX.anneau(cx, cy, c, 200 + i * 75, 16, i * 0.07));
          }
          if (b > 0) {
            g.globalAlpha = 1;
            g.save();
            g.beginPath();
            g.arc(L / 2, M / 2, 380 * (1 - (1 - b) ** 3), 0, 7);
            g.clip();
            g.drawImage(ph, 0, 0, L, M);
            g.restore();
            g.globalAlpha = 1 - b * 0.6;
            g.drawImage(lignes, 0, 0);
          }
          if (b >= 1) return ok();
        }
        requestAnimationFrame(tour);
      };
      requestAnimationFrame(tour);
    }),
  );
  arret();
  e.style.visibility = "";
  vue.remove();
  FX.feu(cx, cy, 120, IRIS, 1100);
}

export const toileDe = (parent) => {
  const D = Math.min(1.5, devicePixelRatio || 1),
    W = app.clientWidth,
    H = app.clientHeight,
    c = document.createElement("canvas"),
    g = c.getContext("2d");
  c.width = W * D;
  c.height = H * D;
  c.className = "ciel";
  parent.append(c);
  // dessine(n) à chaque image, jusqu'à ce que la toile soit retirée
  const anime = (dessine) => {
    const tour = (n) => {
      if (!c.isConnected) return;
      g.setTransform(D, 0, 0, D, 0, 0);
      g.globalAlpha = 1;
      g.clearRect(0, 0, W, H);
      dessine(n);
      requestAnimationFrame(tour);
    };
    requestAnimationFrame(tour);
  };
  return { g, D, W, H, anime };
};

// Le mythique : on traverse tous les animaux du monde, ils forment un mur, la lumière hésite, puis tous s'écartent pour un seul.
const MURS = 4; // planches de vignettes, 30 animaux chacune
async function foule({ e, f, x, fond, w, q, an, flash, bouquet, lieu: [cx, cy, l] }) {
  const planches = (await q(Promise.all(Array.from({ length: MURS }, (_, i) => charge(`animaux/v${i}.webp`))))).map((im, p) => ({ im, p })).filter((k) => k.im);
  f.style.transform = "";
  const { g, W, H, anime } = toileDe(fond),
    CW = W / 6.2,
    CH = (CW * 4) / 3,
    rangs = Math.ceil((Math.max(cy, H - cy) + CH / 2) / CH) * 2 + 1,
    Z = 9,
    cases = [];
  for (let r = 0; r < rangs; r++) for (let c = 0; c < 7; c++) if (c != 3 || r != (rangs - 1) / 2) cases.push([cx + (c - 3) * CW, cy + (r - (rangs - 1) / 2) * CH]);
  const photos = planches.flatMap(({ im, p }) => Array.from({ length: 30 }, (_, k) => ({ im, k, n: p * 30 + k }))).filter((k) => k.n != x.i).sort(() => Math.random() - 0.5);
  const T = photos.length
    ? cases.map(([mx, my], i) => ({ ...photos[i % photos.length], mx, my, a: i * 2.39996, R: W * (0.42 + ((i * 7) % 10) / 14), z: (i / cases.length) * Z, d: Math.random() * 260, v: 0.7 + Math.random() * 0.8, tour: (Math.random() - 0.5) * 5, h: 0 }))
    : [];
  let phase = 0,
    t0 = performance.now(),
    cam = 0,
    av = t0,
    vif = -1;
  const doux = (k) => k * k * (3 - 2 * k),
    va = (p) => ((phase = p), (t0 = performance.now()));
  const loin = (c) => {
    const p = (((c.z - cam) % Z) + Z) % Z + 0.12,
      s = 1.25 / p,
      a = c.a + cam * 0.16;
    return [cx + Math.cos(a) * c.R * s, cy + Math.sin(a) * c.R * 1.15 * s, s * W * 0.3, borne((Z - p) / 3, 0, 1) * borne((p - 0.12) * 3, 0, 1), p];
  };
  const pose1 = (c, X, Y, larg, alpha, rot = 0) => {
    if (alpha <= 0.01 || X < -larg || X > W + larg || Y < -larg || Y > H + larg) return;
    const ha = (larg * 4) / 3,
      col = (c.k % 5) * 2,
      lig = Math.floor(c.k / 5);
    g.globalAlpha = alpha;
    g.save();
    g.translate(X, Y);
    if (rot) g.rotate(rot);
    g.drawImage(c.im, col * 180 + 3, lig * 240 + 4, 174, 232, -larg / 2, -ha / 2, larg, ha);
    g.restore();
  };
  anime((n) => {
    const dt = Math.min(0.05, (n - av) / 1000),
      t = n - t0;
    av = n;
    if (phase == 0) cam += dt * (1 + 9 * borne(t / 1900, 0, 1) ** 2);
    if (phase == 3) cam += dt * 0.35;
    if (phase == 0 || phase == 3) {
      const force = phase ? 0.5 * borne((t - 500) / 1200, 0, 1) : 1;
      for (const [c, k] of T.map((c) => [c, loin(c)]).sort((a, b) => b[1][4] - a[1][4])) pose1(c, k[0], k[1], k[2], k[3] * force);
    }
    if (phase == 1) {
      T.forEach((c, i) => {
        const k = doux(borne((t - c.d) / 520, 0, 1)),
          [X, Y, s, a] = loin(c);
        c.h += ((i == vif ? 1 : 0) - c.h) * Math.min(1, dt * 14);
        if (i != vif) pose1(c, X + (c.mx - X) * k, Y + (c.my - Y) * k, s + (CW * 0.93 - s) * k, a + ((t > 800 ? 0.36 : 0.95) + c.h * 0.6 - a) * k);
      });
      const c = T[vif];
      if (c) {
        g.globalAlpha = 1;
        g.fillStyle = "#fff";
        const b = CW * (1.05 + c.h * 0.22);
        g.fillRect(c.mx - b / 2, c.my - (b * 2) / 3, b, (b * 4) / 3);
        pose1(c, c.mx, c.my, b * 0.92, 1);
      }
    }
    if (phase == 2)
      for (const c of T) {
        const k = 1 - (1 - borne(t / 900, 0, 1)) ** 3,
          dx = c.mx - cx,
          dy = c.my - cy,
          r = Math.hypot(dx, dy) || 1;
        pose1(c, c.mx + (dx / r) * H * k * c.v, c.my + (dy / r) * H * k * c.v, CW * (0.93 + k * 1.6), 1 - k * 0.6, c.tour * k);
      }
  });
  // 1. la traversée, de plus en plus vite
  SON.monte(2.1);
  for (const [i, t] of [420, 380, 330, 280, 240, 200, 150].entries()) {
    SON.vent();
    vib(8 + i * 4);
    await w(t);
  }
  // 2. le mur, avec une seule carte encore cachée au milieu
  va(1);
  SON.boum();
  flash(200, 0.35);
  const s0 = CW / l;
  e.style.visibility = "";
  an(e, [{ transform: "scale(0)" }, { transform: `scale(${s0 * 1.25})`, offset: 0.7 }, { transform: `scale(${s0})` }], 700);
  await w(860);
  // 3. la lumière saute d'un animal à l'autre, de moins en moins vite
  for (let i = 0; i < 14; i++) {
    let k;
    do k = Math.floor(Math.random() * T.length);
    while (T.length > 1 && (k == vif || T[k].mx < CW / 2 || T[k].mx > W - CW / 2 || T[k].my < 60 || T[k].my > H - 60));
    vif = T.length ? k : -1;
    SON.tic();
    vib(6);
    await w(62 + i * i * 1.5);
  }
  vif = -1;
  for (let k = 0; k < 2; k++) {
    SON.coeur();
    vib([35, 120, 50]);
    FX.anneau(cx, cy, k ? "#ffe14d" : "#fff", 120 + k * 60, 12);
    await q(an(e, [{ transform: `scale(${s0})` }, { transform: `scale(${s0 * 1.5})`, offset: 0.3 }, { transform: `scale(${s0 * 1.1})` }], 430));
  }
  // 4. tous s'écartent, elle grandit en tournant
  va(2);
  SON.monte(0.8);
  FX.aspire(cx, cy, 90, ARC, 0.7);
  secoue5(fond);
  f.style.transform = "rotateY(180deg)";
  an(f, [{ transform: "rotateY(0)" }, { transform: "rotateY(900deg)" }], 900, { easing: "cubic-bezier(.3,.1,.3,1)" });
  an(e, [{ transform: `scale(${s0 * 1.1})` }, { transform: "scale(1.32) rotate(-4deg)", offset: 0.82 }, { transform: "scale(.96)", offset: 0.93 }, { transform: "none" }], 1050, { easing: "cubic-bezier(.4,0,.5,1)" });
  await w(930);
  va(3);
  bouquet();
  await w(330);
}
const secoue5 = (n) => n.animate(Array.from({ length: 14 }, (_, i) => ({ transform: i == 13 ? "none" : `translate(${(i % 2 ? 1 : -1) * (14 - i)}px,${((i % 3) - 1) * (12 - i)}px)` })), { duration: 700 });

// Le fantastique : on brise le sceau, la carte vole en éclats dans le ciel, et les éclats reforment la créature.
async function legende({ d, e, f, x, v, inf, fond, w, q, an, flash, secoue, bouquet, lieu: [cx, cy, l, h] }) {
  const ph = await q(charge(fichier(x, v)));
  f.style.transform = "";
  e.style.visibility = "";
  fond.innerHTML = "<i></i><i></i><i></i>";
  const { g, D, W, H, anime } = toileDe(fond),
    PL = l * 0.936,
    PH = h * 0.952,
    // les éclats : une grille un peu tordue, coupée en triangles
    NX = 5,
    NY = 7,
    pt = Array.from({ length: (NX + 1) * (NY + 1) }, (_, i) => {
      const c = i % (NX + 1),
        r = Math.floor(i / (NX + 1)),
        tremble = () => (Math.random() - 0.5) * 0.72;
      return [((c + (c && c < NX ? tremble() : 0)) / NX) * PL, ((r + (r && r < NY ? tremble() : 0)) / NY) * PH];
    }),
    E = [];
  const sw = ph ? ph.width / 2 : 0,
    sh = ph ? ph.height / 3 : 0;
  for (let r = 0; r < NY; r++)
    for (let c = 0; c < NX; c++) {
      const a = r * (NX + 1) + c,
        [A, B, C, F] = [pt[a], pt[a + 1], pt[a + NX + 1], pt[a + NX + 2]];
      for (const t of (r + c) % 2 ? [[A, B, C], [B, F, C]] : [[A, B, F], [A, F, C]]) {
        const X = t.map((p) => p[0]),
          Y = t.map((p) => p[1]),
          x0 = Math.min(...X) - 1,
          y0 = Math.min(...Y) - 1,
          im = document.createElement("canvas");
        im.width = Math.ceil((Math.max(...X) - x0 + 1) * D);
        im.height = Math.ceil((Math.max(...Y) - y0 + 1) * D);
        const k = im.getContext("2d");
        k.scale(D, D);
        k.translate(-x0, -y0);
        k.beginPath();
        t.forEach((p, i) => (i ? k.lineTo(...p) : k.moveTo(...p)));
        k.closePath();
        k.save();
        k.clip();
        if (ph) k.drawImage(ph, v === "b" ? sw : 0, (x.i % 3) * sh, sw, sh, 0, 0, PL, PH);
        k.restore();
        k.strokeStyle = "#dffcffcc";
        k.lineWidth = 1;
        k.stroke();
        const gx = (X[0] + X[1] + X[2]) / 3,
          gy = (Y[0] + Y[1] + Y[2]) / 3,
          an0 = Math.random() * 6.283;
        E.push({ im, t, gx, gy, ox: (gx - x0) * D, oy: (gy - y0) * D, X: cx - PL / 2 + gx, Y: cy - PH / 2 + gy, a: an0, R: W * (0.16 + Math.random() * 0.42), s: 0.55 + Math.random() * 0.9, sp: (1 + Math.floor(Math.random() * 2)) * 6.283, ro: (Math.random() - 0.5) * 5, d: 0 });
      }
    }
  E.sort((a, b) => a.s - b.s);
  const suite = [...E].sort((a, b) => Math.hypot(b.gx - PL / 2, b.gy - PH / 2) - Math.hypot(a.gx - PL / 2, a.gy - PH / 2));
  suite.forEach((k, i) => (k.d = (i / E.length) * 1150));
  const etoile = Array.from({ length: 110 }, () => [Math.random() * W, Math.random() * H, Math.random() * 1.6 + 0.4, Math.random() * 6]);
  let phase = 0,
    t0 = 0;
  const va = (p) => ((phase = p), (t0 = performance.now()));
  anime((n) => {
    const t = n - t0;
    g.fillStyle = "#fff";
    for (const [X, Y, r, o] of etoile) {
      g.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(n / 900 + o));
      g.beginPath();
      g.arc(X, (Y + n * 0.006 * r) % H, r, 0, 7);
      g.fill();
    }
    if (!phase) return;
    for (const k of phase == 3 ? E.slice(-18) : E) {
      // u : 0 à sa place dans la carte, 1 dans le ciel
      let u = 1;
      if (phase == 1) u = 1 - (1 - borne(t / 750, 0, 1)) ** 3;
      if (phase == 2) u = 1 - borne((t - k.d) / 560, 0, 1) ** 2.4;
      if (phase == 3) u = 1 - (1 - borne(t / 1400, 0, 1)) ** 3;
      const a = k.a + (n / 2600) * (phase == 3 ? 0.35 : 1),
        R = phase == 3 ? l * 0.62 + k.R * 0.5 : k.R,
        X = k.X + (cx + Math.cos(a) * R - k.X) * u,
        Y = k.Y + (cy + Math.sin(a) * R * 1.35 - k.Y) * u,
        s = (1 + (k.s - 1) * u) * (phase == 3 ? 0.5 : 1);
      g.globalAlpha = phase == 3 ? 0.75 * u : 1;
      g.save();
      g.translate(X, Y);
      g.rotate(k.ro * u + (u * n) / 3000);
      const fl = Math.cos(k.sp * u + (u * n) / 700);
      g.scale((s * (Math.abs(fl) < 0.08 ? 0.08 : fl)) / D, s / D);
      g.drawImage(k.im, -k.ox, -k.oy);
      g.restore();
    }
  });
  // 1. trois coups pour briser le sceau
  const fe = document.createElement("canvas");
  fe.className = "fissure";
  fe.width = l * 2;
  fe.height = h * 2;
  e.append(fe);
  const c = fe.getContext("2d");
  c.scale(2, 2);
  c.translate((l - PL) / 2, (h - PH) / 2);
  c.lineCap = "round";
  inf.innerHTML = '<p class="appel">Brise le sceau</p>';
  await w(450);
  for (let i = 0; i < 3; i++) {
    await toucher({ d, q });
    SON.fissure(i);
    vib([40 + i * 25, 30, 30]);
    secoue(9 + i * 8, 340);
    flash(160, 0.18 + i * 0.14);
    FX.feu(cx, cy, 26 + i * 16, CIEL, 420 + i * 160);
    FX.anneau(cx, cy, CIEL[i], 170 + i * 70, 14);
    for (const k of E) {
      if (Math.hypot(k.gx - PL / 2, k.gy - PH / 2) > l * [0.26, 0.48, 1][i] || k.vu) continue;
      k.vu = 1;
      c.beginPath();
      k.t.forEach((p, j) => (j ? c.lineTo(...p) : c.moveTo(...p)));
      c.closePath();
      c.shadowColor = "#19e0d0";
      c.shadowBlur = 16;
      c.lineWidth = 3;
      c.strokeStyle = "#8ffff2";
      c.stroke();
      c.shadowBlur = 0;
      c.lineWidth = 1.4;
      c.strokeStyle = "#fff";
      c.stroke();
    }
    an(e, [{ transform: `scale(${0.9 - i * 0.03}) rotate(${i % 2 ? 3 : -3}deg)` }, { transform: `scale(${1.04 + i * 0.03})`, offset: 0.4 }, { transform: "none" }], 300);
  }
  inf.innerHTML = "";
  SON.monte(0.6);
  FX.aspire(cx, cy, 70, CIEL, 0.55);
  an(e, Array.from({ length: 18 }, (_, n) => ({ transform: `translate(${(n % 2 ? 1 : -1) * n * 0.5}px,${((n % 3) - 1) * n * 0.35}px) scale(${1 - n * 0.006})` })), 560);
  vib([20, 20, 30, 20, 40, 20, 60]);
  await w(560);
  // 2. elle éclate, le ciel s'ouvre
  e.style.visibility = "hidden";
  fe.remove();
  va(1);
  fond.classList.add("ouvert");
  SON.boum();
  SON.fissure(3);
  flash(480);
  secoue(30, 600);
  vib([140, 40, 80]);
  CIEL.forEach((k, i) => FX.anneau(cx, cy, k, 260 + i * 90, 26, i * 0.07));
  FX.feu(cx, cy, 110, CIEL, 1100);
  await w(1750);
  // 3. les éclats reviennent, un par un
  va(2);
  for (let i = 0; i < 11; i++) {
    SON.fil(i);
    vib(6 + i);
    await w(140);
  }
  SON.monte(0.35);
  await w(230);
  f.style.transform = "rotateY(180deg)";
  e.style.visibility = "";
  va(3);
  an(e, [{ transform: "scale(1)" }, { transform: "scale(1.22)", offset: 0.35 }, { transform: "scale(.97)", offset: 0.75 }, { transform: "none" }], 620);
  bouquet();
  await w(330);
}

const SCENES = { t: altart, e: bebe, 1: panorama, 2: panorama, 3: panorama },
  choix = (v, r) => SCENES[v] || (r === 6 ? legende : r === 5 ? foule : null);
export const aScene = (v, r) => !CALME && !!choix(v, r);
// ce qu'il faut avoir chargé avant que la carte arrive
export const prepare = (L) => L.some((l) => choix(l.v, l.r) === foule) && Array.from({ length: MURS }, (_, i) => charge(`animaux/v${i}.webp`));
export const nettoie = (d) => {
  d.classList.remove("bebe", "ciel-bleu");
  for (const e of d.querySelectorAll(".fond")) e.animate([{ opacity: 1 }, { opacity: 0 }], 260).finished.then(() => e.remove(), () => e.remove());
  for (const e of d.querySelectorAll(".pan,.vis,.frotte,.fissure,.sup")) e.remove();
};
export async function scene(o) {
  const { d, e, f, v, r } = o,
    jouer = o.surprise || choix(v, r);
  e.style.visibility = "hidden";
  f.style.transform = "rotateY(180deg)";
  o.an(e, [{ transform: "none" }, { transform: "none" }], 1); // bien droite, pour que rien ne dépasse de ce qui la cache
  const fond = document.createElement("div");
  fond.className = `fond f${o.surprise ? "s" : jouer === foule ? "m" : jouer === legende ? "l" : jouer === panorama ? "p" : v}`;
  d.querySelector(".ry").after(fond);
  fond.animate([{ opacity: 0 }, { opacity: 1 }], 320);
  await jouer({ ...o, fond });
}
