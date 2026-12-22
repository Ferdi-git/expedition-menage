// Le jeu : niveau, or, coffre du jour, quêtes, boutique. Les calculs sont dans regles.js.
import * as store from "./store.js";
import * as r from "./regles.js";
import { RAYONS, ARTICLES, RARETES, AIDE, article } from "./catalogue.js";
import { $, el, bouton, toast, demander, confettis, calme } from "./outils.js";

const COULEURS = ["#5b7cfa", "#d6456f"];
export const couleur = (m) => COULEURS[m?.rang ?? 0];
const porte = (m, rayon) => article(m?.equipe?.[rayon]);
export const forme = (m) => porte(m, "confettis")?.val;

// Le rond de quelqu'un : photo ou initiale, avec son cadre et sa coiffe.
export function avatar(m, classe = "") {
  const cadre = porte(m, "cadre"), coiffe = porte(m, "coiffe");
  return el("span", { className: `avatar ${classe} ${cadre ? cadre.id : ""}`, title: m?.prenom || "", style: `--c:${couleur(m)}` },
    el("i", { textContent: m?.photo ? "" : (m?.prenom || "?").charAt(0).toUpperCase(), style: m?.photo ? `background-image:url("${m.photo}")` : "" }),
    coiffe && el("b", { className: "coiffe", textContent: coiffe.val, ariaHidden: "true" }));
}
export const fond = (m) => porte(m, "fond")?.id || "";
export const surnom = (m) => porte(m, "surnom")?.nom || "";

export const bilan = (e, uid = e.moi) => r.bilan(uid, e.taches, e.membres.map((m) => m.user_id), e.achats);
const jauge = (pct, classe = "") => el("div", { className: "jauge " + classe }, el("i", { style: `width:${Math.min(100, pct)}%` }));

// ---------- Sur l'écran principal ----------
export function carteJoueur(e) {
  const b = bilan(e), l = r.lieu(b.niveau), n = r.serie(e.taches);
  return el("section", { className: "carte joueur" },
    el("span", { className: "lieu", textContent: l.emoji, ariaHidden: "true" }),
    el("div", { className: "progres" },
      el("div", {}, el("b", { textContent: `Niveau ${b.niveau}` }), el("small", { textContent: l.nom })),
      jauge((b.dans / b.besoin) * 100),
      el("small", { textContent: `${b.dans} / ${b.besoin} XP` + (n > 1 ? ` · 🔥 ${n} jours d'affilée` : "") })),
    el("button", { type: "button", className: "bourse", ariaLabel: `Boutique, ${b.or} pièces d'or`, onclick: () => ouvrirBoutique() }, el("b", { textContent: `🪙 ${b.or}` }), el("small", { textContent: "Boutique ›" })));
}
export function carteQuetes(e) {
  const q = r.quetes(e.taches, e.membres.map((m) => m.user_id), r.lundi(new Date())), faites = q.filter((x) => x.ok).length;
  return [el("div", { className: "entete" }, el("h2", { textContent: "Quêtes de la semaine" }), el("small", { textContent: `${faites} / 4` })),
    el("section", { className: "carte quetes" }, ...q.map((x) => el("div", { className: "quete" + (x.ok ? " ok" : "") },
      el("span", { className: "emoji", textContent: x.ok ? "✅" : x.emoji, ariaHidden: "true" }),
      el("div", {}, el("b", { textContent: x.nom }), jauge((x.fait / x.but) * 100)),
      el("small", { textContent: x.ok ? `+${r.OR_QUETE} 🪙` : `${x.fait} / ${x.but}` }))),
    el("p", { className: "sous", textContent: faites === 4 ? `Les 4 réussies : +${r.OR_TOUTES} 🪙 de bonus chacun. Bravo l'équipe !` : `Chaque quête vous rapporte ${r.OR_QUETE} 🪙 chacun, et les 4 ensemble ${r.OR_TOUTES} 🪙 de plus.` }))];
}

// ---------- La récompense, juste après avoir noté ----------
// avant et apres : l'état de l'app avant et après la tâche. texte : le message de confirmation.
export function recompenser(avant, apres, tache, texte) {
  const uids = apres.membres.map((m) => m.user_id), sem = r.lundi(r.versDate(tache.jour)), moi = apres.membres.find((m) => m.user_id === apres.moi);
  const deja = new Set(r.quetes(avant.taches, uids, sem).filter((q) => q.ok).map((q) => q.id));
  const toutes = r.quetes(apres.taches, uids, sem), gagnees = toutes.filter((q) => q.ok && !deja.has(q.id));
  const lignesQuetes = gagnees.map((q) => [`${q.emoji} Quête réussie : ${q.nom}`, r.OR_QUETE]);
  if (gagnees.length && toutes.every((q) => q.ok)) lignesQuetes.push(["🏆 Les 4 quêtes de la semaine", r.OR_TOUTES]);
  if (tache.qui !== apres.moi) {
    toast(texte);
    for (const [t, or] of lignesQuetes) toast(`${t} (+${or} 🪙 chacun)`);
    return;
  }
  const a = bilan(avant), b = bilan(apres), lignes = [];
  const premiere = !avant.taches.some((x) => x.qui === tache.qui && x.jour === tache.jour);
  if (b.niveau > a.niveau) lignes.push([`${r.lieu(b.niveau).emoji} Niveau ${b.niveau} !${r.lieu(b.niveau).nom !== r.lieu(a.niveau).nom ? ` ${r.lieu(b.niveau).nom}` : ""}`, (b.niveau - a.niveau) * r.OR_NIVEAU]);
  lignes.push(...lignesQuetes);
  if (!premiere && !lignes.length) {
    toast(`${texte}  +${r.XP_TACHE} XP  +${r.OR_TACHE} 🪙`);
    return confettis($(".bourse"), forme(moi), 14);
  }
  ouvrirFete({ a, b, lignes, texte, moi, coffre: premiere ? r.coffre(tache.qui, tache.jour) : 0, emoji: /^\p{L}|^\p{N}/u.test(tache.tache) ? "✨" : r.emojiDe(tache.tache) });
}
function ouvrirFete({ a, b, lignes, texte, moi, coffre, emoji }) {
  const d = $("#fete"), monte = b.niveau > a.niveau, barre = jauge(monte ? 0 : (a.dans / a.besoin) * 100, "grande");
  const liste = el("div", { className: "gains" }, ...lignes.map(([t, or]) => el("p", {}, el("span", { textContent: t }), el("b", { textContent: `+${or} 🪙` }))));
  const contenu = [el("div", { className: "grand-emoji", textContent: emoji, ariaHidden: "true" }), el("h3", { textContent: texte, tabIndex: -1, autofocus: true }),
    el("p", { className: "base" }, el("b", { textContent: `+${r.XP_TACHE} XP` }), el("b", { textContent: `+${r.OR_TACHE} 🪙` })),
    barre, el("small", { textContent: `Niveau ${b.niveau} · ${b.dans} / ${b.besoin} XP` }), liste];
  if (coffre) {
    const boite = el("button", { type: "button", className: "coffre" }, el("span", { textContent: "🎁", ariaHidden: "true" }), el("b", { textContent: "Ton coffre du jour : touche pour l'ouvrir" }));
    boite.onclick = () => {
      boite.disabled = true;
      boite.classList.add("secoue");
      setTimeout(() => {
        boite.className = "coffre ouvert";
        boite.replaceChildren(el("span", { textContent: coffre >= 40 ? "💰" : "🪙", ariaHidden: "true" }), el("b", { textContent: coffre >= 40 ? `Gros lot ! +${coffre} 🪙` : `+${coffre} 🪙` }));
        confettis(boite, forme(moi), coffre >= 40 ? 60 : 24);
      }, calme() ? 0 : 600);
    };
    contenu.push(boite);
  }
  contenu.push(bouton("Continuer", () => d.close(), { className: "principal" }));
  d.firstElementChild.replaceChildren(...contenu);
  d.showModal();
  requestAnimationFrame(() => requestAnimationFrame(() => { barre.firstChild.style.width = (b.dans / b.besoin) * 100 + "%"; }));
  if (lignes.length) setTimeout(() => d.open && confettis(d.querySelector("h3"), forme(moi), 40), 250);
}

// ---------- La boutique ----------
const boutique = $("#boutique");
let rayon = "coiffe", achat = false;
export function ouvrirBoutique() { dessinerBoutique(); boutique.showModal(); }
export function rafraichirBoutique() { if (boutique.open) dessinerBoutique(); }

function apercu(a, moi) {
  if (a.rayon === "coiffe" || a.rayon === "cadre") return avatar({ ...moi, equipe: { ...moi.equipe, [a.rayon]: a.id } }, "moyen");
  if (a.rayon === "fond") return el("span", { className: "echantillon " + a.id });
  if (a.rayon === "theme") return el("span", { className: "echantillon " + a.id });
  return el("span", { className: "echantillon texte", textContent: a.val || "🏷️" });
}
function dessinerBoutique() {
  const e = store.etat(), moi = e?.membres.find((m) => m.user_id === e.moi);
  if (!moi) return boutique.close();
  const b = bilan(e), miens = new Set(e.achats.filter((a) => a.user_id === e.moi).map((a) => a.article)), corps = boutique.firstElementChild, haut = corps.scrollTop;
  const onglets = el("div", { className: "rayons" }, ...RAYONS.map(([id, nom]) => bouton(nom, () => { rayon = id; dessinerBoutique(); corps.scrollTop = 0; }, { className: id === rayon ? "on" : "", ariaPressed: String(id === rayon) })));
  const gauche = corps.querySelector(".rayons")?.scrollLeft || 0;
  corps.replaceChildren(
    el("div", { className: "tete-boutique" }, el("h2", { textContent: "Boutique" }), el("b", { className: "solde", textContent: `🪙 ${b.or}` }), bouton("✕", () => boutique.close(), { className: "fermer", ariaLabel: "Fermer la boutique" })),
    onglets, el("p", { className: "sous", textContent: AIDE[rayon] }),
    el("div", { className: "articles" }, ...ARTICLES.filter((a) => a.rayon === rayon).map((a) => {
      const aMoi = miens.has(a.id), mis = moi.equipe[rayon] === a.id, manque = a.prix - b.or;
      return el("article", { className: `article ${a.rarete}` + (mis ? " mis" : "") },
        el("small", { className: "rarete", textContent: RARETES[a.rarete] }), apercu(a, moi), el("b", { textContent: a.nom }),
        aMoi ? bouton(mis ? "Retirer" : "Porter", () => porter(moi, a, !mis), { className: mis ? "" : "principal" })
          : manque > 0 ? el("div", { className: "manque" }, jauge((b.or / a.prix) * 100), el("small", { textContent: `${a.prix} 🪙 · encore ${manque}` }))
            : bouton(`${a.prix} 🪙`, (ev) => acheter(moi, a, ev.currentTarget), { className: "acheter" }));
    })),
    el("p", { className: "sous", textContent: "L'or se gagne seulement en faisant des tâches. Aucun achat avec du vrai argent." }));
  corps.scrollTop = haut;
  onglets.scrollLeft = gauche;
}
function porter(moi, a, oui) {
  const equipe = { ...moi.equipe };
  if (oui) equipe[a.rayon] = a.id; else delete equipe[a.rayon];
  store.modifierMoi({ equipe });
}
async function acheter(moi, a, b) {
  if (achat || !(await demander({ titre: `${a.nom} pour ${a.prix} 🪙 ?`, texte: AIDE[a.rayon], oui: "Acheter", non: "Pas encore", danger: false }))) return;
  achat = true; b.disabled = true;
  try {
    await store.acheter(a.id);
    const e = store.etat();
    porter(e.membres.find((m) => m.user_id === e.moi), a, true);
    toast(`${a.nom} est à toi, et déjà en place ✨`);
    confettis(boutique.querySelector(".mis") || boutique.querySelector(".solde"), a.rayon === "confettis" ? a.val : forme(moi));
  } catch (err) {
    b.disabled = false;
    toast({ reseau: "Pas de réseau : la boutique ouvre à ton retour en ligne.", "pas-assez": "Il te manque encore un peu d'or." }[err.code] || "Achat impossible : " + err.code);
  } finally { achat = false; }
}
