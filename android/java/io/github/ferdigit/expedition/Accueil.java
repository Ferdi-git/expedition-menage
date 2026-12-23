package io.github.ferdigit.expedition;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.text.InputType;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONException;
import java.io.IOException;

/** L'écran de l'app : se connecter une fois, puis poser les widgets. */
public class Accueil extends Activity {
  @Override protected void onCreate(Bundle b) { super.onCreate(b); montrer(); }
  private void montrer() { if (Donnees.connecte(this)) liste(); else connexion(); }

  private EditText champ(LinearLayout l, String nom, int type, String aide) {
    TextView t = Vues.texte(this, nom, 15, false);
    l.addView(t, Vues.place(this, 14));
    EditText e = new EditText(this);
    e.setId(android.view.View.generateViewId()); t.setLabelFor(e.getId());
    e.setInputType(type); e.setTextSize(17); e.setTextColor(Dessin.ENCRE); e.setSingleLine(true); e.setTypeface(Vues.police(this, false));
    e.setBackground(Vues.fond(this, Dessin.BLANC, 14)); e.setPadding(Vues.dp(this, 14), Vues.dp(this, 13), Vues.dp(this, 14), Vues.dp(this, 13));
    e.setAutofillHints(aide);
    l.addView(e, Vues.place(this, 4));
    return e;
  }
  private void connexion() {
    LinearLayout l = Vues.page(this);
    l.addView(Vues.texte(this, "Expédition Widgets", 28, true));
    l.addView(Vues.texte(this, "Connecte-toi avec le même e-mail et le même mot de passe que dans Expédition Ménage.", 16, false), Vues.place(this, 6));
    EditText email = champ(l, "E-mail", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS, "emailAddress");
    EditText mdp = champ(l, "Mot de passe", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD, "password");
    mdp.setImeOptions(EditorInfo.IME_ACTION_DONE);
    TextView erreur = Vues.texte(this, "", 15, true);
    erreur.setTextColor(0xffa3122a); erreur.setAccessibilityLiveRegion(android.view.View.ACCESSIBILITY_LIVE_REGION_POLITE);
    TextView b = Vues.bouton(this, "Se connecter", true, null);
    b.setOnClickListener((v) -> {
      String e = email.getText().toString().trim(), m = mdp.getText().toString();
      if (e.isEmpty() || m.isEmpty()) { erreur.setText("Tape ton e-mail et ton mot de passe."); return; }
      b.setEnabled(false); b.setText("Connexion…"); erreur.setText("");
      getSystemService(InputMethodManager.class).hideSoftInputFromWindow(v.getWindowToken(), 0);
      Context app = getApplicationContext();
      new Thread(() -> {
        String pb = null;
        try { Reseau.connecter(app, e, m); } catch (Reseau.Refus x) { pb = x.code.equals("invalid_credentials") ? "E-mail ou mot de passe incorrect." : x.statut == 429 ? "Trop d'essais : attends quelques minutes." : "Impossible pour l'instant (" + x.statut + ")."; }
        catch (IOException | JSONException x) { pb = "Pas de réseau : réessaie dans un instant."; }
        if (pb == null) Travail.faire(app);
        String dire = pb;
        runOnUiThread(() -> { if (isDestroyed()) return; if (dire == null) montrer(); else { b.setEnabled(true); b.setText("Se connecter"); erreur.setText(dire); } });
      }).start();
    });
    mdp.setOnEditorActionListener((v, a, k) -> { b.performClick(); return true; });
    l.addView(b, Vues.place(this, 20));
    l.addView(erreur, Vues.place(this, 12));
  }
  private void liste() {
    LinearLayout l = Vues.page(this);
    AppWidgetManager m = AppWidgetManager.getInstance(this);
    boolean direct = m.isRequestPinAppWidgetSupported();
    l.addView(Vues.texte(this, "Tes widgets", 28, true));
    l.addView(Vues.texte(this, direct ? "Touche «\u00a0Ajouter\u00a0» pour en poser un sur l'écran d'accueil." : "Reste appuyé sur l'écran d'accueil, touche «\u00a0Widgets\u00a0», puis cherche «\u00a0Expédition\u00a0».", 16, false), Vues.place(this, 6));
    for (Widgets.Sorte s : Widgets.SORTES) {
      LinearLayout x = new LinearLayout(this);
      x.setOrientation(LinearLayout.VERTICAL); x.setBackground(Vues.fond(this, 0xffffe08a, 22));
      x.setPadding(Vues.dp(this, 14), Vues.dp(this, 14), Vues.dp(this, 14), Vues.dp(this, 14));
      ImageView i = new ImageView(this);
      i.setImageResource(s.apercu); i.setAdjustViewBounds(true); i.setMaxHeight(Vues.dp(this, 170)); i.setScaleType(ImageView.ScaleType.FIT_CENTER);
      x.addView(i, Vues.place(this, 0));
      x.addView(Vues.texte(this, s.nom, 19, true), Vues.place(this, 10));
      if (s.cle.equals("carte")) x.addView(Vues.bouton(this, "Choisir ma carte", false, (v) -> startActivity(new Intent(this, Choix.class))), Vues.place(this, 10));
      if (direct) x.addView(Vues.bouton(this, "Ajouter", true, (v) -> { if (!m.requestPinAppWidget(new ComponentName(this, s.classe), null, null)) Toast.makeText(this, "Reste appuyé sur l'écran d'accueil, puis «\u00a0Widgets\u00a0».", Toast.LENGTH_LONG).show(); }), Vues.place(this, 10));
      l.addView(x, Vues.place(this, 16));
    }
    l.addView(Vues.texte(this, "Photos : Unsplash et Flickr (CC BY 2.0). Le nom de l'auteur est sur la photo, et la liste complète dans l'onglet Bonus de l'app.", 13, false), Vues.place(this, 20));
    l.addView(Vues.bouton(this, "Se déconnecter", false, (v) -> {
      v.setEnabled(false);
      Context app = getApplicationContext();
      new Thread(() -> { Reseau.deconnecter(app); Widgets.tous(app); runOnUiThread(() -> { if (!isDestroyed()) montrer(); }); }).start();
    }), Vues.place(this, 20));
  }
}
