# Expédition Ménage

L'app où un couple note les tâches ménagères faites, voit si le partage est équitable, et gagne de l'or pour des cosmétiques.
HTML/CSS/JS sans compilation, Supabase pour les comptes et les données, GitHub Pages pour la mise en ligne.

- `regles.js` : tous les calculs (scores, titres, niveaux, or, quêtes). Tout vient des tâches, rien n'est enregistré à part.
- `catalogue.js` : les articles de la boutique. Les prix sont aussi dans la table `menage_catalogue`.
- `store.js` : tout ce qui parle à Supabase, le mode hors ligne, la connexion.
- `app.js`, `jeu.js`, `outils.js`, `style.css` : les écrans.
- `supabase/migrations/` : les tables `menage_*` et leurs règles d'accès. Elles vivent dans le projet Supabase de Nous Deux.

Bon à savoir :

- Le code est public, pas les données : c'est la base qui vérifie que chacun ne voit que son couple.
- Changer un gain d'or dans `regles.js` : faire pareil dans la fonction `menage_or`, sinon la boutique refusera des achats.
- Un fichier changé : monter la version dans `sw.js`.
- Tests : `node --test tests/*.mjs` (la partie base demande `PGLITE`, voir `tests/base.test.mjs`).
- Police : Nunito (licence SIL OFL, `nunito-LICENSE.txt`). Bibliothèque : @supabase/supabase-js 2.121.0.
- Mettre en ligne : `git push origin main main:gh-pages` (le site est servi depuis la branche `gh-pages`).
