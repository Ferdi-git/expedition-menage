// Envoyer une notification (Web Push) : contenu chiffré pour ce téléphone (RFC 8291) et signé avec nos clés (RFC 8292).
const T = new TextEncoder(), S = crypto.subtle;
export const b64 = (o) => btoa(String.fromCharCode(...new Uint8Array(o))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const octets = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const colle = (...l) => { const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { r.set(x, i); i += x.length; } return r; };
const EC = (name) => ({ name, namedCurve: "P-256" });
async function hkdf(sel, cle, info, n) { return new Uint8Array(await S.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sel, info }, await S.importKey("raw", cle, "HKDF", false, ["deriveBits"]), n * 8)); }

export async function nouvellesCles() {
  const k = await S.generateKey(EC("ECDSA"), true, ["sign", "verify"]);
  return { publique: b64(await S.exportKey("raw", k.publicKey)), privee: await S.exportKey("jwk", k.privateKey) };
}
export async function chiffrer(texte, cle, auth) {
  const lui = octets(cle), moi = await S.generateKey(EC("ECDH"), true, ["deriveBits"]), pub = new Uint8Array(await S.exportKey("raw", moi.publicKey));
  const commun = new Uint8Array(await S.deriveBits({ name: "ECDH", public: await S.importKey("raw", lui, EC("ECDH"), false, []) }, moi.privateKey, 256));
  const ikm = await hkdf(octets(auth), commun, colle(T.encode("WebPush: info\0"), lui, pub), 32), sel = crypto.getRandomValues(new Uint8Array(16));
  const k = await S.importKey("raw", await hkdf(sel, ikm, T.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]), iv = await hkdf(sel, ikm, T.encode("Content-Encoding: nonce\0"), 12);
  return colle(sel, [0, 0, 16, 0], [pub.length], pub, new Uint8Array(await S.encrypt({ name: "AES-GCM", iv }, k, colle(T.encode(texte), [2]))));
}
export async function signature(endpoint, { publique, privee }, contact) {
  const p = (o) => b64(T.encode(JSON.stringify(o))), corps = `${p({ typ: "JWT", alg: "ES256" })}.${p({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contact })}`;
  const k = await S.importKey("jwk", privee, EC("ECDSA"), false, ["sign"]);
  return `vapid t=${corps}.${b64(await S.sign({ name: "ECDSA", hash: "SHA-256" }, k, T.encode(corps)))}, k=${publique}`;
}
export async function envoyer({ endpoint, cle, auth }, message, cles, contact) {
  return fetch(endpoint, { method: "POST", headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "10800", Urgency: "normal", Topic: "soir", Authorization: await signature(endpoint, cles, contact) }, body: await chiffrer(JSON.stringify(message), cle, auth), signal: AbortSignal.timeout(8000) });
}
