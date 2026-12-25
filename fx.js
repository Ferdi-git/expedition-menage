// Particules, sons et vibrations. Les sons sont fabriqués par le téléphone : aucun fichier.
import { muet } from "./cartes.js";
const app = document.getElementById("app"),
  pio = (a) => a[Math.floor(Math.random() * a.length)];
export const CALME = matchMedia("(prefers-reduced-motion:reduce)").matches;
// La carte suit le doigt posé sur `zone`, sinon l'inclinaison du téléphone, sinon elle bouge doucement toute seule. S'arrête avec la carte.
export function pencher(carte, zone, vivante = true) {
  let doigt = -1e9, tel = -1e9, base = null;
  const met = (a, c) => { for (const [k, v] of [["--ry", a * 30 + "deg"], ["--rx", -c * 24 + "deg"], ["--gx", 50 + a * 90 + "%"], ["--gy", 50 + c * 90 + "%"]]) carte.style.setProperty(k, v); };
  const borne = (n) => Math.max(-0.7, Math.min(0.7, n));
  const bouge = (e) => { const b = zone.getBoundingClientRect(); doigt = performance.now(); met(borne((e.clientX - b.left) / b.width - 0.5), borne((e.clientY - b.top) / b.height - 0.5)); };
  if (!vivante || CALME) return bouge;
  const incline = (e) => {
    if (!carte.offsetWidth) return removeEventListener("deviceorientation", incline);
    if (e.gamma == null) return;
    base ||= [e.gamma, e.beta];                       // la position de départ devient le milieu, et suit lentement la main
    base[0] += (e.gamma - base[0]) * 0.01; base[1] += (e.beta - base[1]) * 0.01;
    const a = (e.gamma - base[0]) / 40, c = (e.beta - base[1]) / 40, n = performance.now();
    if (Math.abs(a) + Math.abs(c) > 0.05) tel = n;
    if (n - doigt > 900 && n - tel < 900) met(borne(a), borne(c));
  };
  addEventListener("deviceorientation", incline);
  const seule = (n) => {
    if (!carte.offsetWidth) return;
    if (n - Math.max(doigt, tel) > 900) met(0.42 * Math.sin(n / 1100), 0.22 * Math.cos(n / 1500));
    requestAnimationFrame(seule);
  };
  requestAnimationFrame(seule);
  return bouge;
}
export const FX = (() => {
  let c,
    g,
    P = [],
    go = 0,
    W,
    H,
    D,
    av;
  const mets = () => {
    if (c?.isConnected) return;
    c = document.createElement("canvas");
    c.id = "fx";
    app.append(c);
    W = app.clientWidth;
    H = app.clientHeight;
    D = Math.min(2, devicePixelRatio || 1);
    c.width = W * D;
    c.height = H * D;
    g = c.getContext("2d");
  };
  const tour = (t) => {
    const d = Math.min(0.034, (t - av) / 1000);
    av = t;
    g.setTransform(D, 0, 0, D, 0, 0);
    g.clearRect(0, 0, W, H);
    for (const p of P) {
      p.a += d;
      if (p.a < 0) continue;
      const k = p.a / p.v;
      if (k >= 1) {
        p.m = 1;
        continue;
      }
      if (p.t == "o") {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = (1 - k) ** 1.5;
        g.strokeStyle = p.c;
        g.lineWidth = p.s * (1 - k) + 1;
        g.beginPath();
        g.arc(p.x, p.y, p.r * (1 - (1 - k) ** 3), 0, 7);
        g.stroke();
        continue;
      }
      if (p.but) {
        const e = k * k * k;
        p.x = p.x0 + (p.but[0] - p.x0) * e;
        p.y = p.y0 + (p.but[1] - p.y0) * e;
      } else {
        const f = Math.exp(-p.f * d);
        p.vx *= f;
        p.vy = p.vy * f + p.g * d;
        p.x += p.vx * d;
        p.y += p.vy * d;
      }
      g.fillStyle = g.strokeStyle = p.c;
      if (p.t == "c") {
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
        p.w += p.vw * d;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.w);
        g.scale(1, Math.cos(p.w * 2.3));
        g.fillRect(-p.s / 2, -p.s * 0.32, p.s, p.s * 0.64);
        g.restore();
      } else if (p.t == "b") {
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = 0.85 * Math.min(1, k * 6, (1 - k) * 4);
        g.beginPath();
        g.arc(p.x + Math.sin(p.a * 3 + p.s) * 6, p.y, p.s, 0, 7);
        g.fill();
      } else if (p.but) {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = Math.min(1, k * 3);
        g.beginPath();
        g.arc(p.x, p.y, p.s, 0, 7);
        g.fill();
      } else {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 1 - k;
        g.lineWidth = p.s * (1 - k) + 0.4;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        g.stroke();
      }
    }
    P = P.filter((p) => !p.m);
    if (P.length) requestAnimationFrame(tour);
    else {
      go = 0;
      c.remove();
    }
  };
  const add = (L) => {
    if (CALME) return;
    mets();
    P.push(...L);
    if (P.length > 520) P.splice(0, P.length - 520);
    if (!go) {
      go = 1;
      av = performance.now();
      requestAnimationFrame(tour);
    }
  };
  const N = (n, f) => Array.from({ length: n }, f),
    al = (a, b) => a + Math.random() * (b - a);
  return {
    feu: (x, y, n, C, v = 600, o = {}) =>
      add(
        N(n, () => {
          const a = o.a ?? al(0, 6.283),
            w = a + (o.a != null ? al(-(o.e ?? 0.6), o.e ?? 0.6) : 0),
            q = al(0.25, 1) * v;
          return { t: "e", x, y, vx: Math.cos(w) * q, vy: Math.sin(w) * q, g: o.g ?? 260, f: 2.2, s: al(1.5, 4.5), c: pio(C), a: 0, v: al(0.35, 0.95) };
        }),
      ),
    conf: (x, y, n, C, v = 700, o = {}) =>
      add(
        N(n, () => {
          const a = o.a != null ? o.a + al(-(o.e ?? 0.6), o.e ?? 0.6) : al(0, 6.283),
            q = al(0.3, 1) * v;
          return {
            t: "c",
            x,
            y,
            vx: Math.cos(a) * q,
            vy: Math.sin(a) * q,
            g: 750,
            f: 1.7,
            s: al(6, 14),
            w: al(0, 6),
            vw: al(-9, 9),
            c: pio(C),
            a: -(o.d || 0) * Math.random(),
            v: al(1.2, 2.6),
          };
        }),
      ),
    // des bulles qui montent du bas de l'écran pendant d secondes
    bulles: (n, C, d = 1) =>
      add(N(n, () => ({ t: "b", x: al(0, app.clientWidth), y: app.clientHeight + 20, vx: 0, vy: -al(150, 420), g: 0, f: 0.15, s: al(4, 15), c: pio(C), a: -al(0, d), v: al(2, 3.4) }))),
    ronds: (x, y, n, C, v = 600) =>
      add(
        N(n, () => {
          const a = al(0, 6.283),
            q = al(0.3, 1) * v;
          return { t: "b", x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 120, g: 420, f: 1.8, s: al(4, 12), c: pio(C), a: 0, v: al(0.7, 1.5) };
        }),
      ),
    pluie: (n, C) =>
      add(
        N(n, () => ({
          t: "c",
          x: al(0, app.clientWidth),
          y: -20,
          vx: al(-40, 40),
          vy: al(60, 200),
          g: 120,
          f: 0.6,
          s: al(7, 14),
          w: al(0, 6),
          vw: al(-7, 7),
          c: pio(C),
          a: -al(0, 1.4),
          v: al(2.4, 3.6),
        })),
      ),
    anneau: (x, y, c, r = 300, s = 22, d = 0) => add([{ t: "o", x, y, c, r, s, a: -d, v: 0.6 }]),
    aspire: (x, y, n, C, d = 0.6) =>
      add(
        N(n, () => {
          const a = al(0, 6.283),
            r = al(150, 420),
            x0 = x + Math.cos(a) * r,
            y0 = y + Math.sin(a) * r;
          return { t: "e", but: [x, y], x0, y0, x: x0, y: y0, s: al(1.5, 4), c: pio(C), a: -al(0, d * 0.5), v: d * 0.5 };
        }),
      ),
    vole: (x, y, but, n, c) => add(N(n, (_, i) => ({ t: "e", but, x0: x + al(-50, 50), y0: y + al(-50, 50), x, y, s: al(4, 7), c, a: -i * 0.035, v: 0.55 }))),
    vide: () => {
      P = [];
    },
  };
})();
export const vib = (v) => {
  try {
    if (!muet()) navigator.vibrate?.(v);
  } catch {}
};
export const SON = (() => {
  let A, S, B;
  const pret = () => {
    if (muet()) return;
    try {
      A ??= new (window.AudioContext || webkitAudioContext)();
      if (A.state == "suspended") A.resume();
      if (!S) {
        S = A.createDynamicsCompressor();
        const v = A.createGain();
        v.gain.value = 0.55;
        S.connect(v).connect(A.destination);
        B = A.createBuffer(1, A.sampleRate, A.sampleRate);
        const d = B.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      return A;
    } catch {}
  };
  const env = (v, d, t, a = 0.004) => {
    const g = A.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.connect(S);
    return g;
  };
  const ton = (f, d = 0.3, v = 0.25, q = 0, y = "triangle", f2) => {
    if (!pret()) return;
    const t = A.currentTime + q,
      o = A.createOscillator();
    o.type = y;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    o.connect(env(v, d, t));
    o.start(t);
    o.stop(t + d + 0.05);
  };
  const bruit = (f, d = 0.1, v = 0.3, q = 0, f2, Q = 1) => {
    if (!pret()) return;
    const t = A.currentTime + q,
      o = A.createBufferSource(),
      b = A.createBiquadFilter();
    o.buffer = B;
    b.type = "bandpass";
    b.Q.value = Q;
    b.frequency.setValueAtTime(f, t);
    if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d);
    o.connect(b).connect(env(v, d, t));
    o.start(t, Math.random() * 0.5, d + 0.05);
  };
  const G = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093];
  return {
    pret,
    dechire: (p) => bruit(1800 + p * 3200, 0.055, 0.5, 0, null, 0.8),
    pop: () => {
      ton(300, 0.12, 0.35, 0, "sine", 900);
      bruit(3000, 0.05, 0.2);
    },
    vent: () => bruit(400, 0.28, 0.4, 0, 2600),
    boum: () => {
      ton(150, 0.7, 0.9, 0, "sine", 34);
      bruit(300, 0.4, 0.5, 0, 80);
    },
    coeur: () => {
      ton(75, 0.16, 0.9, 0, "sine", 42);
      ton(66, 0.2, 0.7, 0.17, "sine", 38);
    },
    monte: (d) => {
      ton(160, d, 0.16, 0, "sawtooth", 900);
      bruit(500, d, 0.2, 0, 6000);
    },
    cran: (n) => {
      ton(G[n] * 1.5, 0.35, 0.3, 0, "sine");
      ton(G[n] * 3, 0.25, 0.1, 0.03, "sine");
    },
    gain: (r) => {
      const n = [0, 1, 3, 4, 6, 7][r];
      for (let i = 0; i < n; i++) {
        ton(G[i % 7], r > 3 ? 0.9 : 0.35, 0.24, i * 0.075);
        if (r > 3) ton(G[i % 7] / 2, 0.9, 0.16, i * 0.075, "sawtooth");
      }
      if (r > 3) [0, 2, 4].forEach((i) => ton(G[i] * (r == 5 ? 1.122 : 1), 1.8, 0.2, 0.55));
    },
    // la voix du bébé, de plus en plus haute
    couic: (n) => {
      ton(620 + n * 110, 0.11, 0.32, 0, "sine", 1150 + n * 160);
      ton(820 + n * 110, 0.13, 0.28, 0.13, "sine", 1500 + n * 160);
    },
    // le paquet bébé : il prend son souffle, éternue, a le hoquet, et se dégonfle
    souffle: (n) => ton(260 + n * 90, 0.5, 0.2, 0, "sine", 420 + n * 150),
    tchoum: () => {
      bruit(900, 0.45, 0.9, 0, 5200, 0.7);
      ton(500, 0.3, 0.4, 0, "sawtooth", 90);
    },
    hic: (n) => ton(380 + n * 90, 0.09, 0.45, 0, "sine", 1300 + n * 200),
    prout: (d) => {
      for (let t = 0; t < d; t += 0.055) ton(210 - (120 * t) / d + Math.random() * 50, 0.075, 0.22, t, "sawtooth");
    },
    // une ligne gravée qui s'allume
    fil: (n) => ton(G[n % 5] * (n > 9 ? 4 : n > 4 ? 2 : 1), 0.9, 0.13, 0, "sine"),
    fissure: (n) => {
      bruit(5200 - n * 900, 0.09 + n * 0.05, 0.8, 0, 900);
      bruit(7000, 0.3, 0.25, 0.04, 3000, 6);
      ton(120 - n * 14, 0.35, 0.7, 0, "sine", 40);
    },
    declic: () => {
      bruit(4200, 0.04, 0.8);
      bruit(2400, 0.06, 0.7, 0.085);
    },
    tic: () => ton(1700, 0.05, 0.12, 0, "square"),
    tampon: () => {
      ton(190, 0.12, 0.6, 0, "sine", 70);
      bruit(1200, 0.05, 0.4);
    },
  };
})();
