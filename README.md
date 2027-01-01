# Expédition Ménage

L'app où un couple note les tâches ménagères faites, voit si le partage est équitable, et collectionne les animaux du monde.
Une tâche faite = un booster Holo de 3 cartes, aux meilleures chances ; les quêtes et les badges du ménage en donnent aussi, l'album donne des croquettes. Un paquet normal de 2 cartes est gratuit toutes les 12 heures. Plus un animal est connu, plus il est rare. Chacun a son album et peut regarder celui de l'autre.
HTML/CSS/JS sans compilation, Supabase pour les comptes et les données, GitHub Pages pour la mise en ligne.

- `regles.js` : les calculs du ménage (scores, titres, quêtes). Tout vient des tâches, rien n'est enregistré à part.
- `cartes.js` : raretés, chances, badges, dessin des cartes et des paquets. `animaux.js` : la liste des animaux. `themes.js` : les couleurs au choix. `animaux/*-g.webp` : les lignes gravées des alt art. `versions.js` : les versions rares qui ont leur photo.
- `jeu.js` : les écrans Paquets, Album et Bonus. `ouvre.js` et `fx.js` : l'ouverture d'un paquet, les éclats et les sons. `scenes.js` : les ouvertures à part du panorama, du bébé, de l'alt art, du mythique et du fantastique. `echanges.js` : échanger des cartes à deux.
- `surprises.js`, `surprises.css` : les ouvertures au hasard (GRANDES pour Légendaire et plus, SIMPLES pour Épique et Rare).
- `mains.js` : les ouvertures à faire de ses mains (feuilles, cadeau, lampe, fermeture, énergie, coffre, secouer). Une scène qui demande un geste l'attend toujours (`suivre` et `toucher` dans `scenes.js`), elle ne se finit jamais seule.
- `effets.js` : flammes, éclairs, dos des cartes, chiffres qui roulent. `fiches.js` : taille et pays de chaque animal. `fetes.js` : page terminée, 100 cartes, lancement. `gestes.js` : garder appuyé. `couleurs.js` : l'app aux couleurs d'une carte.
- `soir.js`, la fin de `sw.js` et `supabase/functions/menage-soir` : le message du soir.
- `pioche.js` : la pioche merci (une carte cachée par jour, après avoir dit merci).
- `store.js` : tout ce qui parle à Supabase, le mode hors ligne, la connexion.
- `app.js`, `outils.js` : l'écran Ménage, le profil, la connexion. `outils.js` porte aussi la feuille du bas (elle suit le doigt), les messages et la pastille des choix ; `app.js`, la place gardée dans chaque onglet et le bouton retour du téléphone.
- `taches.js` : changer la liste des tâches (ajouter, renommer, ranger, enlever). Elle est rangée dans `menage_membres.liste` ; `listeDe`, dans `regles.js`, dit comment elle se lit.
- `icones.js` : les icônes des onglets (Phosphor Icons, licence MIT). Le rouge (`--ac`) veut dire « touche ici », le noir (`--bt`) « choisi ».
- `kiosque.css` : couleurs, cartes et paquets. `style.css` : l'app. `jeu.css` : les écrans du jeu.
- `animaux/` : les photos. `g*.webp` = 3 animaux en grand, `v*.webp` = 30 en petit ; à gauche la normale, à droite la brillante.
- `supabase/migrations/` : les tables `menage_*` et leurs règles d'accès. Elles vivent dans le projet Supabase de Nous Deux.
- `manifest.webmanifest` (`shortcuts`) et le début d'`app.js` : les raccourcis de l'icône, « ?aller=tache, bonus, paquets, album, menage ».
- `android/` : Expédition Widgets, la petite app Android des neuf widgets. `Donnees.java` refait les calculs de `regles.js` et `jeu.js`, `Dessin.java` dessine, `Reseau.java` parle à Supabase, `Widgets.java` et `Action.java` répondent aux touchers.
- `iphone/expedition.js` : les mêmes widgets pour iPhone, un script pour l'app gratuite Scriptable. Il lit `regles.js`, `animaux.js` et `versions.js` sur le site. Essai : `iphone/tests/scriptable.mjs`.

Bon à savoir :

- Le code est public, pas les données : c'est la base qui vérifie que chacun ne voit que son couple.
- C'est la base qui tire les cartes. Changer une chance, un prix, un badge ou un animal : le faire aussi dans la base (`menage_ouvrir`, `menage_choisir`, `menage_bonus`, `menage_pioche`, tables `menage_animaux` et `menage_collections`).
- Un animal ajouté va toujours à la fin de la liste : sa place dit où est sa photo. Si la dernière planche `g…` ou `v…` reçoit un animal de plus, ou si une photo change, la noter dans `CHANGEES` et changer `LOT` (`sw.js`) : les téléphones la reprennent une fois. Remplir aussi `faits.js`, `fiches.js` et les tables `menage_animaux`, `menage_faits`, `menage_moments`.
- Une belle carte de l'autre n'est annoncée qu'une fois son booster entièrement vu : `menage_ouvrir` remplit `ouvert_le`, `menage_vu` remplit `vu_le` (`annoncerTrouvailles`, dans `jeu.js`).
- Un fichier changé : monter la version dans `sw.js`.
- Tests : `node --test tests/*.mjs` (la partie base demande `PGLITE`, voir `tests/base.test.mjs`).
- Polices : Fredoka et Unbounded (licence SIL OFL). Photos : Unsplash et Flickr (CC BY 2.0), voir `animaux/SOURCES.md` ; les auteurs sont aussi dans l'app. Bibliothèque : @supabase/supabase-js 2.121.0.
- Mettre en ligne : `git push origin main main:gh-pages` (le site est servi depuis la branche `gh-pages`).
- Widgets : après un animal, une version, une tâche proposée, une quête ou un calcul de paquets changés, reporter le changement dans `android/` (`node android/outils/animaux.mjs` pour les animaux), monter `versionCode`, puis `android/construire.sh`. La clé de signature n'est pas dans ce dépôt. Tests : voir `android/tests/pom.xml`.
