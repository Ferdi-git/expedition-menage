package io.github.ferdigit.expedition;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.Instant;

/** Tout ce qui parle à Supabase. Jamais sur le fil principal. La base vérifie que chacun ne voit que son couple. */
final class Reseau {
  static String SITE = "https://ferdi-git.github.io/expedition-menage/";
  static String BASE = "https://hnjrhlxzijhdilonhplb.supabase.co";
  private static final String CLE = "sb_publishable__xjL5uGsGcXXVWJu9x72_w_0iVpWDnc";     // publique, comme dans config.js

  static class Refus extends IOException {
    final int statut; final String code;
    Refus(int s, String c) { super(s + " " + c); statut = s; code = c; }
    /** Serveur en panne ou trop d'essais : on réessaiera. Le reste est un vrai refus. */
    boolean passager() { return statut >= 500 || statut == 401 || statut == 408 || statut == 429; }
  }

  private static String appel(String methode, String chemin, String jeton, JSONObject corps) throws IOException {
    HttpURLConnection h = (HttpURLConnection) new URL(BASE + chemin).openConnection();
    try {
      h.setConnectTimeout(10000); h.setReadTimeout(15000);
      h.setRequestMethod(methode);
      h.setRequestProperty("apikey", CLE);
      if (jeton != null) h.setRequestProperty("Authorization", "Bearer " + jeton);
      if (corps != null) {
        h.setDoOutput(true);
        h.setRequestProperty("Content-Type", "application/json");
        h.setRequestProperty("Prefer", "return=minimal");
        h.getOutputStream().write(corps.toString().getBytes(StandardCharsets.UTF_8));
      }
      int s = h.getResponseCode();
      if (s < 400) return Donnees.lire(h.getInputStream());
      String code = "";
      try { JSONObject e = new JSONObject(h.getErrorStream() == null ? "{}" : Donnees.lire(h.getErrorStream())); code = e.optString("error_code", e.optString("code")); } catch (JSONException e) { /* réponse d'un relais */ }
      throw new Refus(s, code);
    } finally { h.disconnect(); }
  }

  // ---------- Connexion ----------
  private static void garder(Context c, JSONObject s) throws JSONException {
    Donnees.prefs(c).edit().putString("jeton", s.getString("access_token")).putString("renouveler", s.getString("refresh_token"))
        .putString("moi", s.getJSONObject("user").getString("id")).putLong("fin", System.currentTimeMillis() + s.optLong("expires_in", 3600) * 1000).commit();
  }
  static synchronized void connecter(Context c, String email, String mdp) throws IOException, JSONException {
    garder(c, new JSONObject(appel("POST", "/auth/v1/token?grant_type=password", null, new JSONObject().put("email", email).put("password", mdp))));
  }
  static synchronized void deconnecter(Context c) {
    String j = Donnees.prefs(c).getString("jeton", null);
    Donnees.prefs(c).edit().clear().commit();
    c.deleteFile("copie.json");
    try { if (j != null) appel("POST", "/auth/v1/logout?scope=local", j, new JSONObject()); } catch (IOException e) { /* sans réseau, la session s'éteindra toute seule */ }
  }
  /** Un jeton de renouvellement ne sert qu'une fois : tout passe par ici, un fil à la fois. */
  private static String jeton(Context c) throws IOException, JSONException {
    SharedPreferences p = Donnees.prefs(c);
    String r = p.getString("renouveler", null);
    if (r == null) throw new Refus(400, "deconnecte");
    if (System.currentTimeMillis() > p.getLong("fin", 0) - 60000) {
      try { garder(c, new JSONObject(appel("POST", "/auth/v1/token?grant_type=refresh_token", null, new JSONObject().put("refresh_token", r)))); }
      catch (Refus e) {
        if (!e.passager()) { p.edit().remove("renouveler").remove("jeton").commit(); c.deleteFile("copie.json"); }     // session fermée : les widgets demandent de se reconnecter
        throw e;
      }
    }
    return p.getString("jeton", null);
  }

  // ---------- Envoyer, puis recevoir ----------
  private static void vider(Context c) throws IOException, JSONException {
    for (JSONArray l; (l = Donnees.file(c)).length() > 0; ) {
      JSONObject op = l.getJSONObject(0);
      String id = op.getString("id"), t = "/rest/v1/menage_taches";
      try {
        switch (op.getString("quoi")) {
          case "creer": appel("POST", t, jeton(c), op.getJSONObject("champs")); break;
          case "supprimer": appel("DELETE", t + "?id=eq." + id, jeton(c), null); break;
          default: modifier(t + "?id=eq." + id, jeton(c), new JSONObject().put("merci", Instant.now().toString()));
        }
      } catch (Refus e) {
        if (e.passager() || !Donnees.connecte(c)) throw e;       // déjà reçue (23505) ou vrai refus : on passe à la suite
      }
      Donnees.retirerPremier(c, op.getString("n"));
    }
  }
  private static void modifier(String chemin, String jeton, JSONObject corps) throws IOException { appel("PATCH", chemin, jeton, corps); }

  private static JSONArray lire(Context c, String table, String suite) throws IOException, JSONException {
    JSONArray tout = new JSONArray();
    for (;;) {                  // 1000 lignes : le maximum que le serveur donne d'un coup
      JSONArray l = new JSONArray(appel("GET", "/rest/v1/menage_" + table + "?" + suite + "&limit=1000&offset=" + tout.length(), jeton(c), null));
      for (int i = 0; i < l.length(); i++) tout.put(l.get(i));
      if (l.length() < 1000) return tout;
    }
  }
  static synchronized void synchroniser(Context c) throws IOException, JSONException {
    vider(c);
    jeton(c);
    String moi = Donnees.prefs(c).getString("moi", "");
    JSONArray j = lire(c, "joueurs", "select=user_id,ouverts,bonus,holo,cadeau&user_id=eq." + moi);
    Donnees.ranger(c, new JSONObject().put("moi", moi).put("membres", lire(c, "membres", "select=user_id,rang,prenom,photo&order=rang"))
        .put("taches", lire(c, "taches", "select=id,tache,qui,jour,cree,merci&order=id")).put("cartes", lire(c, "cartes", "select=carte,n,cree&order=carte&qui=eq." + moi))
        .put("joueur", j.length() > 0 ? j.get(0) : JSONObject.NULL));
  }
}
