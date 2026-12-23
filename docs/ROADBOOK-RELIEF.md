# Road book 8 : relief du terrain, RDJ et parkings dans la pente

23 décembre 2026 · Simon

## À lire d’abord

La Maquette 3D d’Atlas pose aujourd’hui tout sur un sol plat. Ce road book ajoute le **vrai relief**, d’après les altitudes de l’IGN, puis pose les bâtiments, les parkings et les voies dessus.

Il concerne le projet existant **Atlas Territoires**, dépôt GitHub SimnUG/Atlas-Territoire. Il ne crée ni nouveau site, ni nouveau dépôt.

| Demande de Simon | Résultat |
| --- | --- |
| Tenir compte de l’altimétrie | Relief réel, altitudes, dénivelé, pente et coupe |
| Ne pas toucher aux calculs actuels | Surfaces à plat, comme au cadastre. Un bouton revient au terrain plat |
| Un étage enterré d’un côté et dégagé de l’autre | Atlas le repère et l’appelle **RDJ**, sans proposer d’usage |
| La hauteur depuis le vrai sol | Hauteur donnée côté haut et côté bas |
| Le terrassement | Terre à enlever et à ajouter, en m³ |
| Des parkings toujours droits | Parking plat, posé au milieu de la pente, avec un remblai de terre du côté bas |
| La terre de la même couleur que le sol | Talus blanc, avec un trait fin |

### La maquette de référence

**docs/reference/relief-reference.html** montre le résultat approuvé par Simon, sur un vrai terrain : quatre parcelles du coteau de Chantenay, à Nantes. Elle s’ouvre dans un navigateur et ne se modifie pas.

- Elle fait foi sur l’apparence, les mots, les gestes et les calculs.
- Elle a été construite sur le commit d8b37b4, **avant** les sous-sols et les parkings couverts. Ne jamais recopier ses fichiers entiers dans Atlas : cela effacerait le road book 7.
- Le nouveau code y est rangé à part, sous les titres « NOUVEAU relief.js », « NOUVEAU relief-scene.js », « NOUVEAU relief-panneau.js » et le style « Le relief : barre sur la scène… ». Il est propre à reprendre et à adapter.
- Pour voir ce qui a changé dans les fichiers existants, les comparer à leur version du commit d8b37b4.

### Les étapes s’enchaînent sans accord

**Simon a donné son accord d’avance pour toutes les étapes de ce road book, mise en ligne comprise.** Pour ce road book, cette règle remplace « branche, tests, puis demande » de CLAUDE.md. Claude Code s’arrête et demande seulement dans ces cas :

- une dépense, une suppression de données ou un changement d’accès ;
- un test ou un contrôle qui échoue encore après correction ;
- une contradiction avec ce road book qui changerait ce que Simon voit ou ses données.

Pour tout autre choix, il prend la solution la plus simple, la note dans son compte rendu et continue.

### Ce que Simon doit faire

1. Télécharger les deux fichiers : **ROADBOOK-RELIEF.md** et **relief-reference.html**.
2. Ouvrir Claude Code sur le projet Atlas, joindre les deux fichiers, puis coller ce message :

```text
Voici un nouveau road book pour Atlas Territoires : relief du terrain, RDJ et parkings dans la pente.
1. Range ROADBOOK-RELIEF.md dans docs/ et relief-reference.html dans docs/reference/.
2. Ajoute dans CLAUDE.md : « Relief du terrain, RDJ et parkings dans la pente : suivre
   docs/ROADBOOK-RELIEF.md. Simon a donné son accord d’avance le 23 décembre 2026 pour enchaîner
   toutes les étapes, mise en ligne comprise. S’arrêter seulement dans les cas listés au début
   de ce road book. docs/reference/relief-reference.html ne se modifie pas. »
3. Lis tout le road book, ouvre la maquette de référence, puis fais toutes les étapes à la suite,
   de 0 à 7, sans attendre mon accord.
4. À la fin, donne-moi un compte rendu simple avec des captures.
```

### Ce qui fait foi

- **Ce road book** passe avant les sept précédents sur le relief, les altitudes, le RDJ, le terrassement et la pose des parkings et des voies.
- **Les sept road books précédents** restent valables pour tout le reste. « Rendre réaliste » reste en attente : ne pas y toucher.
- **Point de départ :** main au 23 décembre 2026, commit e2c5ccb. Si main a avancé, partir de sa dernière version.

## 1. Les règles communes

- **Valable partout :** tous les terrains du 44 et du 85, toutes les formes, nouvelles ou déjà enregistrées. Aucune valeur de l’exemple dans l’outil.
- **Les surfaces ne bougent pas.** Terrain, emprise, surface de plancher et surface habitable restent mesurés à plat. Seul le RDJ peut ajouter de la surface, et seulement si Simon le demande.
- **Rien n’est inventé.** Une altitude absente n’est ni estimée ni remplacée : le terrain reste plat et l’écran dit pourquoi.
- **« Annuler » et « Rétablir »** fonctionnent pour chaque réglage.
- **Une ancienne maquette** s’ouvre à l’identique, en « Terrain plat ». Un nouveau terrain s’ouvre en « Relief » dès que ses altitudes sont arrivées.
- **Le menu actuel ne change pas**, sauf les ajouts listés ici.

### Terrain plat ou Relief

En « Terrain plat », tout redevient comme aujourd’hui : dessin, hauteurs, cotes et surfaces. Le RDJ, les altitudes choisies et le terrassement sont **mis de côté, jamais effacés**. Si un RDJ comptait dans les surfaces, la fiche le dit : « RDJ mis de côté en terrain plat ».

Le choix est enregistré avec la maquette. L’exemple fictif n’a pas de relief : le bouton « Relief » y est grisé, avec la raison au survol.

## 2. Les altitudes

### La source

Service public de l’IGN, sans clé ni coût. Ces points ont été vérifiés le 23 décembre 2026.

| Point | Valeur |
| --- | --- |
| Adresse | `https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json` |
| Donnée | `ign_rge_alti_wld` (RGE ALTI de l’IGN) |
| Méthodes | GET et POST |
| Limite | 5 demandes par seconde pour une même adresse Internet |
| Altitude absente | `-99999` |
| Paramètres GET qui marchent | `lon=…\|…&lat=…\|…&resource=…&delimiter=\|&zonly=true` |

Le nombre de points accepté par demande n’est pas donné sur la page consultée : rester à 1 000 au plus, et vérifier le format exact du POST dans la documentation de l’IGN avant de l’écrire.

### La route du serveur

Ajouter `GET /api/maquette-3d/relief?emprise=ouest,sud,est,nord&terrain=ouest,sud,est,nord`, sur le modèle de `maquette-3d-batiments.js` : mêmes contrôles de l’emprise, même accès, mêmes messages d’erreur.

- **Sur le terrain et 20 m autour :** un point tous les 2 m au plus. Pour un très grand terrain, écarter les points pour ne pas dépasser 10 000, et dire l’écart retenu dans les sources.
- **Plus loin, jusqu’au bout des voisins affichés :** un point tous les 10 m au plus.
- Raccorder les deux grilles sur 5 m, sans marche visible.
- Pas plus de 4 demandes par seconde vers l’IGN, tous utilisateurs réunis. Un nouvel essai après un refus, puis un message clair.
- Garder les réponses en mémoire sur le serveur, comme les autres sources. Une même grille n’est pas redemandée.
- Dans le navigateur, garder les altitudes à côté des parcelles et des voisins, sous une forme compacte. Si la place manque, elles sont relues à l’ouverture : la maquette reste enregistrée.

### Les bâtiments voisins

La BD TOPO donne l’altitude de chaque point du toit, retirée aujourd’hui par `aPlat`. La garder, et faire monter chaque voisin **jusqu’à son altitude réelle de gouttière**. Son pied descend sous le sol le plus bas. Sans altitude, il est posé sur le sol avec sa hauteur. Sans hauteur, il reste à plat, comme aujourd’hui.

### Le calcul du sol

- L’altitude d’un point se calcule entre les points relevés, en passant exactement par eux (fonction `alt` de la référence).
- La scène garde son repère : z = 0 correspond à une altitude ronde proche du milieu du terrain. Les fiches montrent toujours la vraie altitude.
- Si des points manquent sous le terrain choisi, garder « Terrain plat » et afficher : « Altitudes indisponibles ici : le terrain reste plat. »
- En cas de panne : « Le relief n’a pas pu être chargé. La maquette reste utilisable en terrain plat. »

## 3. Le relief à l’écran

### Sur la scène, en haut à gauche

- Le bouton double **« Terrain plat | Relief »**, puis le bouton **« Coupe »**.
- Une phrase : « Dénivelé 4,4 m · Pente 8,9 % vers le sud-ouest ».

### Dans le menu « Afficher »

Deux cases de plus, cochées au départ : « Altitudes du terrain » et « Courbes de niveau ». Une courbe tous les 50 cm, plus marquée tous les mètres. Sur un terrain très pentu, espacer les courbes pour qu’elles restent lisibles.

### Le sol

- Terrain, parcelles, limites et espaces verts suivent le vrai sol. Les arbres sont posés dessus.
- Les altitudes s’écrivent aux vrais coins du terrain : « alt. 21,6 m ».
- La vue 3D de départ regarde le terrain **depuis le bas de la pente**.
- Dessiner, planter, mesurer et déplacer visent le vrai sol sous la souris.

### La fiche du terrain

Point haut, point bas, dénivelé, pente moyenne, sens de la descente, et la surface le long de la pente, donnée pour information. Note : « Altitudes de l’IGN, en mètres au-dessus du niveau de la mer. Le projet garde la surface à plat, celle du cadastre. »

### La coupe

- Un panneau en bas de la scène : « Dans la pente » ou « En travers », un curseur pour déplacer, « Fermer ». La vue 3D remonte pour rester visible.
- Même échelle en hauteur et en longueur, sans exagération.
- On y voit le sol naturel, le sol fini, les bâtiments avec le nom de chaque niveau, les voisins, les limites du terrain, les altitudes, les hauteurs de chaque côté et les parkings.
- Hachures rouges : terre enlevée. Hachures bleues : terre ajoutée.
- Au passage de la souris : l’altitude du sol à cet endroit.
- Un plan rose léger montre le trait de coupe en 3D.
- Les sous-sols du road book 7 y sont dessinés aussi, avec leur nom.

## 4. Le bâtiment dans la pente

### L’onglet « Pente »

Quatrième onglet de la fiche du bâtiment, caché en « Terrain plat ». Dans l’ordre de la référence : altitude du RDC avec − et + (10 cm), trois raccourcis, façades dépliées, RDJ, hauteurs, terrassement.

| Raccourci | Altitude du RDC |
| --- | --- |
| **Côté haut**, au départ | Le point le plus haut du sol le long du bâtiment, arrondi aux 5 cm supérieurs |
| Milieu | L’altitude moyenne sous le bâtiment |
| Côté bas | Le point le plus bas le long du bâtiment |

Sans altitude choisie, le bâtiment suit le terrain quand on le déplace ou l’étire. Avec une altitude choisie, elle ne bouge plus.

### Les façades

- **Dépliées dans la fiche :** le niveau bas, façade par façade, avec le sol devant. Vert : dégagée. Orange : en partie enterrée. Marron : enterrée.
- **En 3D :** une bande des mêmes couleurs au pied des murs, seulement quand l’onglet « Pente » est ouvert.
- Pas de fenêtre indicative là où le mur est enterré, au RDJ comme au RDC.
- Sans RDJ, un vide sous le bâtiment est fermé par un soubassement gris.

### Les hauteurs

« Hauteur depuis le vrai sol » : une ligne côté haut, une ligne côté bas, avec l’altitude du sol. En 3D, les deux cotes verticales partent aussi du sol réel, aux coins gauche et droit. La mesure part du **sol naturel** : la règle exacte dépend de chaque PLU, Atlas ne conclut pas à sa place.

### Le terrassement

- Volume entre le sol naturel et le fond du bâtiment, sous l’emprise. Le fond est le plancher du niveau le plus bas : RDC, RDJ ou dernier sous-sol.
- « Terre à enlever » et « Terre à ajouter », ou « Vide à remblayer » quand il n’y a pas de RDJ.
- Note : « Sous l’emprise seulement, sans les fondations, les talus ni les accès. »
- Le bilan « Le projet » donne les deux totaux : bâtiments, parkings et rampes.

## 5. Le RDJ

### La règle

Un niveau est un **RDJ** quand :

1. au moins **10 m de façade**, tous côtés réunis, sont dégagés sur **2,50 m de haut** ou plus ;
2. et qu’il est enterré au moins à moitié à un autre endroit.

Les deux chiffres se changent pour tout le projet, sous « Quand appeler un niveau « RDJ » ».

### Ce que fait Atlas

| Situation | Résultat |
| --- | --- |
| Un niveau tient sous le RDC et remplit la règle | Atlas ajoute le **RDJ** dessous |
| Simon descend le bâtiment et le niveau bas remplit la règle | Ce niveau devient le RDJ, celui du dessus le RDC. Aucune surface ne change |
| Le niveau bas est enterré sans être assez dégagé | Il s’appelle « Sous-sol » |
| Le côté bas n’est pas assez dégagé | Pas de RDJ, et la fiche dit de combien il est dégagé |

**Atlas ne propose jamais l’usage du RDJ.** Il ne dit pas « logements » ni « parking » : Simon choisit.

- « Retirer le RDJ » l’enlève, « Remettre le RDJ » le rend avec son plan.
- « Hauteur du RDJ » : au départ celle de l’étage courant, de 2 à 6 m.
- Si la pente change et que le RDJ disparaît, son plan est mis de côté. Il revient avec lui.

### Les surfaces

Un RDJ ajouté est affiché « hors total » au départ. La case **« Compter ses … m² en surface de plancher »** le fait entrer dans les totaux, avec les mêmes coefficients que les autres niveaux. Le bilan montre « RDJ, usage à choisir » tant que rien n’est décidé.

### Le plan 2D du RDJ

La maquette de référence ne le montre pas : suivre les écrans actuels.

- Le bouton « RDJ » se place entre « RDC » et le premier sous-sol. Il ouvre un plan vide, au contour du bâtiment.
- Mêmes outils que le RDC, avec la même case du road book 7 : cochée, parking ; décochée, logements. Chaque version est gardée.
- Dessiner un logement coche la case « Compter ses m² ». En parking, le RDJ suit les règles de surface d’un RDC en parking.
- Les portions de façade enterrées sont hachurées. Une fenêtre ou une porte placée derrière la terre est signalée « Enterrée », sans être supprimée.
- Les logements du RDJ se numérotent J01, J02… Aucun autre numéro ne change.
- Le ranger **à part**, comme les sous-sols dans `ss`. Les numéros des niveaux déjà enregistrés ne doivent jamais glisser.
- Chaque variante a son plan du RDJ, comme pour le RDC.

### Avec les sous-sols

Les sous-sols passent **sous le RDJ**. Leur profondeur, leur dessin et leurs rampes partent du bon plancher. Une rampe extérieure part du vrai sol à son point haut : sa longueur suit la hauteur réelle à franchir.

## 6. Les parkings et les voies d’accès

### Le parking

- **Toujours plat**, sans exception. Il n’y a pas d’option « Suit la pente ».
- Au départ : **au milieu de la pente**, à l’altitude moyenne du sol, arrondie aux 5 cm. Il suit le terrain tant que Simon n’a pas choisi d’altitude.
- Raccourcis « Côté haut », « Milieu », « Côté bas », et − / + de 10 cm.
- Un parking déjà enregistré suit les mêmes règles dès que le relief est affiché.

### Le remblai

- Du côté bas, la terre remonte jusqu’au parking et descend en **talus** : 3 m de large pour 2 m de haut.
- « Bord du remblai » : **talus de terre** au départ, ou mur.
- Le talus s’arrête à la limite du terrain, contre un bâtiment, un autre parking ou une rampe. S’il n’a pas la place d’arriver au sol, un mur ferme le reste.
- Du côté haut, le terrain est creusé à la verticale, avec un mur.
- **Couleur : blanche, la même que le sol**, avec un trait fin au pied du talus. Les murs sont gris.

La fiche donne : terre à ajouter, dont le talus, terre à enlever, hauteur du remblai, largeur du talus, profondeur creusée, mur à prévoir avec sa longueur et sa hauteur. Les lignes à zéro ne s’affichent pas.

### La voie d’accès

- Une voie collée à un parking se met **à son niveau devant l’allée**, puis descend ou monte en rampe droite jusqu’au vrai sol.
- Sa fiche donne la pente, la longueur, la terre et le talus.
- Au-dessus de 15 % : « Rampe raide : l’allonger, ou baisser le parking. » C’est un repère, pas une règle de PLU.
- Une voie qui ne touche aucun parking suit le sol.
- Ne pas confondre avec les rampes de sous-sol de `rampes.js` : choisir un autre nom dans le code.

Le dessin, la fiche, la coupe et le bilan utilisent **le même calcul**. Aucun chiffre n’est refait ailleurs.

## 7. La perspective

La perspective montre le même relief : sol, talus, murs, rampes, RDJ, voisins et arbres à leur hauteur. Le relief suit le choix « Terrain plat » ou « Relief » de la maquette.

- La hauteur d’œil se mesure depuis le sol sous les pieds, et suit la pente quand on marche.
- Les vues déjà enregistrées gardent leur image. Les rouvrir replace l’œil sur le vrai sol.
- Rues, trottoirs, haies, personnes et voitures sont posés sur le sol, sans flotter ni s’enfoncer. Les voitures d’un parking plat restent à plat.
- **Ne rien changer au menu de la perspective ni à la façon de s’en servir.**

## 8. Ce qui est enregistré

| Où | Champ de la référence | Contenu | Limites à la relecture |
| --- | --- | --- | --- |
| Projet | à ajouter | Terrain plat ou relief | oui ou non |
| Projet | `rdj` | Règle : hauteur `h`, longueur `long` | 1 à 4 m, 1 à 200 m |
| Bâtiment, parking | `alt` | Altitude choisie, absente si automatique | nombre entre −20 et 500 |
| Bâtiment | `hj` | Hauteur du RDJ | 2 à 6 m |
| Bâtiment | `sansRdj`, `rdjCompte` | RDJ retiré, RDJ compté | vrai ou absent |
| Parking, voie | `mur` | Mur au lieu du talus | vrai ou absent |
| Plan 2D | à ajouter, à part | Le plan du RDJ | mêmes contrôles qu’un RDC |

La lecture dans `bibliotheque.js` ne garde que les champs connus : **y ajouter ceux-ci**, sinon ils se perdent au rechargement. Une valeur abîmée redevient la valeur de départ. Tout passe par l’enregistrement, « Nouvelle variante », « Dupliquer », le téléchargement et la relecture du fichier.

## 9. Les étapes

Une branche et une proposition de fusion par étape. `npm test` et `npm run prestart` avant chaque fusion.

0. **Rangement.** Les deux fichiers à leur place, la ligne dans CLAUDE.md, la référence ouverte et comparée à l’outil en ligne.
1. **Altitudes.** Route du serveur, limites, mémoire, altitudes des voisins, enregistrement. Rien ne change encore à l’écran.
2. **Relief.** Bouton, sol, voisins, altitudes, courbes, fiche du terrain, visée à la souris, coupe.
3. **Bâtiments.** Onglet « Pente », altitude, façades, hauteurs, terrassement, nom des niveaux.
4. **RDJ.** Règle, surfaces, plan 2D, passage au-dessus des sous-sols.
5. **Parkings et voies.** Parking plat, remblai, talus, murs, rampe d’accès, bilan.
6. **Perspective.** Même relief que la 3D.
7. **Vrais projets et mise en ligne.** Contrôles de la partie 10. Quand tout passe, fusionner dans main sans attendre d’accord.

Jusqu’à l’étape 7, le bouton « Relief » reste caché en ligne : Simon ne voit pas un outil à moitié fini.

### Après la mise en ligne

1. Vérifier que Render a bien déployé et que la Maquette 3D fonctionne, avec et sans relief.
2. En cas de panne, revenir aussitôt à la version précédente avec un commit d’annulation, puis prévenir Simon.
3. Écrire un compte rendu court : ce qui est en ligne, les choix faits, ce qui n’a pas pu être vérifié.

## 10. Les contrôles

### Chiffres à retrouver

Avec les altitudes et le projet de la référence. S’en servir dans les tests, jamais dans l’outil.

| Terrain | Valeur |
| --- | --- |
| Surface dessinée / contenance cadastrale | 1 831 m² / 1 807 m² |
| Point haut / point bas | 21,67 m / 17,24 m |
| Pente moyenne | 8,9 % vers le sud-ouest |

| Bâtiment A, RDC + 1 + attique | Côté haut | Côté haut, RDJ retiré | Côté bas |
| --- | --- | --- | --- |
| Altitude du niveau réglé | 21,65 m | 21,65 m | 17,85 m |
| Niveau bas | RDJ ajouté | RDC | Le niveau bas devient RDJ |
| Façade dégagée sur 2,50 m | 21,5 m | 21,5 m | 13,0 m |
| Hauteur, côté haut / côté bas | 8,64 / 12,41 m | 8,64 / 12,41 m | 4,84 / 8,61 m |
| Terre à enlever | 998 m³ | 0 m³ | 1 633 m³ |
| Terre à ajouter | 39 m³ | 927 m³ | 0 m³ |
| Surface de plancher | 1 637,1 m² | 1 637,1 m² | 1 637,1 m² |

RDJ compté : 2 243,4 m² de plancher et 2 086,3 m² habitables. En terrain plat : 1 637,1 et 1 522,5 m².

| Parking de 16,60 × 15 m, 12 places | Milieu | Côté haut |
| --- | --- | --- |
| Altitude | 19,50 m | 20,45 m |
| Terre à ajouter, dont talus | 46 m³, dont 7 | 286 m³, dont 52 |
| Terre à enlever | 42 m³ | 0 m³ |
| Mur à prévoir | 19,7 m, haut de 0,95 m | aucun |
| Pente de la rampe d’accès | 14,6 % | 22,3 %, avec l’avis |

Écart accepté : 1 % sur les m³, 1 cm sur les altitudes, aucun sur les surfaces. Les m³ des bâtiments et du parking ont été confirmés par un second calcul séparé.

### Tests automatiques à ajouter

- Terrain incliné régulier : les m³, la pente et les hauteurs sont ceux du calcul à la main.
- Terrain parfaitement plat : le relief donne les mêmes hauteurs que « Terrain plat », sans RDJ ni terre.
- Une altitude à −99999, une panne, une réponse incomplète : terrain plat et message, sans altitude inventée.
- La route refuse une emprise invalide ou trop grande, et ne dépasse jamais 4 demandes par seconde.
- Passer de plat à relief et revenir : aucune surface ni aucun réglage ne change.
- Une ancienne maquette, avec ou sans sous-sol, reste identique après ouverture et enregistrement.
- RDJ juste sous et juste au-dessus de la règle, sur une barre, un L, un U et une forme libre.
- RDJ ajouté, retiré, remis, puis annulé : son plan revient. Plans, numéros de niveaux et de logements inchangés ailleurs.
- RDJ avec un, deux et trois sous-sols : profondeurs, rampes et terre justes.
- Parking dans tous les sens : toujours plat. Le talus ne sort jamais du terrain et n’entre dans aucun bâtiment.
- Un parking contre une limite : un mur est annoncé. Deux parkings voisins : la terre n’est pas comptée deux fois.
- Enregistrer, rouvrir, télécharger et recharger garde tous les nouveaux champs.

### À vérifier à l’écran

- [ ] Un terrain en pente à Nantes, un en Vendée, un terrain presque plat, un terrain très pentu
- [ ] Déplacer, étirer et tourner un bâtiment et un parking : le geste reste fluide et la terre suit
- [ ] Aucun trou, aucun scintillement ni aucune herbe à travers un parking ou un talus
- [ ] La coupe dans les deux sens, d’une limite à l’autre
- [ ] Le RDJ aménagé en logements, puis en parking, visible en 3D
- [ ] Vue 3D, dessus et façade, avec et sans relief
- [ ] Les huit styles avec un RDJ
- [ ] La perspective depuis le haut et depuis le bas de la pente
- [ ] 1 440, 1 366, 1 280 et 1 180 px de large : les quatre onglets et la coupe tiennent, rien ne se superpose
- [ ] Mode sombre

## 11. Hors de ce road book

Ne pas commencer ces points sans une demande écrite de Simon.

| Sujet | Limite actuelle |
| --- | --- |
| Coût du terrassement | Atlas donne des m³, pas de prix |
| Fondations, évacuation et nature du sol | À voir avec une étude de sol et un géomètre |
| Demi-niveaux et bâtiments en escalier | Un bâtiment a un seul niveau de RDC |
| Remblai collé à une façade | Le RDJ et les hauteurs se calculent sur le sol naturel |
| Bâtiments existants sur le terrain | Leur démolition n’est pas comptée |
| Étude de PLU | Attend la liste de communes de Simon |

Les altitudes, les pentes et les m³ sont des **estimations** pour une faisabilité. Seul le relevé d’un géomètre fait foi pour un permis.
