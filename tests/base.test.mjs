// Vérifie la base (règles d'accès, code d'invitation, mercis, cartes) dans un Postgres de test. Il faut @electric-sql/pglite :
//   PGLITE=/chemin/vers/node_modules/@electric-sql/pglite node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ANIMAUX } from "../animaux.js";
import { MOMENTS, FAITS } from "../faits.js";
import { cle, TACHES } from "../regles.js";
import { BEBES, CHANCE, CHANCE_HOLO, BRILLANTES_HOLO, DON, PRIX, MANQUE, MONTE_LEGENDAIRE, MONTE_MYTHIQUE, BADGES, COLLECTIONS, RARES, RARES_LISTE, niveau, rare, lireCarte } from "../cartes.js";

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

    // Pas de paquet divin avant son propre test : il fausserait les comptes.
    await db.exec("insert into menage_divins (couple_id, qui, des) select couple_id, user_id, now() + interval '99 years' from menage_membres");
    // Les chances, les garanties et les croquettes, sur 3000 paquets.
    await db.query("update menage_joueurs set bonus = ouverts - (select count(*) from menage_taches t where t.qui = user_id), normaux = 5000, sans = 0, sansm = 0 where user_id = $1", [ana]);
    const rangs = [0, 0, 0, 0, 0, 0, 0]; const versions = {}; let bebes = 0, total = 0, brillantes = 0, sansL = 0, sansM = 0, dons = (await joueur(ana)).croquettes;
    for (let n = 0; n < 60; n++) {
      const l = (await db.transaction(async (tx) => { await tx.exec(`set local app.uid = '${ana}'`); return tx.query("select menage_ouvrir() l from generate_series(1, 50)"); })).rows;
      for (const { l: cartes } of l) {
        sansL = cartes.some((c) => /[ab]$/.test(c.carte) && c.rang >= 4) ? 0 : sansL + 1; sansM = cartes.some((c) => /[ab]$/.test(c.carte) && c.rang >= 5) ? 0 : sansM + 1;
        assert.ok(sansL < 15 && sansM < 60 && cartes.at(-1).rang >= 2 && (cartes.length === 2 || (cartes.length === 3 && (cartes[0].sorte || cartes.every((c) => c.rang >= 4)))) );
        total += cartes.length;
        if (cartes[0].sorte) { bebes++; assert.ok(cartes.every((c) => c.carte.endsWith("-e") && c.rang === 4) && new Set(cartes.map((c) => c.carte)).size === 3); for (const c of cartes) dons += c.don; continue; }
        for (const c of cartes) {
          const { x, v } = lireCarte(c.carte), sp = rare(v); assert.equal(niveau(x, v), c.rang); dons += c.don;
          if (sp) { versions[sp.nom] = (versions[sp.nom] || 0) + 1; assert.ok(x.rang < 6); assert.equal(c.don, c.nouv ? 0 : sp.don); continue; }
          rangs[c.rang]++; brillantes += v === "b"; assert.equal(c.don, c.nouv ? 0 : DON[c.rang] * (v === "b" ? 3 : 1));
        }
      }
    }
    assert.equal((await joueur(ana)).croquettes, dons);
    assert.ok(Math.abs(brillantes / total - 0.1) < 0.02); assert.ok(Math.abs(bebes / 30 - BEBES) < 0.9, `${bebes} paquets bébé`);
    assert.ok(Math.abs(rangs[3] / total - CHANCE[3] / 100) < 0.02 && rangs[4] / total > 0.03 && rangs[5] / total > 0.005 && rangs[5] / total < 0.03 && rangs[6] > 4 && rangs[6] < 40, rangs.join());
    for (const s of Object.values(RARES)) assert.ok(Math.abs(versions[s.nom] / (total * 0.0096) - s.chance) < 0.45, `${s.nom} : ${versions[s.nom]}`);
  });

  await t.test("les boosters Holo : meilleures chances, comptés à part", async () => {
    await refuse(comme(ana, "select menage_ouvrir(true)"), /plus de booster/);
    const avant = (await db.query("update menage_joueurs set holo = 1000, sans = 0, sansm = 0 where user_id = $1 returning ouverts", [ana])).rows[0].ouverts, rangs = [0, 0, 0, 0, 0, 0, 0]; let brillantes = 0, paquets = 0;          // sans compter les dorés ni les bébés
    const l = (await db.transaction(async (tx) => { await tx.exec(`set local app.uid = '${ana}'`); return tx.query("select menage_ouvrir(true) l from generate_series(1, 1000)"); })).rows;
    for (const { l: cartes } of l) { assert.ok(cartes[2].rang >= 3); for (const c of cartes) brillantes += c.carte.endsWith("-b"); if (cartes.every((c) => c.rang >= 4)) continue; paquets++; for (const c of cartes.slice(0, 2)) if (/[ab]$/.test(c.carte)) rangs[c.rang]++; }
    const prise = Object.values(RARES).reduce((t, s) => t + s.chance * 2, 0) / 100;          // les versions rares prennent la place des rangs 1 à 3
    CHANCE_HOLO.forEach((p, i) => assert.ok(Math.abs(rangs[i] / paquets * 50 - p * (i < 4 ? 1 - prise : 1)) < 4, rangs.join()));
    assert.ok(Math.abs(brillantes / 3000 - (BRILLANTES_HOLO / 100) * (1 - prise)) < 0.03);
    assert.deepEqual((await db.query("select holo, ouverts from menage_joueurs where user_id=$1", [ana])).rows[0], { holo: 0, ouverts: avant });
  });

  await t.test("choisir une carte, et les bonus", async () => {
    assert.deepEqual((await db.query("select cle, groupe, rang from menage_animaux order by cle collate \"C\"")).rows, ANIMAUX.map(([cle, , groupe, rang]) => ({ cle, groupe, rang })).sort((a, b) => (a.cle < b.cle ? -1 : 1)));
    await db.query("delete from menage_cartes where carte = 'lion-b'");
    const avant = (await db.query("update menage_joueurs set croquettes = 450 where user_id=$1 returning croquettes", [ana])).rows[0].croquettes;
    await comme(ana, "select menage_choisir('lion-b')"); await comme(ana, "select menage_choisir('lion-b')");
    assert.equal((await db.query("select croquettes c from menage_joueurs where user_id=$1", [ana])).rows[0].c, avant - PRIX[4] * 2);
    await refuse(comme(ana, "select menage_choisir('licorn-a')"), /inconnue/);
    for (const k of ["lion-r", "lion-o", "okapi-t", "lion-1", "lion", "lion-t-x"]) await refuse(comme(ana, "select menage_choisir($1)", [k]), /inconnue/);
    assert.deepEqual((await db.query("select cle || '-' || v c from menage_versions")).rows.map((x) => x.c).sort(), RARES_LISTE.map((k) => `${k.x.cle}-${k.v}`).sort());
    await db.query("delete from menage_cartes where carte = 'lion-t'"); await db.query("update menage_joueurs set croquettes = 299 where user_id=$1", [ana]); await refuse(comme(ana, "select menage_choisir('lion-t')"), /pas assez/);
    await db.query("update menage_joueurs set croquettes = 450 where user_id=$1", [ana]); await comme(ana, "select menage_choisir('lion-t')"); assert.equal((await db.query("select croquettes c from menage_joueurs where user_id=$1", [ana])).rows[0].c, 150);
    await comme(zoe, "select menage_bonus('jour')"); await refuse(comme(zoe, "select menage_bonus('jour')"), /déjà pris/);
    const recule = (d) => db.query(`update menage_joueurs set cadeau_le = now() - interval '${d}' where user_id=$1`, [zoe]), hz = async () => (await comme(zoe, "select holo, normaux, cadeau_le from menage_joueurs where user_id=$1", [zoe]))[0];
    await recule("11 hours 59 minutes"); await refuse(comme(zoe, "select menage_bonus('jour')"), /déjà pris/);      // un booster gratuit toutes les 12 heures, même dans la même journée
    const hz0 = await hz(); await recule("12 hours"); await comme(zoe, "select menage_bonus('jour')"); assert.deepEqual([(await hz()).holo, (await hz()).normaux], [hz0.holo, hz0.normaux + 1]); assert.ok(Date.now() - (await hz()).cadeau_le < 60e3);
    await refuse(comme(zoe, "select menage_choisir('lion-a')"), /pas assez/);
    await refuse(comme(zoe, "select menage_bonus('a:vingt')"), /pas encore/);
    await refuse(comme(zoe, "select menage_bonus('n''importe')"), /pas encore/);
    for (const b of BADGES) if (b.id.startsWith("a:") && b.id !== "a:tous") assert.equal((await comme(ana, "select menage_bonus($1) n", [b.id]))[0].n, b.gain);
    await refuse(comme(ana, "select menage_bonus('a:chat')"), /déjà pris/);
    const [{ sem }] = (await db.query("select to_char(date_trunc('week', now() at time zone 'Europe/Paris'), 'YYYY-MM-DD') sem")).rows, q = (id) => `s:${sem}:${id}`;
    await refuse(comme(ana, "select menage_bonus($1)", [q("chacun")]), /pas encore/);
    for (let n = 0; n < 3; n++) { await noter(ana, "x", ana, sem); await noter(sam, "x", sam, sem); }
    assert.equal((await comme(ana, "select menage_bonus($1) n", [q("chacun")]))[0].n, 1);
    assert.equal((await comme(sam, "select menage_bonus($1) n", [q("chacun")]))[0].n, 1);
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
    await db.query("delete from menage_cartes where couple_id=$1", [couple]); await refuse(comme(ana, "select menage_voeu('licorn')"), /foreign key/);
    await db.query("update menage_joueurs set bonus = bonus + 100000 where user_id=$1", [ana]);
    let sorti = 0;
    for (let n = 0; n < 40; n++) {
      await db.query("delete from menage_cartes where couple_id=$1", [couple]); await comme(ana, "select menage_voeu('lion')");
      for (let k = 0; k < 15 && (await j()).voeu; k++) { const l = (await comme(ana, "select menage_ouvrir() l"))[0].l, vu = l.some((c) => c.carte.startsWith("lion-")); assert.equal((await j()).voeu, vu ? null : "lion"); sorti += vu; }
    }
    assert.ok(sorti >= 6, "vœu sorti " + sorti);                                      // sans le vœu, on en attendrait 3 ou 4
    // Les collections.
    await db.query("delete from menage_cartes where couple_id=$1", [couple]);
    for (const k of ["lion-a", "elephant-e", "girafe-o", "zebre-2", "guepard-a"]) await db.query("insert into menage_cartes (couple_id, carte, qui) values ($1, $2, $3)", [couple, k, ana]);
    await refuse(comme(ana, "select menage_bonus('c:savane')"), /pas encore/); await db.query("insert into menage_cartes (couple_id, carte, qui) values ($1, 'hippopotame-a', $2)", [couple, ana]);
    const av = await j(); assert.equal((await comme(ana, "select menage_bonus('c:savane') n"))[0].n, COLLECTIONS.find((k) => k.id === "c:savane").gain); const ap = await j();
    assert.deepEqual([ap.holo, ap.bonus, ap.croquettes], [av.holo, av.bonus, av.croquettes + 30]);          // des croquettes, pas de booster : une récompense n'en entraîne pas une autre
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

  await t.test("échanger des cartes : rien ne bouge sans l'accord de l'autre", async () => {
    await db.exec("delete from menage_cartes; delete from menage_echanges");
    const mettre = (qui, carte, n) => db.query("insert into menage_cartes (couple_id, carte, qui, n, cree) select couple_id, $2, user_id, $3, '2026-01-01' from menage_membres where user_id = $1", [qui, carte, n]);
    await db.exec("create or replace function menage_chance(p double precision) returns boolean language sql volatile as $$ select false $$");      // pas de carte brillante au hasard ici
    const album = async (qui) => Object.fromEntries((await db.query("select carte, n from menage_cartes where qui = $1 order by carte", [qui])).rows.map((x) => [x.carte, x.n]));
    const proposer = async (qui, d, v) => (await comme(qui, "select menage_proposer($1, $2) i", [d, v]))[0].i;
    const repondre = async (qui, i, oui) => (await comme(qui, "select menage_repondre($1, $2) r", [i, oui]))[0].r;
    await mettre(ana, "lion-a", 2); await mettre(ana, "pie-a", 1); await mettre(sam, "husky-t", 1); await mettre(sam, "pie-a", 1); await mettre(zoe, "tigre-a", 1);
    await db.query("update menage_joueurs set voeu = 'husky' where user_id = $1", [ana]);
    // ce qu'on ne peut pas proposer
    await refuse(proposer(ana, ["tigre-a"], ["husky-t"]), /absente/);
    await refuse(proposer(ana, ["lion-a"], ["tigre-a"]), /absente/);
    await refuse(proposer(ana, ["lion-a", "lion-a"], ["husky-t"]), /absente/);
    await refuse(proposer(ana, [], ["husky-t"]), /trois/);
    await refuse(proposer(ana, ["lion-a"], ["a", "b", "c", "d"]), /trois/);
    await refuse(proposer(zoe, ["tigre-a"], ["lion-a"]), /personne|absente/);
    const i = await proposer(ana, ["lion-a", "pie-a"], ["husky-t"]);
    assert.deepEqual(await album(ana), { "lion-a": 2, "pie-a": 1 });
    // qui peut répondre
    await refuse(repondre(ana, i, true), /autre/);
    await refuse(repondre(zoe, i, true), /inconnu/);
    await refuse(repondre(sam, "00000000-0000-4000-8000-000000000999", true), /inconnu/);
    assert.equal((await comme(zoe, "select * from menage_echanges")).length, 0);
    await refuse(comme(sam, "update menage_echanges set etat = 'accepte'"), /permission/);
    await refuse(comme(sam, "select menage_passer(array['lion-a'], $1, $2)", [ana, sam]), /permission/);
    assert.equal(await repondre(sam, i, true), "accepte");
    assert.deepEqual(await album(ana), { "husky-t": 1, "lion-a": 1 });
    assert.deepEqual(await album(sam), { "lion-a": 1, "pie-a": 2 });
    assert.equal((await db.query("select voeu from menage_joueurs where user_id = $1", [ana])).rows[0].voeu, null);
    assert.equal((await db.query("select count(*)::int n from menage_cartes where cree > '2026-01-02'")).rows[0].n, 0);
    // répondre deux fois ne donne rien de plus
    assert.equal(await repondre(sam, i, true), "accepte");
    assert.deepEqual(await album(sam), { "lion-a": 1, "pie-a": 2 });
    // refuser, annuler, remplacer
    assert.equal(await repondre(sam, await proposer(ana, ["lion-a"], ["pie-a"]), false), "refuse");
    assert.equal(await repondre(ana, await proposer(ana, ["lion-a"], ["pie-a"]), false), "annule");
    const vieux = await proposer(ana, ["lion-a"], ["pie-a"]), neuf = await proposer(sam, ["pie-a"], ["husky-t"]);
    assert.equal(await repondre(sam, vieux, true), "annule");
    // la carte est partie entre-temps
    await db.query("delete from menage_cartes where qui = $1 and carte = 'husky-t'", [ana]);
    assert.equal(await repondre(ana, neuf, true), "perime");
    assert.deepEqual(await album(sam), { "lion-a": 1, "pie-a": 2 });
  });

  // ---------- Jouer ----------
  const mettre = (qui, carte, n = 1) => db.query("insert into menage_cartes (couple_id, carte, qui, n, cree) select couple_id, $2, user_id, $3, '2026-01-01' from menage_membres where user_id = $1 on conflict (qui, carte) do update set n = excluded.n", [qui, carte, n]);
  const album = async (qui) => Object.fromEntries((await db.query("select carte, n from menage_cartes where qui = $1 order by carte", [qui])).rows.map((x) => [x.carte, x.n]));
  const joueur = async (qui) => (await db.query("select * from menage_joueurs where user_id = $1", [qui])).rows[0];

  await t.test("moments et faits : mêmes listes que l'app, effet léger", async () => {
    const m = (await db.query("select cle, moment from menage_moments")).rows, par = {};
    for (const x of m) (par[x.moment] ??= []).push(x.cle);
    for (const k of Object.keys(MOMENTS)) assert.deepEqual(par[k].sort(), [...MOMENTS[k]].sort());
    assert.deepEqual(Object.fromEntries((await db.query("select * from menage_faits")).rows.map((x) => [x.cle, [x.poids, x.vitesse, x.vie]])), FAITS);
    assert.deepEqual(Object.keys(FAITS).sort(), ANIMAUX.filter((x) => x[3] < 6).map((x) => x[0]).sort());
    const [{ l }] = (await db.query("select menage_moment('2026-12-23 23:00+01') l")).rows;
    assert.deepEqual(l, ["nuit", "hiver"]);
    for (const [h, attendu] of [["2026-07-01 05:59+02", ["nuit"]], ["2026-07-01 06:00+02", ["matin"]], ["2026-07-01 10:00+02", []], ["2026-02-28 12:00+01", ["hiver"]]]) assert.deepEqual((await db.query("select menage_moment($1::timestamptz) l", [h])).rows[0].l, attendu);
    // de la nuit ou pas, le poids reste 1,5 : on le vérifie avec un moment forcé
    await db.exec("create or replace function menage_moment(p_quand timestamptz) returns text[] language sql stable as $$ select array['matin'] $$");
    const rang1 = new Set(ANIMAUX.filter((x) => x[3] === 2).map((x) => x[0])), dedans = MOMENTS.matin.filter((x) => rang1.has(x)).length, N = 6000;
    const n = (await db.query("select count(*)::int n from (select menage_tirer(2) c from generate_series(1, $1)) x where c = any ($2)", [N, MOMENTS.matin])).rows[0].n;
    const p = (dedans * 1.5) / (rang1.size + dedans * 0.5);
    assert.ok(dedans > 0 && Math.abs(n / N - p) < 0.03, `${n / N} au lieu de ${p}`);
    for (const x of [...TACHES.map((x) => x.nom), "🪟  Laver  LES vitres", "Étendre l'été", "✨"]) assert.equal((await db.query("select menage_cle($1) c", [x])).rows[0].c, cle(x));
  });

  await t.test("ce qui manque sort plus, et la chance monte avec la malchance", async () => {
    const [{ couple_id: couple }] = (await db.query("select couple_id from menage_membres where user_id=$1", [ana])).rows;
    await db.exec("delete from menage_cartes; create or replace function menage_moment(p_quand timestamptz) returns text[] language sql stable as $$ select array[]::text[] $$");
    await db.exec("update menage_joueurs set recents = '{}'");      // les derniers sortis reviennent moins : pas ici
    // À rareté égale : la moitié de l'album, puis la part des animaux qui manquent, avec et sans paquets secs.
    for (const [rang, secs] of [[1, 0], [3, 0], [4, 0], [4, 3], [5, 0]]) {
      const tous = ANIMAUX.filter((x) => x[3] === rang).map((x) => x[0]), eus = tous.slice(0, tous.length >> 1), N = 4000;
      await db.query("delete from menage_cartes"); await db.query("insert into menage_cartes (couple_id, carte, qui) select $1, x || case when random() < 0.5 then '-a' else '-b' end, $2 from unnest($3::text[]) x", [couple, ana, eus]);
      const part = (await db.query("select count(*)::int n from (select menage_tirer($1, $2, $3) c from generate_series(1, $4)) x where not c = any ($5)", [rang, ana, secs, N, eus])).rows[0].n / N;
      const manque = tous.filter((x) => !eus.includes(x)), presque = new Set(COLLECTIONS.map((k) => k.animaux.map((x) => x.cle).filter((x) => !eus.includes(x))).filter((l) => l.length < 3).flat());
      const m = manque.reduce((t, x) => t + MANQUE[rang] * (1 + 0.5 * Math.min(secs, 2)) * (presque.has(x) ? 1.2 : 1), 0), p = m / (m + eus.length); assert.ok(Math.abs(part - p) < 0.035, `rang ${rang}, ${secs} secs : ${part} au lieu de ${p}`);
      const autre = (await db.query("select count(*)::int n from (select menage_tirer($1, $2, 0) c from generate_series(1, $3)) x where not c = any ($4)", [rang, sam, N, eus])).rows[0].n / N;
      assert.ok(Math.abs(autre - (tous.length - eus.length) / tous.length) < 0.035);                      // l'album de l'autre ne change rien
    }
    // La chance d'un légendaire, puis d'un mythique, selon le nombre de paquets sans.
    const part = async (sans, sansm, rang, holo = false) => { let n = 0; await db.query("update menage_joueurs set bonus = ouverts - (select count(*) from menage_taches t where t.qui = user_id), normaux = 100000, holo = 100000 where user_id=$1", [ana]);
      await db.transaction(async (tx) => { await tx.exec(`set local app.uid = '${ana}'`); for (let i = 0; i < 400; i++) { await tx.query("update menage_joueurs set sans=$1, sansm=$2, sansd=0, recents='{}' where user_id=$3", [sans, sansm, ana]); n += (await tx.query("select menage_ouvrir($1) l", [holo])).rows[0].l.some((c) => /[ab]$/.test(c.carte) && c.rang >= rang); } });
      return n / 400; };
    const [l0, l8, l11, l14, m39, m50, m59, h11] = [await part(MONTE_LEGENDAIRE - 1, 0, 4), await part(MONTE_LEGENDAIRE, 0, 4), await part(11, 0, 4), await part(14, 0, 4), await part(0, MONTE_MYTHIQUE - 1, 5), await part(0, 50, 5), await part(0, 59, 5), await part(11, 0, 4, true)];
    assert.ok(l0 > 0.05 && l0 < 0.22 && Math.abs(l8 - 0.21) < 0.08 && Math.abs(l11 - 0.42) < 0.09 && l14 === 1, [l0, l8, l11, l14].join()); assert.ok(m39 < 0.08 && Math.abs(m50 - 0.46) < 0.09 && m59 === 1, [m39, m50, m59].join()); assert.ok(h11 > l11, `${h11}`);
    // « secs » compte les paquets sans rien de neuf, et repart à zéro.
    await db.query("delete from menage_cartes"); await db.query("update menage_joueurs set secs = 5, voeu = null where user_id=$1", [ana]);
    const secs = async () => (await db.query("select secs from menage_joueurs where user_id=$1", [ana])).rows[0].secs;
    await comme(ana, "select menage_ouvrir()"); assert.equal(await secs(), 0);
    await db.query("insert into menage_cartes (couple_id, carte, qui) select $1, cle || v, $2 from menage_animaux, unnest(array['-a', '-b', '-o', '-r']) v on conflict do nothing", [couple, ana]);
    await db.query("insert into menage_cartes (couple_id, carte, qui) select $1, cle || '-' || v, $2 from menage_versions on conflict do nothing", [couple, ana]);
    await comme(ana, "select menage_ouvrir()"); await comme(ana, "select menage_ouvrir(true)"); assert.equal(await secs(), 2);
    await refuse(comme(ana, "select menage_tirer(1, $1, 0)", [ana]), /permission/); await refuse(comme(ana, "update menage_joueurs set secs = 99"), /permission/);
    await db.exec("delete from menage_cartes");
  });

  await t.test("les réglages de chance : dorés, équilibre, surprise, retour, pages, échanges, jour de chance", async () => {
    const [{ couple_id: couple }] = (await db.query("select couple_id from menage_membres where user_id=$1", [ana])).rows;
    const vraie = "create or replace function menage_chance(p double precision) returns boolean language sql volatile set search_path = '' as $$ select random() < p $$", force = (v) => db.exec(`create or replace function menage_chance(p double precision) returns boolean language sql volatile as $$ select ${v} $$`);
    const mettre = (qui, l) => db.query("insert into menage_cartes (couple_id, carte, qui) select $1, x, $2 from unnest($3::text[]) x", [couple, qui, l]), J = async (u) => (await db.query("select * from menage_joueurs where user_id=$1", [u])).rows[0];
    const regle = async (u, q) => {
      await db.query("update menage_joueurs set bonus = ouverts - (select count(*) from menage_taches t where t.qui = user_id), normaux = 100000, sans = 0, sansm = 0, sansd = 0, dores = 0, surs = 0, secs = 0, recents = '{}', ouvert_le = null where user_id=$1", [u]);
      if (q) await db.query(`update menage_joueurs set ${q} where user_id=$1`, [u]);
    };
    const ouvrir = async (u, holo = false) => (await comme(u, "select menage_ouvrir($1) l", [holo]))[0].l, noter1 = async (u, jour) => noter(u, "x", u, jour);
    await db.exec("delete from menage_cartes"); await comme(sam, "select menage_ouvrir()").catch(() => {}); await regle(ana); await regle(sam);
    // jamais deux fois le même animal, même quand il ne manque rien
    for (let i = 0; i < 150; i++) assert.equal(new Set((await ouvrir(ana)).map((c) => c.carte.split("-")[0])).size, 2);
    assert.equal((await J(ana)).recents.length, 9); assert.ok((await J(ana)).ouvert_le);
    // la chance donnée au paquet doré : elle monte, et triple pour qui en a eu moins
    await db.exec("create table vues (p double precision); create or replace function menage_chance(p double precision) returns boolean language sql volatile as $$ insert into public.vues values (p); select false $$");
    const p = async (u, holo) => { await db.exec("delete from vues"); await ouvrir(u, holo); return (await db.query("select p from vues")).rows[0].p; }, presque = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} au lieu de ${b}`);
    await regle(ana); presque(await p(ana), 0.01); presque(await p(ana), 0.0102); await regle(ana, "sansd = 100, holo = 1"); presque(await p(ana, true), 0.04);
    await regle(ana, "dores = 1"); await regle(sam); presque(await p(ana), 0.01); presque(await p(sam), 0.03); await regle(ana, "dores = 9"); await regle(sam); presque(await p(sam), 0.05);
    // un doré trouvé compte, un doré gagné ensemble non
    await force("p > 0.0051"); await regle(ana, "sansd = 7"); assert.ok((await ouvrir(ana)).every((c) => c.rang >= 4)); let j = await J(ana); assert.deepEqual([j.dores, j.sansd], [1, 0]);
    await force("false"); await regle(ana, "surs = 2"); assert.ok((await ouvrir(ana)).every((c) => c.rang >= 4)); j = await J(ana); assert.deepEqual([j.dores, j.surs], [0, 1]);
    // le ménage passe avant le gratuit : jamais de commun, et chaque paquet sort de la bonne réserve
    await regle(ana, "holo = 2, bonus = bonus + 1, normaux = 1"); const o = (await J(ana)).ouverts; let l = await ouvrir(ana); assert.ok(l[2].rang >= 3 && l.every((c) => c.rang >= 2)); j = await J(ana);
    assert.deepEqual([j.holo, j.ouverts, j.normaux], [2, o + 1, 1]); await ouvrir(ana); j = await J(ana); assert.deepEqual([j.holo, j.ouverts, j.normaux], [2, o + 2, 0]); await refuse(ouvrir(ana), /plus de paquet/);
    // une tâche enlevée après coup reste à rattraper, même après un gratuit
    await regle(ana, "holo = 0, bonus = bonus - 1, normaux = 1"); await ouvrir(ana); await noter1(ana, "2026-12-11"); await refuse(ouvrir(ana), /plus de paquet/);
    // moins de belles cartes que l'autre, ou de retour après trois jours : plus de légendaires
    const part = async (q) => { let n = 0; for (let i = 0; i < 500; i++) { await regle(ana, q); n += (await ouvrir(ana)).some((c) => /[ab]$/.test(c.carte) && c.rang >= 4); if (i % 20 === 0) await db.query("delete from menage_cartes where qui=$1", [ana]); } return n / 500; };
    await db.exec("delete from menage_cartes"); const egal = await part(), retour = await part("ouvert_le = now() - interval '4 days'"), hier = await part("ouvert_le = now() - interval '1 day'");
    await mettre(sam, ANIMAUX.filter((x) => x[3] === 6).map((x) => x[0] + "-a")); await db.query("update menage_cartes set n = 5 where qui=$1", [sam]); const derriere = await part();
    assert.ok(retour - egal > 0.12 && Math.abs(hier - egal) < 0.09 && derriere > egal && derriere - egal < 0.2, [egal, retour, hier, derriere].join());
    // à qui a moins d'animaux que l'autre, ceux qui manquent sortent encore plus ; les derniers sortis, moins
    const tirages = async (dedans) => (await db.query("select count(*)::int n from (select menage_tirer(1, $1, 0) c from generate_series(1, 2000)) x where c = any ($2)", [ana, dedans])).rows[0].n / 2000;
    const communs = ANIMAUX.filter((x) => x[3] === 1).map((x) => x[0]), eus = communs.slice(0, 36), manque = communs.slice(36), seuls = new Set(COLLECTIONS.map((k) => k.animaux.map((x) => x.cle).filter((x) => !eus.includes(x))).filter((l) => l.length < 3).flat()), poids = manque.reduce((t, x) => t + 1.2 * (seuls.has(x) ? 1.2 : 1), 0);
    await db.exec("delete from menage_cartes"); await mettre(ana, eus.map((x) => x + "-a")); await regle(ana); const avant = await tirages(manque); assert.ok(Math.abs(avant - poids / (poids + 36)) < 0.035);
    await mettre(sam, communs.map((x) => x + "-a")); const apres = await tirages(manque); assert.ok(Math.abs(apres - (poids * 1.5) / (poids * 1.5 + 36)) < 0.035, `${avant} ${apres}`);
    await regle(ana, "recents = array['" + eus.slice(0, 9).join("','") + "']"); assert.ok((await tirages(eus.slice(0, 9))) < 0.09);
    // il ne manque qu'un animal à une page : il sort 1,2 fois plus
    const page = COLLECTIONS.find((k) => k.animaux.filter((x) => x.rang === 1).length), der = page.animaux.find((x) => x.rang === 1).cle, loin = async () => (await db.query("select count(*)::int n from (select menage_tirer(1, $1, 0) c from generate_series(1, 40000)) x where c = $2", [ana, der])).rows[0].n;
    await db.exec("delete from menage_cartes"); await regle(ana); const sans = await loin(); await mettre(ana, page.animaux.filter((x) => x.cle !== der).map((x) => x.cle + "-a")); const avec = await loin(); assert.ok(avec > sans * 1.08, `${sans} ${avec}`);
    // une carte échangée peut devenir brillante, chez celui qui la reçoit, une seule des deux exemplaires
    await force("true"); await db.exec("delete from menage_cartes; delete from menage_echanges"); await mettre(ana, ["lion-a", "pie-b"]); await mettre(sam, ["lion-a", "husky-t", "loup-a"]);
    const [{ i }] = await comme(ana, "select menage_proposer($1, $2) i", [["lion-a", "pie-b"], ["husky-t", "loup-a"]]); assert.equal((await comme(sam, "select menage_repondre($1, true) r", [i]))[0].r, "accepte");
    assert.deepEqual((await db.query("select brille from menage_echanges where id=$1", [i])).rows[0].brille, ["lion-a", "loup-a"]);
    assert.deepEqual((await db.query("select qui, carte, n from menage_cartes order by qui, carte collate \"C\"")).rows.map((x) => `${x.qui === ana ? "ana" : "sam"} ${x.carte} ${x.n}`), ["ana husky-t 1", "ana loup-b 1", "sam lion-a 1", "sam lion-b 1", "sam pie-b 1"]);
    // le jour de chance : les deux, aujourd'hui, une seule fois
    const auj = (await db.query("select (now() at time zone 'Europe/Paris')::date::text d")).rows[0].d, surs = async () => [(await J(ana)).surs, (await J(sam)).surs];
    await db.query("delete from menage_taches where couple_id=$1", [couple]); await regle(ana); await regle(sam);
    await noter1(ana, auj); await noter1(ana, auj); await noter1(sam, "2026-01-02"); assert.deepEqual(await surs(), [0, 0]);
    await noter1(sam, auj); assert.deepEqual(await surs(), [1, 1]); await noter1(sam, auj); await noter1(ana, auj); assert.deepEqual(await surs(), [1, 1]);
    await force("false"); await db.query("update menage_couples set chance_le = null"); await noter1(ana, auj); assert.deepEqual(await surs(), [1, 1]); await force("true"); await noter1(ana, auj); assert.deepEqual(await surs(), [1, 1]);      // tiré une fois, perdu : fini pour aujourd'hui
    for (const q of ["select menage_chance(1)", "select menage_veine(null)", "select menage_briller('{}', null)", "update menage_joueurs set surs = 9", "update menage_couples set chance_le = null"]) await refuse(comme(ana, q), /permission/);
    await db.exec(vraie + "; drop table vues; delete from menage_cartes; delete from menage_echanges");
  });

  await t.test("la fusion : cinq doubles, une carte plus rare, il en reste toujours une", async () => {
    await db.exec("delete from menage_cartes");
    const communs = ANIMAUX.filter((x) => x[3] === 1).map((x) => x[0]), rares = ANIMAUX.filter((x) => x[3] === 2).map((x) => x[0]);
    const fusion = async (qui, l) => (await comme(qui, "select menage_fusion($1) f", [l]))[0].f;
    const [a, b] = [communs[0] + "-a", communs[1] + "-b"];
    await mettre(ana, a, 4); await mettre(ana, b, 3);
    await refuse(fusion(ana, [a, a, a, a, b]), /double/);
    await refuse(fusion(ana, [a, a, a, b]), /cinq/);
    await refuse(fusion(ana, [a, a, a, b, null]), /cinq/);
    await refuse(fusion(sam, [a, a, a, b, b]), /double/);
    assert.deepEqual(await album(ana), { [a]: 4, [b]: 3 });
    for (const r of rares.slice(1)) await mettre(ana, r + "-a");           // il ne manque qu'un animal rare : c'est lui qui vient
    const f = await fusion(ana, [a, a, a, b, b]), l = await album(ana);
    assert.equal(f.rang, 2); assert.equal(f.carte.split("-")[0], rares[0]); assert.equal(f.nouv, true);
    assert.equal(l[a], 1); assert.equal(l[b], 1);
    // la plus commune décide ; le mythique mène au fantastique, pas plus haut
    await mettre(ana, "lion-o", 6); assert.equal((await fusion(ana, Array(5).fill("lion-o"))).rang, 6);
    await mettre(ana, "licorne-a", 6); assert.equal((await fusion(ana, Array(5).fill("licorne-a"))).rang, 6);
    await mettre(ana, a, 2); await mettre(ana, "lion-o", 5); assert.equal((await fusion(ana, [a, ...Array(4).fill("lion-o")])).rang, 2);
  });

  await t.test("la carte cachée : l'autre la trouve en faisant la tâche", async () => {
    await db.exec("delete from menage_cartes; delete from menage_cachettes");
    await mettre(ana, "lion-a", 2); await mettre(ana, "pie-a", 1); await mettre(ana, "zebre-a", 3);
    const cacher = async (qui, c, tache, mot = "") => (await comme(qui, "select menage_cacher($1, $2, $3) i", [c, tache, mot]))[0].i;
    await refuse(cacher(ana, "tigre-a", "x"), /absente/);
    await refuse(cacher(zoe, "lion-a", "x"), /personne|absente/);
    await refuse(cacher(ana, "lion-a", " "), /check/);
    assert.equal((await album(ana))["lion-a"], 2);
    const i = await cacher(ana, "lion-a", "🧹 Passer le balai", "Pour toi <b>"), k = await cacher(ana, "pie-a", "🧺 Faire la lessive");
    assert.deepEqual(await album(ana), { "lion-a": 1, "zebre-a": 3 });
    assert.equal((await joueur(sam)).surprises, 2);
    assert.equal((await comme(sam, "select * from menage_cachettes")).length, 0);
    assert.equal((await comme(ana, "select * from menage_cachettes")).length, 2);
    await refuse(comme(sam, "update menage_cachettes set trouve = now()"), /permission/);
    await refuse(comme(sam, "select menage_donner($1, $1, 'lion-a', now())", [sam]), /permission/);
    await cacher(ana, "zebre-a", "Vitres"); await refuse(cacher(ana, "zebre-a", "Vitres"), /trois/);
    // mes propres tâches ne trouvent rien, une autre tâche non plus
    await noter(ana, "🧹 Passer le balai", ana, "2026-12-03"); await noter(sam, "🍳 Faire à manger", sam, "2026-12-03");
    assert.deepEqual(await album(sam), {});
    await noter(sam, "passer LE balai", sam, "2026-12-03");
    assert.deepEqual(await album(sam), { "lion-a": 1 });
    assert.equal((await db.query("select cree from menage_cartes where qui = $1", [sam])).rows[0].cree.getUTCFullYear(), new Date("2026-01-01").getUTCFullYear());
    const vues = await comme(sam, "select * from menage_cachettes");
    assert.deepEqual(vues.map((x) => [x.id, x.mot]), [[i, "Pour toi <b>"]]);
    assert.equal((await joueur(sam)).surprises, 2);
    // une fois trouvée, elle ne se retrouve pas et ne se reprend pas
    await noter(sam, "🧹 Passer le balai", sam, "2026-12-03"); assert.deepEqual(await album(sam), { "lion-a": 1 });
    const reprendre = async (qui, x) => (await comme(qui, "select menage_decacher($1) r", [x]))[0].r;
    assert.equal(await reprendre(ana, i), false); assert.equal(await reprendre(sam, k), false); assert.equal(await reprendre(ana, k), true); assert.equal(await reprendre(ana, k), false);
    assert.deepEqual(await album(ana), { "lion-a": 1, "pie-a": 1, "zebre-a": 2 });
    assert.equal((await joueur(sam)).surprises, 1);
    // si quelque chose casse ici, la tâche est quand même notée
    await db.exec("alter table menage_cartes add constraint casse check (carte <> 'zebre-a' or n > 1) not valid");
    const x = await noter(ana, "Vitres", sam, "2026-12-03");
    assert.ok(await relire(x)); assert.equal((await joueur(sam)).surprises, 1);
    await db.exec("alter table menage_cartes drop constraint casse");
  });

  await t.test("nos cartes : à deux, cinq par jour, chacun efface les siennes", async () => {
    const photo = "data:image/jpeg;base64,AAAA", faire = async (qui, nom, p = photo) => (await comme(qui, "select menage_souvenir($1, $2) i", [nom, p]))[0].i;
    await refuse(faire(ana, " "), /check/); await refuse(faire(ana, "x", "data:image/svg+xml;base64,AAAA"), /check/); await refuse(faire(ana, "x", photo + "A".repeat(400000)), /check/);
    const i = await faire(ana, "Notre été");
    for (const u of [ana, sam]) { assert.equal((await comme(u, "select nom from menage_souvenirs"))[0].nom, "Notre été"); assert.equal((await comme(u, "select photo from menage_photos where id = $1", [i]))[0].photo, photo); }
    for (const u of [zoe, max]) for (const table of ["menage_souvenirs", "menage_photos"]) assert.equal((await comme(u, `select * from ${table}`)).length, 0);
    for (const u of [sam, zoe]) await comme(u, "select menage_effacer_souvenir($1)", [i]);
    assert.equal((await comme(ana, "select * from menage_souvenirs")).length, 1);
    for (let n = 0; n < 4; n++) await faire(ana, "x" + n);
    await refuse(faire(ana, "trop"), /assez/); await faire(sam, "la mienne");
    await comme(ana, "select menage_effacer_souvenir($1)", [i]);
    assert.equal((await db.query("select count(*)::int n from menage_photos")).rows[0].n, 5);
  });

  await t.test("le paquet divin : toute une famille, chacun son tour", async () => {
    const { THEMES, COLLECTIONS, lireCarte, DIVIN } = await import("../cartes.js"), avant = (await db.query("select pg_get_functiondef('public.menage_chance'::regproc) d")).rows[0].d;
    const { rows } = await db.query("select id, cartes from menage_themes");
    assert.deepEqual(Object.fromEntries(rows.map((x) => [x.id, x.cartes])), Object.fromEntries(Object.entries(THEMES).map(([i, t]) => [i, t.cartes])));
    for (const t of Object.values(THEMES)) { assert.equal(new Set(t.cartes).size, t.cartes.length); for (const x of t.cartes) assert.ok(lireCarte(x).x, x); }
    await db.exec("delete from menage_cartes; delete from menage_divins; update menage_joueurs set bonus = 100000, holo = 3, sans = 5, sansm = 5, surprise = 999999; create table if not exists vues2 (p double precision)");
    const force = (v) => db.exec(`create or replace function menage_chance(p double precision) returns boolean language sql volatile as $$ insert into public.vues2 values (p); select ${v} $$`);
    const vues = async () => { const l = (await db.query("select p from vues2")).rows.map((x) => +x.p); await db.exec("delete from vues2"); return l; };
    const ouvrir = async (u, h = false) => (await comme(u, "select menage_ouvrir($1) l", [h]))[0].l;
    await force("p between 0.0009 and 0.0051");
    const j0 = await joueur(ana), l = await ouvrir(ana), j1 = await joueur(ana), t = THEMES[l[0].theme];
    assert.deepEqual(l.map((x) => x.carte), t.cartes); assert.ok(l.every((x) => x.nouv && x.theme === l[0].theme)); assert.equal(Object.keys(await album(ana)).length, t.cartes.length);
    assert.deepEqual([j1.ouverts, j1.sans, j1.sansm, j1.holo], [j0.ouverts + 1, 0, 0, 3]);
    assert.ok(Math.abs((await vues())[0] - DIVIN / 100) < 1e-9);
    // celui qui en a eu moins a trois fois plus de chance ; un booster Holo compte aussi
    await ouvrir(sam, true); assert.ok(Math.abs((await vues())[0] - 0.003) < 1e-9); assert.equal((await joueur(sam)).holo, 2);
    // une ligne du registre pas encore ouverte
    await db.exec("delete from menage_divins");
    await db.query("insert into menage_divins (couple_id, qui, des) select couple_id, user_id, now() + interval '3 days' from menage_joueurs where user_id = $1", [sam]);
    for (const u of [ana, sam]) assert.equal((await ouvrir(u)).length, 3);
    assert.ok((await vues()).every((p) => p < 0.0009 || p > 0.0051));
    await db.exec("update menage_divins set des = now() - interval '1 hour'");
    assert.equal((await ouvrir(ana)).length, 3); assert.ok((await ouvrir(sam))[0].theme);
    assert.deepEqual((await db.query("select qui, ouvert is not null o from menage_divins")).rows, [{ qui: sam, o: true }]);
    await vues(); await ouvrir(ana); assert.ok(Math.abs((await vues())[0] - 0.003) < 1e-9);
    for (const q of ["select * from menage_divins", "select * from menage_themes", "insert into menage_divins (couple_id, qui) values (null, null)", "select menage_ouvrir_divin(null, false)"]) await refuse(comme(sam, q), /permission/);
    await db.exec(avant);
  });

  await t.test("le paquet bébé : trois bébés, jamais à la place d'une carte promise", async () => {
    const avant = (await db.query("select pg_get_functiondef('public.menage_chance'::regproc) d")).rows[0].d, ouvrir = async (h = false) => (await comme(ana, "select menage_ouvrir($1) l", [h]))[0].l;
    await db.exec(`create or replace function menage_chance(p double precision) returns boolean language sql volatile as $$ select p = ${BEBES / 100} $$`);
    const regle = (q) => db.exec(`update menage_joueurs set bonus = 100000, holo = 5, sans = 3, sansm = 3, sansd = 3, surs = 0, secs = 4, dores = 0, surprise = 999999, ouvert_le = now() where true; ${q || ""}`);
    await db.exec("delete from menage_cartes"); await regle(); const o = await joueur(ana), l = await ouvrir(), j = await joueur(ana);
    assert.ok(l.length === 3 && l.every((c) => c.sorte === "bebe" && c.carte.endsWith("-e") && c.nouv)); assert.deepEqual([j.ouverts, j.sans, j.sansm, j.sansd, j.secs, j.holo], [o.ouverts + 1, 4, 4, 4, 0, 5]);
    await ouvrir(true); assert.equal((await joueur(ana)).holo, 4);
    await regle("update menage_joueurs set sans = 14"); let p = await ouvrir(); assert.ok(!p[0].sorte && p.some((c) => c.rang >= 4)); await regle("update menage_joueurs set surs = 1"); p = await ouvrir(); assert.ok(!p[0].sorte && p.every((c) => c.rang >= 4));
    await refuse(comme(ana, "select menage_ouvrir_bebes(null, false)"), /permission/); await db.exec(avant);
  });

  await t.test("la bataille : choix secrets, meilleur des trois manches, rien n'est perdu", async () => {
    await db.exec("delete from menage_cartes; delete from menage_duels; update menage_joueurs set croquettes = 0");
    for (const x of ["baleine", "guepard", "tortuegeante", "escargot"]) await mettre(ana, x + "-a"); await mettre(ana, "licorne-a");
    for (const x of ["herisson", "elephant", "lapin", "tortuemer"]) await mettre(sam, x + "-b");
    const duel = async (u) => (await comme(u, "select menage_duel() d"))[0].d, miser = async (u, i, l) => (await comme(u, "select menage_miser($1, $2) d", [i, l]))[0].d;
    const seul = "50000000-0000-4000-8000-000000000005";
    await db.query("insert into auth.users values ($1)", [seul]); await comme(seul, "select menage_creer_couple('Lou')");
    await refuse(duel(seul), /personne/);
    const d = await duel(ana), e = await duel(sam);
    assert.equal(d.id, e.id); assert.deepEqual(d.regles.map((x) => x.slice(0, -1)).sort(), ["poids", "vie", "vitesse"]); assert.deepEqual(d.main.sort(), ["baleine", "escargot", "guepard", "tortuegeante"]);
    await db.exec("update menage_duels set regles = '{poids+,vitesse+,vie-}'");
    const A = ["baleine", "guepard", "tortuegeante"], S = ["elephant", "lapin", "herisson"];
    await refuse(miser(ana, d.id, ["baleine", "baleine", "guepard"]), /différents/); await refuse(miser(ana, d.id, ["baleine", "guepard", "licorne"]), /absent/); await refuse(miser(ana, d.id, ["baleine", "guepard", "herisson"]), /absent/);
    assert.equal((await miser(ana, d.id, A)).etat, "attend");
    await refuse(miser(ana, d.id, A), /déjà/); await refuse(miser(zoe, d.id, A), /déjà/);
    assert.equal((await comme(sam, "select cles_de from menage_duels"))[0].cles_de, null); await refuse(comme(sam, "select * from menage_mises"), /permission/);
    const f = await miser(sam, d.id, S);
    assert.deepEqual([f.etat, f.cles_de, f.cles_a, f.prix], ["fini", A, S, true]);
    assert.deepEqual([(await joueur(ana)).croquettes, (await joueur(sam)).croquettes], [15, 8]);
    assert.equal(Object.keys(await album(ana)).length, 5);
    // égalité, puis plus de croquettes après trois duels dans la journée
    for (let n = 0; n < 3; n++) { const x = await duel(sam); assert.notEqual(x.id, d.id); await db.exec("update menage_duels set regles = '{poids+,vitesse-,vie+}' where etat <> 'fini'"); await miser(sam, x.id, ["elephant", "lapin", "tortuemer"]); const y = await miser(ana, x.id, ["guepard", "escargot", "baleine"]); assert.equal(y.prix, n < 2); }
    const [ca, cs] = [(await joueur(ana)).croquettes, (await joueur(sam)).croquettes];
    const { FAITS: F } = await import("../faits.js"), ecart = Math.sign(F.elephant[0] - F.guepard[0]) - Math.sign(F.lapin[1] - F.escargot[1]) + Math.sign(F.tortuemer[2] - F.baleine[2]);
    const g = ecart ? [ecart > 0 ? 8 : 15, ecart > 0 ? 15 : 8] : [10, 10];
    assert.deepEqual([ca, cs], [15 + 2 * g[0], 8 + 2 * g[1]]);
  });

  await t.test("le booster fini d'être vu : chacun pour soi", async () => {
    const vu = async (u) => (await db.query("select vu_le >= ouvert_le fini from menage_joueurs where user_id = $1", [u])).rows[0].fini;
    await db.query("update menage_joueurs set holo = 1, ouvert_le = null, vu_le = null where user_id = any ($1)", [[ana, sam]]);
    await comme(ana, "select menage_ouvrir(true)"); await comme(sam, "select menage_ouvrir(true)"); await comme(ana, "select menage_vu()");
    assert.equal(await vu(ana), true); assert.equal(await vu(sam), null);
    await refuse(comme(ana, "update menage_joueurs set vu_le = now() where user_id = $1", [sam]), /permission/); await refuse(comme("", "select menage_vu()"), /permission/);
  });

  await t.test("la liste des tâches : chacun écrit la sienne, le couple lit les deux", async () => {
    const l = (n) => JSON.stringify({ le: 1, taches: [{ base: "🧹 Passer le balai", nom: n }] });
    await comme(ana, "update menage_membres set liste = $1 where user_id = $2", [l("🧹 Passer l'aspirateur"), ana]);
    assert.equal((await comme(sam, "select liste from menage_membres where user_id = $1", [ana]))[0].liste.taches[0].nom, "🧹 Passer l'aspirateur");
    await comme(sam, "update menage_membres set liste = $1 where user_id = $2", [l("x"), ana]);
    assert.equal((await db.query("select liste from menage_membres where user_id = $1", [ana])).rows[0].liste.taches[0].nom, "🧹 Passer l'aspirateur");
    assert.equal((await comme(zoe, "select liste from menage_membres where user_id = $1", [ana])).length, 0);
    await refuse(comme(ana, "update menage_membres set liste = '[]' where user_id = $1", [ana]), /check/);
    await refuse(comme(ana, "update menage_membres set liste = $1 where user_id = $2", [l("x".repeat(20000)), ana]), /check/);
  });
});
