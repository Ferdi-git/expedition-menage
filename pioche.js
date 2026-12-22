// La pioche merci : on voit cinq cartes, elles se retournent, se mélangent, et on en touche une. La base a déjà tiré laquelle.
import { LUEURS, RANGS, carte, lireCarte } from "./cartes.js";
import { CALME, FX, SON, vib } from "./fx.js";
import { COUL } from "./ouvre.js";
const app = document.getElementById("app"), att = (ms) => new Promise((ok) => setTimeout(ok, CALME ? Math.min(ms, 80) : ms));

export async function piocher({ cartes, gagnee }) {
  SON.pret();
  const d = document.createElement("div");
  d.id = "ou"; d.className = "pioche"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Pioche merci");
  d.innerHTML = `<div class="ha"></div><div class="sc"><h1>Pioche merci</h1><p class="di">Une de ces cartes est pour toi</p><div class="jeu5">${cartes.map(() => '<button type="button"><span class="fa"><span class="do"></span><span class="rec"></span></span></button>').join("")}</div><div class="inf"></div></div>`;
  app.append(d);
  const dire = d.querySelector(".di"), b = [...d.querySelectorAll(".jeu5 button")];
  const face = (x, c) => { const { x: animal, v } = lireCarte(c.carte); x.querySelector(".rec").innerHTML = carte(animal, v, true); return animal; };
  const tourner = (x, vue, ms = 420) => x.querySelector(".fa").animate([{ transform: `rotateY(${vue ? 0 : 180}deg)` }, { transform: `rotateY(${vue ? 180 : 0}deg)` }], { duration: CALME ? 1 : ms, fill: "forwards", easing: "cubic-bezier(.3,.9,.4,1)" }).finished;
  b.forEach((x) => (x.disabled = true));
  cartes.forEach((c, i) => face(b[i], c));
  b.forEach((x, i) => setTimeout(() => { SON.vent(); tourner(x, true); }, CALME ? 0 : 250 + i * 130));
  await att(3300);
  await Promise.all(b.map((x) => tourner(x, false)));
  // On mélange : tout se rassemble au milieu, puis repart.
  dire.textContent = "On mélange…";
  const centre = d.querySelector(".jeu5").getBoundingClientRect();
  if (!CALME) for (let n = 0; n < 2; n++) {
    SON.vent(); vib(15);
    await Promise.all(b.map((x, i) => { const p = x.getBoundingClientRect(), t = `translate(${centre.left + centre.width / 2 - p.left - p.width / 2}px,${centre.top + centre.height / 2 - p.top - p.height / 2}px) rotate(${(i - 2) * 9}deg)`;
      return x.animate([{ transform: "none" }, { transform: t, offset: 0.45 }, { transform: t, offset: 0.55 }, { transform: "none" }], { duration: 620, easing: "ease-in-out" }).finished; }));
  }
  dire.textContent = "Touche une carte";
  b.forEach((x) => { x.disabled = false; x.setAttribute("aria-label", "Carte cachée"); });
  const choisie = await new Promise((ok) => b.forEach((x) => (x.onclick = () => ok(x))));
  b.forEach((x) => (x.disabled = true));
  const autres = cartes.filter((c) => c.carte !== gagnee.carte).sort(() => Math.random() - 0.5), animal = face(choisie, gagnee), C = COUL(animal.rang);
  d.style.setProperty("--h", animal.rang > 1 ? LUEURS[animal.rang] : "#fff");
  dire.textContent = " ";
  SON.monte(0.38); vib(30);
  await choisie.animate([{ transform: "none" }, { transform: "scale(1.12)" }], { duration: CALME ? 1 : 420, fill: "forwards", easing: "ease-in" }).finished;
  await tourner(choisie, true, 300);
  const r = choisie.getBoundingClientRect(), a = app.getBoundingClientRect(), x = r.left - a.left + r.width / 2, y = r.top - a.top + r.height / 2;
  SON.boum(); vib([40, 30, 60]);
  FX.anneau(x, y, C[0], 260, 18); FX.conf(x, y, 40 + animal.rang * 14, [...C, "#fff"], 950, { a: -1.57, e: 1.4 });
  dire.textContent = `${animal.nom} !`;
  d.querySelector(".inf").textContent = `${RANGS[animal.rang]}. ${gagnee.nouv ? "Nouvelle carte !" : `En double : +${gagnee.don} croquette${gagnee.don > 1 ? "s" : ""}`}`;
  await att(700);
  b.filter((z) => z !== choisie).forEach((z, i) => { face(z, autres[i]); z.classList.add("ratee"); tourner(z, true); });
  await att(400);
  const fin = document.createElement("button");
  fin.type = "button"; fin.className = "bt"; fin.textContent = "Ranger dans l’album";
  d.querySelector(".sc").append(fin);
  await new Promise((ok) => (fin.onclick = ok));
  d.remove(); FX.vide();
}
