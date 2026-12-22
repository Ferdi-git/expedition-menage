// Vérifie la base (règles d'accès, code d'invitation, mercis, or) dans un Postgres de test. Il faut @electric-sql/pglite :
//   PGLITE=/chemin/vers/node_modules/@electric-sql/pglite node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { bilan, coffre } from "../regles.js";
import { ARTICLES } from "../catalogue.js";

const racine = process.env.PGLITE;
test("la base", { skip: !racine && "PGLITE non défini" }, async (t) => {
  const { PGlite } = await import(racine + "/dist/index.js");
  const { pgcrypto } = await import(racine + "/dist/contrib/pgcrypto.js");
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`create schema auth; create schema extensions; create extension pgcrypto with schema extensions;
    create role anon; create role authenticated; create role service_role; create publication supabase_realtime;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    create table public.comptes (uid text primary key, user_id uuid);
    create table public.documents (col text, id text, data jsonb, primary key (col, id));`);
  for (const f of fs.readdirSync(new URL("../supabase/migrations", import.meta.url)).sort()) await db.exec(fs.readFileSync(new URL("../supabase/migrations/" + f, import.meta.url), "utf8"));

  const U = [1, 2, 3, 4].map((n) => `${n}0000000-0000-4000-8000-00000000000${n}`), [ana, sam, zoe, max] = U;
  for (const u of U) await db.query("insert into auth.users values ($1)", [u]);
  const comme = async (uid, sql, args = []) => {
    await db.exec(`set app.uid = '${uid}'; set role ${uid ? "authenticated" : "anon"};`);
    try { return (await db.query(sql, args)).rows; } finally { await db.exec("reset role; set app.uid = '';"); }
  };
  const refuse = (p, quoi) => assert.rejects(p, quoi);
  let k = 0;
  const id = () => `00000000-0000-4000-8000-${String(++k).padStart(12, "0")}`;
  const noter = async (uid, tache, qui, jour) => { const i = id(); await comme(uid, "insert into menage_taches (id, tache, qui, jour) values ($1,$2,$3,$4)", [i, tache, qui, jour]); return i; };
  const relire = async (i) => (await db.query("select * from menage_taches where id=$1", [i])).rows[0];

  await t.test("on se relie avec un code, à deux et pas plus", async () => {
    await comme(ana, "select menage_creer_couple('Ana')");
    const [{ code }] = await comme(ana, "select code from menage_couples");
    assert.match(code, /^[A-HJKMNP-Z2-9]{8}$/);
    await refuse(comme(sam, "select menage_rejoindre('AAAAAAAA', 'Sam')"), /inconnu/);
    // Sam avait commencé tout seul : ses tâches le suivent.
    await comme(sam, "select menage_creer_couple('Sam')");
    await noter(sam, "🧹 Passer le balai", sam, "2026-12-01");
    await comme(sam, "select menage_rejoindre($1, 'Sam')", [code.slice(0, 4).toLowerCase() + "-" + code.slice(4)]);
    assert.deepEqual((await comme(ana, "select prenom, rang from menage_membres order by rang")), [{ prenom: "Ana", rang: 0 }, { prenom: "Sam", rang: 1 }]);
    assert.equal((await comme(ana, "select * from menage_taches")).length, 1);
    await refuse(comme(zoe, "select menage_rejoindre($1, 'Zoé')", [code]), /inconnu/);
    await comme(zoe, "select menage_creer_couple('Zoé')");
    const [{ code: autre }] = await comme(zoe, "select code from menage_couples");
    await refuse(comme(sam, "select menage_rejoindre($1, 'Sam')", [autre]), /déjà en couple/);
  });

  await t.test("une personne extérieure ne lit et n'écrit rien", async () => {
    const i = await noter(ana, "🧺 Faire la lessive", ana, "2026-12-02");
    for (const u of [zoe, max]) {
      for (const table of ["menage_taches", "menage_achats"]) assert.equal((await comme(u, `select * from ${table}`)).length, 0);
      assert.equal((await comme(u, "select * from menage_membres where user_id <> $1", [u])).length, 0);
      await comme(u, "delete from menage_taches where id=$1", [i]);
      await comme(u, "update menage_taches set tache='x' where id=$1", [i]);
      await comme(u, "update menage_membres set prenom='x' where user_id=$1", [ana]);
      await refuse(noter(u, "x", ana, "2026-12-02"));
    }
    assert.equal((await relire(i)).tache, "🧺 Faire la lessive");
    for (const table of ["menage_taches", "menage_membres", "menage_couples", "menage_achats", "menage_catalogue"]) await refuse(comme("", `select * from ${table}`), /permission/);
    await refuse(comme(max, "select menage_or($1)", [ana]), /permission/);
    await refuse(comme(ana, "insert into menage_achats (user_id, couple_id, article, prix) select user_id, couple_id, 'coiffe-dragon', 1 from menage_membres"), /permission/);
    await refuse(comme(ana, "update menage_taches set auteur = $1", [sam]), /permission/);
    await refuse(comme(ana, "update menage_membres set rang = 1"), /permission/);
  });

  await t.test("les mercis", async () => {
    const i = await noter(sam, "🍳 Faire à manger", ana, "2026-12-03");
    assert.equal((await relire(i)).auteur, sam);
    await refuse(comme(ana, "update menage_taches set merci=now() where id=$1", [i]), /soi-même/);
    await comme(sam, "update menage_taches set merci='2000-01-01' where id=$1", [i]);
    assert.ok((await relire(i)).merci > new Date("2026-01-01"));
    await comme(ana, "update menage_taches set tache='🍳 Autre' where id=$1", [i]);
    assert.ok((await relire(i)).merci);
    await comme(ana, "update menage_taches set qui=$1 where id=$2", [sam, i]);
    assert.equal((await relire(i)).merci, null);
    await refuse(noter(ana, "x", ana, "2999-01-01"), /futur/);
    await refuse(noter(ana, "a".repeat(41), ana, "2026-12-01"));
  });

  await t.test("l'or est le même dans l'app et dans la base", async () => {
    const taches = [];
    for (let n = 0; n < 160; n++) {
      const j = new Date(Date.UTC(2026, 9, 1 + ((n * 7) % 60))).toISOString().slice(0, 10);
      taches.push(await noter(ana, "T" + (n % 5), n % 3 ? ana : sam, j));
      if (n % 4 === 1) await comme(sam, "update menage_taches set merci=now() where id=$1 and qui<>$2", [taches.at(-1), sam]);
    }
    const lignes = (await db.query("select id, tache, qui, to_char(jour,'YYYY-MM-DD') jour, cree, merci from menage_taches")).rows;
    for (const u of [ana, sam]) {
      const l = lignes.filter((x) => [ana, sam].includes(x.qui));
      const attendu = bilan(u, l, [ana, sam]).or;
      assert.ok(attendu > 500);
      assert.equal((await db.query("select menage_or($1) o", [u])).rows[0].o, attendu);
    }
    assert.equal((await db.query("select menage_coffre($1,'2026-12-24') o", [ana])).rows[0].o, coffre(ana, "2026-12-24"));
  });

  await t.test("la boutique", async () => {
    const cat = Object.fromEntries((await db.query("select * from menage_catalogue")).rows.map((x) => [x.article, x.prix]));
    assert.deepEqual(cat, Object.fromEntries(ARTICLES.map((a) => [a.id, a.prix])));
    const or = async () => (await db.query("select menage_or($1) o", [ana])).rows[0].o, avant = await or();
    await refuse(comme(ana, `update menage_membres set equipe='{"coiffe":"coiffe-fleur"}' where user_id=$1`, [ana]), /non acheté/);
    await comme(ana, "select menage_acheter('coiffe-fleur')");
    await comme(ana, "select menage_acheter('coiffe-fleur')");
    assert.equal(await or(), avant - 60);
    await comme(ana, `update menage_membres set equipe='{"coiffe":"coiffe-fleur"}' where user_id=$1`, [ana]);
    await refuse(comme(ana, `update menage_membres set equipe='{"cadre":"coiffe-fleur"}' where user_id=$1`, [ana]), /non acheté/);
    await refuse(comme(zoe, "select menage_acheter('coiffe-fleur')"), /pas assez/);
  });

  await t.test("la reprise de Nous Deux", async () => {
    const [a, b] = [5, 6].map((n) => `${n}0000000-0000-4000-8000-000000000000`);
    for (const u of [a, b]) await db.query("insert into auth.users values ($1)", [u]);
    await db.query("insert into comptes values ('zz', $1), ('9A', $2)", [a, b]);
    await db.query(`insert into documents values ('membres','zz','{"nom":"Zed","titre":"As"}'), ('membres','9A','{"nom":"Neuf"}'),
      ('reglages','t1','{"type":"menage","tache":"🧹 Passer le balai","qui":"zz","auteur":"9A","jour":"2026-12-20","cree":1797890000000,"merci":1797890500000}'), ('reglages','categories','{"liste":[]}')`);
    assert.equal((await db.query("select menage_reprendre() n")).rows[0].n, 1);
    assert.equal((await db.query("select menage_reprendre() n")).rows[0].n, 0);
    const [m] = await comme(b, "select * from menage_taches");
    assert.equal(m.qui, a); assert.equal(m.auteur, b); assert.ok(m.merci);
    assert.deepEqual(await comme(a, "select prenom, rang from menage_membres order by rang"), [{ prenom: "Neuf", rang: 0 }, { prenom: "Zed", rang: 1 }]);
  });
});
