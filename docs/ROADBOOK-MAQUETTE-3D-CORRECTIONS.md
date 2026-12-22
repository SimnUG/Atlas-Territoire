# Road book 3 : corrections de la maquette 3D

22 déc. 2026 · @Simon

## À lire d’abord

Quatre points changent dans l’outil Maquette 3D d’Atlas Territoires. Tout le reste garde son fonctionnement actuel.

| Point                  | Aujourd’hui                                                     | Demandé                                                                           |
|------------------------|-----------------------------------------------------------------|-----------------------------------------------------------------------------------|
| 1\. Nouvelle recherche | L’ancien terrain et le nouveau s’affichent ensemble, minuscules | Seul le nouveau terrain s’affiche ; l’ancien est dans « Mes maquettes »           |
| 2\. Surfaces           | « Plancher brut », sans coefficient                             | Surface de plancher × 0,9, surface habitable, ratio réglable et détail par niveau |
| 3\. Points             | Point ajouté par double-clic, peu visible                       | Un point visible au milieu de chaque ligne, sans limite                           |
| 4\. Parkings           | Places de 2,50 m                                                | Une ligne blanche tous les 2,75 m et le nombre de places                          |

### Ce qui fait foi

- Pour ces quatre points, ce road book remplace les deux précédents.

- docs/reference/maquette-3d-reference.html ne se modifie pas. Ses anciens calculs et ses places de 2,50 m ne font plus foi.

- Point de départ : la version de main du 22 décembre 2026, commit 17cbd6f, où les 465 tests passent.

## 1. Un seul terrain à la fois

Choisir une nouvelle adresse démarre toujours un nouveau terrain. L’ancien reste dans « Mes maquettes » et disparaît de la carte et de la maquette.

### Cause

Dans public/maquette-3d/choix-terrain.js, la fonction choisirAdresse change l’adresse sans vider les parcelles déjà choisies. Celles de Nantes et de La Roche-sur-Yon sont donc validées ensemble. La maquette recule pour montrer les deux, d’où les deux points minuscules.

Ce comportement vient d’une règle du road book 2 : « Celles déjà choisies restent toujours affichées. » Elle reste vraie quand on déplace la carte. Elle ne s’applique plus après une nouvelle recherche.

### Comportement attendu

| Situation au moment de la recherche                                     | Ce qui se passe                                              |
|-------------------------------------------------------------------------|--------------------------------------------------------------|
| Aucune parcelle choisie                                                 | La carte va à la nouvelle adresse                            |
| Terrain déjà validé, sans changement depuis                             | Il est déjà enregistré ; la sélection se vide, sans question |
| Parcelles choisies mais pas validées, ou modifiées depuis la validation | Une question s’affiche                                       |
| Même adresse que l’adresse actuelle                                     | La carte se recentre, rien ne se vide                        |

### La question

Texte : « Les parcelles choisies ne sont pas validées. Que faire avant de changer de terrain ? »

- **Enregistrer dans « Mes maquettes » :** elles deviennent une maquette sans bâtiment, puis la recherche continue.

- **Ne pas garder :** elles sont retirées, puis la recherche continue. Une maquette déjà enregistrée n’est jamais supprimée.

- **Annuler :** on reste sur le terrain actuel, sans rien perdre.

Si l’enregistrement échoue, le dire et rester sur le terrain actuel.

### À remettre à zéro

- Les parcelles choisies, leur contour, leur liste, leur total et les messages.

- Le lien avec l’ancienne maquette (origine). Sans cela, valider le nouveau terrain pourrait remplacer une ancienne maquette encore vide.

- L’état gardé pour le rechargement de la page. Recharger ne doit pas ramener l’ancien terrain.

### Ce qui ne change pas

- Déplacer la carte à la main garde les parcelles choisies. C’est la façon d’ajouter une parcelle un peu plus loin.

- Deux parcelles séparées par une rue restent possibles.

- Les maquettes déjà mélangées ne sont pas supprimées. Simon les retire lui-même dans « Mes maquettes ».

## 2. Surfaces et ratio

La surface de plancher vaut 90 % de la surface des niveaux. La surface habitable vaut la surface de plancher multipliée par un ratio que Simon saisit.

### Calcul

1.  **Un niveau** = surface du contour du bâtiment.

2.  **Attique ou combles** = un niveau × 0,7.

3.  **Surface de plancher** = (niveaux + attique ou combles) × 0,9.

4.  **Surface habitable** = surface de plancher × ratio.

| Exemple : bâtiment de 30 × 15 m, ratio 0,93 | Un niveau | Un niveau + attique |
|---------------------------------------------|-----------|---------------------|
| Niveaux                                     | 450 m²    | 450 m²              |
| Attique ou combles                          | 0 m²      | 315 m²              |
| Total                                       | 450 m²    | 765 m²              |
| Surface de plancher, × 0,9                  | 405 m²    | 688,5 m²            |
| Surface habitable, × 0,93                   | 376,65 m² | 640,305 m²          |

### Règles

- Le 0,7 s’applique au toit « Attique » et au toit « En pente ». Un toit plat n’ajoute rien.

- Le retrait de l’attique change le dessin, mais plus la surface.

- Si l’attique ou les combles ne peuvent pas être dessinés, ils ne comptent pas et l’alerte actuelle reste affichée.

- L’emprise au sol, les hauteurs et les pourcentages ne changent pas.

- Le calcul garde toutes les décimales. L’écran affiche une décimale au plus : 405 m², 376,7 m².

- Les coefficients 0,7 et 0,9 sont écrits à un seul endroit du code, dans calculs.js.

### Le bouton « Ratio »

- **Place :** dans le bloc « Le projet », avec sa valeur visible, par exemple « Ratio : 0,93 ».

- **Clic :** un champ s’ouvre pour écrire la valeur. Entrée valide, Échap annule.

- **Valeurs acceptées :** de 0,50 à 1,00, avec une virgule ou un point. Une valeur refusée laisse l’ancienne, avec un message.

- **Au départ :** 0,93, pour les nouvelles maquettes et pour celles déjà enregistrées.

### Ratio d’un bâtiment

- Le panneau d’un bâtiment contient un champ « Ratio habitable », qui affiche le ratio du projet.

- Écrire une autre valeur la réserve à ce bâtiment. Un bouton « Reprendre le ratio du projet » revient en arrière.

- Changer le ratio du projet met à jour tous les bâtiments qui n’ont pas de ratio propre.

### Affichage

- **Bâtiment choisi :** emprise, surface de plancher, surface habitable, hauteur totale.

- **Bloc « Le projet » :** les mêmes surfaces, additionnées pour tous les bâtiments, et le bouton « Ratio ».

- Le nom « Plancher brut » disparaît partout.

### Détail par niveau

Le panneau d’un bâtiment donne la surface de plancher et la surface habitable de chaque niveau, sous ses totaux.

| Bâtiment de 30 × 15 m, 2 niveaux + attique | Surface de plancher | Surface habitable |
|--------------------------------------------|---------------------|-------------------|
| RDC                                        | 405 m²              | 376,7 m²          |
| R+1                                        | 405 m²              | 376,7 m²          |
| Attique                                    | 283,5 m²            | 263,7 m²          |
| Total                                      | 1 093,5 m²          | 1 017 m²          |

- **Une ligne par niveau**, du RDC au dernier, puis « Attique » ou « Combles » s’il y en a. Un toit plat n’ajoute pas de ligne.

- **Calcul :** un niveau = contour × 0,9. Attique ou combles = contour × 0,7 × 0,9. La surface habitable utilise le ratio du bâtiment, ou celui du projet.

- **Total :** il vient des valeurs non arrondies et correspond toujours aux totaux du bâtiment. Il peut donc différer de 0,1 m² de la somme des lignes affichées.

- **Volume posé en hauteur :** si la base du bâtiment n’est pas au sol, les lignes s’appellent « Niveau 1 », « Niveau 2 », etc., car ce ne sont pas des RDC.

- **Beaucoup de niveaux :** au-delà de six lignes, le tableau se replie derrière un bouton « Voir tous les niveaux ». Les totaux restent visibles.

- Le tableau suit en direct quand on change la forme, les niveaux, le toit ou le ratio.

### Enregistrement

- Les ratios sont gardés avec la maquette, avec ses variantes et dans le fichier de sauvegarde. « Annuler » les prend en compte.

- Dans bibliotheque.js, controler et objet ne laissent passer que les champs connus. Il faut y ajouter les ratios, sinon ils se perdent à l’import.

- Une ancienne maquette ou une ancienne sauvegarde sans ratio s’ouvre normalement.

## 3. Un point au milieu de chaque ligne

Quand un bâtiment est choisi, chaque ligne de son contour montre un point en son milieu. S’en servir crée un nouvel angle et deux nouvelles lignes, qui ont chacune leur point.

### Geste

- **Glisser le point :** un angle se crée et suit la souris. Les deux nouvelles lignes montrent leur point dès qu’on relâche.

- **Cliquer sans glisser :** l’angle est ajouté sur la ligne, sans changer la forme.

- **Recommencer :** l’opération se répète autant de fois que voulu, sur chaque nouvelle ligne.

- **Aimantation :** la même que pour les coins, par pas de 0,50 m. Alt la désactive.

- **Forme impossible :** si les lignes se croisent, la dernière forme correcte reste, comme aujourd’hui.

- **Annuler :** un seul « Annuler » retire le point et le déplacement.

- **Supprimer un angle :** double-clic dessus, comme aujourd’hui.

### Apparence

| Repère          | Forme                    | Place                               | Effet                 |
|-----------------|--------------------------|-------------------------------------|-----------------------|
| Coin            | Carré, inchangé          | À chaque angle                      | Déplacer l’angle      |
| Nouveau point   | Petit rond avec un « + » | Exactement au milieu de la ligne    | Créer un angle        |
| Pousser le côté | Barrette, inchangée      | Décalée vers l’intérieur du contour | Déplacer tout le côté |

- Le nouveau point et la barrette ne se recouvrent jamais. Au doigt, chacun a une zone de contact d’au moins 32 px.

- Quand une ligne est trop courte à l’écran, la barrette disparaît d’abord, puis le point. Zoomer les fait revenir.

- Les étiquettes de cotes évitent ces repères, comme elles évitent déjà les coins.

### Limites

- « Sans limite » s’entend jusqu’à la longueur minimale actuelle : une ligne de moins de 0,60 m ne se coupe plus, car chaque moitié doit faire au moins 0,30 m.

- Le geste vaut pour les bâtiments, les parkings, les voiries et les espaces verts. Le terrain issu du cadastre ne change pas.

- Un toit en pente demande quatre côtés. Ajouter un angle affiche l’alerte actuelle et retire les combles du calcul.

- Le bouton « Couper un côté » reste, pour couper ailleurs qu’au milieu.

### Dans le code

couperAuMilieu existe déjà dans projet.js, et les poignées sont dessinées dans cotes.js. Le geste s’ajoute dans gestes.js, sans créer un second système.

## 4. Places de parking

Un parking montre une ligne blanche tous les 2,75 m, et le nombre de places se lit dans le panneau.

### Dessin

- Lignes blanches perpendiculaires au bord du parking, longues de 5 m, sur la surface grise. Elles partent du bord, comme sur l’image de Simon.

- L’écart de 2,75 m se mesure d’une ligne à la suivante, le long du bord.

- La première et la dernière ligne ferment la première et la dernière place.

- Les places commencent à un bout du côté. L’espace restant, plus petit que 2,75 m, reste vide.

### Nombre de places

- Une place compte seulement si son rectangle entier, 2,75 × 5 m, tient dans le parking.

- Le dessin et le nombre viennent du même calcul : chaque place comptée se voit, et l’inverse.

- **Une rangée** le long du plus grand côté, si le parking a au moins 5 m de large.

- **Deux rangées** face à face, à partir de 15 m de large : 5 m de places, 5 m de circulation, 5 m de places.

| Parking    | Places |
|------------|--------|
| 27,5 × 5 m | 10     |
| 30 × 12 m  | 10     |
| 30 × 16 m  | 20     |
| 25 × 15 m  | 18     |

### Parkings qui n’ont pas quatre côtés

Aujourd’hui, ils n’ont aucune ligne et leur nombre de places est une simple division par 25 m². Avec les nouveaux points, ces formes seront plus fréquentes.

- Les lignes et le comptage s’appliquent donc à toutes les formes, avec les mêmes règles.

- La division par 25 m² disparaît.

- Aucune ligne ne dépasse du contour, et deux places ne se recouvrent jamais.

### Affichage

- Panneau du parking : « Places de stationnement ».

- Bloc « Le projet » : le total de tous les parkings.

- Les lignes et le nombre suivent en direct quand on étire le parking.

## Les étapes

Claude Code réalise une étape à la fois, sur une branche. La correction du terrain passe en premier, car elle peut mélanger deux projets.

| Étape               | Résultat attendu                                                                       | Contrôle                                                  |
|---------------------|----------------------------------------------------------------------------------------|-----------------------------------------------------------|
| 0\. Préparer        | Branche dédiée, road book dans docs/, renvoi dans CLAUDE.md                            | Les tests actuels passent                                 |
| 1\. Terrain         | Une nouvelle recherche n’affiche que le nouveau terrain                                | Le parcours Nantes puis La Roche-sur-Yon du jeu d’essai   |
| 2\. Surfaces        | Nouveau calcul, surface habitable, ratio du projet et des bâtiments, détail par niveau | Le tableau des surfaces du jeu d’essai                    |
| 3\. Points          | Un point au milieu de chaque ligne, répétable                                          | Souris et doigt, dix points de suite sur un même bâtiment |
| 4\. Parkings        | Lignes tous les 2,75 m et nombre de places                                             | Le tableau des parkings, puis un parking à cinq côtés     |
| 5\. Mettre en ligne | Les quatre corrections sur Atlas                                                       | Accord de Simon, puis essai sur le site                   |

### Tests à mettre à jour

Des tests actuels vérifient l’ancien plancher et les places de 2,50 m dans tests/maquette-3d.test.js. Ils changent avec les valeurs du jeu d’essai. Aucun autre test ne doit être modifié pour passer.

### Une étape est finie quand

- [ ] tous les tests passent, anciens et nouveaux ;

- [ ] le geste ou le parcours est essayé dans un vrai navigateur ;

- [ ] une maquette enregistrée avant la correction s’ouvre sans rien perdre ;

- [ ] Simon a reçu un court résumé : ce qui change, ce qui n’a pas été vérifié.

## Jeu d’essai

Les surfaces sont calculées avec le ratio 0,93. Sauf indication contraire, chaque ligne repart du bouton « Exemple ».

### Terrain

- [ ] Chercher « 12 Boulevard Gisèle Halimi, Nantes », choisir une parcelle, valider, dessiner un bâtiment.

- [ ] Cliquer sur « Changer de terrain », sans revenir à l’accueil d’Atlas.

- [ ] Chercher « Rue du Président de Gaulle, La Roche-sur-Yon », choisir une parcelle, valider.

- [ ] La maquette ne montre que La Roche-sur-Yon, à une taille normale.

- [ ] « Mes maquettes » contient les deux terrains. Celui de Nantes a gardé son bâtiment.

- [ ] Refaire le parcours sans valider le premier terrain, avec chacune des trois réponses à la question.

- [ ] Recharger la page après la seconde recherche : l’ancien terrain ne revient pas.

### Surfaces

| Action                                          | Surface de plancher    | Surface habitable |
|-------------------------------------------------|------------------------|-------------------|
| Exemple au départ : 744 m², 3 niveaux + attique | 2 477,52 m²            | 2 304,09 m²       |
| Un niveau de plus                               | 3 147,12 m²            | 2 926,82 m²       |
| Toit plat                                       | 2 008,80 m²            | 1 868,18 m²       |
| Retrait de l’attique : 3 m                      | 2 477,52 m², inchangée | 2 304,09 m²       |
| Retrait de l’attique : 7 m, avec alerte         | 2 008,80 m²            | 1 868,18 m²       |
| Côté A : 39 → 42 m                              | 2 597,40 m²            | 2 415,58 m²       |
| Projet vide, puis Maison                        | 122,40 m²              | 113,83 m²         |
| Projet vide, puis En U                          | 1 814,40 m²            | 1 687,39 m²       |
| Bâtiment de 30 × 15 m, un niveau, toit plat     | 405 m²                 | 376,65 m²         |
| Le même, avec le ratio 0,90                     | 405 m²                 | 364,50 m²         |

- [ ] Changer le ratio, enregistrer, exporter, importer : la valeur est retrouvée.

- [ ] Donner un ratio propre à un bâtiment, puis changer celui du projet : ce bâtiment garde le sien.

### Détail par niveau

Bâtiment A de l’exemple au départ, avec le ratio 0,93 :

| Niveau                  | Surface de plancher | Surface habitable |
|-------------------------|---------------------|-------------------|
| RDC, R+1 et R+2, chacun | 669,60 m²           | 622,73 m²         |
| Attique                 | 468,72 m²           | 435,91 m²         |
| Total                   | 2 477,52 m²         | 2 304,09 m²       |

- [ ] Ajouter un niveau : une ligne R+3 apparaît, avec 669,60 m² de plancher.

- [ ] Passer en toit plat : la ligne « Attique » disparaît.

- [ ] Poser une Maison : deux lignes, RDC à 72 m² et Combles à 50,40 m² de plancher.

- [ ] Donner un ratio propre au bâtiment : toutes ses lignes changent, pas celles des autres.

### Points

- [ ] Un rectangle a 4 points de milieu. Après un premier angle ajouté, il y en a 5.

- [ ] Ajouter dix angles de suite, puis cliquer dix fois sur « Annuler » : la forme de départ revient.

- [ ] Pousser un côté entier fonctionne toujours.

### Parkings

- [ ] Exemple au départ, parking de 29,5 × 10 m : 10 places, au lieu de 11 aujourd’hui.

- [ ] Mesurer entre deux lignes avec l’outil « Mesurer » : 2,75 m.

- [ ] Ajouter un angle au parking : les lignes et le nombre restent justes.

## Choix à confirmer

Ces choix complètent la demande de Simon. Claude Code les applique tels quels, sauf correction dans ce document.

- [ ] Le ratio vaut 0,93 au départ et accepte de 0,50 à 1,00.

- [ ] Les combles d’un toit en pente comptent pour 0,7 niveau, comme l’attique.

- [ ] Une place de parking fait 5 m de long.

- [ ] La circulation entre deux rangées fait 5 m. À augmenter si Simon utilise une autre largeur.

- [ ] Les points de milieu servent aussi aux parkings, voiries et espaces verts.

Le coefficient 0,9 et le ratio donnent une estimation de faisabilité. Ils ne remplacent pas le calcul réglementaire de la surface de plancher, ni un relevé des surfaces habitables.

## Messages pour Claude Code

Ouvrir le dépôt SimnUG/Atlas-Territoire dans Claude Code, joindre ce road book, puis coller ce premier message :

Tu travailles dans le projet existant Atlas Territoires,  
dépôt GitHub SimnUG/Atlas-Territoire. Ne crée ni nouveau site, ni nouveau dépôt.  
  
Lis en entier le road book 3 joint, CLAUDE.md et les deux road books  
de docs/. Pour les quatre points du road book 3, c'est lui qui fait foi.  
Pars de la dernière version de main.  
  
Réalise les étapes 0 et 1, sur une branche dédiée :  
- range ce road book dans docs/ROADBOOK-MAQUETTE-3D-CORRECTIONS.md  
et ajoute un renvoi vers lui dans CLAUDE.md ;  
- reproduis d'abord le problème des deux terrains avec un test qui échoue ;  
- corrige-le, puis lance tous les tests.  
  
Ne mets rien en ligne.  
Termine par un résumé court en français : la cause, la correction,  
ce que je peux essayer et ce que tu n'as pas pu vérifier.

Ensuite, une étape à la fois :

Réalise l'étape 2 du road book 3, puis arrête-toi.  
Montre-moi ce que je peux essayer et dis-moi ce que tu n'as pas pu vérifier.

Pour les étapes 3 à 5, changer seulement le numéro.
