// Tout ce qui parle à Supabase est ici.
//
// L'app marche aussi sans réseau :
// - une copie de vos données est gardée sur le téléphone, et s'affiche dès l'ouverture ;
// - chaque écriture s'affiche tout de suite, attend dans une file, et part dès que le réseau est là.
import { URL_SUPABASE, CLE_SUPABASE } from "./config.js";
import { baseDe, listeDe, nomDe } from "./regles.js";

const CLE_SESSION = "em-auth", CLE_MOI = "em-moi", CLE_COPIE = "em-copie", CLE_FILE = "em-file";
// « supabase » vient de supabase.js, chargé par index.html.
const sb = globalThis.supabase.createClient(URL_SUPABASE, CLE_SUPABASE, { auth: { storageKey: CLE_SESSION, detectSessionInUrl: false } });

const lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const garder = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* téléphone plein : l'app marche encore, avec du réseau */ } };
const erreur = (code) => Object.assign(new Error(code), { code });
const essayer = (requete) => Promise.resolve(requete).then((x) => x, () => ({ status: 0, error: {} }));
// Pas de réseau, serveur en panne ou connexion à renouveler : on réessaiera. Le reste est un vrai refus.
const passager = (r) => !r.status || r.status >= 500 || [401, 408, 429].includes(r.status);

let moi = null;                 // { uid, email }
let copie = null;               // ce que dit le serveur : { membres: [], taches: [], cartes: [], joueurs: [], code }. null = pas encore chargé
let file = [];                  // écritures pas encore confirmées, dans l'ordre
let dire = () => {}, refus = () => {};
let vue = null;

export const etat = () => vue;

// ---------- Ce qu'on affiche : la copie du serveur, avec mes écritures en attente par-dessus ----------
function appliquer(etat, op) {
  const liste = etat[op.table], cle = op.table === "membres" ? "user_id" : "id";
  if (op.mode === "supprimer") etat[op.table] = liste.filter((x) => x[cle] !== op.id);
  else if (op.mode === "creer") { if (!liste.some((x) => x.id === op.id)) etat[op.table] = [...liste, { id: op.id, ...op.champs, auteur: moi.uid, cree: op.quand, merci: null, attente: true }]; }
  else etat[op.table] = liste.map((x) => {
    if (x[cle] !== op.id) return x;
    const y = { ...x, ...op.champs };
    if (op.table === "taches" && op.champs.qui && op.champs.qui !== x.qui) y.merci = null;      // comme la base
    return y;
  });
}
function rafraichir() {
  if (copie) {
    vue = { ...copie, moi: moi.uid, email: moi.email, attente: file.length };
    for (const op of file) appliquer(vue, op);
    vue.membres = [...vue.membres].sort((a, b) => a.rang - b.rang);
    // Tout l'écran lit les noms de votre liste ; la base garde ceux du début.
    vue.liste = listeDe(vue.membres, vue.taches);
    const nom = nomDe(vue.liste), nommer = (x) => ({ ...x, tache: nom(x.tache) });
    vue.taches = vue.taches.map(nommer); vue.cachettes = (vue.cachettes || []).map(nommer);
  } else vue = null;
  dire(moi, vue);
}
let prevu = false;
function prevenir() {
  if (prevu) return;
  prevu = true;
  queueMicrotask(() => { prevu = false; rafraichir(); });
}

// ---------- Écrire ----------
const uuid = () => {
  if (crypto.randomUUID) return crypto.randomUUID();
  const o = crypto.getRandomValues(new Uint8Array(16)); o[6] = (o[6] & 15) | 64; o[8] = (o[8] & 63) | 128;
  return [...o].map((x, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + x.toString(16).padStart(2, "0")).join("");
};
function ecrire(op) {
  file.push({ n: uuid(), uid: moi.uid, quand: new Date().toISOString(), ...op });
  garder(CLE_FILE, file);
  rafraichir();
  vider();
}
const enBase = (champs) => (champs.tache ? { ...champs, tache: baseDe(vue.liste, champs.tache) } : champs);
export const creerTache = (champs) => ecrire({ table: "taches", mode: "creer", id: uuid(), champs: enBase(champs) });
export const modifierTache = (id, champs) => ecrire({ table: "taches", mode: "modifier", id, champs: enBase(champs) });
export const supprimerTache = (id) => ecrire({ table: "taches", mode: "supprimer", id });
export const modifierMoi = (champs) => ecrire({ table: "membres", mode: "modifier", id: moi.uid, champs });
export const reglerListe = (liste) => modifierMoi({ liste: { le: Date.now(), taches: liste.map(({ base, nom, enlevee }) => ({ base, nom, ...(enlevee ? { enlevee } : {}) })) } });

function envoyer(op) {
  const t = sb.from("menage_" + op.table);
  if (op.mode === "creer") return t.insert({ id: op.id, ...op.champs }).select();
  if (op.mode === "supprimer") return t.delete().eq("id", op.id).select();
  return t.update(op.champs).eq(op.table === "membres" ? "user_id" : "id", op.id).select();
}
let vidange = false, essais = 0, minuteur;
async function vider() {
  if (vidange) return;
  vidange = true;
  clearTimeout(minuteur);
  let envoye = false;
  try {
    while (moi && copie && file.length) {
      const op = file[0], r = await essayer(envoyer(op));
      if (file[0] !== op) continue;                       // on s'est déconnecté entre-temps
      const deja = op.mode === "creer" && r.error?.code === "23505";    // déjà reçue : la réponse s'était perdue
      if (r.error && !deja && passager(r)) {
        minuteur = setTimeout(vider, Math.min(60000, 2000 * 2 ** essais++));
        return;
      }
      essais = 0;
      file.shift();
      garder(CLE_FILE, file);
      if (r.error && !deja) refus(r.error.code || "inconnu");
      else if (op.mode === "supprimer") oublier(op.table, op.id);
      else if (r.data?.[0]) ranger(op.table, r.data[0]);
      envoye = true;
      prevenir();
    }
  } finally {
    vidange = false;
    if (envoye) synchroniser();
  }
}

// ---------- Recevoir ----------
const CLES = { membres: (x) => x.user_id, taches: (x) => x.id, cartes: (x) => x.qui + x.carte, joueurs: (x) => x.user_id, echanges: (x) => x.id, cachettes: (x) => x.id, souvenirs: (x) => x.id, duels: (x) => x.id };
let changements = 0;            // une lecture commencée avant un changement est périmée : on la refait
function ranger(table, ligne) {
  if (!copie) return;
  changements++;
  const k = CLES[table](ligne);
  copie[table] = [...copie[table].filter((x) => CLES[table](x) !== k), ligne];
  garder(CLE_COPIE, { uid: moi.uid, ...copie });
  prevenir();
}
function oublier(table, id) {
  if (!copie) return;
  changements++;
  copie[table] = copie[table].filter((x) => (x.id ?? x.user_id) !== id);
  garder(CLE_COPIE, { uid: moi.uid, ...copie });
  prevenir();
}
async function toutes(table, colonnes, ordre) {
  const l = [];
  for (;;) {                    // 1000 lignes : le maximum que le serveur donne d'un coup
    const r = await essayer(sb.from("menage_" + table).select(colonnes).order(ordre).range(l.length, l.length + 999));
    if (r.error) return r;
    l.push(...r.data);
    if (r.data.length < 1000) return { data: l };
  }
}
const toutesLesTaches = () => toutes("taches", "id, tache, qui, jour, auteur, cree, merci", "id");
const toutesLesCartes = () => toutes("cartes", "carte, n, qui, cree", "carte");
let enCours = null, encore = false, minuteurSynchro, essaisSynchro = 0;
export function synchroniser() {
  if (enCours) { encore = true; return enCours; }
  clearTimeout(minuteurSynchro);
  return (enCours = (async () => {
    const u = moi, avant = changements;
    encore = false;
    if (!u) return;
    const l = await Promise.all([essayer(sb.from("menage_membres").select("*")), toutesLesTaches(), toutesLesCartes(), essayer(sb.from("menage_joueurs").select("*")), essayer(sb.from("menage_couples").select("code")), ...[["echanges", 20], ["cachettes", 30], ["souvenirs", 200], ["duels", 10]].map(([t, n]) => essayer(sb.from("menage_" + t).select("*").order("cree", { ascending: false }).limit(n)))]);
    if (moi !== u) return;
    if (l.some((r) => r.error)) { minuteurSynchro = setTimeout(synchroniser, Math.min(60000, 3000 * 2 ** essaisSynchro++)); return; }
    essaisSynchro = 0;
    if (changements !== avant) { encore = true; return; }
    copie = { membres: l[0].data, taches: l[1].data, cartes: l[2].data, joueurs: l[3].data, code: l[4].data[0]?.code || null, echanges: l[5].data, cachettes: l[6].data, souvenirs: l[7].data, duels: l[8].data };
    garder(CLE_COPIE, { uid: u.uid, ...copie });
    prevenir();
    vider();
  })().finally(() => { enCours = null; if (encore && moi) synchroniser(); }));
}

// Le serveur nous prévient de chaque changement de l'autre.
let canal = null;
async function brancher() {
  const u = moi;
  // D'abord la preuve de connexion : sans elle, le canal s'ouvre comme pour un inconnu et ne reçoit rien.
  await sb.realtime.setAuth().catch(() => {});
  if (moi !== u || !u) return;
  if (canal) sb.removeChannel(canal);
  canal = sb.channel("menage");
  for (const table of ["membres", "taches", "cartes", "joueurs", "echanges", "cachettes", "souvenirs", "duels"]) canal.on("postgres_changes", { event: "*", schema: "public", table: "menage_" + table }, (p) => {
    if (p.eventType === "DELETE") return table === "taches" && p.old?.id ? oublier(table, p.old.id) : synchroniser();
    if (p.errors?.length || !p.new || !CLES[table](p.new) || !copie) return synchroniser();
    const nouveau = table === "membres" && !copie.membres.some((m) => m.user_id === p.new.user_id);
    ranger(table, p.new);
    if (nouveau) synchroniser();          // l'autre vient d'arriver : le code n'existe plus
  });
  canal.subscribe((e) => { if (e === "SUBSCRIBED") synchroniser(); });
}
const reveil = () => { if (moi && !document.hidden) { synchroniser(); vider(); } };
addEventListener("online", reveil);
document.addEventListener("visibilitychange", reveil);

// ---------- Couple et cartes (il faut du réseau) ----------
const LISIBLES = { P0002: "code-inconnu", P0001: "pas-assez", P0004: "absente" };
async function appeler(nom, args) {
  const r = await essayer(sb.rpc(nom, args));
  if (r.error) throw erreur(passager(r) ? "reseau" : LISIBLES[r.error.code] || r.error.message || "inconnu");
  changements++;
  const suite = (async () => { if (enCours) await enCours; await synchroniser(); })();
  if (nom.endsWith("couple") || nom.endsWith("rejoindre")) await suite;
  return r.data;
}
export const creerCouple = async (prenom) => { await appeler("menage_creer_couple", { p_prenom: prenom }); brancher(); };
export const rejoindre = async (code, prenom) => { await appeler("menage_rejoindre", { p_code: code, p_prenom: prenom }); brancher(); };
// Une tâche notée à l'instant doit être arrivée avant d'ouvrir son paquet.
async function toutEnvoyer() {
  for (let i = 0; i < 40 && file.length; i++) { vider(); await new Promise((ok) => setTimeout(ok, 100)); }
  if (file.length) throw erreur("reseau");
}
// Toutes les cartes du booster ont été vues : l'autre peut l'apprendre. Rend false si la base ne l'a pas reçu.
let vu = null;
export const toutVu = () => (vu = essayer(sb.rpc("menage_vu")).then((r) => !r.error));
export const ouvrirPaquet = async (holo) => { await vu; await toutEnvoyer(); return appeler("menage_ouvrir", { p_holo: holo }); };
export const prendreBonus = async (quoi) => { await toutEnvoyer(); return appeler("menage_bonus", { p_quoi: quoi }); };
export const piocher = async () => { await toutEnvoyer(); return appeler("menage_pioche"); };
export const faireVoeu = (cle) => appeler("menage_voeu", { p_cle: cle });
export const choisirCarte = (carte) => appeler("menage_choisir", { p_carte: carte });

export const proposerEchange = (donne, veut) => appeler("menage_proposer", { p_donne: donne, p_veut: veut });
export const repondreEchange = (id, oui) => appeler("menage_repondre", { p_id: id, p_oui: oui });

export const fusionner = (cartes) => appeler("menage_fusion", { p_cartes: cartes });
export const cacherCarte = (carte, tache, mot) => appeler("menage_cacher", { p_carte: carte, p_tache: baseDe(vue.liste, tache), p_mot: mot });
export const reprendreCarte = (id) => appeler("menage_decacher", { p_id: id });
export const duel = () => appeler("menage_duel");
export const reglerSoir = (x) => appeler("menage_soir_regler", x);
export const miser = (id, cles) => appeler("menage_miser", { p_id: id, p_cles: cles });

// Nos cartes. La photo n'est lue qu'une fois, puis gardée sur le téléphone jusqu'à la déconnexion.
const PHOTOS = "em-souvenirs", boite = () => (globalThis.caches ? caches.open(PHOTOS).catch(() => null) : null), adresse = (id) => `${location.origin}/souvenir/${id}`;
export async function faireSouvenir(nom, photo) {
  const id = await appeler("menage_souvenir", { p_nom: nom, p_photo: photo });
  await (await boite())?.put(adresse(id), new Response(photo)).catch(() => {});
  return id;
}
export async function photoSouvenir(id) {
  const b = await boite(), la = await b?.match(adresse(id));
  if (la) return la.text();
  const r = await essayer(sb.from("menage_photos").select("photo").eq("id", id)), photo = r.data?.[0]?.photo;
  if (!photo) throw erreur("reseau");
  await b?.put(adresse(id), new Response(photo)).catch(() => {});
  return photo;
}
export async function effacerSouvenir(id) { await appeler("menage_effacer_souvenir", { p_id: id }); await (await boite())?.delete(adresse(id)); }

// ---------- Connexion ----------
function definir(u) {
  if (u?.uid === moi?.uid) return;
  if (canal) { sb.removeChannel(canal); canal = null; }
  clearTimeout(minuteur); clearTimeout(minuteurSynchro);
  moi = u; copie = null; file = []; essais = essaisSynchro = 0;
  if (!u) {
    // La copie part avec la déconnexion ; les écritures jamais envoyées restent pour le retour de la même personne.
    garder(CLE_MOI, null); garder(CLE_COPIE, null);
    return rafraichir();
  }
  garder(CLE_MOI, u);
  const c = lire(CLE_COPIE);
  if (c?.uid === u.uid) { const { uid: _, ...reste } = c; copie = { cartes: [], joueurs: [], echanges: [], cachettes: [], souvenirs: [], duels: [], ...reste }; }
  file = (lire(CLE_FILE) || []).filter((o) => o.uid === u.uid);
  rafraichir();
  brancher();
  vider();
  synchroniser();
}
export function demarrer({ surEtat, surRefus }) {
  dire = surEtat; refus = surRefus;
  // Déjà connecté la dernière fois : on ouvre tout de suite, même sans réseau.
  const connu = lire(CLE_MOI), session = !!localStorage.getItem(CLE_SESSION);
  if (connu?.uid && session) definir(connu);
  sb.auth.onAuthStateChange((quoi, s) => {
    const u = s?.user ? { uid: s.user.id, email: s.user.email } : null;
    // Hors de cet appel : la bibliothèque interdit de s'en servir pendant qu'elle nous prévient.
    if (u) setTimeout(() => definir(u));
    // Session encore rangée sur le téléphone : c'est juste le réseau qui manque.
    else if (quoi === "SIGNED_OUT" || !localStorage.getItem(CLE_SESSION)) setTimeout(() => (moi ? definir(null) : rafraichir()));
  });
}
export async function connecter(email, mdp) {
  email = email.trim();
  const essai = () => sb.auth.signInWithPassword({ email, password: mdp });
  let { error } = await essai();
  if (error?.code === "invalid_credentials" && await ancienMotDePasse(email, mdp)) ({ error } = await essai());
  if (error) throw erreur(error.status ? error.code || "inconnu" : "reseau");
}
// Quelqu'un qui n'a pas retapé son mot de passe depuis le passage de Nous Deux à Supabase : Nous Deux vérifie l'ancien et le reprend.
// À retirer avec la fonction « demenagement » de Nous Deux.
async function ancienMotDePasse(email, mdp) {
  try {
    const r = await fetch(`${URL_SUPABASE}/functions/v1/demenagement`, { method: "POST", headers: { "Content-Type": "application/json", apikey: CLE_SUPABASE }, body: JSON.stringify({ email, mdp }) });
    return r.ok;
  } catch { return false; }
}
// Rend true si on est connecté tout de suite, false s'il faut d'abord toucher le lien reçu par e-mail.
export async function inscrire(email, mdp) {
  const { data, error } = await sb.auth.signUp({ email: email.trim(), password: mdp, options: { emailRedirectTo: location.href.split(/[?#]/)[0] } });
  if (error) throw erreur(error.status ? error.code || "inconnu" : "reseau");
  if (data.user && !data.user.identities?.length) throw erreur("user_already_exists");
  return !!data.session;
}
export async function deconnecter() {
  await sb.auth.signOut({ scope: "local" }).catch(() => {});
  localStorage.removeItem(CLE_SESSION);
  globalThis.caches?.delete(PHOTOS).catch(() => {});
  definir(null);
}
