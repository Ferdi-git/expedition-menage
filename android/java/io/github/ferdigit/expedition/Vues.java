package io.github.ferdigit.expedition;

import android.app.Activity;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Les morceaux communs aux deux écrans de l'app. */
final class Vues {
  private Vues() {}
  static int dp(Activity a, float n) { return Math.round(n * a.getResources().getDisplayMetrics().density); }
  static Typeface police(Activity a, boolean fort) { return Typeface.createFromAsset(a.getAssets(), fort ? "fredoka7.ttf" : "fredoka5.ttf"); }
  static GradientDrawable fond(Activity a, int couleur, float rayon) { GradientDrawable g = new GradientDrawable(); g.setColor(couleur); g.setCornerRadius(dp(a, rayon)); return g; }
  static TextView texte(Activity a, String t, float taille, boolean fort) {
    TextView v = new TextView(a);
    v.setText(t); v.setTextSize(taille); v.setTypeface(police(a, fort)); v.setTextColor(Dessin.ENCRE);
    return v;
  }
  static TextView bouton(Activity a, String t, boolean fonce, View.OnClickListener quand) {
    TextView v = texte(a, t, 17, true);
    v.setGravity(Gravity.CENTER); v.setPadding(dp(a, 18), dp(a, 14), dp(a, 18), dp(a, 14)); v.setMinHeight(dp(a, 50));
    v.setBackground(fond(a, fonce ? Dessin.ENCRE : Dessin.BLANC, 16)); v.setTextColor(fonce ? Dessin.BLANC : Dessin.ENCRE);
    v.setClickable(true); v.setFocusable(true); v.setOnClickListener(quand);
    v.setAccessibilityDelegate(new View.AccessibilityDelegate() { @Override public void onInitializeAccessibilityNodeInfo(View h, android.view.accessibility.AccessibilityNodeInfo i) { super.onInitializeAccessibilityNodeInfo(h, i); i.setClassName("android.widget.Button"); } });
    return v;
  }
  static LinearLayout.LayoutParams place(Activity a, int haut) { LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); p.topMargin = dp(a, haut); return p; }
  /** Une page jaune qui défile, sans passer sous les barres du téléphone. */
  static LinearLayout page(Activity a) {
    LinearLayout l = new LinearLayout(a);
    l.setOrientation(LinearLayout.VERTICAL);
    l.setPadding(dp(a, 20), dp(a, 20), dp(a, 20), dp(a, 28));
    ScrollView s = new ScrollView(a);
    s.setBackgroundColor(Dessin.JAUNE); s.setFillViewport(true); s.setFitsSystemWindows(true);
    s.addView(l);
    a.setContentView(s);
    return l;
  }
}
