package io.github.ferdigit.expedition;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.RemoteViews;
import java.util.List;

/** Les neuf widgets : leur dessin, et ce que fait chaque toucher. */
public abstract class Widgets extends AppWidgetProvider {
  public static class Paquets extends Widgets {}
  public static class Cadeau extends Widgets {}
  public static class Fait extends Widgets {}
  public static class Animal extends Widgets {}
  public static class Carte extends Widgets {}
  public static class Album extends Widgets {}
  public static class Semaine extends Widgets {}
  public static class Merci extends Widgets {}
  public static class Quete extends Widgets {}

  static class Sorte {
    final Class<? extends Widgets> classe; final String cle, nom, aller; final int apercu;
    Sorte(Class<? extends Widgets> c, String cle, String nom, String aller, int apercu) { classe = c; this.cle = cle; this.nom = nom; this.aller = aller; this.apercu = apercu; }
  }
  static final Sorte[] SORTES = {
      new Sorte(Fait.class, "fait", "J'ai fait…", "tache", R.drawable.apercu_fait), new Sorte(Paquets.class, "paquets", "Mes paquets", "paquets", R.drawable.apercu_paquets),
      new Sorte(Cadeau.class, "cadeau", "Booster gratuit", "bonus", R.drawable.apercu_cadeau), new Sorte(Animal.class, "animal", "L'animal du jour", "album", R.drawable.apercu_animal),
      new Sorte(Carte.class, "carte", "Ma carte préférée", "album", R.drawable.apercu_carte), new Sorte(Album.class, "album", "Mon album", "album", R.drawable.apercu_album),
      new Sorte(Semaine.class, "semaine", "Notre semaine", "menage", R.drawable.apercu_semaine), new Sorte(Merci.class, "merci", "Dire merci", "menage", R.drawable.apercu_merci),
      new Sorte(Quete.class, "quete", "La quête à deux", "bonus", R.drawable.apercu_quete)};

  @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
    Context app = c.getApplicationContext();
    PendingResult fin = goAsync();
    new Thread(() -> { try { dessiner(app, m, sorte(getClass()), ids); Travail.demander(app, 0); } finally { if (fin != null) fin.finish(); } }).start();
  }
  @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { onUpdate(c, m, new int[]{id}); }

  private static Sorte sorte(Class<?> k) { for (Sorte s : SORTES) if (s.classe == k) return s; throw new IllegalArgumentException(); }

  /** Redessine tous les widgets posés. */
  static void tous(Context c) {
    AppWidgetManager m = AppWidgetManager.getInstance(c);
    for (Sorte s : SORTES) { int[] ids = m.getAppWidgetIds(new ComponentName(c, s.classe)); if (ids.length > 0) dessiner(c, m, s, ids); }
  }
  private static synchronized void dessiner(Context c, AppWidgetManager m, Sorte s, int[] ids) {
    Donnees d = Donnees.charger(c);
    float densite = c.getResources().getDisplayMetrics().density;
    for (int id : ids) {
      Bundle o = m.getAppWidgetOptions(id);
      // Téléphone droit : la largeur est la plus petite, la hauteur la plus grande.
      int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
      if (w <= 0 || h <= 0) { android.appwidget.AppWidgetProviderInfo i = m.getAppWidgetInfo(id); if (i == null) continue; w = Math.round(i.minWidth / densite); h = Math.round(i.minHeight / densite); }
      m.updateAppWidget(id, vue(c, s, d, w, h, densite));
    }
  }
  static RemoteViews vue(Context c, Sorte s, Donnees d, float w, float h, float densite) {
    Dessin x = Dessin.faire(c, s.cle, d, w, h, densite);
    boolean fait = d != null && s.cle.equals("fait");
    Donnees.Tache t = d != null && s.cle.equals("merci") ? d.aRemercier(Donnees.paris()) : null;
    RemoteViews v = new RemoteViews(c.getPackageName(), fait ? R.layout.quatre : t != null && !t.merci ? R.layout.cote : R.layout.simple);
    v.setImageViewBitmap(R.id.image, x.image());
    v.setContentDescription(R.id.image, x.texte);
    v.setOnClickPendingIntent(R.id.image, d == null ? PendingIntent.getActivity(c, 0, new Intent(c, Accueil.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT) : ouvrir(c, s.aller));
    if (fait) {
      List<String> b = d.boutons(Donnees.paris());
      int[] zones = {R.id.zone1, R.id.zone2, R.id.zone3, R.id.zone4};
      for (int i = 0; i < 4; i++) {
        v.setOnClickPendingIntent(zones[i], Action.vers(c, Action.FAIT, b.get(i)));
        v.setContentDescription(zones[i], "J'ai fait : " + Donnees.sansEmoji(b.get(i)));
      }
      boolean annulable = Donnees.derniere(c) != null;
      v.setOnClickPendingIntent(R.id.zone0, annulable ? Action.vers(c, Action.ANNULER, "") : ouvrir(c, s.aller));
      v.setContentDescription(R.id.zone0, annulable ? "Annuler" : "Ouvrir l'app");
    } else if (t != null && !t.merci) {
      v.setOnClickPendingIntent(R.id.zone1, Action.vers(c, Action.MERCI, t.id));
      v.setContentDescription(R.id.zone1, "Dire merci");
    }
    return v;
  }
  private static PendingIntent ouvrir(Context c, String aller) {
    return PendingIntent.getActivity(c, 0, new Intent(c, Ouvrir.class).setData(Uri.parse("expedition:" + aller)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }
}
