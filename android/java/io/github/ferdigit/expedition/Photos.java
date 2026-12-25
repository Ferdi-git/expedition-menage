package io.github.ferdigit.expedition;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

/** Les photos des cartes, prises sur le site une seule fois et gardées. Celles qui manquent sont notées, puis reçues par Travail. */
final class Photos {
  private static final Set<String> MANQUANTES = Collections.synchronizedSet(new LinkedHashSet<>());

  private static File dossier(Context c) { File d = new File(c.getCacheDir(), "photos-2"); d.mkdirs(); return d; }

  static Bitmap de(Context c, Catalogue.Carte k, int largeur) {
    if (k == null) return null;
    File f = new File(dossier(c), k.fichier);
    if (!f.exists()) { MANQUANTES.add(k.fichier); return null; }
    try {
      BitmapFactory.Options o = new BitmapFactory.Options();
      o.inJustDecodeBounds = true;
      BitmapFactory.decodeFile(f.getPath(), o);
      o.inJustDecodeBounds = false;
      o.inSampleSize = 1;
      while (k.l * o.outWidth / (o.inSampleSize * 2) >= largeur) o.inSampleSize *= 2;
      Bitmap b = BitmapFactory.decodeFile(f.getPath(), o);
      if (b == null) { f.delete(); return null; }           // reçue à moitié : elle sera redemandée
      int w = b.getWidth(), h = b.getHeight();
      return Bitmap.createBitmap(b, Math.round(k.x * w), Math.round(k.y * h), Math.round(k.l * w), Math.round(k.h * h));
    } catch (IllegalArgumentException | OutOfMemoryError e) { return null; }
  }
  /** Le portrait d'un membre, enregistré dans la base en data:image/jpeg. */
  static Bitmap portrait(String data) {
    if (data == null || !data.startsWith("data:image/jpeg;base64,")) return null;
    byte[] b = Base64.decode(data.substring(23), Base64.DEFAULT);
    return BitmapFactory.decodeByteArray(b, 0, b.length);
  }
  /** Reçoit ce qui manque. Rend true s'il y a du nouveau à dessiner. */
  static boolean recevoir(Context c) throws IOException {
    boolean neuf = false;
    for (String nom : MANQUANTES.toArray(new String[0])) {
      HttpURLConnection h = (HttpURLConnection) new URL(Reseau.SITE + "animaux/" + nom).openConnection();
      try {
        h.setConnectTimeout(10000); h.setReadTimeout(20000);
        if (h.getResponseCode() == 200) {
          ByteArrayOutputStream o = new ByteArrayOutputStream();
          byte[] b = new byte[16384];
          try (InputStream i = h.getInputStream()) { for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n); }
          Donnees.ecrire(new File(dossier(c), nom), o.toByteArray());
          neuf = true;
        }
      } finally { h.disconnect(); }
      MANQUANTES.remove(nom);
    }
    return neuf;
  }
}
