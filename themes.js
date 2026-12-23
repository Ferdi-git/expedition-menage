// Le thème de couleur, réglé sur chaque téléphone. Chargé avant l'affichage pour éviter un éclair jaune. Les couleurs sont dans kiosque.css.
{
  const FONDS = { "": "#ffc93c", menthe: "#7fdcb4", ciel: "#8ccbff", rose: "#ffb0c8", lavande: "#c9b6ff", nuit: "#17152a" };
  const mettre = (t) => {
    if (!(t in FONDS)) t = "";
    document.documentElement.dataset.theme = t;
    document.querySelector("meta[name=theme-color]").content = FONDS[t];
  };
  window.themes = {
    liste: [["", "Soleil"], ["menthe", "Menthe"], ["ciel", "Ciel"], ["rose", "Rose"], ["lavande", "Lavande"], ["nuit", "Nuit"]].map(([cle, nom]) => ({ cle, nom, fond: FONDS[cle] })),
    actuel: () => document.documentElement.dataset.theme,
    choisir(t) { mettre(t); try { localStorage.setItem("em-theme", t); } catch { /* téléphone plein : le thème tient jusqu'à la fermeture */ } },
  };
  let garde = "";
  try { garde = localStorage.getItem("em-theme") || ""; } catch { /* stockage refusé */ }
  mettre(garde);
}
