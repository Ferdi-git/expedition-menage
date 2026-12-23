package androidx.test.runner.lifecycle;

// Le minimum attendu par Robolectric (l'original est sur le dépôt de Google).
public interface ActivityLifecycleMonitor {
  void addLifecycleCallback(ActivityLifecycleCallback c);
  void removeLifecycleCallback(ActivityLifecycleCallback c);
  Stage getLifecycleStageOf(android.app.Activity a);
  java.util.Collection<android.app.Activity> getActivitiesInStage(Stage s);
}
