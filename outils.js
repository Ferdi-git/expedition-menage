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
  if (t.matches(":popover-open")) t.hidePopover();
  if (!message) return;
  t.textContent = message;
  t.showPopover();              // au-dessus de tout, même d'une feuille ouverte
  setTimeout(suivant, attente.length ? 2200 : 3500);
}
export const taire = () => { attente.length = 0; if ($("#toast").matches(":popover-open")) $("#toast").hidePopover(); };   // rien par-dessus une ouverture
$("#toast").onclick = () => $("#toast").hidePopover();

// ---------- Feuille qui monte du bas ----------
const fiche = $("#fiche"), form = fiche.querySelector("form");
export const fermerFeuille = () => fiche.close();
export function ouvrirFeuille(contenu, valider) {
  form.replaceChildren(el("div", { className: "zone-poignee" }, el("div", { className: "poignee" })), ...contenu.flat().filter(Boolean));
  form.onsubmit = (e) => { e.preventDefault(); valider?.(); };
  form.style.transform = "";
  if (!fiche.open) fiche.showModal();
  form.scrollTop = 0;
}
for (const d of document.querySelectorAll("dialog.feuille")) d.addEventListener("click", (e) => { if (e.target === d) d.close(); });   // toucher le fond grisé ferme
// Glisser vers le bas pour fermer.
{
  let depart = null, y = 0, actif = false;
  const lacher = () => {
    if (depart === null) return;
    depart = null; form.style.transition = "";
    if (actif && y > 110) { form.style.transform = "translateY(110%)"; setTimeout(fermerFeuille, 180); } else form.style.transform = "";
    actif = false;
  };
  form.addEventListener("touchstart", (e) => { if (form.scrollTop <= 0 && !e.target.closest("input, .saisir")) { depart = e.touches[0].clientY; y = 0; actif = false; } }, { passive: true });
  form.addEventListener("touchmove", (e) => {
    if (depart === null) return;
    const dy = e.touches[0].clientY - depart;
    if (!actif) { if (dy < -4) { depart = null; return; } if (dy < 8) return; actif = true; form.style.transition = "none"; }
    e.preventDefault();
    form.style.transform = `translateY(${(y = Math.max(0, dy))}px)`;
  }, { passive: false });
  form.addEventListener("touchend", lacher);
  form.addEventListener("touchcancel", lacher);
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
