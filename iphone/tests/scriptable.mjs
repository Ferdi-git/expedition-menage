// Faux Scriptable : assez pour lancer iphone/expedition.js et voir ses widgets dans Chromium.
// À copier à côté de serveur.mjs (fichiers du projet) et de android/tests/faux/lance.mjs.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
import assert from "node:assert/strict"; import "./lance.mjs"; import { admin, comme, fermer } from "./serveur.mjs";
const U = "http://localhost:8123/", D = "/tmp/ios"; fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D);
const src = fs.readFileSync(new URL("../expedition.js", import.meta.url), "utf8").replace(/const SITE = "[^"]+", BASE = "[^"]+"/, `const SITE = "${U}", BASE = "${U.slice(0, -1)}"`);
const b = await chromium.launch(), outil = await b.newPage();
const css = (c) => c.css, ombre = { n: 0 };
class Color { constructor(h, a = 1) { this.css = h + Math.round(a * 255).toString(16).padStart(2, "0"); } }
class Size { constructor(w, h) { this.width = w; this.height = h; } } class Point { constructor(x, y) { this.x = x; this.y = y; } } class Rect { constructor(x, y, w, h) { Object.assign(this, { x, y, width: w, height: h }); } }
const Font = new Proxy({}, { get: (_, nom) => (n) => ({ css: `${/heavy/.test(nom) ? 800 : /medium/.test(nom) ? 500 : 400} ${n}px Fredoka,'Noto Color Emoji'` }) });
class Img { constructor(ops, w, h) { this.ops = ops; this.size = { width: w, height: h }; } }
class DrawContext { constructor() { this.o = []; this.opaque = true; }
  setFillColor(c) { this.o.push(["c", c.css]); } fillRect(r) { this.o.push(["r", r]); } drawImageInRect(i, r) { assert.ok(i instanceof Img); this.o.push(["i", i.src || null, r, i]); }
  addPath(p) { this.o.push(["p", p.l]); } fillPath() { this.o.push(["f"]); } getImage() { const i = new Img(null, this.size.width, this.size.height); i.ctx = { o: this.o, w: this.size.width, h: this.size.height, opaque: this.opaque }; return i; } }
class Path { constructor() { this.l = []; } move(p) { this.l.push(["M", p.x, p.y]); } addLine(p) { this.l.push(["L", p.x, p.y]); } closeSubpath() { this.l.push(["Z"]); } }
async function url(i) { if (!i) return ""; if (i.src) return i.src; const o = []; for (const x of i.ctx.o) o.push(x[0] === "i" ? ["i", await url(x[3]), x[2]] : x);
  return (i.src = await outil.evaluate(async ({ o, w, h, opaque }) => { const c = document.createElement("canvas"), k = 2; c.width = w * k; c.height = h * k; const g = c.getContext("2d"); g.scale(k, k); if (opaque) { g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); } let p; for (const x of o) { if (x[0] === "c") g.fillStyle = x[1]; if (x[0] === "r") g.fillRect(x[1].x, x[1].y, x[1].width, x[1].height); if (x[0] === "p") p = new Path2D(x[1].map((y) => y.join(" ")).join(" ")); if (x[0] === "f") g.fill(p); if (x[0] === "i") { const m = new Image(); m.src = x[1]; await m.decode(); g.drawImage(m, x[2].x, x[2].y, x[2].width, x[2].height); } } return c.toDataURL("image/jpeg".replace("jpeg", opaque ? "jpeg" : "png"), 0.9); }, { ...i.ctx, o })); }
class Stack { constructor(racine) { this.e = []; this.pad = [0, 0, 0, 0]; this.v = !!racine; }
  addStack() { const s = new Stack(); this.e.push(s); return s; } addText(t) { assert.equal(typeof t, "string"); const x = { t }; this.e.push(x); return x; } addDate(d) { assert.ok(d instanceof Date); const r = Math.round((d - Date.now()) / 1000), x = { minuteur: +d, t: [r / 3600, (r / 60) % 60, r % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":"), applyTimerStyle() {}, centerAlignText() {} }; this.e.push(x); return x; } addSpacer(n) { this.e.push({ sp: n }); }
  addImage(i) { assert.ok(i instanceof Img); const x = { im: i, applyFillingContentMode() { this.fill = 1; } }; this.e.push(x); return x; } setPadding(...p) { this.pad = p; } layoutVertically() { this.v = true; } centerAlignContent() { this.ca = 1; } setAction(t, o) { assert.ok(o.id && t); this.action = o.id; ACTIONS.push(o.id); } }
let ACTIONS = [], pose = null, alertes = [], reponses = [], coupe = false; const cles = new Map();
class ListWidget extends Stack { constructor() { super(true); } async presentMedium() { pose = this; } }
class LinearGradient {} 
class Alert { constructor() { this.b = []; this.c = []; } addAction(x) { this.b.push(x); } addCancelAction() {} addTextField() { return {}; } addSecureTextField() { return {}; } async presentAlert() { alertes.push(this.message); const r = reponses.shift(); if (!r) return -1; this.v = r; return 0; } async presentSheet() { alertes.push(this.message); return -1; } textFieldValue(i) { return this.v[i]; } }
class Request { constructor(u) { this.url = u; this.method = "GET"; }
  async f() { if (coupe) throw new Error("hors ligne"); const r = await fetch(this.url, { method: this.method, headers: this.headers, body: this.body }); this.response = { statusCode: r.status }; return r; }
  async loadString() { return (await this.f()).text(); } async loadImage() { const r = await this.f(), i = new Img(null, 0, 0); i.src = `data:image/webp;base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`; return i; } }
const FM = { documentsDirectory: () => D, joinPath: path.join, fileExists: fs.existsSync, createDirectory: (p) => fs.mkdirSync(p, { recursive: true }), readString: (p) => fs.readFileSync(p, "utf8"), writeString: (p, t) => fs.writeFileSync(p, t), modificationDate: (p) => fs.statSync(p).mtime, remove: fs.unlinkSync, photos: new Map(), write(p, d) { this.photos.set(p, d); fs.writeFileSync(p, "x"); }, readImage(p) { return this.photos.get(p); } };
async function lancer({ widget, p, famille = "medium", action } = {}) {
  ACTIONS = []; pose = null; const config = { runsInWidget: !!widget, widgetFamily: famille };
  const env = { Color, Size, Point, Rect, Font, DrawContext, Path, ListWidget, LinearGradient, Alert, Request, FileManager: { local: () => FM }, Keychain: { contains: (k) => cles.has(k), get: (k) => cles.get(k), set: (k, v) => cles.set(k, v), remove: (k) => cles.delete(k) }, UUID: { string: () => crypto.randomUUID().toUpperCase() }, Data: { fromJPEG: (i) => i, fromBase64String: (x) => x }, Image: { fromData: (x) => { const i = new Img(null, 1, 1); i.src = "data:image/jpeg;base64," + x; return i; } }, URLScheme: { forRunningScript: () => "scriptable:///run" }, Script: { setWidget: (w) => (pose = w), complete() {} }, config, Device: { screenSize: () => ({ width: Number(process.env.L || 430) }) }, args: { widgetParameter: p ?? null, widgetAction: action ? { id: action } : null } };
  await new (Object.getPrototypeOf(async function () {}).constructor)(...Object.keys(env), src)(...Object.values(env));
  return pose;
}
const grad = (g) => `linear-gradient(135deg,${g.colors.map((c, i) => `${c.css} ${g.locations[i] * 100}%`)})`;
async function html(x, v) {
  if (x.t !== undefined) return `<span style="font:${x.font.css};color:${x.textColor.css};display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${x.lineLimit};overflow:hidden;line-height:1.2;min-width:0">${x.t}</span>`;
  if ("sp" in x) return x.sp === null ? `<i style="flex:1"></i>` : `<i style="flex:none;width:${v ? 0 : x.sp}px;height:${v ? x.sp : 0}px"></i>`;
  if (x.im) return `<img src="${await url(x.im)}" style="flex:none;width:${x.imageSize.width}px;height:${x.imageSize.height}px;border-radius:${x.cornerRadius || 0}px;opacity:${x.imageOpacity ?? 1};object-fit:cover;box-sizing:border-box;${x.borderWidth ? `border:${x.borderWidth}px solid ${x.borderColor.css}` : ""}">`;
  let c = ""; for (const y of x.e) c += await html(y, x.v);
  const ex = x.e.some((y) => y.sp === null);
  return `<div data-x style="display:flex;box-sizing:border-box;flex-direction:${x.v ? "column" : "row"};${x.v ? "" : `align-items:${x.ca ? "center" : "flex-start"};`}gap:${x.spacing || 0}px;padding:${x.pad.map((n) => n + "px").join(" ")};${x.size?.width ? `width:${x.size.width}px;flex:none;` : ex || x.v ? "flex:1;min-width:0;" : "flex:none;"}${x.size?.height ? `height:${x.size.height}px;` : ""}${x.v || !ex ? "" : "align-self:stretch;"}border-radius:${x.cornerRadius || 0}px;overflow:hidden;background:${x.backgroundGradient ? grad(x.backgroundGradient) : x.backgroundColor ? x.backgroundColor.css : "none"}">${c}</div>`;
}
let page = ""; 
async function voir(nom, o) { const w = await lancer({ widget: true, ...o }), petit = o.famille === "small", L = Number(process.env.L || 430), W = L < 400 ? (petit ? 148 : 321) : petit ? 170 : 364, H = L < 400 ? 148 : 170; let c = ""; for (const y of w.e) c += (await html(y, true)).replace(/^(<div data-x style="[^"]*?)flex:1;/, "$1"); 
  page += `<figure><div class=w style="width:${W}px;height:${H}px;padding:${[w.pad[0], w.pad[3], w.pad[2], w.pad[1]].map((n) => n + "px").join(" ")};background:${w.backgroundImage ? `url(${await url(w.backgroundImage)}) 0/100% 100%` : w.backgroundGradient ? grad(w.backgroundGradient) : w.backgroundColor.css}">${c}</div><figcaption>${nom}</figcaption></figure>`; return w; }
const texte = (w) => JSON.stringify(w.e, (k, v) => (k === "im" ? 0 : v));

const a = "10000000-0000-4000-8000-000000000001", n = async () => Number((await admin("select count(*) n from menage_taches"))[0].n);
await voir("sans compte", { p: "fait" }); assert.match(texte(pose), /connecter/);
reponses = [["ana@x.fr", "faux"], ["ana@x.fr", "motdepasse"]]; await lancer(); assert.match(alertes[1], /incorrect/); assert.match(alertes.at(-1), /Parameter/);
for (const f of ["medium", "small"]) for (const p of ["fait", "paquets", "cadeau", "animal", "carte", "album", "semaine", "merci", "quete"]) { await voir(`${p} ${f}`, { p, famille: f }); if (p !== "x") assert.doesNotMatch(texte(pose), /Pas de réseau/, p); }
await comme(a, "select menage_bonus('jour')"); await voir("cadeau pris", { p: "cadeau", famille: "small" }); assert.match(texte(pose), /"minuteur":\d{13}/);
await admin("update menage_joueurs set cadeau_le = now() - interval '12 hours' where user_id=$1", [a]); await voir("cadeau revenu", { p: "cadeau", famille: "small" }); assert.match(texte(pose), /Booster prêt/);
await voir("carte renard", { p: "Carte Renard", famille: "small" }); assert.match(texte(pose), /Renard roux/);
const t0 = await n(); await lancer({ widget: true, p: "fait" }); const act = ACTIONS[1]; assert.equal(ACTIONS.length, 4);
await voir("après un toucher", { p: "fait", action: act }); assert.equal(await n(), t0 + 1); assert.ok(ACTIONS.includes("annuler")); assert.match(texte(pose), /noté/);
await lancer({ widget: true, p: "fait", action: act }); console.log("second toucher immédiat, tâches :", await n() - t0);
await lancer({ widget: true, p: "fait", action: "annuler" }); const t1 = await n(); assert.equal(t1, t0, "annulé");
await lancer({ widget: true, p: "merci" }); const m = ACTIONS[0]; await lancer({ widget: true, p: "merci", action: m }); assert.ok((await admin("select merci from menage_taches where id=$1", [m.slice(6)]))[0].merci);
coupe = true; await new Promise((k) => setTimeout(k, 1600)); await voir("hors ligne", { p: "fait", action: act }); assert.match(texte(pose), /noté/); assert.equal(await n(), t0); coupe = false; await lancer({ widget: true, p: "semaine" }); assert.equal(await n(), t0 + 1);
{ const s = JSON.parse(cles.get("expedition-menage")); s.fin = 0; cles.set("expedition-menage", JSON.stringify(s)); await lancer({ widget: true, p: "paquets" }); assert.ok(JSON.parse(cles.get("expedition-menage")).fin > Date.now()); }
const pg = await b.newPage({ viewport: { width: 1180, height: 800 } }); await pg.goto(U + "polices/"); await pg.setContent(`<base href="${U}"><style>@font-face{font-family:Fredoka;src:url(${U}polices/fredoka7.woff2);font-weight:800}@font-face{font-family:Fredoka;src:url(${U}polices/fredoka5.woff2);font-weight:500}body{background:#35566b;color:#fff;font:13px sans-serif;display:flex;flex-wrap:wrap;gap:14px;margin:14px}figure{margin:0}.w{display:flex;flex-direction:column;box-sizing:border-box;border-radius:24px;overflow:hidden}span{white-space:pre-wrap}</style>${page}`); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(400); await pg.screenshot({ path: `/tmp/ios${process.env.L || ""}.png`, fullPage: true });
console.log("déborde :", await pg.evaluate(() => [...document.querySelectorAll(".w")].filter((w) => w.scrollHeight > w.clientHeight + 1 || w.scrollWidth > w.clientWidth + 1).map((w) => w.nextSibling.textContent))); console.log("tout est bon"); await b.close(); fermer(); process.exit(0);
