# PrimeLift

Carnet de musculation en **web app installable (PWA)** pour iPhone, sans App Store ni compte développeur Apple.
Programme de départ repris du PDF « Prime Physique » (Push / Pull / Legs / Upper Conditioning + cardio).

<img src="icons/logo.svg" width="96" alt="Logo PrimeLift">

## Fonctionnalités

- **Programme hebdomadaire** : séances par jour et par heure, avec un code couleur par type (muscu, course, natation, cours co…). Tout est modifiable : exercices, séries, reps cibles (`6-8`), charges, repos, blocs et circuits.
- **Types de séries** : touche le numéro d’une série pour passer de *travail* à **E** (échauffement de l’exercice) puis à **MEC** (montée en charge, flamme). Les séries E et MEC sont exclues du « total hors séries E / MEC ».
- **Placer un exercice** : à l’ajout comme avec le bouton ↕ « Déplacer », une liste déroulante présente la séance bloc par bloc et circuit par circuit : dans un bloc ou un circuit (en premier ou après tel exercice), ou seul entre deux blocs, avec un aperçu. Un exercice seul peut ouvrir un nouveau bloc. Les flèches ↑ ↓ déplacent à l’intérieur d’un bloc. « Format » renomme un bloc et règle son type (classique, tours, EMOM, AMRAP, chrono).
- **Repos** : dans un circuit, chaque exercice a son repos avant le suivant (ex. 30 s) et le dernier porte la récup de fin de tour (ex. 3 min) ; le minuteur les enchaîne pendant la séance. Dans un bloc classique, un repos peut remplacer le repos automatique de l’exercice. Saisie libre : `45`, `1:30`, `3 min`.
- **Séance en direct** : échauffement et étirements à cocher (avec minuteur), colonne **Prévu** (charge et reps cibles du programme, touchable pour la modifier) à côté des cases **réalisé**, séance précédente en petit. Pour une cible « 6-8 », ✓ demande combien de reps ont été faites. Le repos se lance à chaque série validée, échauffements compris : 3 min pour les gros exercices, 1 min 30 pour l’isolation, 30 s pour le poids du corps et le gainage (réglable dans Profil et par exercice), avec raccourcis 0:30 / 1:30 / 3:00 et ±30 s. Sous la série en cours, des boutons − / + règlent la charge (pas de 2 kg aux haltères, 2,5 kg sinon, modifiable par exercice) et les reps ; touche le numéro d’une autre série pour y déplacer les boutons. Les séries de montée en charge (MEC) sont marquées d’une flamme. Changer une charge propose de l’appliquer aux séries restantes. La séance en cours survit à la fermeture de l’app.
- **Vert / rouge** : si la dernière fois la charge ou le nombre de séries a été augmenté (vert) ou réduit (rouge) par rapport au prévu, la séance suivante l’affiche sur l’exercice.
- **Récap par bloc** comme dans le tableau d’origine : total des séries et total hors séries de montée en charge (MEC).
- **Circuits** : un bloc peut passer en format **Tours**, **EMOM**, **AMRAP** ou **Chrono** (bouton « Format » dans l’éditeur). La séance les présente par tour ; l’EMOM a un chrono qui passe d’exercice en exercice et valide chaque station, l’AMRAP un compte à rebours, le Chrono enregistre le temps dans les notes.
- **Conventions** : « P… » = réglage du banc (inclinaison), du siège ou hauteur de barre. Charges aux haltères = par haltère ; à la barre = disques seuls, hors poids de la barre (rappelé sous l’exercice).
- **PROG OK automatique** : si toutes les séries de travail ont atteint le haut de la fourchette de reps, l’exercice est signalé « à augmenter ».
- **En fin de séance** : récapitulatif, records battus, et proposition de reporter les charges utilisées dans le programme (la colonne CHG du PDF).
- **Générateur de séance** (Accueil ou Programme → Générer) : choisis le type (Push, Pull, Legs, Upper, Full body), la durée (30 à 75 min), l’objectif (force, muscle, sèche), le matériel disponible et les muscles à ménager. La séance suit la méthode du programme Prime Physique : séries de montée en charge (≈ 62 / 83 / 92 %), polyarticulaires puis isolation, circuit core, et respect du temps choisi. Les charges viennent de ton historique (+ une marche si PROG OK, sinon calcul sur le 1RM estimé) ou du programme, avec l’explication affichée. Chaque exercice peut être remplacé ou retiré, puis la séance est démarrée tout de suite ou ajoutée au programme. Les exercices supprimés de la bibliothèque ne sont jamais reproposés.
- **Historique** : toutes les séances, consultables à tout moment ; modifier, supprimer, refaire une séance, ajouter une séance passée.
- **Comparer** deux séances côte à côte, avec les écarts de charge, de 1RM estimé et de volume.
- **Progrès** : courbe par exercice (charge max, 1RM estimé, volume, reps, durée, allure) et records.
- **Mensurations** : poids et tour de taille avec objectifs, plus une estimation de masse grasse (formule US Navy à partir de la taille, du tour de cou et du tour de taille).
- **Onglet Exercices** : page dédiée avec recherche et filtres (musculation / cardio, par muscle). Pour chaque exercice : ajouter, renommer, préciser les réglages (banc P30, TEP…), voir les séances du programme qui l’utilisent, **fusionner** un exercice trop vague dans un autre (l’historique est transféré) ou supprimer.
- **Mode admin** (Profil → Administration) : créer des sports (vélo, boxe, yoga…) et choisir leur couleur, qui s’applique au programme, à la semaine et à l’historique.
- **Inviter un proche** (Profil) : un seul message (iMessage, WhatsApp…) contient le lien de l’app et ton programme sous forme de code. Ton proche installe l’app, colle le message à la création de son profil, et retrouve ton programme avec tes sports et leurs couleurs. Plusieurs profils sont aussi possibles sur un même téléphone.
- **Sauvegarde** : export et import JSON via la feuille de partage iOS (Fichiers, iCloud Drive, AirDrop…).
- Fonctionne hors ligne, thème sombre et clair, interface en français.

## Lancer en local

Aucune dépendance et aucune étape de build. Il suffit d’un serveur statique :

```bash
cd PrimeLift
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

> Ouvrir `index.html` directement (`file://`) ne marche pas, car les modules ES exigent un serveur HTTP.

Pour essayer sur l’iPhone pendant le développement, branche-le sur le même Wi-Fi et ouvre `http://<IP-du-Mac>:8000`.
Le mode hors ligne (service worker) ne s’active qu’en HTTPS : c’est l’intérêt du déploiement ci-dessous.

## Mettre en ligne (gratuit, HTTPS)

Au choix :

- **GitHub Pages** : pousser le dossier sur un dépôt, puis Settings → Pages → branche `main`, dossier `/`.
- **Netlify Drop** : glisser-déposer le dossier sur https://app.netlify.com/drop.
- **Cloudflare Pages** ou **Vercel** : site statique, sans commande de build.

Il n’y a pas de serveur : chaque personne garde ses données **sur son propre téléphone**. Tes amis peuvent utiliser le même lien sans jamais voir tes données.

## Installer sur l’iPhone

1. Ouvrir l’URL dans **Safari**.
2. **Partager** → **Sur l’écran d’accueil**.
3. Lancer PrimeLift depuis l’icône : l’app s’ouvre en plein écran, comme une app native.

## Données et sauvegardes

- Stockage local (`localStorage`) dans l’app installée. Les apps ajoutées à l’écran d’accueil ne sont pas soumises à l’effacement automatique de Safari, mais **supprimer l’icône efface les données**.
- Profil → **Sauvegarder mes données** de temps en temps. **Importer un fichier** restaure une sauvegarde, un profil ou le programme d’un ami.

## Structure

```
index.html              Coquille de l’app (barre d’onglets, conteneurs)
manifest.webmanifest    Métadonnées PWA (nom, icônes, plein écran)
sw.js                   Service worker (hors ligne, priorité au réseau)
css/styles.css          Design system façon iOS (variables sombre/clair)
icons/                  Logo SVG + PNG (180 / 192 / 512 / 1024)
js/
  app.js                Point d’entrée : routage des onglets, délégation d’événements
  ui.js                 Helpers : formatage, icônes, bottom sheets, dialogues, partage de fichiers
  store.js              Persistance, profils, CRUD, import / export
  seed.js               Bibliothèque d’exercices + programme Prime Physique
  stats.js              1RM (Epley), volumes, historique, records, PROG OK, masse grasse
  charts.js             Graphique SVG ligne avec info-bulle tactile
  training.js           Blocs et circuits (formats), temps de repos par catégorie, unités de charge
  generator.js          Générateur par règles : catalogue d’exercices, plans de séance, charges, budget temps
  views/
    home.js             Accueil : semaine, séances du jour, stats
    program.js          Programme + éditeur de séance type
    workout.js          Saisie de séance en direct, minuteur de repos, récapitulatif
    history.js          Historique, détail, comparaison
    progress.js         Courbes par exercice, mensurations, objectifs
    exercises.js        Onglet Exercices : recherche, filtres, création, fusion, suppression
    admin.js            Mode admin : sports et couleurs
    generate.js         Écran du générateur (options, aperçu, démarrer / ajouter au programme)
    more.js             Profil, profils amis, réglages, sauvegarde, onboarding
```

Le code est en anglais ; les textes de l’interface sont en français.
Les vues renvoient du HTML sous forme de chaînes. Les clics passent par `data-action` et les saisies par `data-bind`, tous deux résolus par un registre central (`ui.js`).

## Mettre à jour le programme par défaut

`seed.js` contient le programme Prime Physique. Après l’avoir modifié, incrémenter `PROGRAM_REV` : au prochain lancement, les séances issues du programme par défaut (ids `tpl-…`) sont remplacées chez chaque profil. Les séances créées ou générées par l’utilisateur et tout l’historique sont conservés.

## Publier une nouvelle version

Incrémenter `CACHE` dans `sw.js` (`primelift-v2`, …) à chaque mise en ligne, pour que les téléphones récupèrent les nouveaux fichiers.

## Pistes pour la suite

- Synchronisation optionnelle entre appareils et partage de séances entre amis (Supabase, PocketBase ou Firebase).
- Calculateur de disques pour la barre, supersets.
- Import des séances de course depuis Apple Santé (pas accessible à une web app ; il faudrait passer par un export).
