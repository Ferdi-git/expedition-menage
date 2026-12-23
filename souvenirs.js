// Nos cartes : une photo à vous, un nom, et c'est une carte unique, à vous deux.
import * as store from "./store.js";
import { FX, SON, vib } from "./fx.js";
import { an, att, dejaVu, demonter, lAutre, monter, pied, surErreur, vu } from "./decor.js";
import { el, bouton, toast, demander, ouvrirFeuille, fermerFeuille } from "./outils.js";

const L = 480, H = 640;
export const etat = (e) => { const n = e.souvenirs.length; return n ? `${n} carte${n > 1 ? "s" : ""} à vous` : "Avec vos photos"; };
// Le nom est un texte tapé : il passe toujours par textContent.
const carte = (nom, image) => { const im = el("span", { className: "im" }); if (image) im.style.backgroundImage = `url("${image}")`; return el("span", { className: "ct vs" }, im, el("span", { className: "un", textContent: "1/1" }), el("span", { className: "no" }, el("span", { textContent: nom }))); };
const remplir = (n, id) => store.photoSouvenir(id).then((p) => { n.querySelector(".im").style.backgroundImage = `url("${p}")`; }).catch(() => {});
export const illustrer = (i, e) => { const k = e.souvenirs[0]; if (k) store.photoSouvenir(k.id).then((p) => { i.style.cssText = `background:url("${p}") center/cover`; }).catch(() => {}); };

export function ouvrir() {
  const e = store.etat(), l = [...e.souvenirs].sort((a, b) => Date.parse(b.cree) - Date.parse(a.cree));
  const fichier = el("input", { type: "file", accept: "image/*", hidden: true, onchange: () => { const f = fichier.files?.[0]; fichier.value = ""; if (f) cadrer(f); } });
  ouvrirFeuille([el("h3", { className: "centre", textContent: "Nos cartes", tabIndex: -1, autofocus: true }), l.length ? null : el("p", { className: "sous centre", textContent: "Une photo de vous, de vos vacances, de votre animal : elle devient une carte que personne d'autre n'aura." }),
    el("button", { type: "button", className: "bt", onclick: () => fichier.click(), textContent: "Créer une carte" }), fichier,
    l.length ? el("div", { className: "gr" }, ...l.map((k) => { const n = carte(k.nom); remplir(n, k.id); return el("button", { type: "button", ariaLabel: k.nom, onclick: () => voir(k) }, n); })) : null, bouton("Fermer", fermerFeuille)]);
}
function voir(k) {
  const e = store.etat(), n = carte(k.nom), qui = e.membres.find((m) => m.user_id === k.auteur);
  remplir(n, k.id);
  const effacer = async () => {
    if (!await demander({ titre: "Effacer cette carte ?", texte: "Elle disparaît pour vous deux.", oui: "Effacer", non: "Garder" })) return;
    try { await store.effacerSouvenir(k.id); fermerFeuille(); toast("Carte effacée."); } catch (err) { surErreur(err); }
  };
  ouvrirFeuille([el("div", { className: "vue" }, n), el("h3", { className: "centre", textContent: k.nom, tabIndex: -1, autofocus: true }), el("p", { className: "sous centre", textContent: `Par ${qui?.prenom || "l'un de vous"}, le ${new Date(k.cree).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}` }),
    bouton("Retour", ouvrir), k.auteur === e.moi ? bouton("Effacer", effacer, { className: "supprimer" }) : null]);
}

// Placer la photo dans le cadre : on la glisse, on l'agrandit.
async function cadrer(f) {
  const url = URL.createObjectURL(f), img = new Image();
  img.src = url;
  try { await img.decode(); if (!img.naturalWidth) throw 0; } catch { URL.revokeObjectURL(url); return toast("Impossible de lire cette photo. Essaie avec une autre."); }
  const base = Math.max(L / img.naturalWidth, H / img.naturalHeight);
  let z = 1, x = 0.5, y = 0.5, tenu = null;                                  // x et y : le point de la photo au centre du cadre
  const toile = el("canvas", { width: L, height: H }), t = toile.getContext("2d");
  const dessiner = () => {
    const e = base * z, w = img.naturalWidth * e, h = img.naturalHeight * e;
    x = Math.min(1 - L / 2 / w, Math.max(L / 2 / w, x)); y = Math.min(1 - H / 2 / h, Math.max(H / 2 / h, y));
    t.fillStyle = "#fff"; t.fillRect(0, 0, L, H);
    t.drawImage(img, L / 2 - x * w, H / 2 - y * h, w, h);
  };
  dessiner();
  toile.onpointerdown = (ev) => { tenu = [ev.clientX, ev.clientY]; try { toile.setPointerCapture(ev.pointerId); } catch { /* sans capture, le geste marche quand même */ } };
  toile.onpointermove = (ev) => { if (!tenu) return; const k = L / toile.clientWidth / (base * z); x -= ((ev.clientX - tenu[0]) * k) / img.naturalWidth; y -= ((ev.clientY - tenu[1]) * k) / img.naturalHeight; tenu = [ev.clientX, ev.clientY]; dessiner(); };
  toile.onpointerup = toile.onpointercancel = () => { tenu = null; };
  toile.addEventListener("touchstart", (ev) => ev.stopPropagation(), { passive: true });       // sinon la feuille se fermerait en glissant
  const zoom = el("input", { type: "range", min: 1, max: 4, step: 0.01, value: 1, ariaLabel: "Agrandir", oninput: () => { z = Number(zoom.value); dessiner(); } });
  const nom = el("input", { placeholder: "Son nom", maxLength: 30, autocomplete: "off", enterKeyHint: "done", ariaLabel: "Le nom de la carte", onkeydown: (ev) => { if (ev.key === "Enter") { ev.preventDefault(); nom.blur(); } } });
  const creer = async (ev) => {
    const b = ev.currentTarget, n = nom.value.trim();
    if (!n) return toast("Donne-lui un nom.");
    let photo;
    for (const q of [0.86, 0.7, 0.5, 0.3]) if ((photo = toile.toDataURL("image/jpeg", q)).length < 390000) break;
    b.disabled = true;
    SON.pret();
    try { await store.faireSouvenir(n, photo); fermerFeuille(); await scene(n, photo); } catch (err) { b.disabled = false; err.code === "pas-assez" ? toast("Cinq cartes par jour, pas plus. Reviens demain !") : surErreur(err); }
  };
  document.getElementById("fiche").addEventListener("close", () => URL.revokeObjectURL(url), { once: true });
  ouvrirFeuille([el("h3", { className: "centre", textContent: "Ta carte", tabIndex: -1, autofocus: true }), el("div", { className: "vue cadre" }, el("span", { className: "ct vs" }, toile, el("span", { className: "un", textContent: "1/1" }))), el("p", { className: "sous centre", textContent: "Glisse la photo pour la placer." }), zoom, nom,
    el("button", { type: "button", className: "bt", onclick: creer, textContent: "Créer la carte" }), bouton("Annuler", ouvrir)]);
}

export function annoncer(e) {
  const l = e.souvenirs.filter((k) => k.auteur !== e.moi && Date.parse(k.cree) > dejaVu("souvenirs")).sort((a, b) => Date.parse(b.cree) - Date.parse(a.cree));
  if (!l.length) return;
  vu("souvenirs", l[0].cree);
  toast(`${lAutre(e)?.prenom || "L'autre"} a créé une carte : « ${l[0].nom} » !`);
}

// La photo se développe, comme un instantané.
async function scene(nom, photo) {
  const g = el("span", { className: "tc" }, carte(nom, photo)), im = g.querySelector(".im"), C = ["#ff3d6e", "#ff9a3d", "#ffe14d", "#3ddc84", "#3da5ff", "#fff"], d = monter("souvenir", "Nouvelle carte", g), blanc = el("div", { className: "bl" });
  d.append(blanc);
  try {
    an(im, [{ filter: "brightness(5) blur(12px) saturate(0)" }, { filter: "brightness(5) blur(12px) saturate(0)" }], 1);
    SON.declic(); vib(30);
    an(blanc, [{ opacity: 1 }, { opacity: 0 }], 450);
    await an(g, [{ transform: "translateY(-90vh) rotate(-8deg)" }, { transform: "translateY(3%) rotate(3deg)", offset: 0.7 }, { transform: "rotate(-2deg)" }], 800, { easing: "cubic-bezier(.3,.7,.3,1)" });
    SON.tampon();
    an(g, Array.from({ length: 9 }, (_, i) => ({ transform: `rotate(${i === 8 ? 0 : (i % 2 ? 1 : -1) * (5 - i / 2)}deg)` })), 1900);      // on la secoue pour la faire sécher
    SON.monte(1.9);
    await an(im, [{ filter: "brightness(5) blur(12px) saturate(0)" }, { filter: "brightness(1.9) blur(5px) saturate(.4) sepia(.7)", offset: 0.55 }, { filter: "none" }], 2000);
    const x = d.clientWidth / 2, y = d.clientHeight * 0.4;
    SON.boum(); SON.gain(5); vib([60, 30, 120]);
    FX.anneau(x, y, "#fff", 380, 26); FX.conf(x, y, 110, C, 1100, { a: -1.57, e: 1.7 });
    await att(200);
  } catch (err) { console.error(err); }
  await pied(d, nom, "Une carte unique, à vous deux.", "La garder");
  demonter(d);
}
