package io.github.ferdigit.expedition;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Choisir la carte du widget « Ma carte préférée », parmi celles de mon album, les plus rares d'abord. */
public class Choix extends Activity {
  private final ExecutorService fil = Executors.newSingleThreadExecutor();

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    setResult(RESULT_CANCELED, resultat());
    LinearLayout l = Vues.page(this);
    l.addView(Vues.texte(this, "Ma carte préférée", 28, true));
    Donnees d = Donnees.charger(this);
    Catalogue cat = Catalogue.de(this);
    List<Catalogue.Carte> cartes = new ArrayList<>();
    if (d != null) for (String id : d.dernieres()) { Catalogue.Carte k = cat.carte(id); if (k != null) cartes.add(k); }
    Collections.sort(cartes, (x, y) -> y.niveau - x.niveau);
    if (cartes.isEmpty()) {
      l.addView(Vues.texte(this, d == null ? "Ouvre d'abord Expédition Widgets pour te connecter." : "Ton album est vide : ouvre d'abord un paquet.", 16, false), Vues.place(this, 8));
      return;
    }
    LinearLayout rang = null;
    for (int i = 0; i < cartes.size(); i++) {
      if (i % 3 == 0) { rang = new LinearLayout(this); l.addView(rang, Vues.place(this, 12)); }
      rang.addView(carte(cartes.get(i)), new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
    }
    while (rang.getChildCount() < 3) rang.addView(new android.view.View(this), new LinearLayout.LayoutParams(0, 1, 1));
  }
  private LinearLayout carte(Catalogue.Carte k) {
    LinearLayout x = new LinearLayout(this);
    x.setOrientation(LinearLayout.VERTICAL); x.setPadding(Vues.dp(this, 5), 0, Vues.dp(this, 5), 0);
    ImageView i = new ImageView(this);
    i.setScaleType(ImageView.ScaleType.CENTER_CROP); i.setBackground(Vues.fond(this, Dessin.CASE, 12)); i.setClipToOutline(true);
    x.addView(i, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, Vues.dp(this, 130)));
    TextView t = Vues.texte(this, k.nom + ("b".equals(k.v) ? " ✦" : ""), 13, true);
    t.setMaxLines(2);
    x.addView(t, Vues.place(this, 4));
    x.setContentDescription(k.nom); x.setClickable(true); x.setFocusable(true);
    x.setOnClickListener((v) -> choisir(k.id));
    Context app = getApplicationContext();
    fil.execute(() -> {
      Bitmap b = Photos.de(app, k, 200);
      if (b == null) { try { Photos.recevoir(app); } catch (java.io.IOException e) { return; } b = Photos.de(app, k, 200); }
      Bitmap image = b;
      runOnUiThread(() -> { if (image != null && !isDestroyed()) i.setImageBitmap(image); });
    });
    return x;
  }
  private Intent resultat() { return new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0)); }
  private void choisir(String id) {
    Context app = getApplicationContext();
    Donnees.prefs(app).edit().putString("preferee", id).commit();
    new Thread(() -> Widgets.tous(app)).start();
    setResult(RESULT_OK, resultat());
    finish();
  }
  @Override protected void onDestroy() { fil.shutdownNow(); super.onDestroy(); }
}
