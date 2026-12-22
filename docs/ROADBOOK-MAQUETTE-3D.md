# Road book de la maquette 3D Atlas

22 déc. 2026 · @Simon

## À lire d’abord

L’outil sert à poser, modifier et coter librement des bâtiments en 3D sur un terrain. Il doit reproduire la maquette « Maquette 3D cotée » du 22 décembre 2026, puis remplacer ses parcelles fictives par celles d’Atlas Territoires.

- **Utilisateur :** Simon, développeur foncier, seul. L’accès est privé.
- **Fichier de référence :** maquette-3d-reference.html, livré avec ce road book. C’est le code complet de la maquette.
- **Qui fait foi :** le fichier de référence pour l’écran, les gestes, les valeurs et les calculs. Ce road book pour l’intégration dans Atlas et l’ordre des étapes.
- **Règle de conformité :** aucune fonction, aucun texte et aucune valeur ne change sans l’accord de Simon. Une amélioration se propose, elle ne se glisse pas dans une étape.
- **Pas de lecture du PLU :** Simon a déjà ses données d’urbanisme. L’outil ne bloque et ne juge aucun projet.

## L’écran

L’outil tient sur une seule page en quatre zones : un bandeau en haut, les outils à gauche, la scène au centre et le panneau à droite. Sous 860 px de large, les zones s’empilent dans cet ordre.

| Zone    | Contenu, dans l’ordre                                                                                                         |
|---------|-------------------------------------------------------------------------------------------------------------------------------|
| Bandeau | Titre · vues 3D, Dessus, Façade · Annuler, Rétablir · Projet vide, Exemple · quatre cases de cotes                            |
| Outils  | Choisir, Parcelles, Mesurer · Barre, En L, En U, Plot, Maison, Forme libre · Parking, Voirie, Espace vert, Arbre, Mon terrain |
| Scène   | Maquette 3D, cotes et poignées par-dessus · zoom +, zoom −, Tout voir · une phrase d’aide qui change avec l’outil             |
| Panneau | Propriétés de l’élément choisi · bloc « Le projet » toujours visible en bas                                                   |

### Les trois vues

- **3D :** vue en perspective, orientée sur le terrain.
- **Dessus :** vue sans perspective, alignée sur le terrain. C’est la vue la plus précise pour implanter.
- **Façade :** vue de face sans perspective. Chaque nouveau clic passe à la façade suivante, sur quatre. Les bâtiments voisins sont masqués.

### Le bloc « Le projet »

Il affiche cinq totaux : terrain, emprise bâtie, plancher brut, espaces verts et stationnement. L’emprise et les espaces verts portent aussi leur pourcentage du terrain.

### Le style

- Volumes blancs sur sol clair, police Inter, rose #d50a71 pour l’élément choisi et les commandes actives.
- Thèmes clair et sombre, suivis automatiquement.
- Fenêtres schématiques sur les façades, ombres portées, arbres simplifiés.

## Les objets

La maquette contient six types d’objets : bâtiment, terrain, espace vert, voirie, parking et arbre. Tous sont des contours en mètres, sauf l’arbre, qui est un point.

### Formes de bâtiment prêtes à poser

Un bâtiment ajouté arrive au centre du terrain, aligné sur son plus grand côté. Il s’appelle « Bâtiment A », puis B, C, etc.

| Forme       | Dimensions de départ                   | Emprise        | Niveaux | Toit     |
|-------------|----------------------------------------|----------------|---------|----------|
| Barre       | 30 × 12 m                              | 360 m²         | 3       | Plat     |
| En L        | 28 × 26 m, ailes de 12 m               | 504 m²         | 3       | Plat     |
| En U        | 34 × 24 m, ailes de 11 m, fond de 12 m | 672 m²         | 3       | Plat     |
| Plot        | 17 × 17 m                              | 289 m²         | 3       | Plat     |
| Maison      | 10 × 8 m                               | 80 m²          | 1       | En pente |
| Forme libre | Points posés un par un                 | Selon le tracé | 3       | Plat     |

### Propriétés d’un bâtiment

| Propriété               | Départ           | Limites                           |
|-------------------------|------------------|-----------------------------------|
| Nom                     | Bâtiment A       | 60 caractères                     |
| Niveaux, hors attique   | 3                | 1 à 20                            |
| Rez-de-chaussée         | 3,00 m           | 2 à 12 m                          |
| Étage courant           | 2,80 m           | 2 à 8 m                           |
| Toit                    | Plat             | Plat, attique, en pente           |
| Retrait attique         | 2,00 m           | 0,20 à 12 m                       |
| Pente du toit           | 35°              | 5 à 60°                           |
| Hauteur de la base      | 0,00 m           | 0 à 60 m                          |
| Orientation             | Celle du terrain | Libre, affichée entre −90° et 90° |
| Longueur de chaque côté | Selon la forme   | 0,30 m au minimum                 |

- **Attique :** un niveau de plus, en retrait sur tout le contour. Si le retrait est trop grand, l’attique disparaît et le panneau affiche « Retrait trop grand pour cette forme. »
- **Toit en pente :** seulement pour un contour à quatre côtés, avec le faîtage dans le sens de la longueur.
- **Hauteur de la base :** elle permet de poser un volume sur un autre.

### Autres objets

- **Terrain :** il vient des parcelles regroupées ou d’un tracé libre avec « Mon terrain ». Un nouveau tracé remplace le terrain précédent.
- **Parking, voirie, espace vert :** surfaces tracées point par point.
- **Arbre :** 7 m de haut à la pose, réglable de 2 à 30 m.

## Les gestes

Tout se modifie directement dans la scène, et chaque modification peut être annulée.

| Geste                                        | Effet                                       |
|----------------------------------------------|---------------------------------------------|
| Cliquer sur un objet                         | Le choisir et ouvrir ses propriétés         |
| Glisser un bâtiment ou un arbre              | Le déplacer                                 |
| Glisser une surface déjà choisie             | La déplacer                                 |
| Glisser la poignée d’un côté                 | Pousser ou tirer ce côté                    |
| Glisser la poignée carrée d’un coin          | Déplacer ce coin                            |
| Glisser la poignée ronde fléchée             | Tourner autour du centre                    |
| Glisser la flèche verticale                  | Ajouter ou retirer des niveaux entiers      |
| Double-cliquer un coin                       | Le supprimer, s’il en reste au moins trois  |
| Double-cliquer la poignée d’un côté          | Ajouter un point au milieu                  |
| « Couper un côté », puis cliquer sur un côté | Ajouter un point à cet endroit              |
| Glisser dans le vide                         | Tourner la vue ; la déplacer en vue Dessus  |
| Clic droit ou Maj + glisser                  | Déplacer la vue                             |
| Molette, ou deux doigts                      | Zoomer ; deux doigts déplacent aussi la vue |

### Règles de déformation

- **Pousser un côté :** les côtés voisins gardent leur direction et s’allongent.
- **Créer un décroché :** si le côté voisin est dans l’alignement, pousser ajoute une marche. On coupe donc un côté, puis on pousse une moitié.
- **Forme impossible :** un contour dont les côtés se croisent est refusé, et la dernière forme correcte reste affichée.

### Aimantation

- Les déplacements avancent par pas de **0,50 m**, dans l’axe du terrain.
- Un coin s’aligne sur ses voisins à moins de **0,70 m**.
- La rotation accroche tous les **15°** par rapport au terrain, sinon elle avance degré par degré.
- Maintenir **Alt** désactive l’aimantation.

### Tracer une forme

On pose les points un par un. La longueur de chaque côté s’affiche pendant le tracé. On ferme en cliquant sur le premier point, avec « Terminer la forme » ou avec Entrée. Retour arrière efface le dernier point.

### Clavier

| Touche                                | Effet                                        |
|---------------------------------------|----------------------------------------------|
| Ctrl + Z · Ctrl + Maj + Z ou Ctrl + Y | Annuler · rétablir                           |
| Ctrl + D                              | Dupliquer, décalé de 3 m (4 m pour un arbre) |
| Suppr                                 | Supprimer l’objet choisi                     |
| Flèches · Maj + flèches               | Déplacer de 0,10 m · de 1 m                  |
| Échap                                 | Quitter l’outil en cours                     |

Sur Mac, Cmd remplace Ctrl.

## Les cotes

Les cotes sont la fonction centrale : elles s’affichent sur la maquette, et on clique dessus pour saisir une valeur exacte. Elles sont en mètres, avec deux décimales et une virgule.

| Cote                             | Affichage                                | Quand on saisit une valeur                                                                  |
|----------------------------------|------------------------------------------|---------------------------------------------------------------------------------------------|
| Longueur d’un côté               | Noire, à l’extérieur du contour          | Le côté prend cette longueur ; la suite du contour s’ajuste                                 |
| Hauteur totale                   | Noire, verticale ; absente en vue Dessus | La hauteur d’étage change, ou celle du rez-de-chaussée s’il n’y a qu’un niveau sans attique |
| Distance à une limite du terrain | Rose, en pointillés                      | Le bâtiment entier se déplace                                                               |
| Distance à un autre bâtiment     | Rose, en pointillés                      | Le bâtiment choisi se déplace                                                               |
| Côté du terrain                  | Grise                                    | Non modifiable ici ; choisir le terrain pour le corriger                                    |
| Mesure entre deux points         | Noire, ajoutée avec « Mesurer »          | Un clic l’efface                                                                            |

### Cases du bandeau

- **Cotes du bâtiment :** cochée au départ.
- **Distances aux limites :** cochée au départ.
- **Cotes du terrain :** décochée au départ.
- **Toutes les cotes :** décochée au départ. Elle ajoute les cotes des autres objets.

### Règles d’affichage

- La distance à une limite part du coin le plus proche, perpendiculairement à cette limite. Elle n’apparaît que si le trait ne traverse ni le bâtiment ni une autre limite, et jusqu’à 45 m.
- La distance entre deux bâtiments est la plus courte, jusqu’à 40 m.
- Les étiquettes se décalent pour ne pas se recouvrir, et évitent les poignées.
- Entrée valide la saisie, Échap l’abandonne. Une valeur impossible est refusée avec un message, et l’ancienne reste.
- « Mesurer » accroche les coins des bâtiments, en bas et en haut. La mesure se fait dans l’espace, hauteur comprise.

## Le terrain et les parcelles

Avec l’outil « Parcelles », un clic ajoute ou retire une parcelle, et le terrain se redessine aussitôt en un seul contour.

- Les parcelles retenues passent en rose. La phrase d’aide donne la surface totale.
- Les limites communes disparaissent du contour. Les points alignés sont fusionnés.
- Des parcelles qui ne se touchent pas forment plusieurs terrains : « Terrain 1 », « Terrain 2 ». L’aide indique le nombre de morceaux.
- Le bâti existant d’une parcelle retenue est masqué.
- Les bâtiments déjà posés restent en place quand on change les parcelles.
- Le terrain se modifie ensuite comme une forme : coins, côtés et longueurs exactes.
- Un bâtiment qui sort du terrain affiche « Ce bâtiment dépasse du terrain. » C’est une information, pas un blocage.

### Exemple fourni

L’exemple contient 12 parcelles fictives. Trois sont regroupées au départ : AB 101, AB 102 et AB 103. Le bouton « Exemple » le recharge, et « Projet vide » efface tout ; les deux s’annulent avec « Annuler ».

## Les calculs

Les surfaces se recalculent à chaque modification, à partir des contours extérieurs.

| Résultat                   | Calcul                                                        |
|----------------------------|---------------------------------------------------------------|
| Emprise d’un bâtiment      | Surface de son contour                                        |
| Plancher brut              | Emprise × niveaux + surface de l’attique                      |
| Hauteur sans toit          | Rez-de-chaussée + (niveaux − 1) × étage courant               |
| Hauteur avec attique       | Hauteur sans toit + un étage courant                          |
| Hauteur avec toit en pente | Hauteur sans toit + tan(pente) × moitié de la largeur moyenne |
| Emprise bâtie du projet    | Somme des emprises des bâtiments posés au sol                 |
| Espaces verts              | Somme des surfaces tracées                                    |
| Pourcentages               | Surface ÷ surface du terrain                                  |

### Places de stationnement

Un parking à quatre côtés est dessiné avec des places de 2,50 × 5 m, rangées le long de son grand côté.

- Largeur de 15 m ou plus : deux rangées.
- Largeur de 5 à 15 m : une rangée.
- Largeur de moins de 5 m : aucune place.
- Parking avec un autre nombre de côtés : surface ÷ 25 m², arrondie vers le bas, sans places dessinées.

### Ce que ces calculs ne font pas

- Le plancher brut n’est pas une surface de plancher réglementaire : ni murs, ni circulations, ni vides ne sont déduits.
- Les combles d’un toit en pente ne sont pas comptés.
- Un volume dont la base est au-dessus du sol n’entre pas dans l’emprise du projet, même en porte-à-faux.
- Deux bâtiments qui se chevauchent au sol sont comptés deux fois.
- Un espace vert ou un parking placé sous un bâtiment garde toute sa surface.

## Intégration dans Atlas

L’outil est une page indépendante du projet Atlas Territoires, avec son propre dossier et ses propres tests. Il reste hors du menu jusqu’à la validation de Simon.

### Le projet existant

- Dépôt : SimnUG/Atlas-Territoire. Une fusion dans main met le site en ligne sur Render.
- Node.js 22, serveur HTTP natif dans server.js, sans framework. Pages en HTML, CSS et JavaScript simples dans public/.
- npm test lance les tests, npm run prestart vérifie la syntaxe. L’installation lance aussi les tests.
- Le mot de passe est géré par site-auth.js. Si ATLAS_PUBLIC_ACCESS vaut true, toutes les pages sauf /prive sont publiques.

### Fichiers à créer

| Fichier                                   | Rôle                                               |
|-------------------------------------------|----------------------------------------------------|
| docs/ROADBOOK-MAQUETTE-3D.md              | Ce road book                                       |
| docs/reference/maquette-3d-reference.html | La maquette, jamais modifiée                       |
| public/maquette-3d.html                   | La page de l’outil                                 |
| public/maquette-3d/                       | Le code : géométrie, scène, cotes, gestes, panneau |
| tests/maquette-3d.test.js                 | Les tests de géométrie et de calcul                |

### Points techniques à respecter

- **Accès :** la page maquette-3d.html et son dossier demandent toujours le mot de passe, même si ATLAS_PUBLIC_ACCESS vaut true. Un test le vérifie.
- **Bibliothèque 3D :** la maquette utilise three.js 0.128.0. Garder cette version pour l’étape 1, et la servir depuis Atlas plutôt que depuis un site extérieur. La route /vendor actuelle n’accepte que Leaflet.
- **Parcelles réelles :** l’Étude graphique sait déjà en choisir jusqu’à 30, avec /api/parcelle-cadastre. POST /api/recherche-fonciere/contours renvoie des contours à partir des références.
- **Conversion en mètres :** les contours arrivent en longitude et latitude. Les convertir dans un repère local en mètres centré sur le terrain, et garder ce centre avec le projet.
- **Regroupement :** la maquette fusionne des parcelles dont les points communs sont identiques au centimètre. Le cadastre réel a de petits écarts et des points d’un seul côté. Il faut donc une vraie union de contours, avec une tolérance.
- **Surface :** afficher la surface calculée et la contenance cadastrale séparément si elles diffèrent.
- **Enregistrement :** dans le navigateur, comme la maquette. Un seul projet, sauvegardé à chaque modification, avec 80 retours en arrière.

## Les étapes

Une étape à la fois : Claude Code la réalise, la teste, puis Simon l’essaie avant de passer à la suivante.

| Étape                | Résultat attendu                                                                                                        | Contrôle                                                                         |
|----------------------|-------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------|
| 0\. Préparer         | Dépôt privé, road book et référence dans docs/, fichier CLAUDE.md, branche dédiée                                       | Les tests actuels d’Atlas passent                                                |
| 1\. Reproduire       | La maquette fonctionne dans Atlas avec les parcelles fictives, protégée et hors du menu                                 | Tout le jeu d’essai passe ; comparaison écran par écran avec la référence        |
| 2\. Sécuriser        | Géométrie et calculs isolés, avec leurs tests automatiques                                                              | Chaque ligne du jeu d’essai a son test                                           |
| 3\. Vraies parcelles | Bouton « Ouvrir la maquette 3D » dans l’Étude graphique ; les parcelles choisies et leurs voisines remplacent l’exemple | Trois terrains réels choisis par Simon, dont un avec des parcelles mal jointives |
| 4\. Vrais voisins    | Les bâtiments voisins viennent de la BD TOPO de l’IGN, avec leur hauteur                                                | Trois adresses vérifiées à l’œil ; hauteur absente signalée, jamais inventée     |
| 5\. Ouvrir l’accès   | L’outil apparaît dans le menu d’Atlas                                                                                   | Accord de Simon                                                                  |

Les étapes 1 et 2 n’ajoutent aucune fonction. Les étapes 3 et 4 remplacent seulement les données fictives.

### Une étape est finie quand

- [ ] les tests d’Atlas et ceux de l’outil passent ;
- [ ] les gestes sont essayés dans un vrai navigateur, à la souris et au doigt ;
- [ ] aucune erreur n’apparaît dans la console ;
- [ ] les autres pages d’Atlas fonctionnent comme avant ;
- [ ] Simon a reçu un court résumé : ce qui change, ce qui n’a pas été vérifié.

## Jeu d’essai

Ces valeurs ont été relevées sur la maquette le 22 décembre 2026. Chaque ligne repart de l’exemple, sauf indication contraire.

### Exemple au départ

| Élément               | Valeur                                             |
|-----------------------|----------------------------------------------------|
| Terrain               | 2 052 m²                                           |
| Emprise bâtie         | 744 m², 36 %                                       |
| Plancher brut         | 2 696 m²                                           |
| Espaces verts         | 272 m², 13 %                                       |
| Stationnement         | 11 places                                          |
| Bâtiment A            | 3 niveaux + attique, 11,40 m, orientation −5,7°    |
| Côtés A à F           | 39 · 12 · 27 · 23 · 12 · 35 m                      |
| Distances aux limites | 5,00 · 7,00 · 13,00 · 12,00 · 9,17 · 2,93 · 4,00 m |

### Modifications

| Action                              | Résultat attendu                                                                         |
|-------------------------------------|------------------------------------------------------------------------------------------|
| Côté A : 39 → 42 m                  | Côté C à 30 m · emprise 780 m² · plancher 2 828 m² · distance de 7,00 m réduite à 4,00 m |
| Puis distance de 5,00 → 3,50 m      | La distance opposée passe de 13,00 à 14,50 m ; les surfaces ne changent pas              |
| Un niveau de plus                   | Plancher 3 440 m² · hauteur 14,20 m                                                      |
| Toit plat                           | Plancher 2 232 m² · hauteur 8,60 m                                                       |
| Retrait attique : 3 m               | Plancher 2 568 m² · hauteur 11,40 m                                                      |
| Retrait attique : 7 m               | Alerte · plancher 2 232 m² · hauteur 8,60 m                                              |
| Rez-de-chaussée : 3,50 m            | Hauteur 11,90 m                                                                          |
| Hauteur de la base : 3 m            | Emprise bâtie du projet 0 m² · plancher 2 696 m²                                         |
| Ajouter la parcelle AB 104          | Terrain 2 829 m² · emprise 26 % · espaces verts 10 %                                     |
| Supprimer le bâtiment, puis annuler | Retour exact aux valeurs de départ                                                       |
| Projet vide, puis Maison            | Emprise 80 m² · plancher 80 m² · hauteur 5,80 m                                          |
| Projet vide, puis En U              | Emprise 672 m² · plancher 2 016 m² · hauteur 8,60 m                                      |
| Recharger la page                   | Le projet en cours est retrouvé                                                          |

## Hors périmètre et points à préciser

Ces fonctions n’existent pas dans la maquette. Claude Code ne les développe pas sans une demande de Simon.

- Plusieurs projets enregistrés, ou un projet retrouvé sur un autre ordinateur
- Export PDF, image, DXF ou fichier de sauvegarde
- Relief du terrain : le sol est plat
- Plans d’étage et découpage en logements
- Sous-sol
- Règles du PLU et contrôle automatique
- Calcul du prix du terrain : c’est l’objet de la maquette « Opportunité foncière »

### Limites connues de la maquette

- Les gestes au doigt sont prévus, mais n’ont pas été testés sur un vrai téléphone.
- Le projet disparaît si les données du navigateur sont effacées.
- Avec « Toutes les cotes », la vue 3D devient très chargée ; la vue Dessus reste lisible.

### À décider par Simon

- [ ] Claude Code peut-il mettre en ligne seul quand les contrôles passent, ou doit-il demander ?
- [ ] Quels trois terrains réels serviront de test à l’étape 3 ?
- [ ] Quelle fonction hors périmètre viendra en premier, une fois l’étape 5 finie ?

## Démarrer avec Claude Code

Ouvrir le projet Atlas dans Claude Code, joindre ce road book et maquette-3d-reference.html, puis coller ce message :

```text
Lis en entier le road book et maquette-3d-reference.html.
Le résultat doit correspondre exactement à cette maquette.

Réalise uniquement l'étape 0, sur une branche dédiée :
- vérifie que le dépôt est privé ; sinon, arrête-toi et dis-le-moi ;
- range le road book et la référence dans docs/ ;
- crée CLAUDE.md avec les règles permanentes du road book ;
- lance les tests actuels d'Atlas.

Ne modifie aucune page existante et ne mets rien en ligne.
Termine par un résumé court en français : ce qui est fait, ce qui bloque,
et ton plan pour l'étape 1.
```

Pour la suite, une phrase suffit : « Réalise l’étape 1 du road book. »

### Règles permanentes pour CLAUDE.md

```markdown
# Atlas Territoires
- Parler français, simplement. Simon n'est pas développeur.
- Node.js 22, sans framework. Pages simples dans public/.
- Une fusion dans main met le site en ligne : branche, tests, puis demande.
- Lancer npm test et npm run prestart avant chaque demande de fusion.
- Jamais de mot de passe, de clé ou de fichier .env dans le dépôt.
- Simon saisit lui-même les réglages secrets dans Render.
- Ne jamais inventer une donnée : si une source manque, le dire à l'écran.
- Demander avant toute dépense, suppression de données ou changement d'accès.
- Maquette 3D : suivre docs/ROADBOOK-MAQUETTE-3D.md.
docs/reference/maquette-3d-reference.html fait foi et ne se modifie pas.
```
