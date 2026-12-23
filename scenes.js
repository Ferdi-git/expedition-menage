// Trois ouvertures à part : le panorama se traverse, le bébé joue à cache-cache, l'alt art se révèle en frottant.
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

// Le bébé : il passe la tête par les bords de l'écran, se cache, puis arrive en sautant. Le toucher l'attrape plus tôt.
async function bebe({ d, e, inf, w, tap, an, flash, lieu: [cx, cy, l, h] }) {
  const W = app.clientWidth,
    H = app.clientHeight,
    attrape = tap(),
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
  let pris = false;
  attrape.then(() => (pris = true), () => {});
  for (const [i, [cache, la]] of C.entries()) {
    if (pris) break;
    SON.couic(i);
    vib(18);
    inf.style.transform = i ? "" : "translateY(-34vh)";
    inf.innerHTML = `<p class="appel">${["Coucou !", "Par ici !", "Attrape-moi !"][i]}</p>`;
    const va = e.animate([{ transform: cache, easing: "cubic-bezier(.2,1.5,.4,1)" }, { transform: la, offset: 0.36 }, { transform: la + " rotate(5deg)", offset: 0.5 }, { transform: la + " rotate(-4deg)", offset: 0.62 }, { transform: la, offset: 0.72, easing: "ease-in" }, { transform: cache }], { duration: 1050, fill: "forwards" });
    await Promise.race([w(1080), attrape]);
    va.commitStyles?.();
    va.cancel();
  }
  inf.innerHTML = inf.style.transform = "";
  const de = pris ? e.style.transform || "none" : `translateY(${bas + 40}px)`;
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
    charge = (u) => {
      const i = new Image();
      i.src = u;
      return i.decode().then(() => i, () => null);
    },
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
    doigt = false,
    x0 = 0,
    y0 = 0,
    frotte = false,
    touche = performance.now() + 500,
    fini = 0,
    seul = 0,
    av = 0;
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
  const ici = (ev) => {
    if (!doigt || fini) return;
    const b = vue.getBoundingClientRect();
    if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) {
      touche = performance.now();
      frotte = true;
    }
    passe(((ev.clientX - b.left) / b.width) * L, ((ev.clientY - b.top) / b.height) * M);
  };
  d.onpointerdown = (ev) => {
    if (ev.target.closest(".hb")) return;
    doigt = true;
    frotte = false;
    x0 = ev.clientX;
    y0 = ev.clientY;
    der = null;
    ici(ev);
  };
  d.onpointermove = ici;
  d.onpointerup = d.onpointercancel = () => {
    doigt = false;
    der = null;
    if (!frotte) touche = -1e9; // un simple toucher : la lumière fait le travail tout de suite
  };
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
        const dt = Math.min(40, n - (av || n));
        av = n;
        // sans doigt, la lumière se promène toute seule et finit le travail
        if (!fini && n - touche > 900) {
          if (!seul) der = null;
          seul += dt / 2300;
          passe(L / 2 + Math.sin(seul * 21) * 190, (seul % 1) * 640 - 20);
        } else if (!fini && seul && doigt) seul = 0;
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
  // le doigt encore posé ne doit pas renvoyer la carte en se levant
  if (doigt) {
    const avale = (ev) => ev.stopPropagation();
    d.addEventListener("click", avale, { capture: true, once: true });
    d.addEventListener("pointerdown", () => d.removeEventListener("click", avale, true), { capture: true, once: true });
  }
  d.onpointerdown = d.onpointermove = d.onpointerup = d.onpointercancel = null;
  e.style.visibility = "";
  vue.remove();
  FX.feu(cx, cy, 120, IRIS, 1100);
}

const SCENES = { t: altart, e: bebe, 1: panorama, 2: panorama, 3: panorama };
export const aScene = (v) => !CALME && v in SCENES;
export const nettoie = (d) => {
  d.classList.remove("bebe");
  for (const e of d.querySelectorAll(".fond")) e.animate([{ opacity: 1 }, { opacity: 0 }], 260).finished.then(() => e.remove(), () => e.remove());
  for (const e of d.querySelectorAll(".pan,.vis,.frotte")) e.remove();
};
export async function scene(o) {
  const { d, e, f, v } = o;
  e.style.visibility = "hidden";
  f.style.transform = "rotateY(180deg)";
  const fond = document.createElement("div");
  fond.className = `fond f${v > "0" && v < "4" ? "p" : v}`;
  d.querySelector(".ry").after(fond);
  fond.animate([{ opacity: 0 }, { opacity: 1 }], 320);
  await SCENES[v]({ ...o, fond });
}
