package io.github.ferdigit.expedition;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.SweepGradient;
import android.graphics.Typeface;
import android.text.TextPaint;
import org.json.JSONObject;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

/** Le dessin des neuf widgets, en dp. Une image par widget : les lanceurs n'acceptent ni nos lettres, ni ces découpes. */
final class Dessin {
  static final int JAUNE = 0xffffc93c, ENCRE = 0xff231a10, ROUGE = 0xffe8384f, CASE = 0xffe9b01f, BLANC = 0xffffffff, ROND = 22;
  static final int[] MEMBRES = {0xff3f62e0, 0xffc93a62};
  private static final int[] HOLO = {0xffffffff, 0xffbfd4ff, 0xffe8c5ff, 0xffffd0e4, 0xfffff2c4, 0xffc9ffe6, 0xffb8e0ff, 0xffffffff};
  private static final int[] OR = {0xffffe98a, 0xffe89a00, 0xfffff3b8, 0xffd98200, 0xffffe07a}, ARC = {0xffff3d6e, 0xffff9a3d, 0xffffe14d, 0xff3ddc84, 0xff3da5ff, 0xffb44dff};
  private static Typeface moyen, gras;

  private final Context c;
  private final Donnees d;
  private final Catalogue cat;
  private final LocalDate jour;
  private final float w, h, ech;
  private final Bitmap image;
  private final Canvas g;
  /** Ce que lit un lecteur d'écran. */
  String texte = "";

  static Dessin faire(Context c, String quoi, Donnees d, float w, float h, float densite) {
    Dessin x = new Dessin(c, d, w, h, densite, Donnees.paris());
    Path p = new Path();
    p.addRoundRect(0, 0, w, h, ROND, ROND, Path.Direction.CW);
    x.g.clipPath(p);
    if (d == null) x.vide(Donnees.connecte(c) ? "Un instant…" : "Touche pour te connecter");
    else switch (quoi) {
      case "paquets": x.paquets(); break;
      case "cadeau": x.cadeau(); break;
      case "fait": x.fait(); break;
      case "animal": x.animal(); break;
      case "carte": x.carte(); break;
      case "album": x.album(); break;
      case "semaine": x.semaine(); break;
      case "merci": x.merci(); break;
      default: x.quete();
    }
    return x;
  }
  private Dessin(Context c, Donnees d, float w, float h, float densite, LocalDate jour) {
    this.c = c; this.d = d; this.w = w; this.h = h; this.jour = jour; cat = Catalogue.de(c);
    // Une image trop lourde est refusée par Android : au plus 1,2 million de points.
    ech = (float) Math.min(densite, Math.sqrt(1.2e6 / (w * h)));
    image = Bitmap.createBitmap(Math.max(1, Math.round(w * ech)), Math.max(1, Math.round(h * ech)), Bitmap.Config.ARGB_8888);
    g = new Canvas(image);
    g.scale(image.getWidth() / w, image.getHeight() / h);
    if (gras == null) { moyen = Typeface.createFromAsset(c.getAssets(), "fredoka5.ttf"); gras = Typeface.createFromAsset(c.getAssets(), "fredoka7.ttf"); }
  }
  Bitmap image() { return image; }

  // ---------- Les outils ----------
  private static Paint plein(int couleur) { Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setColor(couleur); return p; }
  private void rond(float x, float y, float l, float haut, float r, int couleur) { g.drawRoundRect(x, y, x + l, y + haut, r, r, plein(couleur)); }
  private TextPaint lettres(String t, float taille, boolean fort, int couleur, float max) {
    TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    p.setTypeface(fort ? gras : moyen); p.setColor(couleur); p.setTextSize(taille);
    float l = p.measureText(t);
    if (l > max) p.setTextSize(Math.max(Math.min(taille, 11), taille * max / l));      // d'abord plus petit, puis coupé
    return p;
  }
  private static String couper(String t, TextPaint p, float max) {
    if (p.measureText(t) <= max) return t;
    int n = t.length();
    while (n > 0 && p.measureText(t.substring(0, n).trim() + "…") > max) n = t.offsetByCodePoints(n, -1);
    return n == 0 ? "" : t.substring(0, n).trim() + "…";
  }
  /** Écrit une ligne ; y est le milieu de la ligne. sens : -1 à partir de x, 0 centré, 1 finit à x. Rend la largeur prise. */
  private float ecrire(String t, float x, float y, float taille, boolean fort, int couleur, int sens, float max) {
    TextPaint p = lettres(t, taille, fort, couleur, max);
    String s = couper(t, p, max);
    float l = p.measureText(s);
    g.drawText(s, sens < 0 ? x : sens == 0 ? x - l / 2 : x - l, y + p.getTextSize() * .34f, p);
    return l;
  }
  private Bitmap photo(String carte, float largeur) { return Photos.de(c, cat.carte(carte), Math.round(largeur * ech)); }
  /** Une photo qui remplit sa place. cx, cy : le point de la photo à garder au milieu (0 à 1). */
  private void poser(Bitmap b, RectF r, float rayon, float cx, float cy, int vide) {
    g.save();
    Path p = new Path();
    p.addRoundRect(r, rayon, rayon, Path.Direction.CW);
    g.clipPath(p);
    if (b == null) g.drawRect(r, plein(vide));
    else {
      float k = Math.min(b.getWidth() / r.width(), b.getHeight() / r.height()), l = r.width() * k, t = r.height() * k;
      float x = Math.max(0, Math.min(b.getWidth() - l, cx * b.getWidth() - l / 2)), y = Math.max(0, Math.min(b.getHeight() - t, cy * b.getHeight() - t / 2));
      g.drawBitmap(b, new Rect(Math.round(x), Math.round(y), Math.round(x + l), Math.round(y + t)), r, new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG));
    }
    g.restore();
  }
  private void ombre(float haut, float bas) {
    Paint p = new Paint();
    p.setShader(new LinearGradient(0, haut, 0, bas, 0x00000000, 0xd0000000, Shader.TileMode.CLAMP));
    g.drawRect(0, haut, w, bas, p);
  }
  private Paint holo() { Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setShader(new SweepGradient(w * .4f, h * .35f, HOLO, null)); return p; }
  /** La barre noire du bas, avec le message. */
  private float barre(String t) {
    float haut = Math.max(30, Math.min(42, h * .23f)), m = 9;
    rond(m, h - m - haut, w - 2 * m, haut, haut * .42f, ENCRE);
    ecrire(t, w / 2, h - m - haut / 2, haut * .42f, true, BLANC, 0, w - 2 * m - 14);
    return h - m - haut;
  }
  private void vide(String t) {
    g.drawColor(JAUNE);
    texte = "Expédition Ménage : " + t;
    if (h > 90) ecrire("Expédition", w / 2, h / 2 - 14, 20, true, ENCRE, 0, w - 20);
    ecrire(t, w / 2, h > 90 ? h / 2 + 12 : h / 2, 14, false, ENCRE, 0, w - 16);
  }

  // ---------- 1. Mes paquets ----------
  private void paquets() {
    int n = d.paquets(), holo = d.holo();
    texte = n > 0 ? n + (n > 1 ? " paquets à ouvrir" : " paquet à ouvrir") : "Plus de paquet";
    g.drawColor(JAUNE);
    float bas = h - 9 - Math.max(30, Math.min(42, h * .23f)), l = Math.min(w * .62f, (bas - 8) * .74f);
    g.save();
    g.clipRect(0, 0, w, bas + 14);          // les paquets passent derrière la barre
    if (n > 2) paquet(l, 9, 7, holo > 2, 1);
    if (n > 1) paquet(l, -8, -6, holo > 1, 1);
    paquet(l, n > 1 ? 1 : -4, 0, holo > 0, n > 0 ? 1 : .4f);
    g.restore();
    barre(n > 0 ? n + " à ouvrir" : "Plus de paquet");
  }
  private void paquet(float l, float angle, float dx, boolean holo, float force) {
    float x = w / 2 - l / 2 + dx, haut = l * 1.55f, y = Math.max(13, (h - 45 - haut) / 2), dent = l / 24;
    g.saveLayerAlpha(0, 0, w, h, Math.round(255 * force));
    g.rotate(angle, w / 2, h * .6f);
    Path p = new Path();
    p.moveTo(x, y + dent);
    for (int i = 0; i < 12; i++) { p.lineTo(x + (2 * i + 1) * dent, y); p.lineTo(x + (2 * i + 2) * dent, y + dent); }
    p.lineTo(x + l, y + haut); p.lineTo(x, y + haut); p.close();
    g.drawPath(p, holo ? holo() : plein(ROUGE));
    float t = y + l * .17f;
    if (holo) {
      float r = l * .36f;
      g.drawCircle(x + l / 2, t + r, r + 2.5f, plein(ENCRE));
      poser(photo("ara-a", 2 * r), new RectF(x + l / 2 - r, t, x + l / 2 + r, t + 2 * r), r, .5f, .36f, CASE);
    } else {
      g.save(); g.clipPath(p);
      poser(photo("panda-a", l * .7f), new RectF(x, t, x + l / 2, t + l * .95f), 0, .42f, .42f, CASE);
      poser(photo("roux-a", l * .7f), new RectF(x + l / 2, t, x + l, t + l * .95f), 0, .5f, .4f, CASE);
      g.restore();
    }
    Paint o = new Paint();
    o.setShader(new LinearGradient(x, 0, x + l, 0, new int[]{0x40000000, 0x33ffffff, 0, 0, 0x22ffffff, 0x40000000}, new float[]{0, .09f, .2f, .8f, .92f, 1}, Shader.TileMode.CLAMP));
    g.drawPath(p, o);
    g.restore();
  }

  // ---------- 2. Booster gratuit ----------
  /** Le temps qui reste, arrondi : le widget n'est redessiné que toutes les 30 minutes environ. */
  static String reste(long minutes) { return minutes < 60 ? "Dans moins d'1 h" : "Dans " + (minutes + 30) / 60 + " h"; }
  private void cadeau() {
    Instant suivant = d.prochainCadeau(Instant.now());
    boolean pret = suivant == null;
    String reste = pret ? "" : reste(Duration.between(Instant.now(), suivant).toMinutes());
    texte = pret ? "Booster gratuit prêt" : "Prochain booster gratuit " + reste.toLowerCase(Locale.FRENCH);
    if (pret) g.drawPaint(holo()); else g.drawColor(JAUNE);
    float bas = barre(pret ? "Booster Holo prêt" : reste), r = Math.min(w * .4f, (bas - 20) / 2);
    g.drawCircle(w / 2, bas / 2 + 1, r + 2.5f, plein(ENCRE));
    poser(photo(pret ? "ara-a" : "koala-a", 2 * r), new RectF(w / 2 - r, bas / 2 + 1 - r, w / 2 + r, bas / 2 + 1 + r), r, .5f, pret ? .36f : .3f, CASE);
  }

  // ---------- 3. J'ai fait… ----------
  /** La part de la hauteur prise par le titre (Widgets y met la zone « Annuler »). */
  static final float TITRE = .32f;
  private void fait() {
    g.drawColor(JAUNE);
    JSONObject x = Donnees.derniere(c);
    float t = h * TITRE, m = 12;
    texte = "J'ai fait…";
    if (x != null) {
      String nom = Donnees.court(x.optString("tache"));
      float l = Math.min(96, w * .3f), haut = Math.min(34, t - 10);
      texte = nom + " : noté";
      ecrire(nom + " : noté !", m + 2, t / 2 + 3, 17, true, ENCRE, -1, w - l - 2 * m - 10);
      rond(w - m - l, t / 2 + 3 - haut / 2, l, haut, haut / 2, ENCRE);
      ecrire("Annuler", w - m - l / 2, t / 2 + 3, 15, true, BLANC, 0, l - 14);
    } else {
      float l = ecrire("+1 booster", w - m - 2, t / 2 + 3, 17, true, ENCRE, 1, w * .4f);
      ecrire("J'ai fait…", m + 2, t / 2 + 3, 18, true, ENCRE, -1, w - l - 3 * m);
    }
    List<String> b = d.boutons(jour);
    float e = 7, l = (w - 2 * m - 3 * e) / 4, haut = h - t - m;
    for (int i = 0; i < 4; i++) {
      float cx = m + i * (l + e) + l / 2;
      rond(m + i * (l + e), t, l, haut, 16, BLANC);
      boolean nom = haut > 52;
      ecrire(Donnees.emoji(b.get(i)), cx, t + haut * (nom ? .38f : .5f), Math.min(30, haut * .42f), false, ENCRE, 0, l - 6);
      if (nom) ecrire(Donnees.court(b.get(i)), cx, t + haut * .78f, 13.5f, false, ENCRE, 0, l - 8);
    }
  }

  // ---------- 4. L'animal du jour ----------
  private void animal() {
    Catalogue.Carte k = cat.duJour(jour);
    texte = k.nom + ". " + k.fait;
    poser(photo(k.id, w), new RectF(0, 0, w, h), 0, .5f, .4f, ENCRE);
    ombre(h * .35f, h);
    List<String> l = lignes(k.fait, 14, w - 28, h > 110 ? 2 : 1);
    float y = h - 14 - (l.size() - 1) * 18;
    ecrire(k.nom, 14, y - 24, 21, true, BLANC, -1, w - 28);
    for (int i = 0; i < l.size(); i++) ecrire(l.get(i), 14, y + i * 18 - 1, 14, false, BLANC, -1, w - 28);
    credit(k, 0);
  }
  private void credit(Catalogue.Carte k, float bord) {
    if ("The Met".equals(k.auteur) || h < 100) return;
    Paint o = new Paint();
    o.setShader(new LinearGradient(0, bord, 0, bord + 34, 0x80000000, 0x00000000, Shader.TileMode.CLAMP));
    g.drawRect(0, bord, w, bord + 34, o);
    TextPaint p = lettres(k.auteur, 9.5f, false, 0xe6ffffff, w * .6f);
    p.setShadowLayer(2, 0, 0, 0xc0000000);
    String s = couper("Photo : " + k.auteur.replace("*", "") + (k.auteur.endsWith("*") ? ", CC BY 2.0" : ""), p, w - 28);
    g.drawText(s, w - 14 - p.measureText(s), 17 + bord, p);
  }
  private List<String> lignes(String t, float taille, float max, int combien) {
    TextPaint p = lettres("", taille, false, 0, max);
    List<String> l = new java.util.ArrayList<>();
    String ligne = "";
    for (String mot : t.split(" ")) {
      String essai = ligne.isEmpty() ? mot : ligne + " " + mot;
      if (!ligne.isEmpty() && l.size() < combien - 1 && p.measureText(essai) > max) { l.add(ligne); ligne = mot; } else ligne = essai;
    }
    l.add(ligne);
    return l;
  }

  // ---------- 5. Ma carte préférée ----------
  static String preferee(Context c, Donnees d) {
    List<String> miennes = d.dernieres();
    String choix = Donnees.prefs(c).getString("preferee", null);
    return choix != null && miennes.contains(choix) ? choix : Catalogue.de(c).plusRare(miennes);
  }
  private static Shader cadre(int niveau, float w, float h) {
    int[] t = niveau >= 5 ? ARC : niveau == 4 ? OR : null;
    return t == null ? null : new LinearGradient(0, 0, w, h, t, null, Shader.TileMode.CLAMP);
  }
  private void carte() {
    String id = preferee(c, d);
    if (id == null) { vide("Ouvre un paquet !"); return; }
    Catalogue.Carte k = cat.carte(id);
    texte = "Ma carte : " + k.nom;
    Paint p = plein(new int[]{0, 0xffa9a196, 0xff2f8fff, 0xffa63df0, 0xfff0a400, 0xffff3d6e, 0xff19e0d0}[Math.max(1, Math.min(6, k.niveau))]);
    p.setShader(cadre(k.niveau, w, h));
    g.drawRect(0, 0, w, h, p);
    float b = Math.max(5, Math.min(w, h) * .036f);
    Path in = new Path();
    in.addRoundRect(b, b, w - b, h - b, ROND - b * .8f, ROND - b * .8f, Path.Direction.CW);
    g.save(); g.clipPath(in);
    poser(photo(id, w), new RectF(b, b, w - b, h - b), 0, .5f, .42f, ENCRE);
    ombre(h * .6f, h);
    ecrire(k.nom + ("b".equals(k.v) ? " ✦" : ""), b + 10, h - b - 17, 20, true, BLANC, -1, w - 2 * b - 20);
    credit(k, b);
    g.restore();
  }

  // ---------- 6. Mon album ----------
  private void album() {
    int n = d.album(), total = cat.total();
    float m = 13;
    texte = n + " cartes sur " + total;
    g.drawColor(JAUNE);
    float l = ecrire(String.valueOf(n), m, 27, 32, true, ENCRE, -1, w * .5f);
    ecrire((n > 1 ? "cartes" : "carte") + " sur " + total, m + l + 6, 31, 14, false, ENCRE, -1, w - 2 * m - l - 6);
    rond(m, 48, w - 2 * m, 13, 6.5f, CASE);
    if (n > 0) rond(m, 48, Math.max(13, (w - 2 * m) * Math.min(1, n / (float) total)), 13, 6.5f, ROUGE);
    float t = 71, haut = h - t - m, e = 8;
    if (haut < 40) return;
    int combien = Math.max(1, Math.min(6, Math.round((w - 2 * m + e) / (haut * .75f + e)))), i = 0;
    float lc = (w - 2 * m - (combien - 1) * e) / combien;
    List<String> cartes = d.dernieres();
    cartes.removeIf((x) -> cat.carte(x) == null);
    for (; i < combien; i++) {
      RectF r = new RectF(m + i * (lc + e), t, m + i * (lc + e) + lc, h - m);
      if (i < cartes.size()) poser(photo(cartes.get(i), lc), r, 14, .5f, .4f, CASE);
      else { g.drawRoundRect(r, 14, 14, plein(CASE)); ecrire("?", r.centerX(), r.centerY(), 24, true, 0xff7a5600, 0, lc); }
    }
  }

  // ---------- 7. Notre semaine ----------
  private void semaine() {
    List<Donnees.Tache> l = d.semaine(jour);
    int[] n = new int[2];
    for (Donnees.Tache t : l) { JSONObject x = d.membre(t.qui); if (x != null) n[x.optInt("rang") == 1 ? 1 : 0]++; }
    int total = n[0] + n[1];
    float m = 13, t = Math.max(30, Math.min(48, h * .36f));
    texte = "Cette semaine : " + total + (total > 1 ? " tâches" : " tâche");
    g.drawColor(JAUNE);
    float pris = ecrire(total + (total > 1 ? " tâches" : " tâche"), w - m - 2, t / 2 + 2, 17, true, ENCRE, 1, w * .45f);
    ecrire("Cette semaine", m + 2, t / 2 + 2, 18, true, ENCRE, -1, w - pris - 3 * m);
    float haut = h - t - m, larg = w - 2 * m, e = 5;
    boolean deux = d.membres.length() > 1;
    // Chacun garde assez de place pour son prénom, même à zéro.
    float part = !deux ? 1 : total == 0 ? .5f : Math.max(.3f, Math.min(.7f, n[0] / (float) total)), x = m;
    for (int i = 0; i < (deux ? 2 : 1); i++) {
      float lp = deux ? (larg - e) * (i == 0 ? part : 1 - part) : larg;
      JSONObject qui = d.membres.optJSONObject(i);
      rond(x, t, lp, haut, 16, MEMBRES[i]);
      String prenom = Donnees.prenom(qui);
      texte += ", " + prenom + " " + n[i];
      TextPaint chiffre = lettres(String.valueOf(n[i]), Math.min(28, haut * .55f), true, BLANC, lp);
      float lc = chiffre.measureText(String.valueOf(n[i])), dispo = lp - 24 - lc - 8;
      if (i == 0) { ecrire(String.valueOf(n[i]), x + 12, t + haut / 2, chiffre.getTextSize(), true, BLANC, -1, lp); ecrire(prenom, x + 20 + lc, t + haut / 2 + 1, 16, true, BLANC, -1, dispo); }
      else { ecrire(String.valueOf(n[i]), x + lp - 12, t + haut / 2, chiffre.getTextSize(), true, BLANC, 1, lp); ecrire(prenom, x + lp - 20 - lc, t + haut / 2 + 1, 16, true, BLANC, 1, dispo); }
      x += lp + e;
    }
  }

  // ---------- 8. Dire merci ----------
  /** La part de la largeur prise par le bouton (Widgets y met la zone à toucher). */
  static final float BOUTON = .32f;
  private void merci() {
    JSONObject lui = d.autre();
    Donnees.Tache t = d.aRemercier(jour);
    g.drawColor(JAUNE);
    if (lui == null || t == null) { vide(lui == null ? "Invite ta moitié dans l'app" : "Rien de nouveau de " + Donnees.prenom(lui)); return; }
    String nom = Donnees.prenom(lui);
    float r = Math.min(26, h * .32f), m = 13, cy = h / 2, x = m + 2 * r + 10, l = w * BOUTON - m, bx = w - m - l;
    texte = nom + " : " + Donnees.sansEmoji(t.tache) + (t.merci ? ", merci envoyé" : "");
    Bitmap p = Photos.portrait(lui.isNull("photo") ? null : lui.optString("photo"));
    g.drawCircle(m + r, cy, r, plein(MEMBRES[lui.optInt("rang") == 1 ? 1 : 0]));
    if (p != null) poser(p, new RectF(m, cy - r, m + 2 * r, cy + r), r, .5f, .5f, CASE);
    else ecrire(nom.isEmpty() ? "?" : nom.substring(0, nom.offsetByCodePoints(0, 1)).toUpperCase(java.util.Locale.FRENCH), m + r, cy, r * .95f, true, BLANC, 0, 2 * r);
    ecrire(nom, x, cy - 10, 18, true, ENCRE, -1, bx - x - 8);
    ecrire(Donnees.sansEmoji(t.tache), x, cy + 11, 14, false, ENCRE, -1, bx - x - 8);
    float haut = Math.min(46, h - 20);
    if (t.merci) ecrire("Merci dit ♥", bx + l / 2, cy, 16, true, ENCRE, 0, l);
    else { rond(bx, cy - haut / 2, l, haut, haut / 2.4f, ENCRE); ecrire("Merci ♥", bx + l / 2, cy, 17, true, BLANC, 0, l - 14); }
  }

  // ---------- 9. La quête à deux ----------
  private static final String[] TROUPE = {"renard-b", "koala-a", "golden-a", "pandaroux-a", "lion-a", "manchot-a", "husky-a", "girafe-a", "hibou-a", "tigre-a"};
  private void quete() {
    Donnees.Quete q = d.quete(jour);
    g.drawColor(JAUNE);
    if (q == null) { vide("Quêtes finies, bravo à vous deux !"); return; }
    float m = 13, t = Math.max(32, Math.min(46, h * .36f)), e = 6, haut = h - t - m;
    texte = "Quête : " + q.nom + ", " + q.fait + " sur " + q.but;
    float pris = ecrire(q.fait + " sur " + q.but, w - m - 2, t / 2 + 2, 16, true, ENCRE, 1, w * .3f);
    ecrire(q.nom, m + 2, t / 2 + 2, 17, true, ENCRE, -1, w - pris - 3 * m);
    int rangs = q.but > 6 && haut > 70 ? 2 : 1, col = q.but / rangs;
    float l = (w - 2 * m - (col - 1) * e) / col, hc = (haut - (rangs - 1) * e) / rangs;
    for (int i = 0; i < q.but; i++) {
      float x = m + (i % col) * (l + e), y = t + (i / col) * (hc + e);
      RectF r = new RectF(x, y, x + l, y + hc);
      if (i < q.fait) poser(photo(TROUPE[i], l), r, 12, .5f, .36f, ROUGE); else g.drawRoundRect(r, 12, 12, plein(CASE));
    }
  }
}
