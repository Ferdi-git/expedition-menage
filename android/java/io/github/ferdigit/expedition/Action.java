package io.github.ferdigit.expedition;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;

/** Un toucher sur un widget : la tâche ou le merci s'affiche tout de suite, et part dès qu'il y a du réseau. */
public class Action extends BroadcastReceiver {
  static final String FAIT = "fait", MERCI = "merci", ANNULER = "annuler";
  private static String derniere = "";
  private static long quand;

  static PendingIntent vers(Context c, String quoi, String valeur) {
    return PendingIntent.getBroadcast(c, 0, new Intent(c, Action.class).setData(Uri.fromParts("expedition", quoi, valeur)), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }
  @Override public void onReceive(Context ctx, Intent i) {
    Context c = ctx.getApplicationContext();
    PendingResult fin = goAsync();
    new Thread(() -> { try { faire(c, i.getData()); } finally { if (fin != null) fin.finish(); } }).start();
  }
  static synchronized void faire(Context c, Uri u) {
    String quoi = u.getSchemeSpecificPart(), valeur = u.getFragment();
    // Deux touchers de suite au même endroit : un seul compte.
    long t = System.currentTimeMillis();
    if (u.toString().equals(derniere) && t - quand < 1500) return;
    derniere = u.toString(); quand = t;
    String moi = Donnees.prefs(c).getString("moi", null);
    if (moi == null || !Donnees.connecte(c)) return;
    if (quoi.equals(FAIT)) Donnees.noter(c, valeur, moi, java.time.LocalDate.now());
    else if (quoi.equals(ANNULER)) Donnees.annuler(c);
    else Donnees.remercier(c, valeur);
    Widgets.tous(c);
    Travail.demander(c, 0);
    if (quoi.equals(FAIT)) Travail.demander(c, 125000);       // le bouton « Annuler » s'en va
  }
}
