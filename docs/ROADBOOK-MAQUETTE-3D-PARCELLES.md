# Road book 2 : maquette 3D sur les vraies parcelles

22 déc. 2026 · @Simon

## À lire d’abord

L’outil Maquette 3D doit s’ouvrir sur n’importe quel terrain de Loire-Atlantique (44) et de Vendée (85), à partir d’une adresse. Il manque deux écrans avant la maquette : la recherche d’adresse et le choix des parcelles sur une carte.

Ce road book complète docs/ROADBOOK-MAQUETTE-3D.md, qui reste valable.

### Ce qui existe déjà dans Atlas, à réutiliser

| Besoin                                         | Déjà en place                                  |
|------------------------------------------------|------------------------------------------------|
| Chercher une adresse du 44 ou du 85            | /api/recherche                                 |
| Lire le cadastre d’une commune                 | foncier-index.js, avec un index par commune    |
| Ouvrir la maquette sur de vraies parcelles     | /maquette-3d.html?code_insee=…&parcelles=…     |
| Regrouper les parcelles et convertir en mètres | public/maquette-3d/union.js et terrain-reel.js |
| Afficher les bâtiments voisins                 | /api/maquette-3d/batiments, BD TOPO de l’IGN   |
| Afficher une carte et ses fonds IGN            | Leaflet et public/atlas-map-provider.js        |
| Protéger l’outil par mot de passe              | reserve() dans site-auth.js                    |

### Ce qui ne change pas

- La page de la maquette garde ses outils, ses gestes, ses cotes et ses calculs. docs/reference/maquette-3d-reference.html fait toujours foi pour elle.

- Le bouton « Ouvrir la maquette 3D » de l’Étude graphique continue de fonctionner.

- Les deux nouveaux écrans ne sont pas dans la maquette de référence. Pour eux, c’est ce road book qui fait foi.

## Le parcours

Quatre actions mènent de l’accueil d’Atlas à la maquette.

1.  **Cliquer sur « Maquette 3D »** dans l’accueil : l’écran Adresse s’ouvre.

2.  **Taper une adresse** et choisir une proposition : la carte s’ouvre à cet endroit.

3.  **Cliquer sur les parcelles** du terrain, une ou plusieurs.

4.  **Cliquer sur « Valider le périmètre »** : la maquette s’ouvre avec le vrai terrain, prêt à recevoir les bâtiments.

À chaque écran, un bouton permet de revenir au précédent sans perdre les parcelles déjà choisies.

## Écran Adresse

L’écran contient un titre, un champ d’adresse et, si une maquette est déjà enregistrée, un bouton « Reprendre ma maquette ».

- **Propositions :** elles s’affichent dès 3 caractères, avec la commune et le code postal. Elles viennent de /api/recherche, limité au 44 et au 85.

- **Choix obligatoire :** on passe à la carte en choisissant une proposition. Entrée choisit la première seulement si elle est affichée.

- **Clavier :** flèches pour parcourir, Entrée pour choisir, Échap pour fermer la liste.

- **Reprendre ma maquette :** le bouton rappelle l’adresse ou, à défaut, la commune et les parcelles.

### Adresse imprécise

La Base Adresse Nationale ne connaît pas tous les numéros. « 10 rue du Calvaire Nantes » renvoie par exemple la rue entière, sans le numéro. La réponse contient un champ type, à utiliser ainsi :

| Type               | Zoom sur la carte           | Message                                                  |
|--------------------|-----------------------------|----------------------------------------------------------|
| housenumber        | Parcelles visibles, zoom 19 | Aucun                                                    |
| street ou locality | Parcelles visibles, zoom 18 | « Numéro non trouvé : la carte est centrée sur la rue. » |
| municipality       | Commune, zoom 14            | « Zoomer jusqu’au terrain pour voir les parcelles. »     |

## Écran Parcelles

La carte occupe l’écran, avec un panneau à droite. Sous 860 px de large, le panneau passe sous la carte et le bouton de validation reste visible.

### La carte

- **Repère d’adresse :** une épingle marque l’adresse choisie.

- **Fonds :** Plan IGN au départ, photo aérienne en un clic. Ne pas utiliser Google Maps sur cet écran, pour éviter tout coût.

- **Parcelles :** leurs contours s’affichent à partir du zoom 17, avec leur numéro à partir du zoom 18. En dessous, un message demande de zoomer.

- **Déplacement :** les parcelles de la nouvelle zone se chargent quand la carte s’arrête. Celles déjà choisies restent toujours affichées.

- **Nouvelle adresse :** le champ d’adresse reste disponible en haut de la carte.

### La sélection

- Un clic sur une parcelle l’ajoute, un second clic la retire. La réaction est immédiate, sans attendre le serveur.

- Une parcelle survolée s’éclaire. Une parcelle choisie passe en rose \#d50a71.

- Le contour extérieur du terrain regroupé est dessiné en trait épais.

- **Aucune parcelle n’est choisie d’avance.** Le point d’une adresse tombe souvent sur la rue : c’est le cas pour trois des quatre adresses essayées dans Atlas le 22 décembre 2026.

- 30 parcelles au maximum, comme dans l’Étude graphique.

### Le panneau

- Adresse et commune.

- Liste des parcelles : référence, contenance cadastrale et bouton pour la retirer.

- Nombre de parcelles et contenance totale. Si une contenance manque, le dire à côté du total.

- Date du cadastre utilisé.

- Bouton « Tout effacer ».

- Bouton **« Valider le périmètre »**, inactif tant qu’aucune parcelle n’est choisie.

### La validation

- **Parcelles qui ne se touchent pas :** le panneau l’indique, par exemple « Terrain en 2 morceaux ». La validation reste possible.

- **Maquette déjà enregistrée :** demander avant de la remplacer, avec les choix « Garder l’ancienne » et « Ouvrir ce terrain ». Cette question disparaît si « Mes maquettes » est développé.

- **Même périmètre :** si les parcelles sont celles de la maquette enregistrée, la rouvrir avec son dessin.

## Écran Maquette

Après la validation, la maquette s’ouvre sur le terrain réel, vide de tout bâtiment, avec les parcelles et les bâtiments voisins autour. Tous les outils actuels fonctionnent.

Quatre points changent :

- **Titre :** l’adresse et la commune remplacent « Prototype, parcelles fictives ».

- **Bouton « Changer de terrain » :** il ramène à l’écran Parcelles, avec les parcelles actuelles déjà choisies.

- **Exemple fictif :** il ne s’ouvre plus tout seul. Le bouton « Exemple » reste disponible.

- **Accès direct :** /maquette-3d.html rouvre la maquette enregistrée. S’il n’y en a pas, il renvoie à l’écran Adresse.

### À contrôler sur un vrai terrain

- Le terrain est à la bonne échelle : ses cotes correspondent à celles du cadastre.

- Le nord de la carte reste le nord de la maquette.

- La surface calculée et la contenance cadastrale sont affichées séparément. Un petit écart est normal.

- Un bâtiment existant sur le terrain est masqué ; ceux des voisins restent visibles.

- L’outil « Parcelles » de la maquette permet toujours d’ajouter ou de retirer une parcelle voisine, sans déplacer les bâtiments dessinés.

## Les données

Tout vient de sources publiques déjà utilisées par Atlas. Aucune clé ni aucun abonnement n’est nécessaire.

| Donnée            | Source                                   | Couverture                                  |
|-------------------|------------------------------------------|---------------------------------------------|
| Adresses          | Base Adresse Nationale, service de l’IGN | Filtrée sur le 44 et le 85                  |
| Parcelles         | Cadastre Etalab, un fichier par commune  | Toutes les communes du 44 et du 85 publiées |
| Bâtiments voisins | BD TOPO de l’IGN                         | Autour du terrain choisi                    |
| Fonds de carte    | Plan IGN et photo aérienne               | France                                      |

### Nouveau service à créer

GET /api/maquette-3d/parcelles?emprise=ouest,sud,est,nord renvoie les parcelles visibles sur la carte.

- **Réponse :** pour chaque parcelle, id, surface_m2 et geometry. Pour chaque commune, le nom, la date du cadastre et son état.

- **Taille maximale :** 1 200 m de côté et 1 500 parcelles. Au-delà, demander de zoomer. Ne jamais tronquer la liste sans le dire.

- **Plusieurs communes :** si la zone touche deux communes du 44 ou du 85, renvoyer les parcelles des deux.

- **Protection :** l’adresse commence par /api/maquette-3d/, donc reserve() exige déjà le mot de passe. Un test le vérifie.

### Service à étendre

/api/maquette-3d/terrain refuse aujourd’hui des parcelles de communes différentes. Il doit les accepter, en lisant le code de la commune dans les cinq premiers caractères de chaque référence. L’ancien format, avec code_insee, continue de fonctionner.

### Temps de chargement

- La première ouverture d’une commune télécharge et range tout son cadastre. Le délai maximal actuel est de 32 secondes pour ce téléchargement.

- L’index est ensuite gardé 7 jours sur le serveur. Il peut être à refaire après une mise en ligne.

- foncier-service.js traite une demande à la fois, avec 8 en attente au maximum. La carte ne doit donc lancer qu’une demande à la fois, et annuler celle qui n’est plus utile.

- Commencer à préparer la commune dès que l’adresse est choisie, avant l’affichage de la carte.

## Organisation du code

Les deux nouveaux écrans tiennent dans une seule page, placée dans le dossier protégé de la maquette.

| Fichier                                | Rôle                                                      |
|----------------------------------------|-----------------------------------------------------------|
| docs/ROADBOOK-MAQUETTE-3D-PARCELLES.md | Ce road book                                              |
| public/maquette-3d/terrain.html        | Page des écrans Adresse et Parcelles                      |
| public/maquette-3d/choix-terrain.js    | Recherche, carte, sélection et validation                 |
| maquette-3d-parcelles.js               | Lecture des parcelles d’une zone                          |
| tests/maquette-3d-parcelles.test.js    | Tests du service et de la sélection                       |
| public/index.html                      | La carte « Maquette 3D » mène à /maquette-3d/terrain.html |

### Règles

- **Une seule géométrie :** le contour affiché sur la carte et celui de la maquette viennent du même code, union.js. Ne pas en écrire un second.

- **Mêmes parcelles partout :** la carte et la maquette lisent le même cadastre Etalab. Le service /api/parcelle-cadastre, qui interroge l’IGN à chaque clic, ne sert pas ici.

- **Référence unique :** une parcelle se reconnaît à sa référence de 14 caractères, y compris le préfixe des anciennes communes.

- **Passage à la maquette :** les références passent dans l’adresse de la page, comme aujourd’hui. L’adresse postale passe par le navigateur, puis s’enregistre avec la maquette.

- **Bibliothèques :** Leaflet est déjà servi par Atlas. Ne pas en ajouter d’autre sans l’accord de Simon.

## Quand quelque chose manque

Chaque panne se dit à l’écran, avec une façon de continuer. Aucune parcelle, surface ou hauteur n’est inventée.

| Situation                                | Ce que l’écran affiche                                                                                    | Suite possible                      |
|------------------------------------------|-----------------------------------------------------------------------------------------------------------|-------------------------------------|
| Adresse hors du 44 et du 85, ou inconnue | « Adresse introuvable en Loire-Atlantique et en Vendée. »                                                 | Corriger l’adresse                  |
| Première ouverture d’une commune         | « Chargement du cadastre de \[commune\]… La première fois, cela peut prendre une trentaine de secondes. » | Déplacer la carte pendant l’attente |
| Cadastre indisponible                    | « Le cadastre de \[commune\] ne répond pas. »                                                             | Bouton « Réessayer »                |
| Cadastre ancien gardé en secours         | La date, avec la mention « ancienne version »                                                             | Continuer                           |
| Une commune sur deux indisponible        | Les parcelles reçues, et le nom de la commune manquante                                                   | Continuer ou réessayer              |
| Clic sur une route ou une rivière        | « Pas de parcelle à cet endroit. »                                                                        | Cliquer à côté                      |
| Trop de parcelles visibles               | « Zoomer pour voir les parcelles. »                                                                       | Zoomer                              |
| 30 parcelles déjà choisies               | « Limite de 30 parcelles atteinte. »                                                                      | En retirer une                      |
| Fond de carte en panne                   | Les parcelles restent visibles et cliquables                                                              | Changer de fond                     |
| Mot de passe expiré                      | « Se reconnecter pour continuer. »                                                                        | Les parcelles choisies sont gardées |

## Les étapes

Claude Code réalise une étape à la fois. Rien n’est mis en ligne avant l’étape 5.

| Étape                             | Résultat attendu                                                             | Contrôle                                                                  |
|-----------------------------------|------------------------------------------------------------------------------|---------------------------------------------------------------------------|
| 0\. Préparer                      | Branche dédiée, road book dans docs/, renvoi dans CLAUDE.md                  | Les 434 tests actuels passent                                             |
| 1\. Lire les parcelles d’une zone | Le nouveau service répond ; le service du terrain accepte plusieurs communes | Tests sur zone trop grande, commune en panne, deux communes, mot de passe |
| 2\. Écran Adresse                 | Recherche, propositions, adresse imprécise, reprise de la maquette           | Souris, clavier et téléphone                                              |
| 3\. Écran Parcelles               | Carte, sélection, regroupement, panneau                                      | Sélection immédiate ; surfaces identiques à celles du cadastre            |
| 4\. Validation                    | La maquette s’ouvre sur le vrai terrain ; « Changer de terrain » fonctionne  | Tout le jeu d’essai, puis les anciens tests de la maquette                |
| 5\. Mettre en ligne               | La carte de l’accueil ouvre le nouveau parcours                              | Accord de Simon, puis essai sur le site en ligne                          |
| 6\. Mes maquettes                 | Plusieurs maquettes enregistrées, une par terrain                            | Seulement si Simon le demande                                             |

### Une étape est finie quand

- [ ] tous les tests passent, anciens et nouveaux ;

- [ ] le parcours est essayé dans un vrai navigateur, à la souris et au doigt ;

- [ ] il est essayé avec le vrai cadastre, pas seulement avec des données de test ;

- [ ] l’Étude graphique et le Radar foncier fonctionnent comme avant ;

- [ ] Simon a reçu un court résumé : ce qui change, ce qui n’a pas été vérifié.

## Jeu d’essai

Ces réponses ont été relevées sur Atlas le 22 décembre 2026. Le cadastre et les adresses évoluent : si une valeur change, vérifier la source avant de corriger le code.

### Adresses

| Recherche                                | Résultat attendu                                                        |
|------------------------------------------|-------------------------------------------------------------------------|
| 10 Place Napoléon 85000 La Roche-sur-Yon | Numéro trouvé, commune 85191                                            |
| 2 Rue de l’Hôtel de Ville 44000 Nantes   | Numéro trouvé, commune 44109 ; le point ne tombe sur aucune parcelle    |
| 10 rue du Calvaire Nantes                | Première proposition : la rue seule, donc message « Numéro non trouvé » |
| L’Île-d’Yeu                              | Commune 85113, donc message pour zoomer                                 |
| 5 Rue de Rivoli 75004 Paris              | Aucune proposition                                                      |

### Parcelles

| Point (longitude, latitude) | Parcelle       | Contenance |
|-----------------------------|----------------|------------|
| −1.425814, 46.670074        | 85191000AM0009 | 108 m²     |
| −1.2274, 46.7713            | 85084000AC0448 | 1 240 m²   |
| −2.3464, 46.7193            | 85113000AP1179 | 318 m²     |

### Parcours complets

- [ ] Une seule parcelle, en Vendée

- [ ] Trois parcelles voisines, en Loire-Atlantique

- [ ] Deux parcelles séparées par une rue

- [ ] Deux parcelles voisines de part et d’autre d’une limite communale

- [ ] Une commune nouvelle, avec le préfixe d’une ancienne commune dans la référence

- [ ] Une parcelle de forme complexe ou avec un trou

- [ ] Une grande commune ouverte pour la première fois, comme Nantes

- [ ] Une parcelle sur l’île d’Yeu

- [ ] Choisir, valider, dessiner un bâtiment, recharger la page : tout est retrouvé

- [ ] Changer de terrain, puis revenir sans rien changer : le dessin est intact

## Ce qu’il faut encore

Rien ne bloque les étapes 0 à 4. Les éléments ci-dessous améliorent le résultat ou demandent une décision de Simon.

### À fournir

- [ ] Trois terrains connus de Simon, avec leurs références et si possible un plan de géomètre, pour comparer les cotes

- [ ] Au moins un de ces terrains sur la limite de deux communes

### À décider

- [ ] **Mes maquettes :** aujourd’hui, une seule maquette est enregistrée. Ouvrir un autre terrain remplace la précédente. Recommandation : accepter l’étape 6.

- [ ] **Sauvegarde :** tout reste dans un seul navigateur. Recommandation : ajouter au moins un fichier à télécharger et à recharger.

- [ ] **Mise en ligne :** Claude Code demande avant l’étape 5. Confirmer cette règle ou l’autoriser à publier seul.

### Limites à connaître

- Le cadastre donne une forme indicative. Seul un géomètre fixe les limites exactes d’un terrain.

- Le terrain reste plat dans la maquette. Une forte pente fausse les hauteurs et l’implantation.

- Les règles du PLU, les servitudes et les réseaux ne sont pas affichés.

- Les parcelles hors du 44 et du 85 ne sont pas accessibles, même juste derrière la limite du département.

## Messages pour Claude Code

Ouvrir le dépôt SimnUG/Atlas-Territoire dans Claude Code, joindre ce road book, puis coller ce premier message :

Tu travailles dans le projet existant Atlas Territoires,  
dépôt GitHub SimnUG/Atlas-Territoire. Ne crée ni nouveau site, ni nouveau dépôt.  
  
Lis en entier le road book joint, CLAUDE.md et docs/ROADBOOK-MAQUETTE-3D.md.  
Pars de la dernière version de main et réutilise ce qui existe déjà.  
  
Réalise uniquement l'étape 0, sur une branche dédiée :  
- range ce road book dans docs/ROADBOOK-MAQUETTE-3D-PARCELLES.md ;  
- ajoute un renvoi vers lui dans CLAUDE.md ;  
- lance tous les tests ;  
- vérifie que le tableau « Ce qui existe déjà » correspond au code.  
  
Ne modifie aucune page et ne mets rien en ligne.  
Termine par un résumé court en français : ce qui est fait, ce qui diffère  
du road book, et ton plan pour l'étape 1.

Ensuite, une étape à la fois :

Réalise l'étape 1 du road book parcelles, puis arrête-toi.  
Montre-moi ce que je peux essayer et dis-moi ce que tu n'as pas pu vérifier.

Pour les étapes 2 à 5, changer seulement le numéro. Une session locale est préférable à partir de l’étape 3, pour essayer la carte avec le vrai cadastre avant la mise en ligne.
