// Le message du soir : la base (qui prévenir, une fois par jour), le chiffrement, et les textes ; et le dos des cartes.
// PGLITE=<dossier de @electric-sql/pglite> node --test tests/soir.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import { ANIMAUX_LISTE } from "../cartes.js";
import { FAITS } from "../faits.js";
import { FICHES, ZONES, enPoids, enTaille, enVie, enVitesse } from "../fiches.js";
import { envoyer, nouvellesCles } from "../supabase/functions/menage-soir/envoi.js";
const racine = process.env.PGLITE;

test("chaque animal a un dos de carte complet", () => {
  assert.deepEqual(Object.keys(FICHES).sort(), ANIMAUX_LISTE.map((x) => x.cle).sort());
  for (const [k, f] of Object.entries(FICHES)) {
    assert.ok(ZONES[f.zone] && f.pays, k);
    if (f.zone === "lg") continue;
    const [kg, v, ans] = FAITS[k];
    for (const t of [enTaille(f.taille), enPoids(kg), enVitesse(v), enVie(ans)]) assert.match(t, /^[1-9][\d,]* |^0,\d+ /, `${k} : ${t}`);
  }
});

test("le téléphone peut lire le message, et la signature est la bonne", async () => {
  const d = crypto.createECDH("prime256v1"), auth = crypto.randomBytes(16), cles = await nouvellesCles();
  d.generateKeys();
  let recu;
  const s = http.createServer((q, r) => { const l = []; q.on("data", (x) => l.push(x)); q.on("end", () => { recu = { corps: Buffer.concat(l), h: q.headers }; r.statusCode = 201; r.end(); }); }).listen(0);
  await new Promise((ok) => s.once("listening", ok));
  const r = await envoyer({ endpoint: `http://localhost:${s.address().port}/x`, cle: d.getPublicKey("base64url"), auth: auth.toString("base64url") }, { soir: 1, paquets: 2 }, cles, "https://exemple.fr/");
  s.close();
  assert.equal(r.status, 201);
  // déchiffrer comme le fait le téléphone (RFC 8291)
  const c = recu.corps, sel = c.subarray(0, 16), pub = c.subarray(21, 86), hk = (s, k, i, n) => Buffer.from(crypto.hkdfSync("sha256", k, s, i, n));
  const ikm = hk(auth, d.computeSecret(pub), Buffer.concat([Buffer.from("WebPush: info\0"), d.getPublicKey(), pub]), 32), de = crypto.createDecipheriv("aes-128-gcm", hk(sel, ikm, "Content-Encoding: aes128gcm\0", 16), hk(sel, ikm, "Content-Encoding: nonce\0", 12));
  de.setAuthTag(c.subarray(-16));
  assert.equal(Buffer.concat([de.update(c.subarray(86, -16)), de.final()]).toString(), '{"soir":1,"paquets":2}\x02');
  const [, h, p, sig, k] = recu.h.authorization.match(/^vapid t=([^.]+)\.([^.]+)\.(\S+), k=(\S+)$/), x = Buffer.from(k, "base64url");
  assert.ok(crypto.verify("sha256", Buffer.from(`${h}.${p}`), { key: crypto.createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: x.subarray(1, 33).toString("base64url"), y: x.subarray(33).toString("base64url") } }), dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url")));
});

test("les textes du soir montrent le bon animal", () => {
  const l = [...fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8").matchAll(/^ {2}\["(.+?)", (\d+), "(.+)"\],?$/gm)];
  assert.ok(l.length > 25);
  for (const [, , i, fait] of l) assert.equal(ANIMAUX_LISTE[i].fait, fait);
});

test("la base : à l'heure choisie, une fois par jour", { skip: !racine && "PGLITE non défini" }, async () => {
  const { PGlite } = await import(racine + "/dist/index.js"), { pgcrypto } = await import(racine + "/dist/contrib/pgcrypto.js"), db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`create schema auth; create schema extensions; create extension pgcrypto with schema extensions; create role anon; create role authenticated; create role service_role; create publication supabase_realtime;
    create table auth.users (id uuid primary key, email text); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$; grant usage on schema auth, public to anon, authenticated;
    create table public.comptes (uid text primary key, user_id uuid); create table public.documents (col text, id text, data jsonb, primary key (col, id));`);
  for (const f of fs.readdirSync(new URL("../supabase/migrations", import.meta.url)).sort()) await db.exec(fs.readFileSync(new URL("../supabase/migrations/" + f, import.meta.url), "utf8"));
  const [ana, sam] = [1, 2].map((n) => `${n}0000000-0000-4000-8000-000000000000`);
  await db.query("insert into auth.users values ($1,'a'),($2,'s')", [ana, sam]);
  const comme = async (uid, sql, a = []) => { await db.exec(`set app.uid='${uid}'; set role authenticated;`); try { return (await db.query(sql, a)).rows; } finally { await db.exec("reset role; set app.uid='';"); } };
  await comme(ana, "select menage_creer_couple('Ana')");
  const url = (n) => `https://fcm.googleapis.com/fcm/send/${n}`, cle = "B".repeat(87), au = "a".repeat(22), regler = (uid, u, h, z = "Europe/Madrid", k = cle) => comme(uid, "select menage_soir_regler($1,$2,$3,$4,$5)", [u, h, z, k, au]), qui = async (t) => (await db.query("select * from menage_soir_qui($1)", [t])).rows;
  await regler(ana, url(1), 20);
  assert.equal((await qui("2026-12-23T18:00:05Z")).length, 0);                  // 19 h à Madrid
  const l = await qui("2026-12-23T19:00:05Z");                                  // 20 h
  assert.deepEqual([l.length, l[0].endpoint, l[0].paquets], [1, url(1), 3]);
  assert.equal((await qui("2026-12-23T19:30:00Z")).length, 0);                  // déjà prévenue ce soir
  assert.equal((await qui("2026-12-24T19:00:00Z")).length, 1);
  assert.equal((await qui("2027-07-01T18:00:00Z")).length, 1);                  // l'été, 20 h reste 20 h
  await regler(ana, url(1), 21); assert.equal((await qui("2026-12-25T19:00:00Z")).length, 0);
  await regler(sam, url(1), 20); assert.equal((await db.query("select user_id from menage_soir")).rows[0].user_id, sam);      // même téléphone, autre compte
  await assert.rejects(regler(ana, url(1), 20, "Europe/Paris", "C".repeat(87)));                                              // l'adresse d'un autre téléphone
  await assert.rejects(regler(ana, "https://exemple.fr/x", 20)); await assert.rejects(regler(ana, url(2), 3));
  await regler(ana, url(1), null); assert.equal((await db.query("select 1 from menage_soir")).rows.length, 1);                 // on n'arrête que le sien
  await regler(sam, url(1), null); assert.equal((await db.query("select 1 from menage_soir")).rows.length, 0);
  for (let i = 0; i < 8; i++) await regler(ana, url(i), 20, "Nulle/Part");
  assert.equal((await db.query("select 1 from menage_soir where zone = 'Europe/Paris'")).rows.length, 5);
  for (const sql of ["select * from menage_soir", "select * from menage_soir_cles", "select * from menage_soir_qui()"]) await assert.rejects(comme(ana, sql), /permission denied/);
});
