package androidx.test.runner.intent;

// Le minimum attendu par Robolectric (l'original est sur le dépôt de Google).
public interface IntentStubber { android.app.Instrumentation.ActivityResult getActivityResultForIntent(android.content.Intent i); }
