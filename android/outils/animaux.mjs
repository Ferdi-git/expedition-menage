// Fait assets/animaux.json à partir du site. À relancer après chaque animal ou version ajoutés : node android/outils/animaux.mjs
import fs from "node:fs";
import { ANIMAUX } from "../../animaux.js";
import { VERSIONS } from "../../versions.js";
fs.writeFileSync(new URL("../assets/animaux.json", import.meta.url), JSON.stringify({
  animaux: ANIMAUX.map(([cle, nom, , rang, fait, a, b]) => [cle, nom, rang, fait, a, b]),
  versions: Object.fromEntries(VERSIONS.map(([cle, v, nom, auteur]) => [`${cle}-${v}`, [nom, auteur]])),
}));
