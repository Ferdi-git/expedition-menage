// Le message du soir d'Expédition Ménage. GET : la clé publique dont le téléphone a besoin. POST (l'horloge de la base, une fois par heure) : les envois.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { envoyer, nouvellesCles } from "./envoi.js";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = "https://ferdi-git.github.io/expedition-menage/", H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Content-Type": "application/json" };
const rep = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: H });

async function lireCles() {
  const lire = async () => (await sb.from("menage_soir_cles").select("publique, privee, secret").single().throwOnError()).data!;
  let c = await lire();
  if (!c.publique) {            // la toute première fois : deux appels en même temps gardent la même clé
    await sb.from("menage_soir_cles").update(await nouvellesCles()).is("publique", null).throwOnError();
    c = await lire();
  }
  return c;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: H });
  try {
    const cles = await lireCles();
    if (req.method === "GET") return rep({ cle: cles.publique });
    if (req.method !== "POST" || req.headers.get("x-soir") !== cles.secret) return rep({ erreur: "refusé" }, 401);
    const { data } = await sb.rpc("menage_soir_qui").throwOnError();
    const faits = await Promise.all((data ?? []).map(async (t: { endpoint: string; cle: string; auth: string; paquets: number }) => {
      try {
        const r = await envoyer(t, { soir: 1, paquets: t.paquets }, cles, SITE);
        if (r.status === 404 || r.status === 410) await sb.from("menage_soir").delete().eq("endpoint", t.endpoint);      // ce téléphone n'existe plus
        return r.status;
      } catch { return 0; }
    }));
    return rep({ faits });
  } catch (e) {
    console.error(e);
    return rep({ erreur: "impossible" }, 500);
  }
});
