// Vérifie la base (règles d'accès, code d'invitation, mercis, cartes) dans un Postgres de test. Il faut @electric-sql/pglite :
//   PGLITE=/chemin/vers/node_modules/@electric-sql/pglite node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ANIMAUX } from "../animaux.js";
import { CHANCE, CHANCE_HOLO, BRILLANTES_HOLO, DON, PRIX, BADGES, COLLECTIONS, LIEUX, CADEAUX, gainExpedition, animal } from "../cartes.js";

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

  await t.test("les paquets : un par tâche, tirés par la base", async () => {
    const joueur = async (u) => (await db.query("select * from menage_joueurs where user_id=$1", [u])).rows[0];
    const ouvrir = async (u) => (await comme(u, "select menage_ouvrir() l"))[0].l;
    const faites = (await db.query("select count(*)::int n from menage_taches where qui=$1", [ana])).rows[0].n;
    for (let n = 0; n < faites + 3; n++) assert.equal((await ouvrir(ana)).length, 3);
    await refuse(ouvrir(ana), /plus de paquet/);
    await noter(ana, "🧹 Passer le balai", ana, "2026-12-10");
    await ouvrir(ana); await refuse(ouvrir(ana), /plus de paquet/);
    await ouvrir(sam);                                                             // les siens sont à lui
    const vues = await comme(sam, "select * from menage_cartes"), exemplaires = (u) => vues.filter((c) => c.qui === u).reduce((t, c) => t + c.n, 0);
    assert.equal(exemplaires(ana), (faites + 4) * 3); assert.equal(exemplaires(sam), 3);      // chacun son album, et on voit celui de l'autre
    assert.equal((await comme(zoe, "select * from menage_cartes")).length, 0);
    assert.equal((await comme(zoe, "select * from menage_joueurs")).length, 0);
    await refuse(comme(max, "select menage_ouvrir()"), /non connecté/);
    await refuse(comme("", "select menage_ouvrir()"), /permission/);
    await refuse(comme(ana, "update menage_joueurs set bonus = 99"), /permission/);
    await refuse(comme(ana, "insert into menage_cartes (couple_id, carte) select couple_id, 'lion-a' from menage_membres"), /permission/);

    // Les chances, les garanties et les croquettes, sur 3000 paquets.
    await db.query("update menage_joueurs set bonus = 5000, sans = 0, sansm = 0 where user_id = $1", [ana]);
    const rangs = [0, 0, 0, 0, 0, 0]; let brillantes = 0, sansL = 0, sansM = 0, dons = (await joueur(ana)).croquettes;
    for (let n = 0; n < 60; n++) {
      const l = (await db.transaction(async (tx) => { await tx.exec(`set local app.uid = '${ana}'`); return tx.query("select menage_ouvrir() l from generate_series(1, 50)"); })).rows;
      for (const { l: cartes } of l) {
        sansL = cartes.some((c) => c.rang >= 4) ? 0 : sansL + 1; sansM = cartes.some((c) => c.rang === 5) ? 0 : sansM + 1;
        assert.ok(sansL < 15 && sansM < 60 && cartes[2].rang >= 2);
        for (const c of cartes) {
          const [cle, v] = c.carte.split("-"); assert.equal(ANIMAUX.find((a) => a[0] === cle)[3], c.rang);
          rangs[c.rang]++; brillantes += v === "b"; dons += c.don; assert.equal(c.don, c.nouv ? 0 : DON[c.rang] * (v === "b" ? 3 : 1));
        }
      }
    }
    assert.equal((await joueur(ana)).croquettes, dons);
    assert.ok(Math.abs(brillantes / 9000 - 0.1) < 0.02);
    assert.ok(Math.abs(rangs[3] / 9000 - CHANCE[3] / 100) < 0.02 && rangs[4] / 9000 > 0.03 && rangs[5] / 9000 > 0.007 && rangs[5] / 9000 < 0.025, rangs.join());
  });

  await t.test("les boosters Holo : meilleures chances, comptés à part", async () => {
    await refuse(comme(ana, "select menage_ouvrir(true)"), /plus de booster/);
    const avant = (await db.query("update menage_joueurs set holo = 1000, sans = 0, sansm = 0 where user_id = $1 returning ouverts", [ana])).rows[0].ouverts, rangs = [0, 0, 0, 0, 0, 0]; let brillantes = 0;
    const l = (await db.transaction(async (tx) => { await tx.exec(`set local app.uid = '${ana}'`); return tx.query("select menage_ouvrir(true) l from generate_series(1, 1000)"); })).rows;
    for (const { l: cartes } of l) { assert.ok(cartes[2].rang >= 3); for (const c of cartes) brillantes += c.carte.endsWith("-b"); for (const c of cartes.slice(0, 2)) rangs[c.rang]++; }
    CHANCE_HOLO.forEach((p, i) => assert.ok(Math.abs(rangs[i] / 20 - p) < 4, rangs.join()));
    assert.ok(Math.abs(brillantes / 3000 - BRILLANTES_HOLO / 100) < 0.03);
    assert.deepEqual((await db.query("select holo, ouverts from menage_joueurs where user_id=$1", [ana])).rows[0], { holo: 0, ouverts: avant });
  });

  await t.test("choisir une carte, et les bonus", async () => {
    assert.deepEqual((await db.query("select cle, groupe, rang from menage_animaux order by cle collate \"C\"")).rows, ANIMAUX.map(([cle, , groupe, rang]) => ({ cle, groupe, rang })).sort((a, b) => (a.cle < b.cle ? -1 : 1)));
    await db.query("delete from menage_cartes where carte = 'lion-b'");
    const avant = (await db.query("update menage_joueurs set croquettes = 450 where user_id=$1 returning croquettes", [ana])).rows[0].croquettes;
    await comme(ana, "select menage_choisir('lion-b')"); await comme(ana, "select menage_choisir('lion-b')");
    assert.equal((await db.query("select croquettes c from menage_joueurs where user_id=$1", [ana])).rows[0].c, avant - PRIX[4] * 2);
    await refuse(comme(ana, "select menage_choisir('licorne-a')"), /inconnue/);
    await comme(zoe, "select menage_bonus('jour')"); await refuse(comme(zoe, "select menage_bonus('jour')"), /déjà pris/);
    await refuse(comme(zoe, "select menage_choisir('lion-a')"), /pas assez/);
    await refuse(comme(zoe, "select menage_bonus('a:vingt')"), /pas encore/);
    await refuse(comme(zoe, "select menage_bonus('n''importe')"), /pas encore/);
    for (const b of BADGES) if (b.id.startsWith("a:") && b.id !== "a:tous") assert.equal((await comme(ana, "select menage_bonus($1) n", [b.id]))[0].n, b.gain);
    await refuse(comme(ana, "select menage_bonus('a:chat')"), /déjà pris/);
    const [{ sem }] = (await db.query("select to_char(date_trunc('week', now() at time zone 'Europe/Paris'), 'YYYY-MM-DD') sem")).rows, q = (id) => `s:${sem}:${id}`;
    await refuse(comme(ana, "select menage_bonus($1)", [q("chacun")]), /pas encore/);
    for (let n = 0; n < 3; n++) { await noter(ana, "x", ana, sem); await noter(sam, "x", sam, sem); }
    assert.equal((await comme(ana, "select menage_bonus($1) n", [q("chacun")]))[0].n, 2);
    assert.equal((await comme(sam, "select menage_bonus($1) n", [q("chacun")]))[0].n, 2);
    await refuse(comme(ana, "select menage_bonus($1)", [q("dix")]), /pas encore/);
    await refuse(comme(ana, "select menage_bonus('s:2026-01-05:chacun')"), /passée/);

    // Les badges du ménage : refusés juste avant le but, donnés au but.
    const faire = (n, qui, tache = () => "x", jour = () => "2026-11-02") => Promise.all([...Array(n).keys()].map((i) => noter(qui, tache(i), qui, jour(i)))), bonus = (id) => comme(ana, "select menage_bonus($1) n", [id]);
    await db.query("delete from menage_taches where couple_id = (select couple_id from menage_membres where user_id = $1)", [ana]); await db.query("update menage_joueurs set holo = 0, pris = '{}' where user_id = $1", [ana]);
    await refuse(bonus("m:premiere"), /pas encore/); await faire(6, ana, (i) => "t" + i, (i) => `2026-11-0${i + 1}`);
    await bonus("m:premiere"); await refuse(bonus("m:touche"), /pas encore/); await refuse(bonus("m:serie"), /pas encore/); await refuse(bonus("m:dix"), /pas encore/);
    await faire(1, sam, () => "x", () => "2026-11-07"); await bonus("m:serie"); await refuse(bonus("m:touche"), /pas encore/);
    await faire(4, ana, (i) => "u" + i); await bonus("m:touche"); await bonus("m:dix"); await refuse(bonus("m:mercis"), /pas encore/);
    await comme(sam, "update menage_taches set merci = now() where qui = $1", [ana]); await bonus("m:mercis");
    await faire(90, ana); await bonus("m:cinquante"); await bonus("m:cent"); await refuse(bonus("m:cent"), /déjà pris/);
    assert.equal((await db.query("select holo from menage_joueurs where user_id=$1", [ana])).rows[0].holo, BADGES.filter((b) => b.id.startsWith("m:")).reduce((t, b) => t + b.gain, 0));
  });

  await t.test("le vœu, les collections et la pioche merci", async () => {
    const j = async () => (await db.query("select * from menage_joueurs where user_id=$1", [ana])).rows[0], couple = (await j()).couple_id;
    const liste = (await db.query("select 'c:' || id id, array_agg(cle order by cle) l from menage_collections group by id order by 1")).rows;
    assert.deepEqual(liste.map((x) => [x.id, x.l]), COLLECTIONS.map((k) => [k.id, k.animaux.map((x) => x.cle).sort()]).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
    // Le vœu sort bien plus souvent, puis s'efface.
    await db.query("delete from menage_cartes where couple_id=$1", [couple]); await refuse(comme(ana, "select menage_voeu('licorne')"), /foreign key/);
    await db.query("update menage_joueurs set bonus = bonus + 100000 where user_id=$1", [ana]);
    let sorti = 0;
    for (let n = 0; n < 40; n++) {
      await db.query("delete from menage_cartes where couple_id=$1", [couple]); await comme(ana, "select menage_voeu('lion')");
      for (let k = 0; k < 15 && (await j()).voeu; k++) { const l = (await comme(ana, "select menage_ouvrir() l"))[0].l, vu = l.some((c) => c.carte.startsWith("lion-")); assert.equal((await j()).voeu, vu ? null : "lion"); sorti += vu; }
    }
    assert.ok(sorti >= 8, "vœu sorti " + sorti);                                      // sans le vœu, on en attendrait 3 ou 4
    // Raté une fois : sûr la fois d'après, au même rang seulement.
    for (let n = 0; n < 12; n++) {
      await db.query("delete from menage_cartes where couple_id=$1", [couple]); await db.query("update menage_joueurs set voeu = 'lion', promis = 4, sans = 14, sansm = 0 where user_id=$1", [ana]);
      const l = (await comme(ana, "select menage_ouvrir() l"))[0].l; if (l.some((c) => c.rang === 4)) { assert.ok(l.some((c) => c.carte.startsWith("lion-"))); assert.equal((await j()).promis, 0); }
    }
    // Les collections.
    await db.query("delete from menage_cartes where couple_id=$1", [couple]);
    for (const k of ["lion-a", "elephant-b", "girafe-a", "zebre-a", "guepard-a"]) await db.query("insert into menage_cartes (couple_id, carte, qui) values ($1, $2, $3)", [couple, k, ana]);
    await refuse(comme(ana, "select menage_bonus('c:savane')"), /pas encore/); await db.query("insert into menage_cartes (couple_id, carte, qui) values ($1, 'hippopotame-a', $2)", [couple, ana]);
    const holo = (await j()).holo; assert.equal((await comme(ana, "select menage_bonus('c:savane') n"))[0].n, 2); assert.equal((await j()).holo, holo + 2);
    await refuse(comme(ana, "select menage_bonus('c:savane')"), /déjà pris/); await refuse(comme(ana, "select menage_bonus('c:rien')"), /pas encore/);
    await refuse(comme(sam, "select menage_bonus('c:savane')"), /pas encore/);           // la page d'Ana ne compte pas pour Sam
    // La pioche : après un merci d'aujourd'hui, une fois par jour.
    await db.query("update menage_taches set merci = null where couple_id=$1", [couple]);
    await refuse(comme(ana, "select menage_pioche()"), /pas encore/); await noter(sam, "x", sam, "2026-12-01"); await comme(ana, "update menage_taches set merci = now() where qui = $1", [sam]);
    for (let n = 0; n < 60; n++) {
      const { cartes, gagnee } = (await comme(ana, "select menage_pioche() l"))[0].l; assert.equal(new Set(cartes.map((c) => c.carte)).size, 5); assert.ok(cartes.some((c) => c.carte === gagnee.carte)); assert.ok(gagnee.n >= 1);
      if (!n) await refuse(comme(ana, "select menage_pioche()"), /déjà pris/); await db.query("update menage_joueurs set pioche = null where user_id=$1", [ana]);
    }
    await refuse(comme(ana, "select menage_ranger(j, 'lion', 4, false) from menage_joueurs j"), /permission/);
  });

  await t.test("expéditions, route, légendaire au choix, semaine de cadeaux", async () => {
    const j = async (u = ana) => (await db.query("select * from menage_joueurs where user_id=$1", [u])).rows[0], couple = (await j()).couple_id, partir = (u, lieu, l) => comme(u, "select menage_partir($1, $2)", [lieu, l]);
    await db.query("delete from menage_cartes where couple_id=$1", [couple]); for (const k of ["lion-a", "zebre-b", "chat-a", "dauphin-a", "pie-a", "noir-a", "okapi-a"]) if (k !== "chat-a") await db.query("insert into menage_cartes (couple_id, carte, qui) values ($1, $2, $3)", [couple, k, ana]);
    await refuse(partir(ana, "lune", ["lion", "zebre", "noir"]), /lieu inconnu/); await refuse(partir(ana, "savane", ["lion", "zebre"]), /trois animaux/); await refuse(partir(ana, "savane", ["lion", "lion", "zebre"]), /trois animaux/); await refuse(partir(ana, "savane", ["lion", "zebre", "tigre"]), /trois animaux/);
    await partir(ana, "savane", ["lion", "zebre", "noir"]); await refuse(partir(ana, "foret", ["pie", "okapi", "dauphin"]), /déjà en route/); await refuse(partir(sam, "ocean", ["dauphin", "pie", "okapi"]), /trois animaux/);      // ceux d'Ana
    for (const k of ["dauphin-a", "pie-a", "okapi-b"]) await db.query("insert into menage_cartes (couple_id, carte, qui) values ($1, $2, $3)", [couple, k, sam]); await partir(sam, "ocean", ["dauphin", "pie", "okapi"]);
    await refuse(comme(ana, "select menage_rentrer()"), /pas encore/); assert.equal((await comme(sam, "select * from menage_expeditions")).length, 2); assert.equal((await comme(max, "select * from menage_expeditions")).length, 0);
    await db.query("update menage_expeditions set retour = now()"); const avant = await j(), [{ g }] = await comme(ana, "select menage_rentrer() g"), lieu = (id) => LIEUX.find((l) => l.id === id);
    assert.equal(g.croquettes, gainExpedition(lieu("savane"), ["lion", "zebre", "noir"].map(animal))); assert.equal((await j()).croquettes, avant.croquettes + g.croquettes); assert.equal((await j()).holo, avant.holo + g.holo);
    assert.equal((await comme(sam, "select menage_rentrer() g"))[0].g.croquettes, gainExpedition(lieu("ocean"), ["dauphin", "pie", "okapi"].map(animal))); await refuse(comme(ana, "select menage_rentrer()"), /pas encore/);
    await db.query("update menage_joueurs set departs = 1 + (select count(*) from menage_taches where qui = user_id) where user_id=$1", [ana]); await refuse(partir(ana, "foret", ["pie", "okapi", "dauphin"]), /plus de départ/);
    // Le légendaire au choix.
    await db.query("update menage_joueurs set choix = 39 where user_id=$1", [ana]); await refuse(comme(ana, "select menage_elire('lion')"), /pas encore/); await db.query("update menage_joueurs set bonus = bonus + 1 where user_id=$1", [ana]); await comme(ana, "select menage_ouvrir()");
    await refuse(comme(ana, "select menage_elire('noir')"), /pas un légendaire/); await comme(ana, "select menage_elire('tigre')"); assert.equal((await j()).choix, 0);
    // La route : une étape toutes les 5 tâches du couple, prise par chacun.
    await db.query("delete from menage_taches where couple_id=$1", [couple]); for (let n = 0; n < 24; n++) await noter(n % 2 ? ana : sam, "x", n % 2 ? ana : sam, "2026-12-01");
    for (let n = 1; n <= 4; n++) assert.equal((await comme(ana, "select menage_etape() n"))[0].n, n); await refuse(comme(ana, "select menage_etape()"), /pas encore/); await noter(ana, "x", ana, "2026-12-01"); const h = (await j()).holo; await comme(ana, "select menage_etape()"); assert.equal((await j()).holo, h + 2); await comme(sam, "select menage_etape()");
    // Sept cadeaux.
    await db.query("update menage_joueurs set jours = 0 where user_id=$1", [ana]);
    for (const n of [...CADEAUX, CADEAUX[0]]) { await db.query("update menage_joueurs set cadeau = null where user_id=$1", [ana]); assert.equal((await comme(ana, "select menage_bonus('jour') n"))[0].n, n); }
  });

  await t.test("commencer seul puis rejoindre : les cartes suivent", async () => {
    const seules = await comme(zoe, "select menage_ouvrir() l"); assert.equal(seules[0].l.length, 3);
    await comme(max, "select menage_creer_couple('Max')");
    const [{ code }] = await comme(max, "select code from menage_couples");
    await comme(zoe, "select menage_rejoindre($1, 'Zoé')", [code]);
    assert.equal((await comme(max, "select * from menage_cartes")).reduce((t, c) => t + c.n, 0), 3);
    assert.equal((await comme(max, "select * from menage_joueurs")).length, 1);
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
