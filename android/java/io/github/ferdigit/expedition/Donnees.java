package io.github.ferdigit.expedition;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Ce que les widgets affichent : la dernière copie de la base, avec par-dessus ce qui n'est pas encore parti. Mêmes calculs que regles.js et jeu.js. */
final class Donnees {
  static final String[] TACHES = {"🍳 Faire à manger", "🍽️ Faire la vaisselle", "🧹 Passer le balai", "🧺 Faire la lessive", "🗄️ Ranger la vaisselle", "🧽 Nettoyer la cuisine", "🚿 Nettoyer la salle de bain", "🪣 Passer la serpillière", "🛒 Faire les courses"};
  static final Map<String, String> COURTS = new HashMap<>();
  static {
    String[] c = {"Cuisine", "Vaisselle", "Balai", "Lessive", "Rangement", "Nettoyage", "Salle de bain", "Serpillière", "Courses"};
    for (int i = 0; i < c.length; i++) COURTS.put(cle(TACHES[i]), c[i]);
    COURTS.put(cle(TACHES[0]), "À manger");
  }

  static class Tache { String id, tache, qui, jour, cree; boolean merci; }
  static class Quete { String nom; int fait, but; Quete(String n, int f, int b) { nom = n; fait = Math.min(f, b); but = b; } }

  String moi;
  JSONArray membres = new JSONArray();
  final List<Tache> taches = new ArrayList<>();
  JSONArray cartes = new JSONArray();
  JSONObject joueur;

  // ---------- Le rangement, dans l'espace privé de l'app ----------
  private static final Object VERROU = new Object();
  static SharedPreferences prefs(Context c) { return c.getSharedPreferences("expedition", Context.MODE_PRIVATE); }
  static boolean connecte(Context c) { return prefs(c).contains("renouveler"); }

  static String lire(InputStream in) throws IOException {
    try (InputStream i = in) {
      ByteArrayOutputStream o = new ByteArrayOutputStream();
      byte[] b = new byte[16384];
      for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
      return new String(o.toByteArray(), StandardCharsets.UTF_8);
    }
  }
  static void ecrire(File f, byte[] octets) throws IOException {
    File t = new File(f.getPath() + "." + Thread.currentThread().getId());
    try (FileOutputStream o = new FileOutputStream(t)) { o.write(octets); }
    if (!t.renameTo(f)) throw new IOException("fichier");
  }
  static void ranger(Context c, JSONObject copie) throws IOException { ecrire(new File(c.getFilesDir(), "copie.json"), copie.toString().getBytes(StandardCharsets.UTF_8)); }

  static JSONArray file(Context c) {
    try { return new JSONArray(prefs(c).getString("file", "[]")); } catch (JSONException e) { return new JSONArray(); }
  }
  /** Une écriture : affichée tout de suite, envoyée dès qu'il y a du réseau (Reseau.vider). */
  static void ajouter(Context c, JSONObject op) {
    synchronized (VERROU) { prefs(c).edit().putString("file", file(c).put(op).toString()).commit(); }
  }
  static void retirerPremier(Context c, String n) {
    synchronized (VERROU) {
      JSONArray l = file(c);
      if (l.length() > 0 && l.optJSONObject(0).optString("n").equals(n)) { l.remove(0); prefs(c).edit().putString("file", l.toString()).commit(); }
    }
  }
  static String noter(Context c, String tache, String moi, LocalDate jour) {
    String id = UUID.randomUUID().toString();
    try {
      ajouter(c, new JSONObject().put("n", UUID.randomUUID().toString()).put("quoi", "creer").put("id", id)
          .put("champs", new JSONObject().put("id", id).put("tache", tache).put("qui", moi).put("jour", jour.toString())));
      prefs(c).edit().putString("derniere", new JSONObject().put("id", id).put("tache", tache).put("quand", System.currentTimeMillis()).toString()).commit();
    } catch (JSONException e) { throw new IllegalStateException(e); }
    return id;
  }
  static void annuler(Context c) {
    JSONObject d = derniere(c);
    if (d == null) return;
    try { ajouter(c, new JSONObject().put("n", UUID.randomUUID().toString()).put("quoi", "supprimer").put("id", d.optString("id"))); } catch (JSONException e) { throw new IllegalStateException(e); }
    prefs(c).edit().remove("derniere").commit();
  }
  static void remercier(Context c, String id) {
    try { ajouter(c, new JSONObject().put("n", UUID.randomUUID().toString()).put("quoi", "merci").put("id", id)); } catch (JSONException e) { throw new IllegalStateException(e); }
  }
  /** La tâche notée depuis le widget il y a moins de deux minutes : on peut encore l'annuler. */
  static JSONObject derniere(Context c) {
    try {
      JSONObject d = new JSONObject(prefs(c).getString("derniere", "{}"));
      long age = System.currentTimeMillis() - d.optLong("quand");
      return age >= 0 && age < 120000 ? d : null;
    } catch (JSONException e) { return null; }
  }

  /** null tant que rien n'a été reçu. */
  static Donnees charger(Context c) {
    File f = new File(c.getFilesDir(), "copie.json");
    if (!connecte(c) || !f.exists()) return null;
    try { return new Donnees(new JSONObject(lire(new FileInputStream(f))), file(c)); } catch (IOException | JSONException e) { return null; }
  }

  Donnees(JSONObject copie, JSONArray file) throws JSONException {
    moi = copie.getString("moi");
    membres = copie.getJSONArray("membres");
    cartes = copie.getJSONArray("cartes");
    joueur = copie.optJSONObject("joueur");
    JSONArray l = copie.getJSONArray("taches");
    for (int i = 0; i < l.length(); i++) {
      JSONObject o = l.getJSONObject(i);
      Tache t = new Tache();
      t.id = o.getString("id"); t.tache = o.getString("tache"); t.qui = o.getString("qui"); t.jour = o.getString("jour"); t.cree = o.optString("cree"); t.merci = !o.isNull("merci");
      taches.add(t);
    }
    for (int i = 0; i < file.length(); i++) {
      JSONObject op = file.getJSONObject(i);
      String id = op.getString("id");
      Tache la = null;
      for (Tache t : taches) if (t.id.equals(id)) la = t;
      switch (op.getString("quoi")) {
        case "creer":
          if (la != null) break;
          JSONObject ch = op.getJSONObject("champs");
          Tache t = new Tache();
          t.id = id; t.tache = ch.getString("tache"); t.qui = ch.getString("qui"); t.jour = ch.getString("jour"); t.cree = "9999";
          taches.add(t);
          break;
        case "supprimer": taches.remove(la); break;
        default: if (la != null) la.merci = true;
      }
    }
  }

  // ---------- Les calculs ----------
  /** Le jour qui compte pour la base. */
  static LocalDate paris() { return LocalDate.now(ZoneId.of("Europe/Paris")); }
  static LocalDate lundi(LocalDate d) { return d.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)); }
  static String cle(String t) {
    String s = Normalizer.normalize(t, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(java.util.Locale.ROOT).replaceAll("^[^\\p{L}\\p{N}]+", "").replaceAll("\\s+", " ").trim();
    return s.isEmpty() ? t.trim() : s;
  }
  /** « 🧹 Passer le balai » → « 🧹 » ; une tâche tapée sans emoji a une étoile. */
  static String emoji(String t) { String p = t.split(" ")[0]; return p.isEmpty() || Character.isLetterOrDigit(p.codePointAt(0)) ? "✨" : p; }
  static String court(String t) { String c = COURTS.get(cle(t)); return c != null ? c : sansEmoji(t); }
  static String sansEmoji(String t) { String s = t.replaceFirst("^[^\\p{L}\\p{N}]+", "").trim(); return s.isEmpty() ? t : s; }

  int compte(String uid) { int n = 0; for (Tache t : taches) if (t.qui.equals(uid)) n++; return n; }
  /** Tout ce que le ménage rapporte est Holo : tâches, quêtes, badges. */
  int holo() {
    int bonus = joueur == null ? 3 : joueur.optInt("bonus"), ouverts = joueur == null ? 0 : joueur.optInt("ouverts");
    return Math.max(0, compte(moi) + bonus - ouverts) + (joueur == null ? 0 : joueur.optInt("holo"));
  }
  /** Avec les boosters gratuits, qui sont des paquets normaux. */
  int paquets() { return holo() + (joueur == null ? 0 : joueur.optInt("normaux")); }
  /** L'heure du prochain booster gratuit (12 heures après le dernier), ou null s'il est prêt. */
  Instant prochainCadeau(Instant maintenant) {
    if (joueur == null || joueur.isNull("cadeau_le")) return null;
    Instant t = OffsetDateTime.parse(joueur.optString("cadeau_le")).toInstant().plus(Duration.ofHours(12));
    return t.isAfter(maintenant) ? t : null;
  }

  JSONObject membre(String uid) { for (int i = 0; i < membres.length(); i++) if (membres.optJSONObject(i).optString("user_id").equals(uid)) return membres.optJSONObject(i); return null; }
  JSONObject autre() { for (int i = 0; i < membres.length(); i++) if (!membres.optJSONObject(i).optString("user_id").equals(moi)) return membres.optJSONObject(i); return null; }
  static String prenom(JSONObject m) { return m == null ? "" : m.optString("prenom"); }

  List<Tache> semaine(LocalDate jour) {
    String de = lundi(jour).toString(), a = lundi(jour).plusDays(7).toString();
    List<Tache> l = new ArrayList<>();
    for (Tache t : taches) if (t.jour.compareTo(de) >= 0 && t.jour.compareTo(a) < 0) l.add(t);
    return l;
  }
  /** La quête de la semaine la plus avancée parmi celles qui restent, ou null si elles sont toutes finies. */
  Quete quete(LocalDate jour) {
    List<Tache> l = semaine(jour);
    Set<String> jours = new HashSet<>();
    int mercis = 0, a = 0, b = 0;
    for (Tache t : l) { jours.add(t.jour); if (t.merci) mercis++; if (t.qui.equals(moi)) a++; else b++; }
    List<Quete> q = new ArrayList<>();
    q.add(new Quete("5 jours différents", jours.size(), 5));
    q.add(new Quete("10 tâches à vous deux", l.size(), 10));
    if (membres.length() > 1) { q.add(new Quete("3 tâches chacun", Math.min(3, a) + Math.min(3, b), 6)); q.add(new Quete("3 mercis échangés", mercis, 3)); }
    Quete mieux = null;
    for (Quete x : q) if (x.fait < x.but && (mieux == null || x.fait * mieux.but > mieux.fait * x.but)) mieux = x;
    return mieux;
  }
  /** La dernière tâche de l'autre depuis une semaine, d'abord une qui attend son merci. */
  Tache aRemercier(LocalDate jour) {
    String de = jour.minusDays(7).toString();
    Tache m = null;
    for (Tache t : taches) {
      if (t.qui.equals(moi) || t.jour.compareTo(de) < 0) continue;
      if (m == null || (m.merci && !t.merci) || (m.merci == t.merci && (t.jour + t.cree).compareTo(m.jour + m.cree) > 0)) m = t;
    }
    return m;
  }
  /** Les quatre tâches que je note le plus depuis deux mois, complétées par la liste de l'app. */
  List<String> boutons(LocalDate jour) {
    String de = jour.minusDays(60).toString();
    Map<String, Integer> n = new HashMap<>();
    Map<String, String> noms = new HashMap<>();
    List<String> cles = new ArrayList<>();
    for (String t : TACHES) { cles.add(cle(t)); noms.put(cle(t), t); }
    for (Tache t : taches) {
      if (!t.qui.equals(moi) || t.jour.compareTo(de) < 0) continue;
      String k = cle(t.tache);
      if (!noms.containsKey(k)) { noms.put(k, t.tache); cles.add(k); }
      n.merge(k, 1, Integer::sum);
    }
    Collections.sort(cles, (x, y) -> n.getOrDefault(y, 0) - n.getOrDefault(x, 0));     // tri stable : à égalité, l'ordre de l'app
    List<String> l = new ArrayList<>();
    for (String k : cles.subList(0, 4)) l.add(noms.get(k));
    return l;
  }
  /** Les cartes normales et brillantes, celles que compte l'album. */
  int album() { int n = 0; for (int i = 0; i < cartes.length(); i++) if (cartes.optJSONObject(i).optString("carte").matches(".*-[ab]")) n++; return n; }
  List<String> dernieres() {
    List<JSONObject> l = new ArrayList<>();
    for (int i = 0; i < cartes.length(); i++) l.add(cartes.optJSONObject(i));
    Collections.sort(l, (x, y) -> y.optString("cree").compareTo(x.optString("cree")));
    List<String> r = new ArrayList<>();
    for (JSONObject o : l) r.add(o.optString("carte"));
    return r;
  }
}
