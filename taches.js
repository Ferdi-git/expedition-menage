// Changer la liste des tâches : ajouter, renommer, ranger, enlever. Chaque geste est enregistré tout de suite, et arrive chez l'autre.
import * as store from "./store.js";
import * as r from "./regles.js";
import { icone } from "./icones.js";
import { el, bouton, toast, calme, ouvrirFeuille, fermerFeuille } from "./outils.js";
import { vib } from "./fx.js";

const EMOJIS = ["🧹", "🧽", "🧺", "🧼", "🪣", "🚿", "🚽", "🍳", "🍽️", "🗄️", "🛒", "🗑️", "♻️", "🛏️", "👕", "🪟", "🛋️", "🌱", "🐈", "🐕", "🚗", "🔧", "📦", "✉️", "🧸", "🔥", "❄️", "✨"];
const TAILLE = 40;              // la base n'accepte pas un nom plus long, emoji compris

// « fini » : où revenir en fermant (la feuille d'où l'on vient).
export function ouvrirListe(fini = fermerFeuille) {
  const liste = store.etat().liste, visibles = liste.filter((x) => !x.enlevee), enlevees = liste.filter((x) => x.enlevee);
  const rangees = el("div", { className: "rangees" }), encore = () => ouvrirListe(fini);
  const enregistrer = () => { const ordre = [...rangees.children].map((n) => n.entree); store.reglerListe([...ordre, ...enlevees]); };
  rangees.append(...visibles.map((x) => {
    const [emoji, nom] = r.decouper(x.nom), saisir = el("button", { type: "button", className: "saisir", ariaLabel: `Déplacer ${nom} (flèches haut et bas)` }, icone("poignee"));
    const n = Object.assign(el("div", { className: "rangee" }, el("button", { type: "button", onclick: () => ouvrirUne(x, encore), ariaLabel: `Changer ${nom}` }, el("span", { className: "emoji", ariaHidden: "true", textContent: emoji }), nom), saisir), { entree: x });
    glisser(n, saisir, enregistrer);
    return n;
  }));
  ouvrirFeuille([el("h3", { textContent: "Nos tâches", tabIndex: -1, autofocus: true }), el("p", { className: "sous", textContent: "Touche une tâche pour la changer, ou fais glisser les points pour la déplacer. La liste change pour vous deux." }), rangees,
    bouton("Ajouter une tâche", () => ouvrirUne(null, encore)),
    enlevees.length ? el("div", { className: "groupe" }, "Enlevées (touche pour remettre)", el("div", { className: "choix" }, ...enlevees.map((x) => bouton(x.nom, () => { store.reglerListe(liste.map((y) => (y === x ? { ...x, enlevee: false } : y))); encore(); })))) : null,
    el("div", { className: "colle" }, bouton("C'est bon", fini, { className: "principal large" }))]);
}

// Une seule tâche : son emoji, son nom.
function ouvrirUne(x, retour) {
  const liste = store.etat().liste, [e0, n0] = x ? r.decouper(x.nom) : ["✨", ""];
  let emoji = e0;
  const nom = el("input", { value: n0, placeholder: "Laver les vitres", maxLength: 32, autocomplete: "off", enterKeyHint: "done", ariaLabel: "Nom de la tâche", required: true }), dessus = el("span", { ariaHidden: "true" }), choix = el("div", { className: "emojis", role: "group", ariaLabel: "Emoji" });
  const dessiner = () => {
    dessus.textContent = emoji;
    choix.replaceChildren(...[...new Set([e0, ...EMOJIS])].map((k) => bouton(k, () => { emoji = k; dessiner(); }, { className: k === emoji ? "on" : "", ariaPressed: String(k === emoji) })));
  };
  dessiner();
  ouvrirFeuille([el("h3", { textContent: x ? "Changer la tâche" : "Nouvelle tâche", tabIndex: -1, autofocus: true }), el("div", { className: "nom-tache" }, dessus, nom), choix,
    x ? el("p", { className: "sous", textContent: "Ce que vous avez déjà fait est gardé, avec le nouveau nom." }) : null,
    el("div", { className: "actions" }, bouton("Annuler", retour), el("button", { className: "principal", textContent: x ? "Enregistrer" : "Ajouter" })),
    x ? bouton("Enlever de la liste", () => {
      if (liste.filter((y) => !y.enlevee).length < 2) return toast("Garde au moins une tâche.");
      store.reglerListe(liste.map((y) => (y.base === x.base ? { ...y, enlevee: true } : y)));
      toast("Enlevée de la liste. Ce qui est déjà fait compte toujours.");
      retour();
    }, { className: "supprimer" }) : null], () => {
    const tape = nom.value.trim().replace(/\s+/g, " "), [e1, n1] = r.decouper(tape);
    // Un emoji tapé au clavier devant le nom gagne sur celui de la grille.
    const complet = e1 !== "✨" || tape.startsWith("✨") ? `${e1} ${r.majuscule(n1)}` : `${emoji} ${r.majuscule(tape)}`;
    if (!/[\p{L}\p{N}]/u.test(tape)) return toast("Il faut un nom.");
    if ([...complet].length > TAILLE) return toast("Ce nom est trop long.");
    const pareille = liste.find((y) => y.base !== x?.base && r.cle(y.nom) === r.cle(complet));
    if (pareille && (x || !pareille.enlevee)) return toast(pareille.enlevee ? "Une tâche enlevée porte déjà ce nom. Remets-la plutôt." : "Cette tâche est déjà dans la liste.");
    if (!x || complet !== x.nom) store.reglerListe(x ? liste.map((y) => (y.base === x.base ? { ...y, nom: complet } : y)) : r.ajouter(liste, complet));
    retour();
  });
}

// Déplacer une ligne avec la poignée. Ce sont les voisines qui bougent dans la page : la ligne tenue garde ainsi le doigt.
function glisser(n, poignee, fin) {
  let y0 = null, avant = "";
  const feuille = () => n.closest("form"), ordre = () => [...n.parentNode.children].map((k) => k.entree.base).join("\n");
  const filer = (k, de) => { if (!calme()) k.animate([{ transform: de }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(.23, 1, .32, 1)" }); };
  const suivre = (y) => {
    const f = feuille(), cadre = f.getBoundingClientRect(), pas = y > cadre.bottom - 110 ? 8 : y < cadre.top + 60 ? -8 : 0;
    if (pas) { const s = f.scrollTop; f.scrollTop += pas; y0 -= f.scrollTop - s; }
    for (;;) {
      const d = y - y0, h = n.offsetHeight + 6, voisine = d > h / 2 ? n.nextElementSibling : d < -h / 2 ? n.previousElementSibling : null;
      if (!voisine) { n.style.transform = `translateY(${d}px)`; return; }
      const saut = voisine.offsetHeight + 6;
      if (d > 0) { n.before(voisine); y0 += saut; } else { n.after(voisine); y0 -= saut; }
      filer(voisine, `translateY(${d > 0 ? n.offsetHeight + 6 : -n.offsetHeight - 6}px)`); vib(8);
    }
  };
  poignee.onpointerdown = (ev) => { if (ev.button) return; poignee.setPointerCapture(ev.pointerId); y0 = ev.clientY; avant = ordre(); n.classList.add("tenue"); };
  poignee.onpointermove = (ev) => { if (y0 !== null) suivre(ev.clientY); };
  poignee.onpointerup = poignee.onpointercancel = () => { if (y0 === null) return; y0 = null; n.classList.remove("tenue"); filer(n, n.style.transform || "none"); n.style.transform = ""; if (ordre() !== avant) fin(); };
  poignee.onkeydown = (ev) => {
    const v = ev.key === "ArrowDown" ? n.nextElementSibling : ev.key === "ArrowUp" ? n.previousElementSibling : null;
    if (!v) return;
    ev.preventDefault();
    if (ev.key === "ArrowDown") n.before(v); else n.after(v);
    fin();
  };
}
