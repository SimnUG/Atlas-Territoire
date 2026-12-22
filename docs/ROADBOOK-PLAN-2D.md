# Road book : plan 2D par niveau et variantes

22 déc. 2026 · Simon

## À lire d’abord

Chaque terrain ouvert dans la Maquette 3D d’Atlas Territoires reçoit un **plan 2D** : un plan par niveau, que Simon aménage en logements. Un terrain peut avoir plusieurs variantes d’aménagement, chacune avec sa SHAB (surface habitable).

Ce road book concerne le projet existant **Atlas Territoires**, dépôt GitHub SimnUG/Atlas-Territoire. Il ne crée ni nouveau site, ni nouveau dépôt.

| Demande de Simon | Résultat |
|---|---|
| Plan 2D sur chaque terrain | Tout bâtiment, sur tout terrain du 44 et du 85, a un plan par niveau |
| Passer facilement de la 3D à la 2D | Un bouton rose, à la même place dans les deux vues |
| Attique aménageable | L’attique est un niveau comme les autres |
| Variantes d’aménagement | Un menu change de variante sans créer de nouveau projet |
| SHAB par variante | Chaque variante calcule la sienne, visible dans le menu |
| Logements rangés par typologie | Un onglet par typologie, qui s’ouvre sur ses appartements |
| Granulométrie | Nombre, typologies et surfaces moyennes ; « Appliquer » compose l’étage |
| Bouton « Balcon » | Balcons hors de l’emprise, ou dans l’emprise devant les séjours s’il est coché |

### Ce qui fait foi

- **La maquette :** le fichier plan-2d-reference.html, joint à ce road book. Il se range dans docs/reference/ et ne se modifie pas. Textes, couleurs, places des boutons et gestes viennent de lui.
- **Ce road book :** il complète la maquette sur l’enregistrement, les vrais terrains et les contrôles. En cas de désaccord, il passe avant elle.
- **Les trois road books précédents :** ils restent valables pour tout le reste. Celui-ci passe avant eux sur le bandeau.
- **Point de départ :** la version de main du 22 décembre 2026, commit 8b00f9f, où les 500 tests passent.

L’aménagement montré dans la maquette est fictif. Il ne sert que pour les contrôles et n’apparaît jamais sur un vrai terrain.

### Valable pour tous les projets

Tout ce road book s’applique à **n’importe quel projet** de Simon dans Atlas, pas seulement à l’exemple de la maquette : plan 2D, attique, variantes, onglets par typologie, granulométrie et balcons.

- **Terrains :** tous ceux du 44 et du 85, nouveaux ou déjà enregistrés dans « Mes maquettes ».
- **Bâtiments :** tous ceux du terrain, quels que soient leur nom, leur position, leur orientation et leur nombre d’étages.
- **Aucune valeur de l’exemple dans l’outil :** ni dimensions, ni nom « Bâtiment A », ni place de l’escalier, ni aménagement. Tout se calcule à partir du bâtiment dessiné par Simon.
- **Toutes les formes :** « Appliquer » compose tout bâtiment que Simon peut dessiner en 3D, forme libre comprise. La forme n’est jamais un motif de refus (partie 5).

### Des réglages propres à chaque bâtiment

La granulométrie appartient à **un niveau, d’un bâtiment, d’une variante, d’un projet**. Changer l’un ne change jamais les autres.

- Chaque niveau garde son nombre de logements, sa répartition, ses surfaces moyennes et son choix de balcon.
- Deux bâtiments d’un même terrain peuvent avoir des granulométries différentes.
- Le formulaire montre toujours les réglages du bâtiment et du niveau affichés.
- Ces réglages s’enregistrent avec le projet et reviennent à sa réouverture, comme dans les fichiers téléchargés.
- Un bâtiment neuf commence sans réglage : tous les nombres sont à 0.

## 1. Le bandeau et le passage de la 3D à la 2D

Le bouton rose « Plan 2D » remplace « Changer de terrain », « Projet vide » et « Exemple ». En 2D, il devient « Vue 3D ».

| Place dans le bandeau | En 3D | En 2D |
|---|---|---|
| 1 | 3D, Dessus, Façade | Menu des variantes : nom et SHAB |
| 2 | Annuler, Rétablir (dessin 3D) | Annuler, Rétablir (plan) |
| 3 | Mes maquettes, Nouvelle variante | Mes maquettes |
| 4 | **Plan 2D**, rose | **Vue 3D**, rose |
| 5 | Cases des cotes | Cotes, Surfaces, Mobilier, Couleurs des logements |

### Règles

- « Plan 2D » ouvre le bâtiment choisi en 3D ; sans choix, le dernier affiché en 2D, ou à défaut le premier.
- Cliquer sur une ligne du tableau « détail par niveau », en 3D, ouvre directement le plan de ce niveau.
- « Vue 3D » retrouve la vue 3D telle qu’elle était, avec le même bâtiment choisi.
- Sans bâtiment sur le terrain, le bouton affiche : « Dessiner d’abord un bâtiment en 3D : le plan 2D part de son contour. »
- En 2D, aucun raccourci clavier n’agit sur le dessin 3D. Suppr ne doit jamais effacer un bâtiment caché.

### Les trois boutons retirés

- **Changer de terrain :** se fait par « Mes maquettes », qui ouvre aussi la recherche d’adresse. Vérifier que l’on peut encore corriger les parcelles d’un terrain déjà ouvert. Si ce chemin n’existe plus, le dire à Simon avant de continuer.
- **Projet vide :** retiré sans remplacement. Un bâtiment s’efface avec « Supprimer ».
- **Exemple :** retiré du bandeau. L’exemple fictif reste utilisable par les tests.

## 2. Les niveaux, attique compris

L’attique est un étage habitable, pas un toit. Tous les outils y fonctionnent comme au R+1 : murs, portes, balcons, logements, surfaces et copie.

| Niveau | Contour du plan |
|---|---|
| RDC et étages courants | Contour du bâtiment 3D |
| Attique | Contour du bâtiment, réduit du « Retrait attique » réglé en 3D |
| Combles (toit en pente) | Contour du bâtiment |

### Règles

- Les niveaux s’empilent en haut à gauche, l’attique au-dessus et le RDC en bas. Un clic change de niveau et garde le zoom.
- Un terrain à plusieurs bâtiments affiche une liste « Bâtiment affiché » en bas du panneau.
- Sur un vrai terrain, un niveau commence vide : la façade, et une seule pièce sans nom. Atlas n’invente aucun aménagement.
- Un niveau vide propose « Partir du R+1 », et ainsi de suite pour chaque niveau déjà dessiné.
- « Copier ce niveau vers » remplace le niveau choisi. « Annuler » le rend. Les logements 101, 102… deviennent 201, 202…
- Copier vers un niveau plus petit coupe ce qui dépasse et le dit à l’écran. Les pièces gardent leur nom et leur logement.
- En attique, un balcon s’appelle « Terrasse ».
- En combles, un message prévient : « Combles : la surface sous 1,80 m de hauteur n’est pas encore retirée de la SHAB. »

### Quand le nombre d’étages change en 3D

- L’attique garde son plan : ajouter un étage crée un niveau vide sous lui.
- Un étage retiré est mis de côté avec son plan. Il revient si l’étage est remis.

## 3. Dessiner et modifier le plan

Les pièces ne se dessinent pas : elles sont détectées entre les murs. Déplacer, ajouter ou retirer un mur met donc toutes les surfaces à jour aussitôt.

| Élément | Épaisseur ou taille de départ | Ce que Simon peut faire |
|---|---|---|
| Façade | 30 cm | La voir ; elle se modifie en 3D |
| Mur | 18 cm | Tracer, glisser, étirer, supprimer, changer en cloison |
| Cloison | 7 cm | Tracer, glisser, étirer, supprimer, changer en mur |
| Porte | 0,83 m | Glisser, changer la largeur, le côté et les gonds |
| Fenêtre | 1,40 m | Glisser, changer la largeur |
| Balcon | 3,40 × 1,50 m | Glisser, changer la longueur et la profondeur |
| Mobilier, escalier, ascenseur | Tailles de la maquette | Glisser, tourner, dupliquer, supprimer |
| Mur extérieur, autour d’un balcon dans l’emprise | 30 cm | Glisser, étirer, supprimer, changer en mur ou en cloison |

### Les murs

1. Un premier clic pose le départ, un second l’arrivée. La longueur s’affiche pendant le tracé.
2. Le mur reste d’équerre et s’accroche aux murs proches. La touche Alt le libère.
3. Glisser un mur entraîne les murs qui s’y accrochent. Il s’arrête avant d’écraser une pièce.
4. Un mur choisi montre en rose la distance libre de chaque côté. Cliquer dessus permet de saisir une valeur exacte.
5. Une valeur impossible est refusée. L’ancienne reste, avec un message.

### Les cotes

- **Autour du plan :** longueur totale de chaque façade et position des murs de 18 cm.
- **Dans les pièces :** largeur et longueur libres, visibles quand on s’approche.
- **« Voir de près » :** cadre un logement avec ses cotes et son mobilier.

### Gestes communs

- Molette ou deux doigts pour zoomer, glisser dans le vide pour se déplacer.
- Annuler et Rétablir gardent 80 étapes par bâtiment et par variante.
- Échap quitte l’outil, Suppr efface l’élément choisi, R tourne un meuble.

## 4. Logements, communs et SHAB

La SHAB d’un logement est la somme des surfaces nettes de ses pièces, mesurées entre les murs et les cloisons. Les annexes sont comptées à part.

| Compté dans la SHAB | Compté dans les annexes | Ni l’un ni l’autre |
|---|---|---|
| Séjour, cuisine, chambres, entrée, dégagement, SDB, SDE, WC, dressing, cellier intérieur, bureau | Balcon, terrasse, loggia, véranda, gaine, escalier, cave, garage, remise, local | Communs, pièces non attribuées, épaisseur des murs |

Cette liste suit l’article R156-1 du code de la construction et de l’habitation ([résumé consulté](https://www.construires.fr/permis-de-construire/surface-habitable/)). Le nom de la pièce décide : une pièce nommée « Loggia » sort de la SHAB, même à l’intérieur d’un logement.

### Les logements

- **Créer :** outil « Logement », un clic sur une pièce, puis sur les autres. Un second clic retire la pièce.
- **Numéroter :** 101, 102… au R+1, 201… au R+2, 001… au RDC. Le numéro peut être changé.
- **Type :** calculé seul. Un séjour et deux chambres donnent un T3. Sans séjour, afficher « à compléter ».
- **Couleur :** une par logement, la même dans le plan, la liste et l’étiquette.
- **Communs :** palier, hall, escalier, ascenseur et locaux se choisissent dans « Appartient à ».
- **Dissoudre :** les pièces restent, elles ne sont plus attribuées.

### Ce qui s’affiche

- **Logement :** tableau pièce par pièce, SHAB, puis annexes.
- **Niveau :** logements rangés par typologie (partie 5), SHAB dessinée, estimation 3D, écart et communs.
- **Alerte :** nombre et surface des pièces qui ne sont attribuées à aucun logement.
- **Variante :** niveaux aménagés, logements, répartition par type, SHAB, moyenne et annexes.

### Contrôle interne obligatoire

Pour chaque niveau, pièces + murs + façade = surface du contour, à 0,1 m² près. Un écart plus grand signale une erreur de détection.

## 5. Panneau de droite : typologies et granulométrie

En haut du panneau, l’onglet « Granulométrie » compose un niveau à partir d’un nombre de logements et de surfaces moyennes. En dessous, les logements se rangent par typologie.

### Onglets par typologie

- Un onglet par typologie présente au niveau : T1, T2, T3, T4, T5, et « À compléter » s’il manque un séjour.
- Fermé, il affiche le nombre de logements et leur SHAB totale. Exemple : « T2, 5 logements · 220,3 m² ».
- Un clic l’ouvre : couleur, numéro et SHAB de chaque logement, puis la moyenne. Un second clic le ferme.
- Plusieurs onglets peuvent rester ouverts. Tous sont fermés à l’arrivée.
- Cliquer sur un logement ouvre sa fiche, comme avant.

### L’onglet « Granulométrie »

| Champ | Fonctionnement |
|---|---|
| Nombre de logements | Total voulu pour le niveau, avec − et + |
| T1 à T5 | Nombre pour chaque typologie, avec − et + |
| Surface moyenne | SHAB moyenne demandée, en m², pour chaque typologie utilisée |
| Balcon | Case à cocher : place des balcons |
| Appliquer | Bouton rose, qui compose le niveau |

- Le formulaire s’ouvre rempli avec ce qui est déjà dessiné.
- Il affiche « Répartis : 8 sur 10 » et la SHAB demandée. « Appliquer » reste éteint tant que la répartition ne tombe pas juste.
- La demande ne concerne que le niveau affiché, dans la variante en cours.

### Les trois règles du calcul

1. **Total exact :** pour chaque typologie, la somme des SHAB vaut nombre × surface moyenne, à 0,1 m² près.
2. **Surface moyenne :** les logements d’une typologie sont tous égaux à la moyenne quand le bâtiment le permet.
3. **Écart limité :** sinon, chaque logement reste à 3 m² au plus de la moyenne, en plus ou en moins, et les écarts sont les plus petits possible.

Exemple : 4 T2 de 42 m² font 168 m². Si quatre logements égaux ne rentrent pas, 3 T2 de 41 m² et 1 T2 de 45 m² conviennent.

Les règles 1 et 3 ne se négocient jamais. Si elles ne peuvent pas être tenues, le plan ne change pas.

### Ce que fait « Appliquer »

1. Garder l’escalier, l’ascenseur et les locaux communs du niveau. Sur un niveau vide, reprendre ceux d’un autre étage, à la même place.
2. Redessiner le palier et les bandes de logements de chaque côté.
3. Placer les logements : un accès au palier, un séjour en façade, des chambres d’au moins 9 m² avec fenêtre.
4. Mesurer chaque SHAB dans le plan, puis corriger les largeurs jusqu’à la surface demandée.
5. Contrôler les trois règles, puis seulement remplacer le niveau. « Annuler » rend l’ancien plan en une fois.

Le panneau montre alors, par typologie, le total obtenu, le plus petit et le plus grand logement. La place non utilisée s’appelle « Surface restante » : elle n’appartient à aucun logement et Simon l’attribue à la main. Chaque logement reste modifiable ensuite.

### Le bouton « Balcon »

| Balcon | Place | Effet |
|---|---|---|
| Non coché | À l’extérieur de l’emprise du bâtiment | La surface du niveau reste entière pour les logements |
| Coché | Dans l’emprise, devant le séjour, avec un garde-corps en façade | Il prend de la place au niveau ; la SHAB demandée reste exacte |

Chaque logement a un balcon, plus grand quand la typologie grandit. La moyenne visée est de 6 à 7 m².

| Typologie | T1 | T2 | T3 | T4 | T5 |
|---|---|---|---|---|---|
| Balcon, m² environ | 5 | 6 | 7 | 8 | 9 |

Dans les deux cas, le balcon va dans les annexes, jamais dans la SHAB. Un mur extérieur de 30 cm sépare un balcon coché du séjour. En attique, un balcon non coché se pose sur la terrasse créée par le retrait.

### Quand la demande est impossible

| Situation | Réponse à l’écran |
|---|---|
| Surface trop petite pour la typologie | « Un T2 demande au moins 34 m² dans ce bâtiment. » |
| Trop de surface demandée | Le plus grand ensemble de moyennes qui tienne avec les mêmes nombres, et un bouton « Reprendre ces surfaces » |
| Bâtiment trop petit ou trop étroit | Dire la dimension qui manque et à quel endroit |

Un refus ne vient que du manque de place, jamais de la forme du bâtiment.

### N’importe quelle forme de bâtiment

« Appliquer » part du contour réel du niveau : barre, L, U, plot, maison, attique ou forme libre, avec ou sans angles droits, dans toutes les orientations.

| Forme | Façon de composer |
|---|---|
| Barre, L, U, T | Palier au milieu des ailes, logements de chaque côté |
| Aile étroite, attique | Palier le long d’une façade, logements de l’autre côté |
| Plot | Escalier et palier au centre, logements tout autour, angles compris |
| Maison, petit bâtiment | Un seul logement au niveau, sans palier ; l’escalier est à l’intérieur |
| Forme libre, façades biaises | Même méthode : le palier suit l’axe du bâtiment et les murs entre logements vont du palier à la façade |

Méthode pour garder les surfaces exactes dans toutes les formes :

1. Placer le palier et l’escalier, puis repérer la zone comprise entre le palier et les façades.
2. Découper cette zone par des murs qui vont du palier à la façade.
3. Faire glisser chaque mur jusqu’à la SHAB voulue, mesurée dans le plan. La surface augmente régulièrement avec le mur : la valeur exacte est toujours atteignable s’il reste de la place.
4. Ranger les pièces dans chaque logement. Le séjour absorbe les biais et les décrochés ; les chambres restent proches du rectangle.
5. Contrôler les trois règles, l’accès au palier et les fenêtres, puis seulement remplacer le niveau.

Attention : le calcul de la maquette est un point de départ, pas le résultat final. Il respecte les trois règles sur des barres, des L et des U à angles droits, de toutes dimensions courantes et de toutes orientations. Il ne sait pas encore composer un T, une maison, un attique étroit en U ni une façade biaise, et il range mal un plot. Claude Code doit l’étendre à toutes les formes avant la fin de l’étape 5.

## 6. Les variantes d’aménagement

Une variante contient les plans de tous les niveaux et de tous les bâtiments du terrain. En changer ne touche ni au terrain, ni au bâtiment 3D, ni à la liste « Mes maquettes ».

Le menu prend, en 2D, la place du bouton « 3D » et de ses deux voisins. Il affiche le nom de la variante en cours et sa SHAB.

### Ce que montre le menu ouvert

Chaque variante a sa carte : nom, SHAB, nombre de logements, répartition par type et niveaux aménagés. Simon compare donc les variantes sans les ouvrir.

| Action | Résultat |
|---|---|
| Cliquer sur une variante | Elle s’affiche au même niveau, avec le même zoom |
| Copier la variante en cours | Une copie s’ouvre ; l’original ne change plus |
| Variante vide | Tous les niveaux vides, dans les mêmes bâtiments |
| Renommer | Le nom se change dans la carte |
| Supprimer | Une confirmation, puis la variante et ses plans disparaissent |

### Règles

- Un terrain neuf commence avec une seule variante, « Variante A », vide.
- Les noms proposés suivent : Variante B, Variante C…
- La dernière variante ne peut pas être supprimée.
- La SHAB d’une variante ne compte que les niveaux dessinés. Le nombre de niveaux aménagés reste toujours visible à côté, pour ne pas comparer 1 niveau à 4.
- Modifier une variante ne change jamais une autre variante.
- En 3D, « Le projet » gagne une ligne : « SHAB dessinée, Variante A ».

### À ne pas confondre

Le bouton « Nouvelle variante » de la vue 3D garde son rôle actuel : il copie toute la maquette, bâtiments compris. Il est masqué en 2D.

## 7. Lien avec le bâtiment 3D et enregistrement

Le bâtiment 3D commande le contour ; le plan 2D commande l’intérieur. Les plans s’enregistrent avec la maquette du terrain, dans le même navigateur.

### Quand le bâtiment change en 3D

| Changement en 3D | Effet sur les plans, dans toutes les variantes |
|---|---|
| Déplacer ou tourner | Aucun |
| Allonger ou raccourcir un côté | Les murs qui touchent la façade la suivent ; ce qui dépasse est coupé |
| Ajouter un angle | Ce qui dépasse est coupé |
| Changer le retrait de l’attique | Seul le plan de l’attique s’adapte |
| Supprimer le bâtiment | Ses plans disparaissent ; « Annuler » les rend |
| Dupliquer le bâtiment | La copie commence avec des niveaux vides |

- À l’ouverture du plan, un message signale le changement et demande de vérifier les pièces voisines.
- **Règle importante :** tant que l’on reste en 3D, l’adaptation repart toujours du plan laissé en 2D. Raccourcir puis rallonger un côté ne perd rien.
- Le calcul de la SHAB attend la fin du geste, pour garder une 3D fluide.

### Enregistrement

- Garder les plans dans une clé à part, une par maquette, à côté du dessin et du terrain. Le format du dessin 3D ne change pas.
- Enregistrer après chaque action, comme en 3D. Si le navigateur refuse, afficher le message déjà prévu et proposer le téléchargement.
- L’historique d’annulation n’est pas enregistré.
- Une variante de quatre niveaux pèse environ 80 Ko dans la maquette, avec 34 logements meublés.

### « Mes maquettes »

| Action existante | Avec les plans |
|---|---|
| Nouvelle variante (copie de maquette) | Copie aussi toutes les variantes d’aménagement |
| Télécharger | Le fichier contient les plans |
| Recharger un fichier | Les plans reviennent ; un ancien fichier sans plans s’ouvre toujours |
| Supprimer | Les plans partent avec la maquette |

À la lecture d’un fichier, contrôler chaque champ des plans comme la fonction controler le fait déjà pour le dessin. Un plan abîmé est refusé et signalé, sans perdre le bâtiment 3D.

### Confidentialité

Les nouveaux fichiers restent sous /maquette-3d/, déjà protégé par identifiant et mot de passe. Aucun plan ne part sur le serveur.

## 8. Étapes et contrôles

Huit étapes, une à la fois. Rien n’est mis en ligne avant l’accord de Simon, à l’étape 7.

| Étape | Contenu | Ce que Simon peut essayer |
|---|---|---|
| 0 | Ranger ce road book et la maquette dans docs/, ajouter le renvoi dans CLAUDE.md | Rien |
| 1 | Calculs sans écran : murs, pièces détectées, surfaces, SHAB, avec leurs tests | Rien |
| 2 | Bandeau, passage 3D et 2D, niveaux avec l’attique, tracé et déplacement des murs, cotes | Dessiner un étage |
| 3 | Portes, fenêtres, balcons, mobilier, logements, onglets par typologie, tableaux de surfaces, copie d’un niveau | Aménager un attique |
| 4 | Variantes : menu, copie, variante vide, renommer, supprimer, SHAB de chacune | Comparer deux variantes |
| 5 | Granulométrie : formulaire, trois règles, bouton « Balcon », « Appliquer », refus et conseils, pour toutes les formes de bâtiment | Composer un étage en un clic |
| 6 | Lien avec le bâtiment 3D, enregistrement, « Mes maquettes », fichiers | Fermer, rouvrir, retrouver ses plans |
| 7 | Essais sur de vrais terrains et sur téléphone, puis mise en ligne après accord | Tout, sur le site |

Dès l’étape 2, le format enregistré prévoit plusieurs variantes, même si le menu arrive à l’étape 4.

### Chiffres à retrouver

Ces valeurs viennent de l’exemple fictif de la maquette. Tolérance : 0,1 m².

| Contrôle | Variante A | Variante B |
|---|---|---|
| SHAB RDC, m² | 534,9 | 534,9 |
| SHAB R+1, m² | 576,6 | 551,1 |
| SHAB attique, m² | 331,9 | 331,9 |
| SHAB de la variante, m² | 2 019,9 | 1 969,1 |
| Logements | 34 | 32 |
| Répartition | 17 T2, 11 T3, 6 T4 | 11 T2, 15 T3, 6 T4 |

### Contrôles à cocher

- [ ] Pièces + murs + façade : 744,0 m² au RDC et aux étages, 464,0 m² en attique.
- [ ] R+1, variante A : pousser de 1 m vers la droite le mur entre 101 et 102. Le séjour du 102 passe de 23,2 à 18,4 m² et la chambre 2 du 101 de 11,3 à 14,4 m².
- [ ] Attique vide : tracer un mur, créer un logement, lire sa SHAB.
- [ ] Copier la variante A, modifier la copie : la SHAB de la variante A ne bouge pas.
- [ ] Côté B à 14 m en 3D : le contour passe à 798,0 m² et les murs suivent la façade.
- [ ] Côté A à 20 m puis de nouveau à 39 m, sans quitter la 3D : le plan est intact.
- [ ] Passer de 3 à 4 étages : l’attique garde son plan et le nouveau R+3 est vide.
- [ ] Vrai terrain à Nantes, puis à La Roche-sur-Yon : le plan 2D s’ouvre sur le bâtiment dessiné, avec des niveaux vides.
- [ ] Une maquette enregistrée avant cette mise à jour s’ouvre sans perte.
- [ ] Télécharger puis recharger une maquette rend les mêmes variantes et les mêmes SHAB.
- [ ] Lancer npm test et npm run prestart : tout passe, y compris les 500 tests actuels.

### Contrôles de la granulométrie

À faire au R+1 de l’exemple, en variante A.

- [ ] Demander 5 T2 de 42 m², 3 T3 de 60 m² et 2 T4 de 84 m², « Balcon » non coché. Totaux obtenus : 210,0, 180,0 et 168,0 m², soit 558,0 m². Aucun T3 sous 57 m² ni au-dessus de 63 m².
- [ ] « Annuler » rend la SHAB de départ, 2 019,9 m² pour la variante A.
- [ ] Demander 4 T2 de 42 m², 3 T3 de 60 m² et 1 T4 de 84 m², « Balcon » coché. SHAB obtenue : 432,0 m², avec huit balcons dans l’emprise, hors SHAB.
- [ ] Demander 7 T2 de 44 m² et 4 T3 de 62 m² : refus, plan inchangé et proposition de surfaces plus petites.
- [ ] Demander 10 logements et n’en répartir que 9 : « Appliquer » reste éteint.
- [ ] Attique : demander 2 T2 de 48 m² et 2 T3 de 85 m². SHAB obtenue : 266,0 m².
- [ ] RDC : le hall, le local vélos et le local déchets restent en place après « Appliquer ».
- [ ] Lancer au moins 200 demandes au hasard dans les tests. À chaque niveau composé : trois règles tenues, une porte sur le palier, un séjour, un balcon et le bon nombre de chambres par logement.
- [ ] Le calcul répond en moins de 3 secondes, refus compris.

### Contrôles sur de vrais projets

À faire à l’étape 7, sans jamais ouvrir l’exemple.

- [ ] Cinq terrains réels, dont un à Nantes et un à La Roche-sur-Yon, avec une barre, un L, un U, un plot et une forme libre, chacun orienté différemment : plan 2D, granulométrie et variantes fonctionnent.
- [ ] Un projet déjà enregistré dans « Mes maquettes » avant cette mise à jour : même résultat.
- [ ] Un terrain avec deux bâtiments renommés et deux granulométries différentes : chacun garde ses réglages, même après fermeture, et la SHAB de la variante additionne les deux.
- [ ] Un bâtiment à façade biaise, puis une maison de 10 × 8 m : « Appliquer » compose le niveau, avec les totaux exacts.
- [ ] Tests automatiques : au moins 200 contours tirés au hasard, en faisant varier la forme, les dimensions, les angles et l’orientation. Aucun refus à cause de la forme, et les trois règles tenues à chaque niveau composé.

## 9. Choix à confirmer

Ces choix complètent la demande de Simon. Claude Code les applique tels quels, sauf correction dans ce document.

- [ ] Une variante couvre tout le terrain, tous bâtiments et niveaux compris, et non un seul étage.
- [ ] La SHAB dessinée s’affiche à côté de l’estimation 3D calculée avec le ratio. Elle ne la remplace pas.
- [ ] Les balcons et les fenêtres du plan n’apparaissent pas en 3D dans cette version.
- [ ] Pas d’export PDF du plan dans cette version.
- [ ] « Projet vide » disparaît sans remplacement.

Pour la granulométrie :

- [ ] La surface moyenne demandée est une SHAB, balcon non compris.
- [ ] La place non utilisée reste en « Surface restante », au lieu d’agrandir les logements au-delà de la demande.
- [ ] Les balcons font 5, 6, 7, 8 et 9 m² du T1 au T5.
- [ ] « Appliquer » ne compose que le niveau affiché. « Copier ce niveau vers » le reporte aux autres.

La SHAB dessinée sert à la faisabilité. Elle ne remplace pas un mesurage : les embrasures, les gaines non dessinées et les hauteurs sous 1,80 m ne sont pas déduites.

## 10. Messages pour Claude Code

Ouvrir le dépôt SimnUG/Atlas-Territoire dans Claude Code et joindre deux fichiers : ce road book et plan-2d-reference.html. Puis coller ce premier message :

```text
Tu travailles dans le projet existant Atlas Territoires,
dépôt GitHub SimnUG/Atlas-Territoire. Ne crée ni nouveau site, ni nouveau dépôt.

Lis en entier le road book « Plan 2D par niveau et variantes » joint,
puis CLAUDE.md et les road books de docs/.
Ouvre la maquette plan-2d-reference.html et essaie-la : elle montre
le résultat attendu. Pars de la dernière version de main.

Réalise les étapes 0 et 1, sur une branche dédiée :
- range le road book dans docs/ROADBOOK-PLAN-2D.md
et la maquette dans docs/reference/plan-2d-reference.html ;
- ajoute un renvoi vers les deux dans CLAUDE.md ;
- écris les calculs du plan (murs, pièces, surfaces, SHAB) sans écran,
avec des tests qui retrouvent les chiffres du road book ;
- lance tous les tests.

Tu peux reprendre le code de la maquette, placé à la fin du fichier,
en l'adaptant aux règles du dépôt.

Ne mets rien en ligne.
Termine par un résumé court en français : ce qui est fait,
ce que je peux essayer et ce que tu n'as pas pu vérifier.
```

Ensuite, une étape à la fois :

```text
Réalise l'étape 2 du road book Plan 2D, puis arrête-toi.
Montre-moi ce que je peux essayer et dis-moi ce que tu n'as pas pu vérifier.
```

Pour les étapes 3 à 7, changer seulement le numéro.

Pour l’étape 5, coller ce message à la place :

```text
Réalise l'étape 5 du road book Plan 2D, puis arrête-toi.

La granulométrie doit marcher sur n'importe quel bâtiment dessiné,
sur n'importe quel terrain, pas seulement sur l'exemple de la maquette.
Le calcul de la maquette est un point de départ : étends-le aux plots,
aux maisons, aux T, aux attiques en U et aux façades biaises.
Les réglages sont propres à chaque niveau de chaque bâtiment.

Commence par les tests sur des contours tirés au hasard.
L'étape n'est finie que si aucun bâtiment n'est refusé à cause de sa forme.
Dis-moi ce qui ne marche pas encore, s'il en reste.
```
