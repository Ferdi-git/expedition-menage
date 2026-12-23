// Le thème de couleur, réglé sur chaque téléphone. Chargé avant l'affichage pour éviter un éclair jaune. Les couleurs sont dans kiosque.css ;
// celles de la carte préférée sont calculées par couleurs.js et rangées ici.
{
  const FONDS = { "": "#ffc93c", menthe: "#7fdcb4", ciel: "#8ccbff", rose: "#ffb0c8", lavande: "#c9b6ff", nuit: "#17152a" }, H = document.documentElement;
  const lire = (k) => { try { return localStorage.getItem(k); } catch { return null; } };        // stockage refusé
  const ranger = (k, v) => { try { localStorage.setItem(k, v); } catch { /* téléphone plein : le thème tient jusqu'à la fermeture */ } };
  let carte = null, mises = [];
  try { carte = JSON.parse(lire("em-couleurs")); } catch { /* illisible : on l'oublie */ }
  if (!/^#[0-9a-f]{6}$/.test(carte?.couleurs?.["--bg"])) carte = null;
  const mettre = (t) => {
    if (t === "carte" ? !carte : !(t in FONDS)) t = "";
    for (const k of mises) H.style.removeProperty(k);
    mises = [];
    if (t === "carte") for (const [k, v] of Object.entries(carte.couleurs)) { H.style.setProperty(k, v); mises.push(k); }
    H.dataset.theme = t;
    document.querySelector("meta[name=theme-color]").content = t === "carte" ? carte.couleurs["--bg"] : FONDS[t];
  };
  window.themes = {
    get liste() { return [["", "Soleil"], ["menthe", "Menthe"], ["ciel", "Ciel"], ["rose", "Rose"], ["lavande", "Lavande"], ["nuit", "Nuit"]].map(([cle, nom]) => ({ cle, nom, fond: FONDS[cle] })).concat(carte ? { cle: "carte", nom: carte.nom, fond: carte.couleurs["--bg"] } : []); },
    actuel: () => H.dataset.theme,
    carte: () => (H.dataset.theme === "carte" ? carte.id : null),
    choisir(t) { mettre(t); ranger("em-theme", t); },
    // id : « ara-a » ; nom : celui de l'animal ; couleurs : { "--bg": "#…", … }
    deCarte(id, nom, couleurs) { carte = { id, nom, couleurs }; ranger("em-couleurs", JSON.stringify(carte)); if (H.dataset.theme !== "carte") ranger("em-avant", H.dataset.theme); this.choisir("carte"); },
    remettre() { this.choisir(lire("em-avant") || ""); },
  };
  mettre(lire("em-theme") || "");
}
