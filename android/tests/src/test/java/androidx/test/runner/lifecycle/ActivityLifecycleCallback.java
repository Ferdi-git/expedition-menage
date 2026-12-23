package androidx.test.runner.lifecycle;

// Le minimum attendu par Robolectric (l'original est sur le dépôt de Google).
public interface ActivityLifecycleCallback { void onActivityLifecycleChanged(android.app.Activity a, Stage s); }
