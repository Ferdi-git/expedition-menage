package io.github.ferdigit.expedition;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

/** Ouvre Expédition Ménage au bon écran : l'app installée depuis le navigateur si elle est là, sinon le site. */
public class Ouvrir extends Activity {
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    String ou = getIntent().getData() == null ? "" : getIntent().getData().getSchemeSpecificPart();
    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(Reseau.SITE + "?aller=" + Uri.encode(ou))).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    for (ResolveInfo r : getPackageManager().queryIntentActivities(i, android.content.pm.PackageManager.MATCH_ALL)) if (r.activityInfo.packageName.contains("webapk")) i.setPackage(r.activityInfo.packageName);
    try { startActivity(i); }
    catch (ActivityNotFoundException | SecurityException e) {
      try { startActivity(i.setPackage(null)); } catch (ActivityNotFoundException x) { Toast.makeText(this, "Aucun navigateur trouvé.", Toast.LENGTH_LONG).show(); }
    }
    Travail.demander(getApplicationContext(), 120000);       // le temps d'ouvrir un paquet
    finish();
  }
}
