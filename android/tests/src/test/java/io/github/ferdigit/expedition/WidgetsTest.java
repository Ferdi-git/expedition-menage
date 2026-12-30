package io.github.ferdigit.expedition;

import static org.junit.Assert.*;

import android.content.Context;
import android.graphics.Bitmap;
import android.net.Uri;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.file.Files;
import java.time.LocalDate;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = 34, qualifiers = "fr-w411dp-h891dp-xxhdpi")
@GraphicsMode(GraphicsMode.Mode.NATIVE)
public class WidgetsTest {
  static final String REPO = System.getenv("REPO"), VUES = System.getenv("VUES");
  Context c;

  @Before public void avant() throws Exception {
    c = RuntimeEnvironment.getApplication();
    Reseau.BASE = "http://localhost:8123"; Reseau.SITE = "http://localhost:8123/";
    // Android connaît PATCH, pas le Java d'un ordinateur.
    java.lang.reflect.Field f = java.net.HttpURLConnection.class.getDeclaredField("methods"); f.setAccessible(true);
    String[] m = (String[]) f.get(null); for (int i = 0; i < m.length; i++) if (m[i].equals("TRACE")) m[i] = "PATCH";
  }
  void photos() throws Exception {
    File d = new File(c.getCacheDir(), "photos"); d.mkdirs();
    for (File f : new File(REPO, "animaux").listFiles()) if (f.getName().matches("g\\d+\\.webp|.*-[tedp]\\.webp")) Files.copy(f.toPath(), new File(d, f.getName()).toPath());
  }
  static JSONObject t(String id, String nom, String qui, LocalDate j, boolean merci) throws Exception { return new JSONObject().put("id", id).put("tache", nom).put("qui", qui).put("jour", j.toString()).put("cree", j + "T10:00:00Z").put("merci", merci ? "x" : JSONObject.NULL); }
  static JSONObject demo(LocalDate jour) throws Exception {
    LocalDate l = Donnees.lundi(jour);
    JSONArray t = new JSONArray();
    for (int i = 0; i < 7; i++) t.put(t("a" + i, Donnees.TACHES[i % 4], "a", l.plusDays(i % 3), i < 1));
    for (int i = 0; i < 5; i++) t.put(t("b" + i, Donnees.TACHES[(i + 2) % 5], "b", l.plusDays(i % 3), false));
    JSONArray k = new JSONArray();
    String[] ids = {"tigre-a", "toucan-a", "pandaroux-a", "loup-b"};
    for (int i = 0; i < 175; i++) k.put(new JSONObject().put("carte", i < 4 ? ids[i] : "x" + i + "-a").put("n", 1).put("cree", "2026-12-0" + Math.max(1, 5 - i)));
    return new JSONObject().put("moi", "a").put("membres", new JSONArray().put(new JSONObject().put("user_id", "a").put("rang", 0).put("prenom", "Alex")).put(new JSONObject().put("user_id", "b").put("rang", 1).put("prenom", "Camille")))
        .put("taches", t).put("cartes", k).put("joueur", new JSONObject().put("bonus", 3).put("ouverts", 7).put("holo", 0).put("cadeau_le", "2020-01-01T08:00:00.123+00:00"));
  }
  static void png(Bitmap b, String nom) throws Exception { new File(VUES).mkdirs(); try (FileOutputStream o = new FileOutputStream(new File(VUES, nom + ".png"))) { b.compress(Bitmap.CompressFormat.PNG, 100, o); } }

  @Test public void dessins() throws Exception {
    photos();
    Donnees d = new Donnees(demo(Donnees.paris()), new JSONArray());
    Donnees.prefs(c).edit().putString("preferee", "tigre-a").commit();
    Object[][] tailles = {{"fait", 340, 150}, {"paquets", 165, 170}, {"cadeau", 165, 170}, {"animal", 340, 180}, {"carte", 165, 250}, {"album", 165, 250}, {"semaine", 340, 110}, {"merci", 340, 76}, {"quete", 340, 140}};
    for (Object[] x : tailles) png(Dessin.faire(c, (String) x[0], d, (int) x[1], (int) x[2], 2.5f).image(), "apercu_" + x[0]);
    // Petits, grands, longs : rien ne doit planter.
    for (Object[] x : tailles) for (int[] s : new int[][]{{200, 60}, {210, 100}, {340, 100}, {400, 420}, {200, 420}}) png(Dessin.faire(c, (String) x[0], d, s[0], s[1], 1.5f).image(), "t_" + x[0] + "_" + s[0] + "x" + s[1]);
    // Les autres états.
    JSONObject v = demo(Donnees.paris());
    v.put("taches", new JSONArray()).put("cartes", new JSONArray()).put("joueur", new JSONObject().put("bonus", 0).put("cadeau_le", java.time.Instant.now().toString()));
    Donnees vide = new Donnees(v, new JSONArray());
    for (Object[] x : tailles) png(Dessin.faire(c, (String) x[0], vide, (int) x[1], (int) x[2], 1.5f).image(), "v_" + x[0]);
    for (Object[] x : tailles) png(Dessin.faire(c, (String) x[0], null, (int) x[1], (int) x[2], 1.5f).image(), "n_" + x[0]);
    v = demo(Donnees.paris()); v.getJSONObject("joueur").put("holo", 2);
    for (int i = 7; i < 12; i++) v.getJSONArray("taches").getJSONObject(i).put("merci", "x");
    v.getJSONArray("membres").getJSONObject(1).put("prenom", "Marie-Antoinette de la Tour");
    Donnees h = new Donnees(v, new JSONArray());
    Donnees.prefs(c).edit().putString("preferee", "loup-b").commit();
    Donnees.noter(c, "🚿 Nettoyer la salle de bain", "a", Donnees.paris());
    for (Object[] x : tailles) png(Dessin.faire(c, (String) x[0], h, (int) x[1], (int) x[2], 1.5f).image(), "h_" + x[0]);
  }

  @Test public void animalDuJour() {
    Catalogue k = Catalogue.de(c);
    java.util.Set<String> vus = new java.util.HashSet<>();
    for (int i = 0; i < k.animaux.length(); i++) vus.add(k.duJour(LocalDate.of(2026, 12, 24).plusDays(i)).cle);
    assertEquals(k.animaux.length(), vus.size());
  }
  @Test public void calculs() throws Exception {
    LocalDate j = LocalDate.of(2026, 12, 23);
    Donnees d = new Donnees(demo(j), new JSONArray());
    assertEquals(3, d.paquets()); assertEquals(3, d.holo()); d.joueur.put("normaux", 2); assertEquals(5, d.paquets()); assertEquals(3, d.holo()); d.joueur.put("normaux", 0); assertEquals(12, d.semaine(j).size()); assertEquals(175, d.album());
    java.time.Instant pris = java.time.Instant.parse("2026-12-24T09:40:00Z");
    assertNull(d.prochainCadeau(pris));
    d.joueur.put("cadeau_le", "2026-12-24T09:40:00+00:00");
    assertEquals(pris.plusSeconds(12 * 3600), d.prochainCadeau(pris.plusSeconds(12 * 3600 - 1))); assertNull(d.prochainCadeau(pris.plusSeconds(12 * 3600)));
    assertEquals("Dans 12 h", Dessin.reste(719)); assertEquals("Dans 2 h", Dessin.reste(90)); assertEquals("Dans 1 h", Dessin.reste(60)); assertEquals("Dans moins d'1 h", Dessin.reste(59));
    d.joueur.put("cadeau_le", JSONObject.NULL); assertNull(d.prochainCadeau(pris));
    assertEquals("3 tâches chacun est finie, il reste jours (3/5) et mercis (1/3)", "5 jours différents", d.quete(j).nom);
    assertEquals("faire a manger", Donnees.cle("🍳 Faire à manger")); assertEquals("faire la vaisselle", Donnees.cle("🍽️ Faire la vaisselle"));
    assertEquals("🍽️", Donnees.emoji("🍽️ Faire la vaisselle")); assertEquals("✨", Donnees.emoji("Vitres"));
    assertEquals("Vaisselle", Donnees.court("🍽️ Faire la vaisselle"));
  }

  static View poser(Context c, String cle, Donnees d) {
    for (Widgets.Sorte s : Widgets.SORTES) if (s.cle.equals(cle)) {
      RemoteViews v = Widgets.vue(c, s, d, 340, 150, 2);
      FrameLayout f = new FrameLayout(c);
      View x = v.apply(c, f); f.addView(x);
      f.measure(View.MeasureSpec.makeMeasureSpec(1000, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(400, View.MeasureSpec.EXACTLY)); f.layout(0, 0, 1000, 400);
      return x;
    }
    throw new AssertionError(cle);
  }
  static Uri u(String quoi, String v) { return Uri.fromParts("expedition", quoi, v); }

  @Test public void boutEnBout() throws Exception {
    try { Reseau.connecter(c, "ana@x.fr", "faux"); fail(); } catch (Reseau.Refus e) { assertEquals("invalid_credentials", e.code); }
    assertFalse(Donnees.connecte(c)); assertNull(Donnees.charger(c));
    Reseau.connecter(c, "ana@x.fr", "motdepasse");
    assertTrue(Travail.faire(c));
    Donnees d = Donnees.charger(c);
    int avant = d.paquets(), n = d.taches.size();
    assertEquals("Ana", Donnees.prenom(d.membre(d.moi))); assertEquals("Sam", Donnees.prenom(d.autre()));
    assertEquals(3, d.album());

    // Noter une tâche depuis le widget : visible tout de suite, puis dans la base.
    View x = poser(c, "fait", d);
    for (int id : new int[]{R.id.zone0, R.id.zone1, R.id.zone2, R.id.zone3, R.id.zone4}) { View z = x.findViewById(id); assertTrue(z.hasOnClickListeners()); assertTrue(z.getWidth() > 0 && z.getHeight() > 0); }
    assertEquals(128, x.findViewById(R.id.zone1).getTop() + ((View) x.findViewById(R.id.zone1).getParent()).getTop(), 1);
    String tache = d.boutons(LocalDate.now()).get(0);
    Action.faire(c, u("fait", tache)); Action.faire(c, u("fait", tache));       // deux touchers de suite : une seule tâche
    assertEquals(avant + 1, Donnees.charger(c).paquets()); assertEquals(1, Donnees.file(c).length());
    Reseau.synchroniser(c);
    assertEquals(0, Donnees.file(c).length()); assertEquals(n + 1, Donnees.charger(c).taches.size()); assertEquals(avant + 1, Donnees.charger(c).paquets());

    // Annuler.
    assertNotNull(Donnees.derniere(c));
    Action.faire(c, u("annuler", ""));
    assertEquals(n, Donnees.charger(c).taches.size());
    Reseau.synchroniser(c);
    assertEquals(n, Donnees.charger(c).taches.size()); assertNull(Donnees.derniere(c));

    // Dire merci, avec un jeton à renouveler.
    Donnees.Tache t = Donnees.charger(c).aRemercier(Donnees.paris());
    assertFalse(t.merci);
    assertTrue(poser(c, "merci", Donnees.charger(c)).findViewById(R.id.zone1).hasOnClickListeners());
    Donnees.prefs(c).edit().putLong("fin", 0).commit();
    Action.faire(c, u("merci", t.id));
    Reseau.synchroniser(c);
    for (Donnees.Tache y : Donnees.charger(c).taches) assertEquals(y.id.equals(t.id), y.merci);
    assertNotEquals("la suivante attend son merci", t.id, Donnees.charger(c).aRemercier(Donnees.paris()).id);
    assertTrue(Donnees.prefs(c).getLong("fin", 0) > System.currentTimeMillis());

    // Sans réseau : rien n'est perdu.
    String base = Reseau.BASE; Reseau.BASE = "http://localhost:1";
    Thread.sleep(1600);
    Action.faire(c, u("fait", tache));
    assertFalse(Travail.faire(c));
    assertEquals(1, Donnees.file(c).length()); assertEquals(n + 1, Donnees.charger(c).taches.size());
    Reseau.BASE = base;
    assertTrue(Travail.faire(c));
    assertEquals(0, Donnees.file(c).length()); assertEquals(n + 1, Donnees.charger(c).taches.size());

    // Les photos arrivent du site.
    assertNull(Photos.de(c, Catalogue.de(c).carte("lion-a"), 100));
    assertTrue(Photos.recevoir(c));
    Bitmap b = Photos.de(c, Catalogue.de(c).carte("lion-a"), 100);
    assertEquals(3 / 4f, b.getWidth() / (float) b.getHeight(), .02);

    Reseau.deconnecter(c);
    assertNull(Donnees.charger(c)); assertFalse(Donnees.connecte(c));
  }
  static void ecran(android.app.Activity a, String nom, int haut) throws Exception {
    View v = ((android.view.ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0);
    v.measure(View.MeasureSpec.makeMeasureSpec(1233, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(haut, View.MeasureSpec.EXACTLY)); v.layout(0, 0, 1233, haut);
    Bitmap b = Bitmap.createBitmap(1233, haut, Bitmap.Config.ARGB_8888); v.draw(new android.graphics.Canvas(b)); png(b, nom);
  }
  @Test public void ecrans() throws Exception {
    ecran(org.robolectric.Robolectric.buildActivity(Accueil.class).setup().get(), "e_connexion", 2400);
    Donnees.prefs(c).edit().putString("renouveler", "x").putString("moi", "a").commit();
    Donnees.ranger(c, demo(Donnees.paris()));
    ecran(org.robolectric.Robolectric.buildActivity(Accueil.class).setup().get(), "e_liste", 3600);
    ecran(org.robolectric.Robolectric.buildActivity(Choix.class).setup().get(), "e_choix", 1600);
    Ouvrir o = org.robolectric.Robolectric.buildActivity(Ouvrir.class, new android.content.Intent().setData(Uri.parse("expedition:tache"))).create().get();
    assertEquals(Reseau.SITE + "?aller=tache", org.robolectric.Shadows.shadowOf(o).getNextStartedActivity().getDataString());
  }
}
