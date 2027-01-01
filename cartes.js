// Les cartes d'animaux : raretés, badges, dessin d'une carte et d'un paquet.
import { ANIMAUX } from "./animaux.js";
import { VERSIONS } from "./versions.js";

export const RANGS = ["", "Commun", "Rare", "Épique", "Légendaire", "Mythique", "Fantastique"];
export const LUEURS = ["", "#a9a196", "#2f8fff", "#b44dff", "#ffb300", "#ff3d6e", "#19e0d0"];
// Ces chiffres sont aussi dans la base (menage_ouvrir, menage_choisir, menage_bonus) : c'est elle qui tire les cartes.
export const CHANCE = [0, 56, 28, 11, 4, 0.8, 0.2], DON = [0, 1, 3, 6, 15, 40, 100], PRIX = [0, 15, 40, 90, 200, 500, 1500];
// Le booster Holo : jamais de commun, plus de cartes brillantes, la dernière carte au moins épique.
export const CHANCE_HOLO = [0, 0, 76, 18, 4.5, 1.2, 0.3], BRILLANTES_HOLO = 25;
export const BRILLANTES = 10, SUR_LEGENDAIRE = 15, SUR_MYTHIQUE = 60, DORE = 1, DORE_HOLO = 2, VOEU = 30;
// À rareté égale, un animal qui manque compte pour MANQUE[rang] au lieu de 1 (le reste des réglages est dans la base, menage_tirer et menage_ouvrir). La chance monte à partir de tant de paquets sans légendaire, ou sans mythique.
export const MANQUE = [0, 1.2, 1.2, 1.2, 1.5, 1.5, 1.5], MONTE_LEGENDAIRE = 8, MONTE_MYTHIQUE = 40;
export const GROUPES = [["tous", "Tous"], ["m", "Mammifères"], ["o", "Oiseaux"], ["e", "Mer"], ["r", "Reptiles"], ["i", "Insectes"]];

export const ANIMAUX_LISTE = ANIMAUX.map(([cle, nom, groupe, rang, fait, a, b], i) => ({ cle, nom, espece: groupe, groupe: groupe.length > 1 ? "m" : groupe, rang, fait, photo: { a, b }, i }));
const PAR_CLE = new Map(ANIMAUX_LISTE.map((x) => [x.cle, x]));
export const TOTAL = ANIMAUX_LISTE.length * 2;
// « lion-b » → { x: le lion, v: "b" }
export const lireCarte = (id) => { const [cle, v] = id.split("-"); return { x: PAR_CLE.get(cle), v }; };

// Les versions rares : « lion-t ». Chance sur 100 cartes communes, rares ou épiques, doublée dans un booster Holo. `niveau` = son éclat, comme un rang.
export const RARES = {
  t: { nom: "Alt art", chance: 0.65, niveau: 4, don: 30, prix: 300 }, e: { nom: "Bébé", chance: 0.65, niveau: 4, don: 30, prix: 300 },
  p: { nom: "Panorama", chance: 1.2, niveau: 3, don: 10, prix: 120 }, d: { nom: "Dessinée", chance: 1.6, niveau: 3, don: 15, prix: 150 }, r: { nom: "Arc-en-ciel", chance: 0.3, niveau: 5, don: 60 }, o: { nom: "Or", chance: 0.2, niveau: 5, don: 100 },
};
// Le paquet divin : une famille entière d'un coup, rien que des versions rares ou brillantes. Les mêmes listes sont dans la base (menage_themes).
export const BEBES = 1.5, DIVIN = 0.1, THEMES = {
  chats: { nom: "Tous les chats", couleurs: ["#ff9a3d", "#ffd9a0", "#ff5d8f"], cartes: ["europeen-t", "noir-t", "roux-e", "siamois-r", "mainecoon-r", "ragdoll-o"] },
  chiens: { nom: "Tous les chiens", couleurs: ["#ffc23d", "#fff0b8", "#ff7a2f"], cartes: ["corgi-t", "husky-t", "golden-e", "labrador-r", "shiba-r", "berger-o"] },
  legendes: { nom: "Les créatures de légende", couleurs: ["#b79bff", "#8ffff2", "#ff8fe0"], cartes: ["licorne-b", "pegase-b", "griffon-b", "phenix-b", "dragon-b"] },
  fauves: { nom: "Les grands fauves", couleurs: ["#ff5a36", "#ffc23d", "#ffe9a8"], cartes: ["lynx-d", "jaguar-d", "leopard-d", "guepard-r", "tigre-t", "lion-t"] },
  savane: { nom: "Toute la savane", couleurs: ["#ffb02e", "#ff6a3d", "#fff0b8"], cartes: ["hippopotame-d", "rhinoceros-d", "zebre-d", "lion-d", "girafe-t", "elephant-t"] },
  froid: { nom: "Le grand froid", couleurs: ["#8fdcff", "#ffffff", "#6f9bff"], cartes: ["renne-d", "phoque-r", "orque-r", "beluga-o", "manchot-t", "ourspolaire-t"] },
  ocean: { nom: "Le grand bleu", couleurs: ["#28b6ff", "#7dffe4", "#3d6bff"], cartes: ["otarie-d", "pieuvre-o", "requin-r", "tortuemer-t", "baleine-t", "dauphin-t"] },
  bebes: { nom: "La crèche", couleurs: ["#ffb3d1", "#ffe08a", "#a8f0d0"], cartes: ["canard-e", "renard-e", "koala-e", "ourspolaire-e", "elephant-e", "lion-e"] },
};
export const rare = (v) => (v > "0" && v < "4" ? RARES.p : RARES[v]);
// Celles qui ont leur photo, une par carte : un panorama en fait trois.
export const RARES_LISTE = VERSIONS.flatMap(([cle, v, nom, auteur]) => (v === "p" ? ["1", "2", "3"] : [v]).map((k) => ({ x: PAR_CLE.get(cle), v: k, nom, auteur }))).map((k, i) => ({ ...k, i }));
const PAR_CARTE = new Map(RARES_LISTE.map((k) => [`${k.x.cle}-${k.v}`, k]));
export const rareDe = (x, v) => PAR_CARTE.get(`${x.cle}-${v}`);
export const niveau = (x, v) => rare(v)?.niveau || x.rang;
export const sorteDe = (x, v) => rare(v)?.nom || RANGS[x.rang] + (v === "b" ? " ✦" : "");
export const nomCarte = (x, v) => (v === "e" ? rareDe(x, v).nom : rare(v) === RARES.p ? `${x.nom} ${v}/3` : x.nom);
export const classiques = (cartes) => cartes.filter((c) => /-[ab]$/.test(c.carte)).length;
export const prixDe = (x, v) => rare(v)?.prix || PRIX[x.rang] * (v === "b" ? 2 : 1);

// Les badges : chacun gagne les siens, une seule fois, et reçoit `gain` : des boosters Holo pour le ménage (« m: »), des croquettes pour l'album (« a: »).
export const BADGES = [
  { id: "m:premiere", nom: "Première tâche", but: 1, gain: 1, image: "coccinelle" },
  { id: "m:dix", nom: "10 tâches", but: 10, gain: 1, image: "ecureuil" },
  { id: "m:cinquante", nom: "50 tâches", but: 50, gain: 1, image: "gorille" },
  { id: "m:cent", nom: "100 tâches", but: 100, gain: 2, image: "elephant" },
  { id: "m:touche", nom: "7 tâches différentes", but: 7, gain: 1, image: "pieuvre" },
  { id: "m:serie", nom: "7 jours d'affilée, à deux", but: 7, gain: 1, image: "loup" },
  { id: "m:mercis", nom: "10 mercis reçus", but: 10, gain: 1, image: "koala" },
  { id: "a:vingt", nom: "20 animaux", but: 20, gain: 30, image: "girafe" },
  { id: "a:soixante", nom: "60 animaux", but: 60, gain: 30, image: "zebre" },
  { id: "a:cent", nom: "100 animaux", but: 100, gain: 60, image: "tigre" },
  { id: "a:oiseaux", nom: "15 oiseaux", but: 15, gain: 30, espece: "o", image: "ara" },
  { id: "a:mer", nom: "10 animaux de la mer", but: 10, gain: 30, espece: "e", image: "clown" },
  { id: "a:chat", nom: "Un chat", but: 1, gain: 30, espece: "chat", image: "siamois" },
  { id: "a:chien", nom: "Un chien", but: 1, gain: 30, espece: "chien", image: "golden" },
  { id: "a:tous", nom: "Tous les animaux", but: ANIMAUX_LISTE.filter((x) => x.rang < 6).length, gain: 300, image: "lion" },
];
// Les collections : tous les animaux d'une page (normal ou brillant) = des croquettes. Même liste dans la table menage_collections.
export const COLLECTIONS = [
  ["savane", "Savane", "lion elephant girafe zebre guepard hippopotame"],
  ["ferme", "Ferme", "vache cochon mouton chevre poule cheval"],
  ["foret", "Forêt", "renard cerf ecureuil herisson blaireau pie"],
  ["banquise", "Grand froid", "ourspolaire manchot phoque beluga renne orque"],
  ["jungle", "Jungle", "tigre jaguar gorille toucan paresseux rainette"],
  ["australie", "Australie", "koala kangourou wombat wallaby quokka kookaburra"],
  ["ocean", "Océan", "dauphin requin baleine pieuvre meduse tortuemer"],
  ["asie", "Asie", "panda pandaroux paon orang komodo irbis"],
  ["jardin", "Jardin", "coccinelle abeille escargot mesange rougegorge moineau"],
  ["nuit", "La nuit", "loup hibou chauvesouris raton porcepic mygale"],
  ["papillons", "Papillons", "monarque morpho machaon paonjour sphinx actias"],
  ["carapaces", "Petites carapaces", "rhino lucane cetoine hanneton charancon luciole"],
  ["frissons", "Petits frissons", "veuve sauteuse argiope crabespider scolopendre scorpion"],
  ["canape", "Sous le canapé", "cafard cloporte scutigere mouche moustique millepattes"],
  ["bassecour", "Basse-cour", "coq oie pintade pigeon canard dindon"],
  ["reptiles", "Écailles", "cobra boa alligator gecko pogona vipere"],
  ["montagne", "Montagne", "bouquetin mouflon glouton belette vautour marmotte"],
  ["chats", "Tous les chats", "europeen roux noir siamois mainecoon ragdoll"],
  ["chiens", "Tous les chiens", "golden labrador husky corgi shiba berger"],
].map(([id, nom, cles]) => ({ id: "c:" + id, nom, animaux: cles.split(" ").map((k) => PAR_CLE.get(k)), gain: id === "chats" || id === "chiens" ? 100 : 30 }));
// Les doubles donnent des étoiles à la carte.
const ETOILES = [2, 4, 8];
export const etoiles = (n) => ETOILES.filter((x) => n >= x).length;
export const manque = (n) => (ETOILES.find((x) => n < x) || n) - n;
export const nomDe = (cle) => PAR_CLE.get(cle)?.nom;
export const image = (cle) => photo(PAR_CLE.get(cle), "a");
export function trouves(cartes, espece) {
  const cles = new Set(cartes.map((c) => c.carte.split("-")[0]));
  return ANIMAUX_LISTE.filter((x) => (!espece || x.espece === espece) && cles.has(x.cle)).length;
}

// ---------- Dessins (du HTML fait seulement avec la liste ci-dessus, jamais avec un texte tapé) ----------
// Grande photo : 3 animaux par fichier, normale à gauche, brillante à droite. Vignette : 30 animaux par fichier.
// Une version rare avec sa photo a son fichier ; ses vignettes sont dans w0.webp. L'arc-en-ciel et l'or recolorent la photo normale.
export const fichier = (x, v) => rareDe(x, v) ? `animaux/${x.cle}-${v > "0" && v < "4" ? "p" : v}.webp` : `animaux/g${Math.floor(x.i / 3)}.webp`;
export function photo(x, v, grande) {
  const k = rareDe(x, v), p = "123".indexOf(v);
  if (k && grande) return `background:url(${fichier(x, v)}) ${p < 0 ? 0 : p * 50}% 0/${p < 0 ? 100 : 300}% 100%`;
  if (k) return `background:url(animaux/w0.webp) ${((k.i % 10) / 9) * 100}% ${(Math.floor(k.i / 10) / (Math.ceil(RARES_LISTE.length / 10) - 1)) * 100}%/1000% ${Math.ceil(RARES_LISTE.length / 10) * 100}%`;
  if (grande) return `background:url(${fichier(x)}) ${v === "b" ? 100 : 0}% ${(x.i % 3) * 50}%/200% 300%`;
  const q = x.i % 30, colonne = (q % 5) * 2 + (v === "b");
  return `background:url(animaux/v${Math.floor(x.i / 30)}.webp) ${(colonne / 9) * 100}% ${Math.floor(q / 5) * 20}%/1000% 600%`;
}
export const carte = (x, v, grande, n = 1) => `<span class="ct ${rare(v) ? `v${rare(v) === RARES.p ? "p" : v}` : `r${x.rang}${v === "b" ? " br" : ""}`}${etoiles(n) === 3 ? " max" : ""}"><span class="im" style="${photo(x, v, grande)}"></span>${rare(v) ? '<span class="ef"></span>' : ""}${grande && v === "t" ? `<span class="gv" style="--g:url(animaux/${x.cle}-g.webp)"></span>` : ""}<span class="no"><span>${nomCarte(x, v)}</span></span>${v === "b" ? '<span class="et">✦</span>' : ""}${n > 1 ? `<span class="ets">${"★".repeat(etoiles(n))}</span>` : ""}</span>`;
export const manquante = (x, v) => `<span class="ct mq"><span><b>${x.i + 1}${v === "b" ? " ✦" : ""}</b><br>${nomCarte(x, v)}</span></span>`;

const TRIOS = [["panda", "roux", "macareux"], ["tigre", "golden", "ara"], ["ara", "lion", "pandaroux"], ["girafe", "loup", "rainette"], ["loup", "corgi", "clown"], ["lion", "rainette", "lapin"]];
export const face = (n, sorte) => `<span class="pf"><span class="ph">${TRIOS[n % 6].map((k) => `<b><i style="${photo(PAR_CLE.get(k), "a", true)}"></i></b>`).join("")}</span><em><span>Animaux<br>du monde</span><small>${{ holo: "Booster Holo", dore: "Paquet doré" }[sorte] || "2 cartes"}</small></em><span class="vol"></span><span class="lu"></span></span>`;
// Celui du paquet divin ne dit pas ce qu'il y a dedans : une étoile, et c'est tout.
export const FACE_DIVINE = `<span class="pf"><svg class="etoile" viewBox="-50 -50 100 100"><path d="M0-48 9-14 34-34 14-9 48 0 14 9 34 34 9 14 0 48-9 14-34 34-14 9-48 0-14-9-34-34-9-14Z"/></svg><em><span>Paquet divin</span></em><span class="vol"></span><span class="lu"></span></span>`;
// Celui du paquet bébé, qui se dandine : un caneton tout seul.
export const FACE_BEBE = `<span class="pf"><span class="ph"><b><i style="${photo(PAR_CLE.get("canard"), "e", true)}"></i></b></span><em><span>Paquet bébé</span></em><span class="vol"></span><span class="lu"></span></span>`;
export const paquet = (n, classe = "", sorte = "") => `<span class="pq ${classe} ${sorte}">${face(n, sorte)}</span>`;

// ---------- Son, réglé sur chaque téléphone ----------
export const garder = (k, v) => { try { localStorage.setItem(k, v); } catch { /* téléphone plein */ } };
export const muet = () => { try { return localStorage.getItem("em-muet") === "1"; } catch { return false; } };
