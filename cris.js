// Le vrai cri de l'animal, quand on l'a.
import { CRIS } from "./faits.js";
import { muet } from "./cartes.js";
export const aUnCri = (cle) => CRIS.has(cle);
let joue = null;
// `seul` = joué sans qu'on l'ait demandé : jamais si le son est coupé.
export function crier(cle, seul = false) {
  if (!aUnCri(cle) || (seul && muet())) return;
  joue?.pause();
  joue = new Audio(`cris/${cle}.mp3`);
  joue.volume = seul ? 0.7 : 1;
  joue.play().catch(() => {});       // hors ligne et jamais écouté, ou refusé par le téléphone : pas de son, c'est tout
}
export const taireCri = () => joue?.pause();
