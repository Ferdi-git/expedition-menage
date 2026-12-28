// Petits outils d'écran : créer un élément, messages, feuille du bas, fenêtre de confirmation, confettis.
export const $ = (s) => document.querySelector(s);
// Crée un élément. Le texte passe par textContent : rien n'est interprété comme du HTML.
export function el(tag, attrs = {}, ...enfants) {
  const { style, ...reste } = attrs, n = Object.assign(document.createElement(tag), reste);
  if (style) n.style.cssText = style;
  n.append(...enfants.flat().filter((e) => e !== null && e !== undefined && e !== false && e !== ""));
  return n;
}
export const bouton = (texte, onclick, attrs = {}) => el("button", { type: "button", textContent: texte, onclick, ...attrs });
export const calme = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Messages : l'un après l'autre, pour qu'aucun ne se perde ----------
const attente = [];
let montre = false;
export function toast(message) {
  attente.push(message);
  if (!montre) suivant();
}
function suivant() {
  const t = $("#toast"), message = attente.shift();
  montre = !!message;
  const deja = t.matches(":popover-open");
  if (deja) t.hidePopover();
  if (!message) return;
  t.style.transform = "";
  t.textContent = message;
  t.showPopover();              // au-dessus de tout, même d'une feuille ouverte
  if (deja && !calme()) t.animate([{ opacity: 0.4 }, { opacity: 1 }], 180);
  setTimeout(suivant, attente.length ? 2200 : 3500);
}
export const taire = () => { attente.length = 0; if ($("#toast").matches(":popover-open")) $("#toast").hidePopover(); };   // rien par-dessus une ouverture
// Un toucher le ferme, ou un doigt qui le renvoie vers le haut, d'où il vient.
{
  const t = $("#toast"), fermer = () => { t.style.transition = t.style.transform = ""; if (t.matches(":popover-open")) t.hidePopover(); };
  let y0 = null, y = 0, v = 0, quand = 0;
  t.onpointerdown = (ev) => { if (y0 !== null || ev.button) return; try { t.setPointerCapture(ev.pointerId); } catch { /* doigt déjà levé */ } y0 = ev.clientY; y = v = 0; };
  t.onpointermove = (ev) => {
    if (y0 === null) return;
    const d = ev.clientY - y0, n = d > 0 ? d * 0.2 : d;
    v = (n - y) / Math.max(ev.timeStamp - quand, 1); quand = ev.timeStamp; y = n;
    t.style.transition = "none"; t.style.transform = `translateY(${y}px)`;
  };
  t.onpointerup = (ev) => {
    if (y0 === null) return;
    y0 = null;
    if (ev.timeStamp - quand > 50) v = 0;
    if (Math.abs(y) < 4 || (v <= 0.1 && (y < -24 || v < -0.11))) fermer(); else t.style.transition = t.style.transform = "";
  };
  t.onpointercancel = () => { y0 = null; t.style.transition = t.style.transform = ""; };
}

// ---------- Feuille qui monte du bas ----------
const fiche = $("#fiche"), form = fiche.querySelector("form");
export const fermerFeuille = () => fiche.close();
export function ouvrirFeuille(contenu, valider) {
  glisserChoix(form, () => form.replaceChildren(el("div", { className: "zone-poignee" }, el("div", { className: "poignee" })), ...contenu.flat().filter(Boolean)));
  form.onsubmit = (e) => { e.preventDefault(); valider?.(); };
  if (!fiche.open) { form.style.transition = form.style.transform = form.style.transitionDuration = ""; fiche.showModal(); }
  form.scrollTop = 0;
}
for (const d of document.querySelectorAll("dialog.feuille")) d.addEventListener("click", (e) => { if (e.target === d) d.close(); });   // toucher le fond grisé ferme
// Glisser vers le bas pour fermer. Tant que le doigt est posé, la feuille est le doigt ; quand il se lève, elle finit à la vitesse du geste.
{
  let doigt = null, y0 = 0, base = 0, y = 0, v = 0, quand = 0, haut = 1, actif = false, fond = null;
  const trouver = (l) => [...l].find((t) => t.identifier === doigt);
  const prendre = () => {
    actif = true; haut = form.offsetHeight; form.style.transition = "none"; form.style.transitionDuration = "";
    // Le gris derrière s'éclaircit avec la feuille.
    fond?.cancel(); fond = null;
    try { fond = fiche.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1000, fill: "both", pseudoElement: "::backdrop" }); fond.pause(); } catch { /* vieux téléphone : le gris reste */ }
  };
  const poser = (n) => { y = n > 0 ? n : Math.max(n * 0.2, -24); form.style.transform = `translateY(${y}px)`; if (fond) fond.currentTime = Math.min(1, Math.max(0, y / haut)) * 999; };
  // Le gris finit en même temps que la feuille, puis rend la main au CSS.
  const finirFond = (ferme, ms) => {
    const f = fond, k = Math.min(1, Math.max(0, y / haut));
    fond = null;
    if (!f) return;
    if (calme() || (!ferme && !k)) return f.cancel();
    f.updatePlaybackRate(ferme ? ((1 - k) * 1000) / ms : (-k * 1000) / ms); f.play();
    f.finished.then(() => setTimeout(() => f.cancel(), ferme ? 300 : 0), () => {});
  };
  form.addEventListener("touchstart", (e) => {
    if (doigt !== null || !fiche.open || form.scrollTop > 0 || e.target.closest("input, .saisir, .maintenir, .penche")) return;
    const t = e.changedTouches[0];
    doigt = t.identifier; y0 = t.clientY; v = 0; quand = e.timeStamp; actif = false;
    base = new DOMMatrixReadOnly(getComputedStyle(form).transform).m42;       // rattrapée en plein mouvement : on part de là où elle est
    if (base > 1) { prendre(); poser(base); }
  }, { passive: true });
  form.addEventListener("touchmove", (e) => {
    const t = doigt !== null && trouver(e.changedTouches);
    if (!t) return;
    const d = t.clientY - y0;
    if (!actif) { if (d < -4) { doigt = null; return; } if (d < 6) return; y0 += 6; base = y = 0; prendre(); }
    if (e.cancelable) e.preventDefault();
    const avant = y;
    poser(base + t.clientY - y0);
    v = (y - avant) / Math.max(e.timeStamp - quand, 1); quand = e.timeStamp;
  }, { passive: false });
  const lacher = (e) => {
    if (doigt === null || !trouver(e.changedTouches)) return;
    doigt = null;
    if (!actif) return;
    actif = false;
    if (e.type === "touchcancel" || e.timeStamp - quand > 50) v = 0;          // doigt arrêté avant de se lever
    const ferme = e.type !== "touchcancel" && v > -0.2 && (v > 0.4 || y > Math.min(haut * 0.4, 180)), ms = ferme ? Math.round(Math.min(260, Math.max(120, (haut - y) / Math.max(v, 1)))) : 260;
    form.style.transition = ""; form.style.transitionDuration = ms + "ms"; form.style.transform = "";
    finirFond(ferme, ms);
    if (ferme) fermerFeuille();
  };
  form.addEventListener("touchend", lacher);
  form.addEventListener("touchcancel", lacher);
}
// Sur iPhone, un bouton ne montre qu'il est enfoncé que si la page écoute les doigts.
document.addEventListener("touchstart", () => {}, { passive: true });

// Un choix à plusieurs cases est refait à chaque toucher : la pastille part de son ancienne place.
export function glisserChoix(racine, refaire) {
  const lire = () => [...racine.querySelectorAll(".periode[style]")], pos = (n) => Number(n.style.getPropertyValue("--pos")), avant = new Map(lire().map((n) => [n.ariaLabel, pos(n)]));
  refaire();
  if (calme()) return;
  for (const n of lire()) {
    const de = avant.get(n.ariaLabel), la = pos(n), autre = n.querySelector("button:not(.on)");
    if (de === undefined || de === la) continue;
    const o = { duration: 220, easing: "cubic-bezier(.23, 1, .32, 1)" };
    n.animate([{ transform: `translateX(${de * 100}%)` }, { transform: `translateX(${la * 100}%)` }], { ...o, pseudoElement: "::before" });
    if (autre) n.querySelector(".on")?.animate([{ color: getComputedStyle(autre).color }, {}], o);
  }
}

// Petite fenêtre au centre. Renvoie une promesse : true si on confirme.
export function demander({ titre, texte, oui, non = "Annuler", danger = true }) {
  const a = $("#alerte");
  return new Promise((ok) => {
    let rep = false;
    const fin = (r) => { rep = r; a.close(); };
    a.querySelector("form").replaceChildren(el("h3", { textContent: titre }), texte ? el("p", { textContent: texte }) : "",
      el("div", { className: "actions" }, bouton(non, () => fin(false)), bouton(oui, () => fin(true), { className: danger ? "danger" : "principal" })));
    a.addEventListener("close", () => ok(rep), { once: true });
    a.showModal();
  });
}

// ---------- Confettis ----------
const COULEURS = ["#ff8a65", "#d6456f", "#f5a524", "#5b7cfa", "#2f9e6b"];
export function confettis(depuis, combien = 28) {
  if (calme() || !depuis) return;
  const r = depuis.getBoundingClientRect(), ou = [...document.querySelectorAll("dialog[open]")].at(-1) || document.body;
  for (let i = 0; i < combien; i++) {
    const angle = Math.random() * 2 * Math.PI, force = 50 + Math.random() * 100, coeur = i % 4 === 0;
    const b = el("i", { className: "confetti" + (coeur ? " en-forme" : ""), textContent: coeur ? "♥" : "", ariaHidden: "true",
      style: `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;--c:${COULEURS[i % 5]};--x:${Math.cos(angle) * force}px;--y:${Math.sin(angle) * force - 50}px;--r:${Math.random() * 720 - 360}deg` });
    ou.append(b);
    setTimeout(() => b.remove(), 1400);
  }
}

// Photo de profil : le carré du milieu, réduit à 192 px (quelques Ko).
export function photoCarree(fichier) {
  return new Promise((ok, rate) => {
    const url = URL.createObjectURL(fichier), img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const cote = Math.min(img.naturalWidth, img.naturalHeight), T = 192;
      if (!cote) return rate(new Error("image vide"));
      const c = el("canvas", { width: T, height: T }), x = c.getContext("2d");
      x.fillStyle = "#fff"; x.fillRect(0, 0, T, T);
      x.drawImage(img, (img.naturalWidth - cote) / 2, (img.naturalHeight - cote) / 2, cote, cote, 0, 0, T, T);
      ok(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rate(new Error("image illisible")); };
    img.src = url;
  });
}
