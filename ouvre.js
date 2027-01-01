// L'ouverture d'un paquet : on le déchire au doigt, il explose, puis chaque carte se retourne.
import { LUEURS, etoiles, TOTAL, carte, classiques, face, FACE_BEBE, FACE_DIVINE, fichier, garder, lireCarte, muet, niveau, photo, rare, rareDe, sorteDe, THEMES } from "./cartes.js";
import { CALME, FX, SON, pencher, vib } from "./fx.js";
import { crier, taireCri } from "./cris.js";
import { aScene, nettoie, prepare, scene } from "./scenes.js";
import { tirer } from "./surprises.js";
import { bebes, divin, gag, orCoule } from "./grands.js";
const app = document.getElementById("app"),
  $ = (s, r = document) => r.querySelector(s),
  att = (ms) => new Promise((r) => setTimeout(r, ms));
const s = (n, m) => `${n} ${m}${n > 1 ? "s" : ""}`,
  CLAIRES = ["", "#fff", "#7dbaff", "#d49bff", "#ffcf4a", "#ff8fab", "#8ffff2"];

const ARC = ["#ff3d6e", "#ff9a3d", "#ffe14d", "#3ddc84", "#3da5ff", "#b44dff"],
  COUL = (r) => (r == 6 ? ["#19e0d0", "#fff", "#b79bff", "#ff8fe0", "#5b2bd6"] : r == 5 ? ARC : r == 4 ? ["#ffd24a", "#fff3b8", "#ff9d00"] : r == 3 ? ["#c46bff", "#f0c9ff", "#7a3cf0"] : r == 2 ? ["#4aa3ff", "#c9e4ff"] : ["#ffffff", "#e3d9c6"]);
const LENT = 1.63;
const RESS = "cubic-bezier(.2,1.6,.35,1)",
  an = (e, k, d, o = {}) => e.animate(k, { duration: CALME ? 1 : d, fill: "forwards", easing: "ease-out", ...o }).finished.catch(() => {});
// cartes : ce que la base a tiré. avant : cartes dans l'album juste avant. reste : paquets encore à ouvrir. holo : un booster Holo.
// su : on savait déjà qu'il serait doré. vues : appelé quand toutes les cartes ont été montrées.
// Rend true si on veut en ouvrir un autre.
export async function ouvrir(cartes, { avant = 0, reste = 0, n = 0, holo = false, su = false, vues = () => {} } = {}) {
  SON.pret();
  const L = cartes.map((c) => ({ ...lireCarte(c.carte), id: c.carte, nouv: c.nouv, don: c.don, n: c.n })).map((l) => ({ ...l, r: niveau(l.x, l.v) })),
    // Un paquet divin garde l'ordre de sa famille ; sinon la plus belle carte vient à la fin.
    theme = THEMES[cartes[0].theme],
    max = Math.max(...L.map((l) => l.r)),
    av = avant;
  if (!theme) L.sort((a, b) => a.r - b.r || (a.v > b.v ? 1 : -1));
  const d = document.createElement("div");
  d.id = "ou";
  // Que des légendaires : le paquet est doré. Doré, divin ou bébé, il a l'air ordinaire jusqu'à ce qu'on le déchire.
  const bebe = cartes[0].sorte === "bebe",
    dore = !theme && !bebe && L[0].r >= 4,
    sorte = dore && su ? "dore" : holo ? "holo" : "";
  d.className = sorte;
  d.oncontextmenu = (e) => e.preventDefault(); // un appui long sert à jouer
  d.setAttribute("role", "dialog");
  d.setAttribute("aria-label", "Ouverture du paquet");
  d.innerHTML = `<div class="ha"></div><div class="ry"><i></i><i></i></div><div class="sc"></div><div class="bl"></div><div class="hb"><button data-mu>${muet() ? "Son coupé" : "Son"}</button><button data-pa>Passer</button></div>`;
  app.append(d);
  const sc = $(".sc", d),
    bl = $(".bl", d),
    ry = $(".ry", d);
  let non;
  const pas = new Promise((_, n) => (non = n));
  pas.catch(() => {});
  $("[data-pa]", d).onclick = (e) => {
    e.stopPropagation();
    non("passe");
  };
  $("[data-mu]", d).onclick = (e) => {
    e.stopPropagation();
    garder("em-muet", muet() ? "0" : "1");
    e.target.textContent = muet() ? "Son coupé" : "Son";
  };
  const w = (ms) => Promise.race([att(CALME ? Math.min(ms, 60) : ms), pas]),
    q = (p) => Promise.race([p, pas]),
    tap = () =>
      q(
        new Promise((r) => {
          const f = (e) => {
            if (e.target.closest(".hb")) return;
            d.removeEventListener("click", f);
            r(e);
          };
          d.addEventListener("click", f);
        }),
      );
  const mid = (e) => {
      const a = e.getBoundingClientRect(),
        b = app.getBoundingClientRect();
      return [a.left - b.left + a.width / 2, a.top - b.top + a.height / 2, a.width, a.height];
    },
    lum = (r, n) => {
      d.style.setProperty("--h", LUEURS[r] == "#a9a196" ? "#fff" : LUEURS[r]);
      d.classList.toggle("arc", r >= 5 && !n);
    };
  const flash = (ms = 350, o = 1) => an(bl, [{ opacity: o }, { opacity: 0 }], ms),
    secoue = (f, ms = 400) =>
      CALME ||
      sc.animate(
        Array.from({ length: 12 }, (_, i) => ({
          transform: i == 11 ? "none" : `translate(${(Math.random() - 0.5) * f * (1 - i / 12) * 2}px,${(Math.random() - 0.5) * f * (1 - i / 12) * 2}px) rotate(${(Math.random() - 0.5) * f * (1 - i / 12) * 0.12}deg)`,
        })),
        { duration: ms },
      );
  L.forEach((l) => l.v == "t" && (new Image().src = `animaux/${l.x.cle}-g.webp`));
  prepare(L);
  const im = L.map((l) => {
    const i = new Image();
    i.src = fichier(l.x, l.v);
    return i.decode().catch(() => {});
  });
  try {
    // 1. le paquet arrive et on le déchire au doigt
    const f0 = face(n, sorte);
    sc.innerHTML = `<div class="hp"><span class="pq ${sorte}"><span class="fa2"></span><span class="bas">${f0}</span><span class="fe"></span><span class="bre">${f0}</span><span class="bdr">${f0}</span><span class="po"></span></span></div><p class="di">${sorte === "dore" ? "Un paquet doré ! Déchire-le" : "Glisse pour déchirer"}</p>`;
    const p = $(".pq", sc),
      bre = $(".bre", p),
      bdr = $(".bdr", p),
      fe = $(".fe", p),
      fa = $(".fa2", p);
    SON.vent();
    await q(
      an(p, [{ transform: "translateY(-110%) rotate(-14deg)" }, { transform: "translateY(4%) scale(1.07,.9)", offset: 0.6 }, { transform: "translateY(-2%) scale(.97,1.04)", offset: 0.8 }, { transform: "none" }], 560),
    );
    vib(15);
    SON.tampon();
    await q(
      new Promise((fini) => {
        let t = 0,
          x0 = null,
          bas = null,
          boug = 0,
          cran = 1,
          der = 0,
          auto = 0;
        const W = p.offsetWidth;
        const met = (v) => {
          v = Math.min(1, v);
          if (v <= t) return;
          t = v;
          bre.style.clipPath = `inset(-5% -5% 87% ${t * 100}%)`;
          bdr.style.clipPath = `inset(-5% ${100 - t * 100}% 87% -5%)`;
          bdr.style.transformOrigin = `${t * 100}% 13%`;
          bdr.style.transform = `rotate(${t * 24}deg) translateY(${-t * 7}px)`;
          fe.style.width = fa.style.width = t * 100 + "%";
          fa.style.opacity = t * 0.75;
          p.style.transform = `rotate(${Math.sin(t * 46) * 1.6}deg) scale(${1 + t * 0.05})`;
          if (t - der > 0.035) {
            der = t;
            const [cx, cy, , h] = mid(p);
            FX.feu(cx - W / 2 + t * W, cy - h / 2 + h * 0.13, 7, [...COUL(cran), "#fff"], 420, { a: -1.2, e: 1 });
            SON.dechire(t);
            vib(7);
          }
          for (const [s, r] of [
            [0.35, 2],
            [0.6, 3],
            [0.82, 4],
          ])
            if (t > s && cran < r && max >= r && !theme && !bebe && (!dore || su)) {
              cran = r;
              lum(r);
              $(".ha", d).style.opacity = 0.2 + r * 0.13;
              SON.cran(r);
              vib(25);
              const [cx, cy] = mid(p);
              FX.anneau(cx, cy, LUEURS[r], 230, 14);
            }
          if (t >= 1) fini();
        };
        const seul = () => {
          if (auto) return;
          auto = 1;
          const a = performance.now(),
            t0 = t,
            f = (n) => {
              met(t0 + ((n - a) / (CALME ? 1 : 430)) * 1);
              if (t < 1 && d.isConnected) requestAnimationFrame(f);
            };
          requestAnimationFrame(f);
        };
        d.onpointerdown = (e) => {
          if (e.target.closest(".hb")) return;
          x0 = e.clientX;
          bas = t;
          boug = 0;
          $(".po", p).style.display = "none";
          try {
            d.setPointerCapture(e.pointerId);
          } catch {}
        };
        d.onpointermove = (e) => {
          if (x0 == null || auto) return;
          const dx = Math.abs(e.clientX - x0);
          boug = Math.max(boug, dx);
          if (dx > 5) met(bas + (dx / W) * 1.15);
        };
        d.onpointerup = d.onpointercancel = (e) => {
          if (x0 == null) return;
          x0 = null;
          if (boug < 12 || t > 0.45) seul();
        };
      }),
    );
    d.onpointerdown = d.onpointermove = d.onpointerup = d.onpointercancel = null;
    $(".di", sc).style.visibility = "hidden";
    // 2. la bande s'envole, tout tremble, ça explose
    let [cx, cy, pw, ph] = mid(p);
    const pc = getComputedStyle(p),
      pap = [pc.getPropertyValue("--pk"), pc.getPropertyValue("--pk2"), "#fff"];
    an(bdr, [{ transform: bdr.style.transform }, { transform: `translate(${pw * 0.7}px,-70vh) rotate(260deg)`, opacity: 0.9 }], 650, {
      easing: "cubic-bezier(.2,.6,.5,1)",
    });
    const outils = { d, sc, p, w, q, an, flash, secoue, mid };
    if (theme && !CALME) await divin({ ...outils, face: FACE_DIVINE });
    else if (dore && !CALME) await orCoule({ ...outils, peau: su ? null : face(n, "dore") });
    else if (bebe && !CALME) await bebes({ ...outils, face: FACE_BEBE });
    if (dore || bebe) d.className = dore ? "dore" : "poupon";
    SON.monte(max > 3 ? 0.75 : 0.38);
    FX.aspire(cx, cy - ph * 0.37, max * 14 + 16, COUL(max), max > 3 ? 0.75 : 0.4);
    const tr = max > 3 ? 760 : 380;
    p.animate(
      Array.from({ length: 18 }, (_, i) => ({
        transform: `translate(${(i % 2 ? 1 : -1) * (1 + i * 0.45)}px,${i * 0.3}px) scale(${1.05 - i * 0.006},${1.05 - i * 0.009})`,
      })),
      { duration: tr, fill: "forwards" },
    );
    fa.animate([{ opacity: 0.7 }, { opacity: 1, transform: "scale(1.25,1.5)" }], { duration: tr, fill: "forwards" });
    vib(Array.from({ length: (tr / 60) | 0 }, () => [18, 42]).flat());
    await w(tr);
    if (max >= 5) lum(max);
    SON.boum();
    vib([60, 30, 90]);
    flash(420);
    secoue(10 + max * 4, 480);
    FX.anneau(cx, cy - ph * 0.3, "#fff", 420, 34);
    FX.anneau(cx, cy - ph * 0.3, COUL(max)[0], 330, 22, 0.08);
    FX.conf(cx, cy - ph * 0.33, 46 + max * 9, [...pap, ...COUL(max)], 980, { a: -1.57, e: 1.1 });
    FX.feu(cx, cy - ph * 0.33, 40 + max * 12, COUL(max), 900, { a: -1.57, e: 1.3 });
    // les trois cartes jaillissent du paquet
    const hp = $(".hp", sc);
    hp.style.position = "absolute";
    hp.style.zIndex = 4;
    $(".di", sc).remove();
    const dk = document.createElement("div");
    dk.className = "dk";
    dk.innerHTML = L.map(
      ({ x, v, r }, i) =>
        `<div class="pi" style="z-index:${L.length - i}"><div class="au" style="--h:${LUEURS[r]}"></div><div class="til"><div class="fa"><div class="do">Animaux<br>du monde</div>${carte(x, v, 1)}</div></div></div>`,
    ).join("");
    sc.append(dk);
    sc.insertAdjacentHTML("beforeend", '<div class="inf"></div>');
    const pi = [...dk.children],
      pas3 = 2 / (L.length - 1),
      pose = (i) => `translate(${i * 7 * pas3}px,${-i * 7 * pas3}px) rotate(${i * 2.6 * pas3}deg)`,
      ecart = (i) => i * pas3 - 1;
    an(p, [{ transform: "none" }, { transform: "translateY(-4%) scale(1.06,.96)", offset: 0.25 }, { transform: "translateY(130%) rotate(9deg)", opacity: 0.6 }], 620, {
      easing: "ease-in",
    });
    await q(
      Promise.all(
        pi.map((e, i) =>
          an(
            e,
            [
              { transform: "translateY(30%) scale(.5)", opacity: 0 },
              { transform: `translate(${ecart(i) * 62}%,${-46 + Math.abs(ecart(i)) * 12}%) rotate(${ecart(i) * 20}deg) scale(.86)`, opacity: 1, offset: 0.45 },
              { transform: `translate(${ecart(i) * 66}%,${-49 + Math.abs(ecart(i)) * 12}%) rotate(${ecart(i) * 23}deg) scale(.86)`, offset: 0.62 },
              { transform: pose(i), opacity: 1 },
            ],
            880,
            { delay: i * 70, easing: "cubic-bezier(.3,.9,.3,1)" },
          ),
        ),
      ),
    );
    hp.remove();
    SON.tampon();
    vib(20);
    secoue(5, 180);
    lum(1);
    $(".ha", d).style.opacity = 0.2;
    await q(Promise.race([Promise.all(im), att(4000)]));
    // 3. chaque carte se retourne, avec plus ou moins de suspense
    for (let i = 0; i < L.length; i++) {
      const { x, v, r, nouv, don, n: total } = L[i],
        C = COUL(r),
        e = pi[i],
        f = $(".fa", e),
        au = $(".au", e),
        inf = $(".inf", sc);
      inf.innerHTML = `<p>${i ? "" : "Touche la carte"}</p>`;
      pi.slice(i).forEach((c, j) => j && an(c, [{ transform: pose(j) }], 220));
      if (r > 2 || v == "b") {
        lum(r);
        $(".ha", d).style.opacity = 0.5;
        au.classList.add("on");
        SON.cran(r - 1);
      }
      const bob = CALME
        ? null
        : e.animate([{ transform: "none" }, { transform: "translateY(-9px) rotate(-1.2deg)" }], {
            duration: r > 2 ? 260 : 900,
            direction: "alternate",
            iterations: Infinity,
            easing: "ease-in-out",
          });
      await tap();
      bob?.cancel();
      [cx, cy] = mid(dk);
      SON.pret();
      const bouquet = () => {
        ry.style.opacity = 1;
        $(".ha", d).style.opacity = 0.75;
        SON.boum();
        SON.gain(r);
        flash(500);
        secoue(r >= 5 ? 34 : 26, 620);
        vib([120, 40, 60, 40, 200]);
        [0, 0.1, 0.22].forEach((t, n) => FX.anneau(cx, cy, C[n % C.length], 460 - n * 60, 40 - n * 8, t));
        FX.feu(cx, cy, 130, C, 1200);
        FX.conf(0, app.clientHeight, 70, [...C, "#fff"], 1500, { a: -1.1, e: 0.35, d: 0.4 });
        FX.conf(app.clientWidth, app.clientHeight, 70, [...C, "#fff"], 1500, { a: -2.04, e: 0.35, d: 0.4 });
        if (r >= 5) setTimeout(() => d.isConnected && FX.pluie(110, C), 500);
      };
      const surprise = theme || bebe ? null : tirer(x, v, r);
      if (theme) {
        // la famille défile vite : chaque carte tourne et éclate à ses couleurs, la dernière a le grand bouquet
        SON.monte(0.35);
        FX.aspire(cx, cy, 50, theme.couleurs, 0.35);
        await w(330);
        SON.vent();
        f.style.transform = "rotateY(180deg)";
        an(f, [{ transform: "rotateY(0)" }, { transform: "rotateY(910deg)", offset: 0.8 }, { transform: "rotateY(900deg)" }], 640, { easing: "cubic-bezier(.3,.1,.3,1)" });
        an(e, [{ transform: "scale(.95)" }, { transform: "translateY(-30px) scale(1.22)", offset: 0.55 }, { transform: "scale(.96)", offset: 0.85 }, { transform: "none" }], 720);
        await w(470);
        au.classList.remove("on");
        if (i === L.length - 1) bouquet();
        else {
          SON.boum();
          SON.gain(Math.min(3, 1 + i));
          vib([60, 30, 60]);
          flash(300, 0.6);
          secoue(12 + i * 2, 380);
          theme.couleurs.forEach((k, n) => FX.anneau(cx, cy, k, 300 + n * 70, 18, n * 0.07));
          FX.feu(cx, cy, 80, theme.couleurs, 900);
          FX.conf(cx, cy, 40, [...theme.couleurs, "#fff"], 900);
          ry.style.opacity = 0.7;
        }
        await w(260);
      } else if (bebe) {
        au.classList.remove("on");
        inf.innerHTML = "";
        if (CALME) f.style.transform = "rotateY(180deg)";
        else await gag(i, { d: sc, e, f, w, q, an, secoue, mid });
        bouquet();
        await w(200);
      } else if (surprise || aScene(v, r)) {
        // panorama, bébé, alt art, mythique et fantastique ont chacun leur scène ; pour les autres belles cartes, une scène au hasard
        pi.slice(i + 1).forEach((c) => (c.style.visibility = "hidden"));
        au.classList.remove("on");
        inf.innerHTML = "";
        await scene({ surprise, C, d, dk, e, f, x, v, r, inf, w, q, tap, an, flash, secoue, bouquet, lieu: mid(dk) });
        if (r < 5 && !surprise) SON.gain(r);
      } else if (r > 3) {
        // légendaire : battements, gros plans, puis la carte tombe. LENT étire toute la scène.
        for (let k = 0; k < 2; k++) {
          SON.coeur();
          vib([35, 120, 50]);
          FX.anneau(cx, cy, C[k], 260 + k * 80, 16);
          await q(
            an(e, [{ transform: "scale(1)" }, { transform: "scale(1.09)", offset: 0.2 }, { transform: "scale(.97)", offset: 0.45 }, { transform: "scale(1.05)", offset: 0.6 }, { transform: "scale(.98)" }], (k ? 520 : 640) * LENT),
          );
        }
        SON.monte(0.8 * LENT);
        FX.aspire(cx, cy, 80, C, 0.8 * LENT);
        an(
          e,
          Array.from({ length: 22 }, (_, n) => ({ transform: `translate(${(n % 2 ? 1 : -1) * n * 0.4}px,${((n % 3) - 1) * n * 0.25}px) scale(${0.98 - n * 0.008})` })),
          800 * LENT,
        );
        vib([20, 30, 20, 30, 30, 25, 40, 20, 50, 15, 60].map((n) => Math.round(n * LENT)));
        await w(790 * LENT);
        e.style.visibility = "hidden";
        pi.slice(i + 1).forEach((c) => (c.style.visibility = "hidden"));
        flash(200);
        if (!CALME) {
          const cu = document.createElement("div");
          cu.className = "cut";
          d.append(cu);
          const g = [
            ["38% 48%", 2, 1.7],
            ["52% 42%", 1.5, 1.1],
          ];
          for (const [o, a, b] of g) {
            cu.innerHTML = `<i style="${photo(x, v, 1)}"></i>`;
            SON.boum();
            vib(30);
            const t = $("i", cu);
            t.style.transformOrigin = "50% 50%";
            const [ox, oy] = o.split(" ").map(parseFloat);
            t.animate([{ transform: `translate(-50%,-50%) scale(${a}) translate(${50 - ox}%,${50 - oy}%)` }, { transform: `translate(-50%,-50%) scale(${b}) translate(${(50 - ox) * 0.8}%,${(50 - oy) * 0.8}%)` }], {
              duration: 400 * LENT,
              fill: "forwards",
              easing: "cubic-bezier(.1,.8,.3,1)",
            });
            flash(140, 0.8);
            await w(370 * LENT);
          }
          cu.remove();
        }
        e.style.visibility = "";
        f.style.transform = "rotateY(180deg)";
        ry.style.opacity = 1;
        $(".ha", d).style.opacity = 0.75;
        au.classList.remove("on");
        SON.vent();
        await q(
          an(
            e,
            [
              { transform: "scale(3.4) rotate(-16deg)", opacity: 0 },
              { transform: "scale(.9) rotate(2deg)", opacity: 1, offset: 0.55 },
              { transform: "scale(1.05)", offset: 0.78 },
              { transform: "none", opacity: 1 },
            ],
            520,
            { easing: "cubic-bezier(.4,0,.6,1)" },
          ).constructor
            ? new Promise((k) => setTimeout(k, CALME ? 1 : 285))
            : 0,
        );
        bouquet();
        await w(330);
      } else {
        const ch = [0, 60, 170, 480][r] + (v == "b" ? 160 : 0);
        if (ch > 100) {
          SON.monte(ch / 1000);
          FX.aspire(cx, cy, r * 16, C, ch / 1000);
          an(
            e,
            Array.from({ length: 12 }, (_, n) => ({ transform: `translate(${(n % 2 ? 1 : -1) * n * 0.35 * (r - 1)}px,0) scale(${1 - n * 0.008})` })),
            ch,
          );
          vib(12);
        } else an(e, [{ transform: "scale(.94)" }], 60);
        await w(ch);
        SON.vent();
        const T = r == 3 ? 540 : 180,
          D = r == 3 ? 620 : r == 2 ? 430 : 340;
        f.style.transform = "rotateY(180deg)";
        an(f, [{ transform: "rotateY(0)" }, { transform: `rotateY(${T + 14}deg)`, offset: 0.75 }, { transform: `rotateY(${T}deg)` }], D, {
          easing: "cubic-bezier(.4,.1,.3,1)",
        });
        an(e, [{ transform: "scale(.95)" }, { transform: "translateY(-24px) scale(1.16)", offset: 0.5 }, { transform: "scale(.97)", offset: 0.82 }, { transform: "none" }], D + 90);
        await w(D * (r == 3 ? 0.72 : 0.55));
        au.classList.remove("on");
        SON.pop();
        SON.gain(r);
        vib(r == 3 ? [50, 30, 70] : r == 2 ? 30 : 12);
        if (r > 1) {
          FX.anneau(cx, cy, C[0], r == 3 ? 380 : 270, r * 8);
          if (r == 3) {
            FX.anneau(cx, cy, "#fff", 300, 12, 0.1);
            secoue(13, 380);
            flash(260, 0.55);
            ry.style.opacity = 0.6;
            FX.conf(cx, cy, 46, [...C, "#fff"], 820);
          }
        }
        FX.feu(cx, cy, [0, 16, 44, 90][r] + (v == "b" ? 40 : 0), v == "b" ? [...ARC, "#fff"] : C, 350 + r * 190);
        await w(D * 0.4);
      }
      if (v == "b") {
        FX.feu(cx, cy, 50, [...ARC, "#fff"], 700);
        SON.cran(5);
      }
      // la carte suit le doigt
      const til = $(".til", e);
      $(".ct", e).insertAdjacentHTML("beforeend", '<span class="rf"></span>');
      d.onpointermove = pencher(til, dk, v == "t");
      const mot = sorteDe(x, v);
      inf.innerHTML = `<b style="color:${CLAIRES[r]}">${[...mot].map((c) => `<span>${c == " " ? "&nbsp;" : c}</span>`).join("")}</b><p>${(rare(v) && v != "e" && rareDe(x, v)?.nom) || x.fait}</p>`;
      [...inf.querySelectorAll("b span")].forEach((s, n) =>
        s.animate(
          [
            { transform: "translateY(26px) scale(.2)", opacity: 0 },
            { transform: "none", opacity: 1 },
          ],
          { duration: CALME ? 1 : 360, delay: n * 28, fill: "backwards", easing: RESS },
        ),
      );
      const tp = document.createElement("span");
      tp.className = "tp" + (nouv ? "" : " g");
      // Un double qui atteint 2, 4 ou 8 exemplaires gagne une étoile.
      const gagnee = !nouv && etoiles(total) > etoiles(total - 1);
      tp.textContent = nouv ? "Nouvelle !" : gagnee ? "★".repeat(etoiles(total)) + ` +${don}` : `+${s(don, "croquette")}`;
      e.append(tp);
      SON.tampon();
      vib(22);
      an(
        tp,
        [
          { transform: "scale(3.2) rotate(26deg)", opacity: 0 },
          { transform: "scale(.88) rotate(7deg)", opacity: 1, offset: 0.6 },
          { transform: "rotate(9deg)", opacity: 1 },
        ],
        280,
      );
      if (don) FX.vole(cx, cy, [cx + dk.offsetWidth * 0.42, cy - dk.offsetHeight * 0.5], Math.min(14, 4 + don), "#ffc56b");
      if (v != "e") setTimeout(() => e.isConnected && e.style.visibility != "hidden" && crier(x.cle, true), r > 3 ? 900 : 350);
      await w(r > 3 ? 700 : 200);
      await tap();
      taireCri();
      d.onpointermove = null;
      ry.style.opacity = 0;
      $(".ha", d).style.opacity = 0.2;
      d.classList.remove("arc");
      nettoie(d);
      pi.slice(i + 1).forEach((c) => (c.style.visibility = ""));
      SON.vent();
      an(e, [{ transform: "none" }, { transform: "translate(-135%,-22%) rotate(-24deg) scale(.8)", opacity: 0.9 }], 260, { easing: "ease-in" }).then(() => (e.style.visibility = "hidden"));
      lum(1);
      await w(120);
    }
  } catch (z) {
    if (z != "passe") console.error(z);
  }
  // 4. le bilan
  vues();
  d.onpointerdown = d.onpointermove = d.onpointerup = null;
  FX.vide();
  ry.style.opacity = 0;
  d.classList.remove("arc");
  d.style.setProperty("--h", LUEURS[max]);
  $("[data-pa]", d).remove();
  $(".cut", d)?.remove();
  $(".grand", d)?.remove();
  nettoie(d);
  const nv = L.filter((l) => l.nouv).length,
    nc = classiques(L.filter((l) => l.nouv).map((l) => ({ carte: l.id })));
  sc.innerHTML = `<div class="fin${theme ? " famille" : ""}"><h1>${theme ? theme.nom : bebe ? "Trois bébés !" : nv ? s(nv, "nouvelle") + (nv > 1 ? " cartes !" : " carte !") : "Que des doublons"}</h1><div class="gr">${L.map(({ x, v, n }) => carte(x, v, 0, n)).join("")}</div><div class="ba"><i style="width:${(av / TOTAL) * 100}%"></i></div><p class="cpt"><span class="n">${av}</span> cartes sur ${TOTAL}</p>${reste ? `<button class="bt" data-enc>Encore un paquet<small>il t’en reste ${reste}</small></button>` : ""}<button class="bt cl">Ranger dans l’album</button></div>`;
  [...sc.querySelectorAll(".gr .ct")].forEach((c, i) => {
    c.animate([{ transform: `translateY(70vh) rotate(${(i - 1) * 40}deg) scale(1.3)` }, { transform: "translateY(-7%) scale(1.05)", offset: 0.7 }, { transform: "none" }], {
      duration: CALME ? 1 : 520,
      delay: i * 110,
      fill: "backwards",
      easing: "cubic-bezier(.2,.8,.3,1)",
    });
    if (!CALME)
      setTimeout(
        () => {
          if (!c.isConnected) return;
          SON.tampon();
          vib(14);
          const [x, y] = mid(c);
          FX.feu(x, y, 12 + L[i].r * 7, COUL(L[i].r), 420);
        },
        380 + i * 110,
      );
  });
  const fin = new Promise(
    (r) =>
      (d.onclick = (e) => {
        const b = e.target.closest(".bt");
        if (b) r("enc" in b.dataset);
      }),
  );
  if (nc)
    setTimeout(
      () => {
        if (!sc.isConnected) return;
        const i = $(".fin .ba i", sc);
        if (i) i.style.width = ((av + nc) / TOTAL) * 100 + "%";
        for (let k = 1; k <= nc; k++)
          setTimeout(() => {
            const n = $(".n", sc);
            if (n) {
              n.textContent = av + k;
              SON.tic();
            }
          }, k * 170);
      },
      CALME ? 0 : 750,
    );
  const enc = await fin;
  d.remove();
  FX.vide();
  return enc;
}
// un paquet gagné tombe sur la pile
export function gagne() {
  const p = $(".pile .pq:last-child");
  if (!p || CALME) return;
  SON.pret();
  p.classList.remove("fl");
  p.animate([{ transform: "translateY(-120%) rotate(-18deg)" }, { transform: "translateY(3%) scale(1.09,.88)", offset: 0.62 }, { transform: "translateY(-3%) scale(.96,1.05)", offset: 0.8 }, { transform: "none" }], {
    duration: 620,
    easing: "ease-in",
  }).finished.then(() => p.classList.add("fl"));
  setTimeout(() => {
    const a = p.getBoundingClientRect(),
      b = app.getBoundingClientRect(),
      x = a.left - b.left + a.width / 2,
      y = a.bottom - b.top - 20,
      c = getComputedStyle(app);
    SON.boum();
    SON.gain(2);
    vib([40, 30, 40]);
    FX.conf(x, y, 60, [c.getPropertyValue("--pk"), c.getPropertyValue("--pk2"), c.getPropertyValue("--ac"), "#fff"], 900, { a: -1.57, e: 1.2 });
    FX.anneau(x, y, "#fff", 240, 18);
  }, 385);
}

export { COUL };
