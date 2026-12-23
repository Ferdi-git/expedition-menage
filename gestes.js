// Deux gestes : garder le doigt appuyé pour valider, et la couleur qui s'étale depuis le doigt quand on change d'onglet.
import { CALME, FX, SON, vib } from "./fx.js";
import { el } from "./outils.js";

// ---------- Garder le doigt appuyé ----------
// Le bouton se remplit pendant qu'on appuie, puis envoie le formulaire. Au clavier ou avec un lecteur d'écran, un appui simple suffit.
const TEMPS = 850;
export function maintenir(texte, peut) {
  const mot = el("span", { textContent: texte }), b = el("button", { className: "principal maintenir" }, el("i"), mot), app = document.getElementById("app");
  let t0 = 0, pret = false, aide;
  const lacher = () => { if (!t0) return; t0 = 0; b.classList.remove("appuie"); b.style.setProperty("--k", 0); b.style.transform = ""; };
  const tour = (n) => {
    if (!t0 || !b.isConnected) return;
    const k = Math.min(1, (n - t0) / TEMPS), cran = Math.floor(k * 6);
    b.style.setProperty("--k", k);
    if (!CALME) b.style.transform = `translateX(${Math.sin(n / 14) * 2.5 * k}px) scale(${1 + k * 0.04})`;
    if (cran > tour.cran) { tour.cran = cran; SON.fil(cran); vib(6 + cran * 3); }
    if (k < 1) return requestAnimationFrame(tour);
    lacher(); pret = true;
    SON.pop(); vib([30, 30, 60]);
    const r = b.getBoundingClientRect(), a = app.getBoundingClientRect(), form = b.form;
    form.requestSubmit(b);
    setTimeout(() => FX.conf(r.left - a.left + r.width / 2, r.top - a.top, 50, ["#3ddc84", "#ffc93c", "#fff"], 700), 30);
  };
  b.onpointerdown = (ev) => {
    if (ev.button || !peut()) return;
    try { b.setPointerCapture(ev.pointerId); } catch { /* doigt déjà levé */ }
    SON.pret(); pret = false; tour.cran = 0; t0 = performance.now(); b.classList.add("appuie");
    requestAnimationFrame(tour);
  };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => {
    if (!t0) return;
    lacher();
    mot.textContent = "Garde le doigt appuyé"; clearTimeout(aide); aide = setTimeout(() => (mot.textContent = texte), 1600);
  };
  b.oncontextmenu = (ev) => ev.preventDefault();
  b.onclick = (ev) => { if (ev.detail || pret) ev.preventDefault(); };            // detail 0 : clavier ou lecteur d'écran
  return b;
}

// ---------- La vague de couleur ----------
export function vague(ev) {
  if (CALME) return;
  const app = document.getElementById("app"), a = app.getBoundingClientRect(), W = a.width, H = a.height, x = ev?.clientX ? ev.clientX - a.left : W / 2, y = ev?.clientY ? ev.clientY - a.top : H - 40, R = Math.hypot(Math.max(x, W - x), Math.max(y, H - y));
  app.querySelectorAll(".vague").forEach((n) => n.remove());
  // deux disques : la couleur vive, puis le fond qui la rattrape
  for (const [classe, delay] of [["vive", 0], ["", 130]]) {
    const v = el("i", { className: "vague " + classe, ariaHidden: "true", style: `left:${x - R}px;top:${y - R}px;width:${R * 2}px;height:${R * 2}px` });
    app.prepend(v);
    if (!classe) app.querySelector(".vague.vive").after(v);
    v.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 430, delay, easing: "cubic-bezier(.3,.1,.3,1)", fill: "both" });
    setTimeout(() => v.remove(), 620);
  }
  SON.vent();
}
