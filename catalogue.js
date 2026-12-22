// La boutique. Pour ajouter un article : une ligne ici, la même (id, prix) dans la table menage_catalogue, et son dessin dans style.css si besoin.
// rarete : commun, rare, epique ou legendaire. Le prix en dépend.
export const PRIX = { commun: 60, rare: 150, epique: 350, legendaire: 800 };
export const RARETES = { commun: "Commun", rare: "Rare", epique: "Épique", legendaire: "Légendaire" };
export const RAYONS = [["coiffe", "Coiffes"], ["cadre", "Cadres"], ["fond", "Fonds"], ["surnom", "Surnoms"], ["confettis", "Confettis"], ["theme", "Couleurs"]];
export const AIDE = {
  coiffe: "Se pose sur ta photo, partout dans l'app.",
  cadre: "Entoure ta photo, partout dans l'app.",
  fond: "Décore ta case dans les scores.",
  surnom: "S'affiche sous ton prénom.",
  confettis: "Ce qui s'envole quand tu fêtes quelque chose.",
  theme: "Change les couleurs de l'app, sur ton téléphone seulement.",
};
const r = (rayon, rarete, ...l) => l.map(([id, nom, val]) => ({ id: `${rayon}-${id}`, rayon, rarete, nom, val, prix: PRIX[rarete] }));
export const ARTICLES = [
  ...r("coiffe", "commun", ["casquette", "Casquette", "🧢"], ["noeud", "Nœud", "🎀"], ["fleur", "Fleur", "🌸"]),
  ...r("coiffe", "rare", ["paille", "Chapeau de paille", "👒"], ["hautdeforme", "Haut-de-forme", "🎩"], ["oiseau", "Oisillon", "🐥"]),
  ...r("coiffe", "epique", ["secours", "Casque de secours", "⛑️"], ["licorne", "Licorne", "🦄"]),
  ...r("coiffe", "legendaire", ["dragon", "Dragon", "🐉"], ["comete", "Comète", "☄️"]),
  ...r("cadre", "commun", ["menthe", "Menthe"], ["peche", "Pêche"]),
  ...r("cadre", "rare", ["glacier", "Glacier"], ["pointilles", "Sentier"]),
  ...r("cadre", "epique", ["aurore", "Aurore"]),
  ...r("cadre", "legendaire", ["or", "Or massif"], ["arcenciel", "Arc-en-ciel"]),
  ...r("fond", "commun", ["prairie", "Prairie"], ["sable", "Plage"]),
  ...r("fond", "rare", ["ocean", "Océan"], ["foret", "Forêt"]),
  ...r("fond", "epique", ["couchant", "Coucher de soleil"], ["nuit", "Nuit étoilée"]),
  ...r("fond", "legendaire", ["galaxie", "Galaxie"]),
  ...r("surnom", "commun", ["eponge", "Capitaine Éponge"], ["mousse", "Maestro de la mousse"]),
  ...r("surnom", "rare", ["poussiere", "Terreur des poussières"], ["chaussettes", "Oracle des chaussettes"]),
  ...r("surnom", "epique", ["ninja", "Ninja du plumeau"]),
  ...r("surnom", "legendaire", ["legende", "Légende du foyer"]),
  ...r("confettis", "commun", ["bulles", "Bulles", "🫧"], ["feuilles", "Feuilles", "🍃"]),
  ...r("confettis", "rare", ["etoiles", "Étoiles", "⭐"], ["flocons", "Flocons", "❄️"]),
  ...r("confettis", "epique", ["papillons", "Papillons", "🦋"]),
  ...r("confettis", "legendaire", ["diamants", "Diamants", "💎"]),
  ...r("theme", "rare", ["ocean", "Océan"], ["sauge", "Sauge"]),
  ...r("theme", "epique", ["nuit", "Nuit violette"]),
];
export const article = (id) => ARTICLES.find((a) => a.id === id);
