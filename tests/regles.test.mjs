import { test } from "node:test";
import assert from "node:assert/strict";
import * as r from "../regles.js";

const A = "a", B = "b", D = new Date(2026, 11, 23);     // un mercredi
const t = (tache, qui, jour = "2026-12-22", plus = {}) => ({ id: Math.random() + "", tache, qui, jour, cree: jour + "T10:00:00Z", ...plus });
const prenom = (u) => (u === A ? "Ana" : "Sam");

test("les noms sans emoji, accents ni majuscules", () => {
  assert.equal(r.cle("passer LE balai"), r.cle("🧹 Passer le balai"));
  assert.equal(r.cle("Passer la serpilliere"), r.cle("🪣 Passer la serpillière"));
  assert.equal(r.cle("🍽️ Faire la vaisselle"), "faire la vaisselle");
  assert.equal(r.cle("🪟"), "🪟");
  assert.equal(r.propositions([t("vitres", A), t("🪟 Vitres", B), t("faire a manger", A)]).length, 10);
});
test("les périodes : lundi et le 1er", () => {
  assert.equal(r.debut("semaine", D), "2026-12-21");
  assert.equal(r.debut("semaine", new Date(2026, 11, 27)), "2026-12-21");
  assert.equal(r.debut("semaine", new Date(2027, 0, 1)), "2026-12-28");
  assert.equal(r.debut("mois", D), "2026-12-01");
  const l = [t("x", A, "2026-12-21"), t("x", A, "2026-12-20"), t("x", A, "2026-11-30")];
  assert.deepEqual(["semaine", "mois", "tout"].map((p) => r.dansPeriode(l, p, D).length), [1, 2, 3]);
});
test("scores, couronne et phrase", () => {
  const sc = (n, m) => r.scores([...Array(n).fill(0).map(() => t("x", A)), ...Array(m).fill(0).map(() => t("x", B))], [A, B]);
  assert.deepEqual(sc(3, 1).map((x) => [x.n, x.pct, x.tete]), [[3, 75, true], [1, 25, false]]);
  assert.ok(sc(2, 2).every((x) => !x.tete));
  assert.ok(sc(0, 0).every((x) => !x.tete && x.pct === null));
  assert.equal(sc(1, 7).reduce((a, x) => a + x.pct, 0), 100);
  assert.equal(r.verdict(sc(3, 1), A, prenom), "Tu as fait 2 tâches de plus que Sam.");
  assert.equal(r.verdict(sc(1, 2), A, prenom), "Sam a fait 1 tâche de plus que toi. La prochaine est pour toi 😉");
  assert.equal(r.verdict(sc(2, 2), A, prenom), "Égalité parfaite, bravo vous deux ♥");
  assert.equal(r.verdict(sc(0, 0), A, prenom), "");
});
test("un titre demande 2 fois dans le mois, et disparaît à égalité", () => {
  const balai = (l) => r.titresDu("2026-12", l, [A, B]).find((x) => x.suite === "du balai");
  const b = "🧹 Passer le balai";
  assert.equal(balai([t(b, A)]).porteur, null);
  assert.equal(balai([t(b, A), t("passer le balai", A)]).porteur, A);
  assert.deepEqual(balai([t(b, A), t(b, A), t(b, B), t(b, B)]), { tache: b, suite: "du balai", n: 2, premiers: [A, B], porteur: null });
  assert.equal(balai([t(b, A, "2026-11-30"), t(b, A)]).porteur, null);
});
test("les niveaux", () => {
  assert.deepEqual([0, 10, 20, 49, 50, 90].map(r.niveauDe), [1, 1, 2, 2, 3, 4]);
  for (let n = 1; n < 200; n++) { assert.equal(r.niveauDe(r.seuil(n)), n); if (n > 1) assert.equal(r.niveauDe(r.seuil(n) - 10), n - 1); }
  assert.ok(r.lieu(1).nom && r.lieu(99).nom);
});
test("les quêtes et l'or", () => {
  const l = [1, 2, 3, 4, 5, 6, 0].flatMap((i) => [t("x", A, `2026-12-${21 + i}`, { merci: "2026-12-28T00:00:00Z" }), t("y", B, `2026-12-${21 + i}`)]);
  assert.ok(r.quetes(l, [A, B], "2026-12-21").every((q) => q.ok && q.fait === q.but));
  assert.equal(r.quetes(l, [A, B], "2026-12-28")[0].fait, 0);
  const un = [t("x", A)];
  assert.equal(r.bilan(A, un, [A, B]).or, 10 + r.coffre(A, "2026-12-22"));
  assert.equal(r.bilan(A, un, [A, B], [{ user_id: A, prix: 800 }]).or, 0);
  assert.equal(r.bilan(B, un, [A, B]).or, 0);
});
test("la série ne casse pas avant la fin de la journée", () => {
  assert.equal(r.serie([t("x", A, "2026-12-22"), t("x", B, "2026-12-21")], D), 2);
  assert.equal(r.serie([t("x", A, "2026-12-23"), t("x", B, "2026-12-22")], D), 2);
  assert.equal(r.serie([t("x", A, "2026-12-21")], D), 0);
});
