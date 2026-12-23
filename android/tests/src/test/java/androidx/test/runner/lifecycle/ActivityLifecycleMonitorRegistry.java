package androidx.test.runner.lifecycle;

// Le minimum attendu par Robolectric (l'original est sur le dépôt de Google).
public final class ActivityLifecycleMonitorRegistry {
  private static ActivityLifecycleMonitor m;
  public static void registerInstance(ActivityLifecycleMonitor x) { m = x; }
  public static ActivityLifecycleMonitor getInstance() { return m; }
}
