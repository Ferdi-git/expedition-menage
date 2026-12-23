package io.github.ferdigit.expedition;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import android.util.Log;
import org.json.JSONException;
import java.io.IOException;

/** Envoie, reçoit, puis redessine. Android le lance quand il y a du réseau. */
public class Travail extends JobService {
  private static final int MAINTENANT = 1, PLUS_TARD = 2;
  private static int demandes;

  static void demander(Context c, long delai) {
    synchronized (Travail.class) { demandes++; }
    JobScheduler s = c.getSystemService(JobScheduler.class);
    // Déjà prévu ou en cours : le reprogrammer le couperait. Il refait un tour s'il y a eu une demande entre-temps.
    if (delai == 0 && s.getPendingJob(MAINTENANT) != null) return;
    JobInfo.Builder b = new JobInfo.Builder(delai == 0 ? MAINTENANT : PLUS_TARD, new ComponentName(c, Travail.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
    if (delai > 0) b.setMinimumLatency(delai).setOverrideDeadline(delai + 60000);
    else if (Build.VERSION.SDK_INT >= 31) b.setExpedited(true);
    if (s.schedule(b.build()) != JobScheduler.RESULT_SUCCESS && delai == 0) s.schedule(new JobInfo.Builder(MAINTENANT, new ComponentName(c, Travail.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build());
  }

  /** Rend false s'il faut réessayer plus tard. */
  static boolean faire(Context c) {
    boolean ok = true;
    try {
      if (Donnees.connecte(c)) {
        int avant;
        do { synchronized (Travail.class) { avant = demandes; } Reseau.synchroniser(c); } while (avant != demandes);
      }
    } catch (IOException | JSONException e) {
      Log.w("Expedition", "réseau : " + e.getClass().getSimpleName());
      ok = !Donnees.connecte(c);
    }
    Widgets.tous(c);
    try { if (Photos.recevoir(c)) Widgets.tous(c); } catch (IOException e) { ok = false; }
    return ok;
  }
  @Override public boolean onStartJob(JobParameters p) {
    new Thread(() -> jobFinished(p, !faire(getApplicationContext()))).start();
    return true;
  }
  @Override public boolean onStopJob(JobParameters p) { return true; }
}
