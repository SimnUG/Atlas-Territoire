# Road book 10 : nouvel accueil, ouverture animée et couleurs d’Atlas

24 décembre 2026 · Simon

## À lire d’abord

Ce road book remplace l’accueil d’Atlas, anime l’ouverture des outils et met toutes les pages aux couleurs du nouvel accueil. Il concerne le projet existant, dépôt GitHub SimnUG/Atlas-Territoire. Il ne crée ni nouveau site, ni nouveau dépôt.

| Demande de Simon | Résultat |
| --- | --- |
| La nouvelle page de présentation | Elle devient l’accueil du site |
| « Atlas », et non plus « Atlas Territoires » | Le nouveau nom est partout où il se voit |
| Un effet fluide au clic sur un onglet | La page naît sur l’objet de l’atelier et vient remplir l’écran |
| Pas d’éclair blanc pendant l’ouverture | Corrigé dans l’animation, avec un test qui le garde |
| Les autres pages aux couleurs de l’accueil | Beige sable, bordeaux et brique, avec les mêmes polices |

**Le code est déjà écrit et essayé.** Il a été appliqué sur une copie de main (commit 04f245b) : les 854 tests passent, et le parcours complet a été essayé dans Chrome. Le travail consiste à le poser, le contrôler et le présenter. Il ne faut ni le réécrire, ni choisir d’autres couleurs.

### Rien n’est mis en ligne sans l’accord de Simon

Les étapes 0 à 5 s’enchaînent sans attendre, sur une branche. Claude Code s’arrête ensuite avec des captures et **attend l’accord de Simon avant de fusionner dans main**. Il s’arrête aussi avant dans ces cas :

- une dépense, une suppression de données ou un changement d’accès non prévu ici ;
- un test ou un contrôle qui échoue encore après correction ;
- une contradiction avec ce road book qui changerait ce que Simon voit ou ses données.

Pour tout autre choix, il prend la solution la plus simple, la note dans son compte rendu et continue.

### Ce que Simon doit faire

1. Télécharger les deux fichiers : **ROADBOOK-IDENTITE-ACCUEIL.md** et **identite-atlas.zip**.
2. Vérifier qu’aucun autre travail n’est en cours sur Atlas. Ce road book touche environ 80 fichiers : le faire seul évite les mélanges.
3. Ouvrir Claude Code sur le projet Atlas, joindre les deux fichiers, puis coller ce message :

```text
Voici un nouveau road book pour Atlas : nouvel accueil, ouverture animée et couleurs.
1. Range ROADBOOK-IDENTITE-ACCUEIL.md dans docs/ et décompresse identite-atlas.zip dans
   docs/reference/ : cela crée docs/reference/identite/.
2. Lis tout le road book, puis fais les étapes 0 à 5 à la suite, sur une branche.
3. Montre-moi le résultat avec des captures et attends mon accord avant de mettre en ligne.
```

### Ce qui fait foi

- **Ce road book et le dossier `docs/reference/identite/`** passent avant les neuf road books précédents pour les couleurs, les polices, le nom, l’accueil et les en-têtes. Le reste des road books ne change pas.
- **Les captures** de `docs/reference/identite/captures/` montrent le résultat attendu.
- **Point de départ :** la dernière version de main.

## 1. Ce que Simon doit voir

### L’ouverture d’un outil

| Onglet | La page naît sur | Capture |
| --- | --- | --- |
| Étude de marché | le tableau accroché au mur | `02-ouverture-etude.jpg` |
| Contacts | le téléphone | `03-ouverture-contacts.jpg` |
| Maquette 3D | la table, à plat, puis elle se redresse | `04-ouverture-maquette.jpg` |

- La caméra avance vers l’objet pendant que la page grandit jusqu’à remplir l’écran, en 1,05 seconde.
- « Atlas » et le nom de l’onglet glissent jusqu’à leur place dans l’en-tête.
- Le logo Atlas, « ← Accueil » et le bouton Précédent du navigateur jouent le mouvement à l’envers, en 0,82 seconde.
- Aucun éclair blanc, ni à l’aller, ni au retour.
- Si l’ordinateur demande de réduire les animations, un simple fondu remplace le mouvement.
- Sur un téléphone ou une fenêtre de moins de 900 pixels de large, les onglets sont de simples liens. La version mobile n’est pas travaillée ici : elle doit seulement rester utilisable.

### L’adresse du navigateur

L’adresse affichée est toujours celle de la vraie page. Recharger, garder en favori, envoyer le lien ou ouvrir dans un nouvel onglet donne cette page seule, comme aujourd’hui. Rien ne change pour les favoris existants.

### Les couleurs et les polices

| Rôle | Couleur |
| --- | --- |
| Texte et boutons principaux | Bordeaux `#421d22` |
| Accent, à la place du rose | Brique `#b9472a`, foncé `#892e24` |
| Fond des pages | Dégradé de `#fcf2e4` à `#ecd9bd` |
| Cartes et champs | Ivoire `#fffcf5` |
| Graphiques | Bordeaux, brique, miel, olive, prune |

- Grands titres en Fraunces, le reste en DM Sans. Les polices sont servies par Atlas, sans appel à Google Fonts.
- Dans l’étude, le menu de gauche reprend les onglets de l’accueil : fond sable, onglet choisi en ivoire.
- La maquette 3D reste toujours claire. Elle ne suit plus le mode sombre de l’ordinateur.
- Les matériaux des façades, les décors et les styles de bâtiments **ne changent pas**.

### Le nom

« Atlas » remplace « Atlas Territoires » et « ATLAS » dans les pages, les messages et les documents exportés. Ne changent pas : l’adresse du site, le dépôt, le service Render, les variables `ATLAS_…`, et toutes les clés de sauvegarde du navigateur qui commencent par `atlas-`. **Les contacts, l’historique et les maquettes déjà enregistrés restent en place.**

### Les documents exportés

Les graphiques des PDF et des Word viennent du même code que l’écran. Leurs titres et cadres prennent donc aussi les nouvelles couleurs, pour ne pas mélanger deux styles. Les chiffres et la mise en page ne changent pas.

## 2. Ce que contient le dossier

| Fichier de `docs/reference/identite/` | Rôle |
| --- | --- |
| `appliquer.js` | Convertit les couleurs, le nom et les en-têtes, puis copie les fichiers ci-dessous. **À lancer une seule fois** |
| `fichiers/index.html` | Le nouvel accueil |
| `fichiers/atlas-accueil.js` | L’illustration et les gestes de l’architecte, fournis par Simon. **Ne pas modifier** |
| `fichiers/atlas-ouverture.js` | L’animation, l’historique et l’adresse |
| `fichiers/atlas-cadre.js` | Chargé par chaque page d’outil : prévient l’accueil quand on veut y revenir |
| `fichiers/atlas-theme.css` | Les couleurs, les polices et les en-têtes communs |
| `fichiers/fonts/` | Fraunces et DM Sans |
| `fichiers/identite.test.js` | Les tests de ce road book |
| `captures/` | Le résultat attendu |

Les captures viennent de la maquette. Les phrases qui commencent par « Maquette : », les contacts « exemple » et le terrain « Exemple Atlas » ne doivent **pas** être sur le site.

## 3. Comment cela fonctionne

À comprendre avant de toucher à l’animation.

- **Les pages d’outils ne sont pas réécrites.** L’accueil les affiche dans trois cadres (`iframe`) placés sous l’illustration. C’est ce qui permet de voir la vraie page grandir.
- **Étude et Contacts sont préparés d’avance**, juste après l’accueil. Ils s’ouvrent donc sans attente.
- **La Maquette 3D n’est pas préparée d’avance.** Elle demande un mot de passe : la charger avec l’accueil ferait surgir la fenêtre de connexion sans raison. Elle se charge au clic. Une fois ouverte, elle est préparée d’avance jusqu’à la fermeture de l’onglet du navigateur.
- **Mot de passe annulé :** on reste sur l’accueil, avec la phrase « La Maquette 3D s’ouvre avec le mot de passe d’Atlas. » Les autres onglets marchent toujours.
- **Les éclairs blancs** venaient du navigateur : entre deux étapes, il calculait lui-même la position de la page inclinée et se trompait de plusieurs milliers de pixels. `atlas-ouverture.js` donne donc la position exacte toutes les 2 millisecondes, avec `steps(1,end)`. **Ne pas alléger cette liste et ne pas remettre une courbe d’accélération sur ces positions.**

### Le seul réglage de sécurité qui change

Aujourd’hui, `site-auth.js` interdit d’afficher Atlas dans un cadre, même le sien : `X-Frame-Options: DENY`. L’animation ne peut pas marcher ainsi. La valeur devient `SAMEORIGIN` : Atlas peut s’afficher dans son propre accueil, et **les autres sites restent interdits**.

Le mot de passe de la Maquette 3D, les pages protégées et l’accès public ne changent pas. Garder aussi le nom `ATLAS Territoires prive` dans ce fichier : il est technique, et le changer ferait redemander le mot de passe à tout le monde.

## 4. Les étapes

### Étape 0. Préparer

1. Partir de la dernière version de main et créer la branche `identite-accueil`.
2. Ranger ce road book et le dossier `identite`.
3. Lancer `npm test` et `npm run prestart`. Tout doit passer avant de commencer.
4. Prendre une capture de l’accueil, de l’étude, de Contacts et de l’éditeur 3D, pour comparer.

### Étape 1. Appliquer

```bash
node docs/reference/identite/appliquer.js
```

Le script annonce le nombre de fichiers convertis : 69 sur le commit 04f245b. Il refuse un second passage, qui convertirait des couleurs déjà converties.

S’il annonce « passage introuvable », une page a changé depuis ce road book. Annuler tous ses changements avec Git, adapter la recherche dans `appliquer.js`, puis le relancer sur des fichiers propres. Ne jamais le relancer sur un travail à moitié fait.

### Étape 2. Autoriser le cadre

Dans `site-auth.js`, remplacer `'X-Frame-Options':'DENY'` par `'X-Frame-Options':'SAMEORIGIN'`. Rien d’autre dans ce fichier.

### Étape 3. Les tests

1. Copier `docs/reference/identite/fichiers/identite.test.js` dans `tests/`.
2. Dans `tests/mockup-parity.test.js`, le test « Styles du menu identiques à la maquette approuvée » compare une empreinte des couleurs du menu. Remplacer `3213786281` par `121467597`, l’empreinte des nouvelles couleurs. Si la valeur obtenue est différente, vérifier d’abord que `mockup.css` n’a changé que de couleurs.
3. Lancer `npm test` et `npm run prestart`. Attendu sur le commit 04f245b : 854 tests, aucun échec.

Aucun autre test ne doit être modifié pour passer.

### Étape 4. Les règles du projet

Dans `CLAUDE.md` :

- le titre devient « # Atlas » ;
- ajouter ces lignes :

```text
- Le nom est « Atlas », jamais « Atlas Territoires », dans tout ce qui se voit.
- Couleurs, polices et en-têtes : suivre docs/ROADBOOK-IDENTITE-ACCUEIL.md et public/atlas-theme.css.
  Ne plus utiliser l’ancien rose ni l’ancien bleu marine. docs/reference/identite/ ne se modifie pas
  et appliquer.js ne se relance pas.
- Une nouvelle page d’outil charge /atlas-theme.css et /atlas-cadre.js, et son logo mène à « / ».
```

Les branches commencées avant ce road book, dont `rendu-realiste-en-attente`, gardent les anciennes couleurs. Ne pas y toucher maintenant. Le jour où l’une d’elles reprend, ses nouveautés devront être mises aux nouvelles couleurs.

### Étape 5. Contrôler dans le navigateur

Avec un vrai navigateur et une fenêtre de 1440 × 900, faire les essais de la partie 5. Prendre les mêmes captures que dans `captures/` et les comparer.

Puis s’arrêter : compte rendu simple, captures, et demande d’accord à Simon.

### Étape 6. Mettre en ligne, après l’accord de Simon

Fusionner, attendre la fin de la mise en ligne, puis refaire les essais 1 à 7 sur le site public. Si l’accueil ne s’affiche pas ou si un outil ne s’ouvre plus, revenir à la version précédente et le dire.

## 5. Les essais à faire

| N° | Essai | Attendu |
| --- | --- | --- |
| 1 | Ouvrir l’accueil et attendre 5 secondes | Aucune demande de mot de passe |
| 2 | Ouvrir puis refermer chaque outil, deux fois | Mouvement fluide, aucun éclair blanc |
| 3 | Chercher une adresse depuis l’accueil | L’étude s’ouvre, et l’adresse du navigateur est `/dashboard.html?…` |
| 4 | Précédent deux fois, puis Suivant deux fois | Recherche, accueil, recherche, étude |
| 5 | Recharger pendant une étude | La même étude, seule. Son logo ramène à l’accueil |
| 6 | Maquette 3D : annuler le mot de passe | Accueil toujours utilisable, phrase d’explication |
| 7 | Maquette 3D : donner le mot de passe | La page s’ouvre depuis la table |
| 8 | Ctrl + clic sur un onglet | L’outil s’ouvre seul dans un nouvel onglet |
| 9 | Parcourir les 23 onglets de l’étude, en vue matrice et graphique | Aucun reste de rose ni de bleu marine, textes lisibles, séries des graphiques faciles à distinguer |
| 10 | Afficher les cartes | Fonds de carte et contours lisibles, marqueurs aux nouvelles couleurs |
| 11 | Contacts : ajouter, modifier, sauvegarder, restaurer | Tout marche, et les contacts d’avant sont là |
| 12 | Maquette 3D : ouvrir une maquette d’avant, dessiner, passer en Plan 2D et en Perspective | Même dessin, mêmes surfaces, façades inchangées |
| 13 | Exporter le Focus, la note, la synthèse PDF et la synthèse Word | Nom « Atlas », nouvelles couleurs, mêmes chiffres |
| 14 | Imprimer une étude depuis l’accueil | Seule l’étude s’imprime |
| 15 | Fenêtre de téléphone, 390 pixels de large | Les onglets ouvrent les pages, sans animation |

Déjà vérifiés sur la copie d’essai : 1, 3, 4, 5, 6, 7, 8 et 15, et le Focus en PDF. L’essai 2 l’a été sur la maquette. **À faire avec le plus de soin, car non vérifiés avec toutes les données : 9, 10, 11, 12, 13 et 14.**

Un message « Transition was aborted » peut apparaître dans la console pendant la recherche d’adresse. Il est sans effet : la page de chargement passe trop vite pour son fondu.

## 6. Hors de ce road book

| Sujet | Pourquoi |
| --- | --- |
| Refaire la version mobile | Simon a demandé de l’oublier pour l’instant |
| Étude graphique, Radar foncier et écran de choix | Retirés du site : ils gardent leurs anciennes couleurs |
| Changer l’adresse du site ou le nom du dépôt | Cela casserait les favoris et la mise en ligne |
| Ouvrir un outil en cliquant sur l’objet de l’illustration | Seuls les onglets ouvrent. L’objet reste un aperçu |
| Alléger l’illustration de l’accueil, 4,3 Mo | Possible plus tard si la première visite paraît lente |
