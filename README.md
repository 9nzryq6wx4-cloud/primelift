# PrimeLift

Carnet de musculation en **web app installable (PWA)** pour iPhone, sans App Store ni compte développeur Apple.
Programme de départ repris du PDF « Prime Physique » (Push / Pull / Legs / Upper Conditioning + cardio).

<img src="icons/logo.svg" width="96" alt="Logo PrimeLift">

## Fonctionnalités

- **Programme hebdomadaire** : séances par jour et par heure, avec un code couleur par type (muscu, course, natation, cours co…). Exercices, séries, reps cibles (`6-8`), charges et séries d’échauffement (« MEC ») sont modifiables.
- **Séance en direct** : charge et reps de la séance précédente affichées en regard de chaque série, validation ✓, minuteur de repos avec signal sonore, chrono de séance. La séance en cours survit à la fermeture de l’app.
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

## Publier une nouvelle version

Incrémenter `CACHE` dans `sw.js` (`primelift-v2`, …) à chaque mise en ligne, pour que les téléphones récupèrent les nouveaux fichiers.

## Pistes pour la suite

- Synchronisation optionnelle entre appareils et partage de séances entre amis (Supabase, PocketBase ou Firebase).
- Calculateur de disques pour la barre, supersets et circuits chronométrés (EMOM).
- Import des séances de course depuis Apple Santé (pas accessible à une web app ; il faudrait passer par un export).
