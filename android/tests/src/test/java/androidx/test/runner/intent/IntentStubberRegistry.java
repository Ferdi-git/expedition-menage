package androidx.test.runner.intent;

// Le minimum attendu par Robolectric (l'original est sur le dépôt de Google).
public final class IntentStubberRegistry {
  public static boolean isLoaded() { return false; }
  public static IntentStubber getInstance() { return null; }
}
