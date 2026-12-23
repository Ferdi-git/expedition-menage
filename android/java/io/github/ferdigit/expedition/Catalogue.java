package io.github.ferdigit.expedition;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.IOException;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Les animaux et l'endroit de leurs photos : assets/animaux.json, fait par outils/animaux.mjs à partir du site. */
final class Catalogue {
  static class Carte { String id, cle, v, nom, fait, auteur, fichier; int rang, niveau; float x, y, l, h; }

  private static Catalogue seul;
  final JSONArray animaux;
  private final Map<String, Integer> places = new HashMap<>();
  private final JSONObject versions;

  static synchronized Catalogue de(Context c) {
    try { return seul != null ? seul : (seul = new Catalogue(new JSONObject(Donnees.lire(c.getAssets().open("animaux.json"))))); }
    catch (IOException | JSONException e) { throw new IllegalStateException(e); }
  }
  Catalogue(JSONObject o) throws JSONException {
    animaux = o.getJSONArray("animaux");
    versions = o.getJSONObject("versions");
    for (int i = 0; i < animaux.length(); i++) places.put(animaux.getJSONArray(i).getString(0), i);
  }
  int total() { return animaux.length() * 2; }

  /** « lion-t » → sa photo et son nom ; null pour un animal ajouté au site après cette version de l'app. */
  Carte carte(String id) {
    int tiret = id.lastIndexOf('-');
    Integer i = tiret < 0 ? null : places.get(id.substring(0, tiret));
    if (i == null) return null;
    JSONArray a = animaux.optJSONArray(i);
    Carte c = new Carte();
    c.id = id; c.cle = a.optString(0); c.v = id.substring(tiret + 1); c.nom = a.optString(1); c.rang = c.niveau = a.optInt(2); c.fait = a.optString(3);
    boolean pano = "123".contains(c.v), propre = pano || "ted".contains(c.v);
    if (propre) {
      JSONArray x = versions.optJSONArray(c.cle + "-" + (pano ? "p" : c.v));
      if (x == null) return null;
      c.fichier = c.cle + "-" + (pano ? "p" : c.v) + ".webp";
      c.auteur = x.optString(1);
      c.niveau = "te".contains(c.v) ? 4 : 3;
      if ("e".equals(c.v)) c.nom = x.optString(0);
      c.x = pano ? ("123".indexOf(c.v)) / 3f : 0; c.y = 0; c.l = pano ? 1 / 3f : 1; c.h = 1;
    } else {
      boolean brillante = "b".equals(c.v);
      c.fichier = "g" + i / 3 + ".webp";
      c.auteur = a.optString(brillante ? 5 : 4);
      if ("r".equals(c.v) || "o".equals(c.v)) c.niveau = 5;
      c.x = brillante ? .5f : 0; c.y = (i % 3) / 3f; c.l = .5f; c.h = 1 / 3f;
    }
    return c;
  }
  /** Un animal par jour, le même sur tous les téléphones. 97 n'a pas de diviseur commun avec la longueur de la liste : tous passent avant de revenir. */
  Carte duJour(LocalDate jour) {
    int n = animaux.length(), pas = 97;
    while (pgcd(pas, n) != 1) pas++;
    return carte(animaux.optJSONArray((int) (jour.toEpochDay() * pas % n)).optString(0) + "-a");
  }
  private static int pgcd(int a, int b) { return b == 0 ? a : pgcd(b, a % b); }
  /** Sans choix de ma part, ma carte préférée est la plus rare. */
  String plusRare(List<String> cartes) {
    String mieux = null;
    int n = 0;
    for (String id : cartes) { Carte c = carte(id); if (c != null && c.niveau > n) { n = c.niveau; mieux = id; } }
    return mieux;
  }
}
