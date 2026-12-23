package androidx.test.internal.runner.lifecycle;

// Le minimum attendu par Robolectric (l'original est sur le dépôt de Google).
import androidx.test.runner.lifecycle.*;

public class ApplicationLifecycleMonitorImpl implements ApplicationLifecycleMonitor { public void signalLifecycleChange(android.app.Application a, ApplicationStage s) {} }
