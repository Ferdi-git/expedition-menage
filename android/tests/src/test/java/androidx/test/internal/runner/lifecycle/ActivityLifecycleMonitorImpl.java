package androidx.test.internal.runner.lifecycle;

// Le minimum attendu par Robolectric (l'original est sur le dépôt de Google).
import androidx.test.runner.lifecycle.*;

public final class ActivityLifecycleMonitorImpl implements ActivityLifecycleMonitor {
  private final java.util.Map<android.app.Activity, Stage> l = new java.util.HashMap<>();
  public void signalLifecycleChange(Stage s, android.app.Activity a) { l.put(a, s); }
  public void addLifecycleCallback(ActivityLifecycleCallback c) {}
  public void removeLifecycleCallback(ActivityLifecycleCallback c) {}
  public Stage getLifecycleStageOf(android.app.Activity a) { return l.get(a); }
  public java.util.Collection<android.app.Activity> getActivitiesInStage(Stage s) { java.util.List<android.app.Activity> r = new java.util.ArrayList<>(); l.forEach((a, x) -> { if (x == s) r.add(a); }); return r; }
}
