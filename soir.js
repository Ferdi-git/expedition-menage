// Le message du soir : une notification par jour au plus, à l'heure choisie, avec la photo d'un animal. Réglé sur chaque téléphone.
// L'envoi : supabase/functions/menage-soir. Ce qu'elle dit et montre : la fin de sw.js.
import { CLE_SUPABASE, URL_SUPABASE } from "./config.js";
import { garder } from "./cartes.js";
import * as store from "./store.js";
import { bouton, el, toast } from "./outils.js";
const HEURES = [["", "Non"], ["19", "19 h"], ["20", "20 h"], ["21", "21 h"]], possible = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const cle = (moi) => "em-soir-" + moi;
const octets = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const choisie = (moi) => { try { return Notification.permission === "granted" ? localStorage.getItem(cle(moi)) || "" : ""; } catch { return ""; } };

async function regler(moi, h) {
  const sw = await navigator.serviceWorker.ready;
  let abo = await sw.pushManager.getSubscription();
  if (!h) { if (abo) await store.reglerSoir({ p_endpoint: abo.endpoint, p_heure: null }); return garder(cle(moi), ""); }
  if (await Notification.requestPermission() !== "granted") throw Object.assign(new Error(), { code: "refus" });
  if (!abo) {
    const r = await fetch(`${URL_SUPABASE}/functions/v1/menage-soir`, { headers: { apikey: CLE_SUPABASE } }).catch(() => null);
    if (!r?.ok) throw Object.assign(new Error(), { code: "reseau" });
    abo = await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets((await r.json()).cle) });
  }
  const { endpoint, keys } = abo.toJSON();
  await store.reglerSoir({ p_endpoint: endpoint, p_heure: Number(h), p_zone: Intl.DateTimeFormat().resolvedOptions().timeZone, p_cle: keys.p256dh, p_auth: keys.auth });
  garder(cle(moi), h);
}
export function reglage(moi) {
  if (!possible()) return null;
  let actuel = choisie(moi);
  const rang = el("div", { className: "periode quatre", role: "group", ariaLabel: "Message du soir" }), essai = bouton("Voir un exemple", async () => {
    if (await Notification.requestPermission() !== "granted") return toast(REFUS);
    (await navigator.serviceWorker.ready).active.postMessage({ soir: 1, paquets: 2 });
  }, { className: "lien" });
  const dessiner = () => {
    rang.style.setProperty("--pos", HEURES.findIndex(([h]) => h === actuel));
    rang.replaceChildren(...HEURES.map(([h, nom]) => bouton(nom, async () => {
      if (h === actuel) return;
      const avant = actuel; actuel = h; dessiner();
      for (const b of rang.children) b.disabled = true;
      try { await regler(moi, h); toast(h ? `Un petit message chaque soir à ${h} h.` : "Plus de message du soir."); } catch (err) { actuel = avant; toast({ refus: REFUS, reseau: "Il faut du réseau pour ça. Réessaie dans un instant." }[err.code] || "Ça n'a pas marché. Réessaie."); }
      dessiner();
    }, { className: h === actuel ? "on" : "", ariaPressed: String(h === actuel) })));
  };
  dessiner();
  return el("div", { className: "groupe soir" }, "Message du soir", rang, el("small", { className: "sous", textContent: "Un animal te dit bonsoir, une fois par jour au plus." }), essai);
}
const REFUS = "Ton téléphone bloque les notifications. Autorise-les pour cette app dans ses réglages.";
