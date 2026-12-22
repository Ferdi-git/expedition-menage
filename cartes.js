// Les cartes d'animaux : raretés, badges, dessin d'une carte et d'un paquet.
import { ANIMAUX } from "./animaux.js";

export const RANGS = ["", "Commun", "Rare", "Épique", "Légendaire", "Mythique"];
export const LUEURS = ["", "#a9a196", "#2f8fff", "#b44dff", "#ffb300", "#ff3d6e"];
// Ces chiffres sont aussi dans la base (menage_ouvrir, menage_choisir, menage_bonus) : c'est elle qui tire les cartes.
export const CHANCE = [0, 56, 28, 11, 4, 1], DON = [0, 1, 3, 6, 15, 40], PRIX = [0, 15, 40, 90, 200, 500];
// Le booster Holo : jamais de commun, plus de cartes brillantes, la dernière carte au moins épique.
export const CHANCE_HOLO = [0, 0, 60, 27, 10, 3], BRILLANTES_HOLO = 25;
export const BRILLANTES = 10, SUR_LEGENDAIRE = 15, SUR_MYTHIQUE = 60, DORE = 1, DORE_HOLO = 2, AU_CHOIX = 40;
export const GROUPES = [["tous", "Tous"], ["m", "Mammifères"], ["o", "Oiseaux"], ["e", "Mer"], ["r", "Reptiles"], ["i", "Insectes"]];

export const ANIMAUX_LISTE = ANIMAUX.map(([cle, nom, groupe, rang, fait, a, b], i) => ({ cle, nom, espece: groupe, groupe: groupe.length > 1 ? "m" : groupe, rang, fait, photo: { a, b }, i }));
const PAR_CLE = new Map(ANIMAUX_LISTE.map((x) => [x.cle, x]));
export const TOTAL = ANIMAUX_LISTE.length * 2;
// « lion-b » → { x: le lion, v: "b" }
export const lireCarte = (id) => { const [cle, v] = id.split("-"); return { x: PAR_CLE.get(cle), v }; };
export const prixDe = (x, v) => PRIX[x.rang] * (v === "b" ? 2 : 1);

// Les badges : chacun gagne les siens, une seule fois, et reçoit `gain` boosters Holo. « m: » = ménage, « a: » = album.
export const BADGES = [
  { id: "m:premiere", nom: "Première tâche", but: 1, gain: 1, image: "coccinelle" },
  { id: "m:dix", nom: "10 tâches", but: 10, gain: 1, image: "ecureuil" },
  { id: "m:cinquante", nom: "50 tâches", but: 50, gain: 1, image: "gorille" },
  { id: "m:cent", nom: "100 tâches", but: 100, gain: 2, image: "elephant" },
  { id: "m:touche", nom: "7 tâches différentes", but: 7, gain: 1, image: "pieuvre" },
  { id: "m:serie", nom: "7 jours d'affilée, à deux", but: 7, gain: 1, image: "loup" },
  { id: "m:mercis", nom: "10 mercis reçus", but: 10, gain: 1, image: "koala" },
  { id: "a:vingt", nom: "20 animaux", but: 20, gain: 1, image: "girafe" },
  { id: "a:soixante", nom: "60 animaux", but: 60, gain: 1, image: "zebre" },
  { id: "a:cent", nom: "100 animaux", but: 100, gain: 2, image: "tigre" },
  { id: "a:oiseaux", nom: "15 oiseaux", but: 15, gain: 1, espece: "o", image: "ara" },
  { id: "a:mer", nom: "10 animaux de la mer", but: 10, gain: 1, espece: "e", image: "clown" },
  { id: "a:chat", nom: "Un chat", but: 1, gain: 1, espece: "chat", image: "siamois" },
  { id: "a:chien", nom: "Un chien", but: 1, gain: 1, espece: "chien", image: "golden" },
  { id: "a:tous", nom: "Tous les animaux", but: ANIMAUX_LISTE.length, gain: 5, image: "lion" },
];
// Les collections : tous les animaux d'une page (normal ou brillant) = des boosters Holo pour chacun. Même liste dans la table menage_collections.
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
  ["chats", "Tous les chats", "europeen roux noir siamois mainecoon ragdoll"],
  ["chiens", "Tous les chiens", "golden labrador husky corgi shiba berger"],
].map(([id, nom, cles]) => ({ id: "c:" + id, nom, animaux: cles.split(" ").map((k) => PAR_CLE.get(k)), gain: id === "chats" || id === "chiens" ? 5 : 2 }));
// Les expéditions. Mêmes chiffres dans la base (menage_partir, menage_rentrer).
export const LIEUX = [
  { id: "foret", nom: "Forêt", heures: 2, base: 8, holo: 5, groupe: "o", aime: "les oiseaux", image: "hibou" },
  { id: "ocean", nom: "Océan", heures: 8, base: 20, holo: 15, groupe: "e", aime: "la mer", image: "dauphin" },
  { id: "savane", nom: "Savane", heures: 20, base: 40, holo: 35, groupe: "m", aime: "les mammifères", image: "girafe" },
];
export const gainExpedition = (lieu, animaux) => Math.round(lieu.base * (10 + animaux.reduce((t, x) => t + x.rang + (x.groupe === lieu.groupe ? 2 : 0), 0)) / 10);
export const animal = (cle) => PAR_CLE.get(cle);
// La route à deux : une étape toutes les 5 tâches du couple (menage_etape).
export const PAS = 5, ETAPES = ["Jardin", "Ferme", "Forêt", "Rivière", "Montagne", "Océan", "Banquise", "Désert", "Savane", "Jungle"];
export const IMAGES_ETAPES = ["coccinelle", "vache", "cerf", "loutre", "marmotte", "baleine", "ourspolaire", "dromadaire", "zebre", "toucan"];
// Le cadeau du jour : 7 cadeaux, sans devoir venir tous les jours (menage_bonus).
export const CADEAUX = [1, 1, 2, 1, 1, 1, 3];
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
export const fichier = (x) => `animaux/g${Math.floor(x.i / 3)}.webp`;
export function photo(x, v, grande) {
  if (grande) return `background:url(${fichier(x)}) ${v === "b" ? 100 : 0}% ${(x.i % 3) * 50}%/200% 300%`;
  const q = x.i % 30, colonne = (q % 5) * 2 + (v === "b");
  return `background:url(animaux/v${Math.floor(x.i / 30)}.webp) ${(colonne / 9) * 100}% ${Math.floor(q / 5) * 20}%/1000% 600%`;
}
export const carte = (x, v, grande, n = 1) => `<span class="ct r${x.rang}${v === "b" ? " br" : ""}${etoiles(n) === 3 ? " max" : ""}"><span class="im" style="${photo(x, v, grande)}"></span><span class="no"><span>${x.nom}</span></span>${v === "b" ? '<span class="et">✦</span>' : ""}${n > 1 ? `<span class="ets">${"★".repeat(etoiles(n))}</span>` : ""}</span>`;
export const manquante = (x, v) => `<span class="ct mq"><span><b>${v === "b" ? "✦" : "?"}</b><br>${x.nom}</span></span>`;

const TRIOS = [["panda", "roux", "macareux"], ["tigre", "golden", "ara"], ["ara", "lion", "pandaroux"], ["girafe", "loup", "rainette"], ["loup", "corgi", "clown"], ["lion", "rainette", "lapin"]];
export const face = (n, sorte) => `<span class="pf"><span class="ph">${TRIOS[n % 6].map((k) => `<b><i style="${photo(PAR_CLE.get(k), "a", true)}"></i></b>`).join("")}</span><em><span>Animaux<br>du monde</span><small>${{ holo: "Booster Holo", dore: "Paquet doré" }[sorte] || "3 cartes"}</small></em><span class="vol"></span><span class="lu"></span></span>`;
export const paquet = (n, classe = "", sorte = "") => `<span class="pq ${classe} ${sorte}">${face(n, sorte)}</span>`;

// ---------- Son, réglé sur chaque téléphone ----------
export const garder = (k, v) => { try { localStorage.setItem(k, v); } catch { /* téléphone plein */ } };
export const muet = () => { try { return localStorage.getItem("em-muet") === "1"; } catch { return false; } };
