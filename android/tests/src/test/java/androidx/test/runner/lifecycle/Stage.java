package androidx.test.runner.lifecycle;

// Le minimum attendu par Robolectric (l'original est sur le dépôt de Google).
public enum Stage { PRE_ON_CREATE, CREATED, STARTED, RESUMED, PAUSED, STOPPED, RESTARTED, DESTROYED }
