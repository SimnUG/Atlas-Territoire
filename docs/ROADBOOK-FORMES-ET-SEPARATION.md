# Road book 9 : attiques, étage par étage, tracé libre, parking et séparation

24 décembre 2026 · Simon

## À lire d’abord

Quatre corrections et deux nouveautés dans la Maquette 3D d’Atlas. Ce road book concerne le projet existant **Atlas Territoires**, dépôt GitHub SimnUG/Atlas-Territoire. Il ne crée ni nouveau site, ni nouveau dépôt.

| Demande de Simon | Résultat |
| --- | --- |
| Ajouter un attique ou des combles sur une forme libre, et choisir combien | Une ligne « Attique / comble » avec − et +, juste sous « Niveaux » |
| Le trait de la forme libre est attiré par un axe | Le point se pose exactement où l’on clique |
| Impossible de valider un point placé sur l’étiquette de mesure | L’étiquette laisse passer le clic |
| Un niveau en parking compte encore dans la SP et la SHAB | Il compte pour zéro dans tous les totaux |
| Tirer ou pousser un seul étage, sans toucher au reste | Double-cliquer sur l’étage, puis tirer ses façades |
| Séparer un bâtiment en deux | Un outil « Séparer » : un trait entre deux points |
| Dire si c’est le même bâtiment ou deux cages d’escalier | Un choix après la coupe, modifiable ensuite |

Il n’y a **pas de maquette** pour ce road book. L’apparence suit l’outil actuel : mêmes boutons, mêmes couleurs, mêmes gestes, mêmes phrases courtes.

### Les étapes s’enchaînent sans accord

**Simon a donné son accord d’avance pour toutes les étapes de ce road book, mise en ligne comprise.** Pour ce road book, cette règle remplace « branche, tests, puis demande » de CLAUDE.md. Claude Code s’arrête et demande seulement dans ces cas :

- une dépense, une suppression de données ou un changement d’accès ;
- un test ou un contrôle qui échoue encore après correction ;
- une contradiction avec ce road book qui changerait ce que Simon voit ou ses données.

Pour tout autre choix, il prend la solution la plus simple, la note dans son compte rendu et continue.

### Ce que Simon doit faire

1. Télécharger ce fichier, **ROADBOOK-FORMES-ET-SEPARATION.md**.
2. Ouvrir Claude Code sur le projet Atlas, joindre le fichier, puis coller ce message :

```text
Voici un nouveau road book pour Atlas Territoires : attiques, étage par étage, tracé libre,
parking et séparation.
1. Range ROADBOOK-FORMES-ET-SEPARATION.md dans docs/.
2. Ajoute dans CLAUDE.md : « Attiques, étage par étage, tracé libre, parking et séparation : suivre
   docs/ROADBOOK-FORMES-ET-SEPARATION.md. Simon a donné son accord d’avance le 24 décembre 2026
   pour enchaîner toutes les étapes, mise en ligne comprise. S’arrêter seulement dans les cas
   listés au début de ce road book. »
3. Lis tout le road book, puis fais toutes les étapes à la suite, de 0 à 7, sans attendre mon accord.
4. À la fin, donne-moi un compte rendu simple avec des captures.
```

### Ce qui fait foi

- **Ce road book** passe avant les huit précédents sur les attiques et les combles, le contour de chaque étage, le tracé des formes, les surfaces d’un niveau en parking et la séparation des bâtiments.
- **Les huit road books précédents** restent valables pour tout le reste. « Rendre réaliste » reste en attente : ne pas y toucher.
- **Point de départ :** main au 24 décembre 2026, commit 3a4adfb. Si main a avancé, partir de sa dernière version.

### Les règles communes

- **Valable partout :** toutes les formes, tous les terrains, bâtiments nouveaux ou déjà enregistrés.
- **« Annuler » et « Rétablir »** fonctionnent pour chaque action, en une seule fois.
- **Une ancienne maquette** s’ouvre avec le même dessin et les mêmes surfaces, sauf un niveau en parking, dont les surfaces baissent (partie 3).
- 3D, plan 2D, coupe du relief, perspective et bilan montrent la même chose.

## 1. Attique et combles

### Pourquoi cela bloque aujourd’hui

Constaté dans le code :

- **Combles :** le toit en pente est refusé dès que la forme n’a pas quatre côtés (`panneau.js`, et `o.pts.length===4` dans `calculs.js`).
- **Attique :** `retrait` dans `geometrie.js` renvoie « impossible » dès qu’un seul côté disparaît avec le retrait. Avec un retrait de 2 m, un pan coupé de 1,41 m ou une aile large de 3,50 m suffit à supprimer tout l’attique.

### La ligne « Attique / comble »

Dans l’onglet « Volume », **juste sous « Niveaux, hors attique »**, une ligne identique : libellé, −, nombre, +. De 0 à 3. Le libellé du dessus devient toujours « Niveaux, hors attique / comble ».

| Action | Résultat |
| --- | --- |
| + avec un toit plat | 1 attique |
| + avec un toit en pente | 1 niveau de combles de plus |
| − jusqu’à 0, avec attique | Toit plat |
| − jusqu’à 0, avec toit en pente | Le toit reste, sans surface dessous : combles perdus |

La liste « Toit » reste en dessous et décide du type : « Plat » met le nombre à 0. Choisir « Attique » met 1 si le nombre était à 0, de même pour « En pente ». Passer d’attique à toit en pente garde le nombre.

Une ancienne maquette avec attique ou toit en pente s’ouvre avec le nombre 1.

### L’attique, sur toutes les formes

- Un côté trop court disparaît, et l’attique garde le reste. Une aile trop étroite n’en porte pas. S’il reste plusieurs morceaux, les garder tous, sauf ceux de moins de 10 m².
- Se servir de Clipper, déjà présent dans le projet, comme dans `union.js`. **Sur une forme où l’attique marche déjà, le contour ne doit pas bouger.**
- Refuser seulement quand rien ne tient : « Retrait trop grand pour cette forme. » Le nombre n’augmente pas.
- Chaque attique est **en retrait du précédent**, de la même valeur. Une case « Retrait à chaque attique », cochée au départ, n’apparaît qu’à partir de deux attiques. Décochée : ils ont tous le contour du premier.
- Noms : « Attique », ou « Attique 1 », « Attique 2 » s’il y en a plusieurs.

### Le toit en pente, sur toutes les formes

- Quatre côtés : rien ne change, le toit garde ses deux versants et ses pignons.
- Autres formes, L, T, U ou libre : **un versant par façade**, à la pente choisie, avec les arêtes et les noues qui conviennent. Aucun trou, aucun versant qui se croise.
- Plusieurs niveaux de combles tiennent sous le même toit. S’il est trop bas : « Ce toit est trop bas pour 2 niveaux de combles. » C’est un avis, le nombre reste.
- Noms : « Combles », ou « Combles 1 », « Combles 2 ».

### Les surfaces

La règle actuelle ne change pas : un attique ou des combles comptent **70 % du niveau d’en dessous**. Le deuxième compte donc 70 % du premier, sauf si « Retrait à chaque attique » est décochée : chacun compte alors 70 % de l’étage courant.

Le coefficient reste écrit à un seul endroit, dans `calculs.js`.

### Le plan 2D

- Chaque attique et chaque niveau de combles a son bouton et son plan.
- Baisser le nombre met le plan de côté. Le remonter le rend tel quel.
- Le plan de l’attique déjà enregistré devient celui du premier, sans rien perdre.
- Attention à `plans.js` : l’attique y est rangé sous une seule clé, `haut`, et un seul niveau est prévu au-dessus des étages.

## 2. Le tracé libre

Ces deux corrections valent pour **toutes les formes tracées** : bâtiment, parking, voirie, espace vert et « Mon terrain ».

### Le point se pose où l’on clique

Aujourd’hui, `accroche` dans `gestes.js` aligne le point sur un autre à moins de 70 cm, puis l’arrondit au demi-mètre. Le trait ne peut donc pas aller partout.

- **Plus aucune attraction** par un axe, ni arrondi au demi-mètre. Le point suit la souris au centimètre.
- Une seule exception : à moins de 16 pixels du premier point, le tracé se ferme, comme aujourd’hui.
- Un bouton **« Angles droits »** apparaît dans la barre du bas pendant un tracé. Éteint au départ. Allumé, il garde le trait parallèle ou perpendiculaire au premier, avec une ligne rose fine pour le montrer.
- Le trait dessiné sous la souris et le point posé sont **toujours au même endroit**.
- Même règle pour déplacer un coin ou un point « + » d’une forme tracée librement. Les formes prêtes, barre, L ou maison, gardent leurs gestes actuels.

### L’étiquette de mesure ne bloque plus

Aujourd’hui, un clic sur l’étiquette est pris pour une demande de saisie : le point est perdu. Vérifié sur l’outil.

- Pendant un tracé, toutes les étiquettes **laissent passer** les clics et les mouvements : mesures, cotes, altitudes et « RDJ ».
- Même chose pour poser un arbre, choisir des parcelles, couper un côté, séparer, et poser le second point d’une mesure.
- Dans l’outil « Mesurer », cliquer sur une mesure terminée l’efface toujours, tant qu’aucune mesure n’est commencée.
- L’étiquette du trait en cours s’écarte de la souris, pour voir où l’on pose.

## 3. Un niveau en parking ne compte plus

### Ce qui compte encore aujourd’hui

Quand « RDC en parking couvert » est cochée, Atlas retire bien le RDC, puis **rajoute** les pièces fermées qui restent : hall, palier, escalier, locaux, commerce. C’est la règle du road book 7. Simon la remplace.

### La nouvelle règle

**Un niveau coché en parking compte 0 m² de surface de plancher et 0 m² de surface habitable.** Sans exception : ni les communs, ni un local, ni un logement qui y serait dessiné.

- Vaut pour le RDC et pour le RDJ. Les sous-sols comptent déjà pour zéro.
- Vaut partout : bandeau du haut, bilan « Le projet », onglet « Surfaces », total des niveaux, variantes, « Mes maquettes » et SHAB dessinée du plan 2D.
- Le changement se voit **dès que la case est cochée**, aussi dans le bandeau du plan 2D, sans repasser par la 3D.
- Décocher rend exactement les surfaces d’avant.
- Les places et la surface de stationnement restent comptées comme aujourd’hui.
- Un logement dessiné sur ce niveau ne compte ni dans la SHAB, ni dans le nombre de logements. Le plan le dit : « Ce logement ne compte pas : le niveau est en parking. »

La fiche du niveau garde une ligne d’information, « Pièces fermées, hors total : … m² », avec cette note : « Le hall, les escaliers et les locaux peuvent compter dans la surface de plancher officielle. À vérifier au moment du permis. »

## 4. Séparer un bâtiment

### Le geste

1. Choisir un bâtiment, puis **« Séparer »** : dans le menu « Bâtiment » de la barre du bas, et dans sa fiche, à côté de « Dupliquer ».
2. Cliquer sur un premier point d’une façade, puis sur un second point d’une autre façade.
3. Un trait rose montre la coupe. Les deux surfaces s’affichent pendant le mouvement.
4. Au second clic, le bâtiment est coupé et le choix de la partie 5 s’ouvre.

- Le point se pose sur la façade la plus proche de la souris, **exactement où l’on clique**. Il s’accroche à un coin seulement à moins de 12 pixels.
- « Angles droits », du tracé libre, marche aussi ici : la coupe devient perpendiculaire à la première façade.
- Une étiquette de cote ne bloque jamais un clic.
- Échap ou « Quitter l’outil » abandonne sans rien changer.
- Le trait est droit. Pour une coupe en baïonnette, séparer une seconde fois.

### Ce qui est refusé

| Cas | Message |
| --- | --- |
| Les deux points sont sur la même façade | « Choisir deux façades différentes. » |
| Le trait sort du bâtiment ou le coupe en plus de deux | « Ce trait ne coupe pas le bâtiment en deux. Choisir deux autres points. » |
| Un morceau fait moins de 10 m² | « Un des deux morceaux est trop petit. » |

### Après la coupe

- Deux bâtiments, côte à côte, qui se touchent sur le mur commun. Le plus grand garde son nom, ses plans et ses réglages. L’autre reçoit le premier nom libre : « Bâtiment B ».
- **Rien ne bouge au moment de la coupe :** même altitude, mêmes niveaux, mêmes hauteurs, même toit, même style, mêmes sous-sols, mêmes surfaces au total.
- Ensuite, chacun a ses propres niveaux, attiques ou combles, toit, style et surfaces.
- « Annuler » rend le bâtiment d’origine et tous ses plans, en une fois.

### Le mur commun

- Pas de fenêtre, de porte extérieure ni de balcon là où les deux se touchent.
- Au-dessus du plus bas, le mur du plus haut redevient une vraie façade.
- Un attique n’a pas de retrait contre un mur commun plus haut que lui.
- Aucun scintillement entre les deux murs, aucune cote de distance à 0 m.
- Dans la pente, le mur commun n’est jamais compté comme façade dégagée pour le RDJ.
- Si l’un est éloigné de l’autre, son mur redevient une façade ordinaire.

## 5. Même bâtiment ou deux cages d’escalier

Juste après la coupe, une petite question sur la scène :

> **Ces deux parties, c’est…**
> **Le même bâtiment** : une seule cage d’escalier pour les deux.
> **Deux cages d’escalier** : chaque partie a son entrée et son escalier.

Fermer sans répondre garde « Deux cages d’escalier », le plus indépendant. Le choix se change ensuite dans l’onglet « Volume », ligne « Avec Bâtiment B ». Il s’affiche pour toute paire issue d’une séparation et encore collée.

### Ce que cela change

| | Le même bâtiment | Deux cages d’escalier |
| --- | --- | --- |
| Niveaux, attiques ou combles, toit, style | Propres à chaque partie | Propres à chaque partie |
| Altitude du RDC, hauteurs du RDC et des étages | **Communes** : changer l’une change l’autre | Propres à chaque partie |
| Déplacer ou tourner | Les deux ensemble | Chacun seul |
| Étirer | Le mur commun reste collé | Chacun seul |
| Escalier et ascenseur | Une seule cage pour les deux | Une cage dans chaque partie |
| Plan 2D d’un niveau présent des deux côtés | **Un seul plan**, sur le contour réuni | Un plan par partie, avec un mur séparatif |
| Plan 2D d’un niveau présent d’un seul côté | Le contour de cette partie | Le contour de cette partie |
| Numéros de logements | Une seule suite | Une suite par partie |
| Nom | « Bâtiment A », parties 1 et 2 | « Bâtiment A » et « Bâtiment B » |

Dans « Le même bâtiment », les hauteurs sont communes parce qu’un palier dessert les deux côtés. Une partie qui ne doit pas être au même niveau que l’autre se met en « Deux cages d’escalier ».

### Les plans déjà dessinés

**Rien n’est effacé.** Une coupe ne supprime jamais un logement sans le dire.

- **Le même bâtiment :** le plan réuni est celui d’avant la coupe, au mètre près. Si une partie perd un niveau, son plan suit le nouveau contour, comme aujourd’hui quand on étire un bâtiment.
- **Deux cages d’escalier :** le plan est coupé au trait et reçoit un mur séparatif. L’escalier reste dans la partie où il se trouve. L’autre partie affiche : « Pas encore d’escalier ici. »
- Un logement traversé par le trait est signalé dans les deux parties, avec sa surface restante.
- Passer d’un choix à l’autre garde les deux versions : revenir au premier choix rend son plan tel quel.
- « Remplir » place **un** escalier pour « Le même bâtiment », dans la partie la plus haute, et **un par partie** pour « Deux cages d’escalier ».
- Chaque variante garde ses propres plans.

### Séparer encore

Une partie peut être séparée à son tour. « Le même bâtiment » peut réunir plus de deux parties, tant qu’elles se touchent. « Dupliquer » et « Supprimer » agissent sur la partie choisie ; une partie supprimée laisse l’autre seule, avec ses plans.

## 6. Tirer ou pousser un seul étage

### Le geste

1. **Double-cliquer sur un étage** dans la vue 3D ou « Façade ». Un simple clic choisit le bâtiment entier, comme aujourd’hui.
2. L’étage s’éclaire en rose, le reste du bâtiment pâlit. Ses poignées apparaissent **à sa hauteur**.
3. Tirer ou pousser une façade, un coin ou un point « + ». **Seul cet étage bouge.** Les autres gardent leur contour, leur hauteur et leur plan.
4. Pour changer d’étage : double-cliquer sur un autre. Pour sortir : Échap, cliquer dans le vide, ou « Tout le bâtiment ».

- Le double-clic ne doit jamais déplacer le bâtiment, même si la souris bouge un peu.
- Il garde son rôle actuel sur une poignée : supprimer un coin, couper un côté.
- La phrase d’aide du bâtiment ajoute : « Double-cliquer sur un étage pour le modifier seul. »
- Vaut pour le RDC, les étages et les attiques. Pas pour les combles, le RDJ ni les sous-sols, qui gardent leur contour.
- Cliquer sur une cote de l’étage permet de saisir une valeur exacte. Aucun arrondi au demi-mètre dans ce mode.
- Impossible de monter ou descendre un étage : seul son contour change.

### La fiche de l’étage

Pendant ce mode, la fiche montre l’étage : son nom, sa surface, la longueur de ses côtés, et ce qui a bougé, « Façade A : avancée de 1,50 m » ou « reculée de 2,00 m ». Trois boutons :

- **« Reprendre le contour du bâtiment »** annule la modification de cet étage.
- **« Appliquer aussi à… »** donne le même contour à d’autres étages choisis dans une liste.
- **« Tout le bâtiment »** sort du mode.

Dans l’onglet « Volume », une ligne rappelle les étages modifiés : « Contour propre : R+1, R+3 ».

### Quand le bâtiment entier change

- Déplacer ou tourner le bâtiment emmène tous ses étages.
- Tirer une façade du bâtiment entier déplace la même façade de l’étage modifié : son **avancée ou son recul reste le même**.
- Si la forme change trop pour garder cet écart, l’étage garde son contour, et la fiche le dit.
- Changer le nombre de niveaux ne décale jamais un contour vers un autre étage. Un étage retiré puis remis revient avec le sien.

### Ce qui se dessine

- Étage en recul : le toit du dessous devient une **terrasse**.
- Étage en avancée : son dessous est fermé. La fiche indique « Porte-à-faux : 1,50 m ».
- L’attique part du contour du **dernier étage**. Le toit en pente aussi.
- Un étage ne peut pas se détacher de ceux qui l’entourent : il recouvre toujours une partie de celui du dessous. Sinon : « Cet étage ne tiendrait sur rien. »

### Les surfaces

- Chaque niveau compte **son propre contour** × 0,9. Le ratio habitable ne change pas.
- L’attique reste à 70 % du niveau d’en dessous. S’il est tiré seul, il suit la proportion : un attique agrandi de 10 % compte 10 % de plus.
- **L’emprise** est l’ombre du bâtiment sur le sol, tous étages réunis : une avancée l’augmente, un recul ne la diminue pas. Les distances aux limites se mesurent depuis l’étage qui avance le plus.
- Les espaces verts et les parkings ne changent pas.
- Aujourd’hui, `calculs.js` multiplie un seul contour par le nombre de niveaux : passer à une somme, niveau par niveau. Sans étage modifié, **aucun chiffre ne change**.

### Avec le reste

- **Plan 2D :** seul le plan de cet étage suit son nouveau contour, comme quand on étire un bâtiment. Un mur ou un logement coupé est signalé, jamais supprimé sans le dire. Si l’escalier se retrouve dehors : « L’escalier dépasse de cet étage. »
- **Séparation :** le trait coupe chaque étage selon son propre contour. Le mur commun se calcule étage par étage.
- **« Le même bâtiment » :** l’étage double-cliqué est celui de la partie choisie. Le plan réuni suit.
- **Pente :** le terrassement, le RDJ et les hauteurs suivent le contour du niveau posé au sol.
- **Coupe, perspective et styles** montrent les avancées et les reculs.

## 7. Ce qui est enregistré

| Où | Contenu | Contrôle à la relecture |
| --- | --- | --- |
| Bâtiment | Nombre d’attiques ou de combles | Entier de 0 à 3. Absent : 1 avec attique ou toit en pente, sinon 0 |
| Bâtiment | Même contour pour tous les attiques | Vrai ou absent |
| Bâtiment | Lien avec les autres parties : même bâtiment, ou deux cages | Le bâtiment cité existe, sinon le lien est retiré |
| Bâtiment | Contour propre de certains niveaux, attiques compris | Mêmes contrôles qu’un bâtiment. Abîmé : l’étage reprend le contour commun |
| Plan 2D | Un plan par attique ou niveau de combles | Mêmes contrôles qu’un étage |
| Plan 2D | Plan réuni d’un même bâtiment, et version mise de côté | Mêmes contrôles qu’un étage |

`bibliotheque.js` ne garde que les champs connus : **y ajouter ceux-ci**, sinon ils se perdent au rechargement. Tout passe par l’enregistrement, « Nouvelle variante », « Dupliquer », le téléchargement et la relecture du fichier.

## 8. Les étapes

Une branche et une proposition de fusion par étape. `npm test` et `npm run prestart` avant chaque fusion.

0. **Rangement.** Le fichier à sa place, la ligne dans CLAUDE.md.
1. **Tracé libre.** Point exact, « Angles droits », étiquettes traversées. À mettre en ligne tout de suite.
2. **Parking hors total.** Partout, dès la case cochée. À mettre en ligne tout de suite.
3. **Attiques et combles.** Nombre, toutes les formes, surfaces, plans 2D.
4. **Séparer.** Outil, coupe, mur commun, avec « Deux cages d’escalier » seulement.
5. **Le même bâtiment.** Liens, plan réuni, choix et passage de l’un à l’autre. Le bouton « Séparer » reste caché en ligne jusqu’à la fin de cette étape.
6. **Un seul étage.** Double-clic, façades tirées ou poussées, surfaces, plans 2D, avec les bâtiments séparés.
7. **Vrais projets et contrôles.** Partie 9, puis mise en ligne.

### Après la mise en ligne

1. Vérifier que Render a bien déployé et que la Maquette 3D fonctionne.
2. En cas de panne, revenir aussitôt à la version précédente avec un commit d’annulation, puis prévenir Simon.
3. Écrire un compte rendu court : ce qui est en ligne, les choix faits, ce qui n’a pas pu être vérifié.

## 9. Les contrôles

### Chiffres à retrouver

Avec le projet d’exemple : un bâtiment en L de 744 m² d’emprise, RDC + 2 étages, ratio 0,93.

| Attiques | Surface de plancher | Surface habitable |
| --- | --- | --- |
| 0 | 2 008,8 m² | 1 868,2 m² |
| 1, comme aujourd’hui | 2 477,5 m² | 2 304,1 m² |
| 2, retrait à chaque fois | 2 805,6 m² | 2 609,2 m² |
| 1, avec le RDC en parking | 1 807,9 m² | 1 681,4 m² |

Le dernier résultat reste le même avec ou sans hall, escalier, local ou logement dessiné dans le parking.

Séparer ce bâtiment, n’importe où, laisse le total à 2 477,5 m² et 2 304,1 m², l’emprise à 744 m² et le nombre de places identique.

Avec le même bâtiment et un attique, en bougeant de 2 m la façade de 12 m du bout de l’aile la plus longue, sur un seul niveau :

| Niveau modifié | Surface de plancher | Surface habitable | Emprise |
| --- | --- | --- | --- |
| R+1 reculé de 2 m | 2 455,9 m² | 2 284,0 m² | 744 m² |
| R+1 avancé de 2 m | 2 499,1 m² | 2 324,2 m² | 768 m² |
| R+2 reculé de 2 m, l’attique suit | 2 440,8 m² | 2 269,9 m² | 744 m² |
| RDC reculé de 2 m | 2 455,9 m² | 2 284,0 m² | 744 m² |

### Tests automatiques à ajouter

- **Attique :** un rectangle de 30 × 12 m avec un pan coupé dont le côté mesure 0,71 puis 1,41 m, retrait de 2 m : l’attique existe. Un T dont l’aile fait 3,50 m de large : l’attique existe sur le reste.
- Sur toutes les formes où l’attique marchait déjà : même contour, au millimètre.
- Toit en pente sur L, T, U, forme libre et forme avec un creux : surface des versants fermée, aucune hauteur négative.
- 0, 1, 2, 3 puis 0 attiques : les plans reviennent. Annuler et rétablir aussi.
- **Tracé :** un clic à des positions quelconques donne ces positions, à 1 cm près, même tout près de l’axe d’un autre point.
- Un clic au centre de l’étiquette de mesure ajoute un point, dans les trois vues et avec le relief.
- Une ancienne maquette garde ses points au même endroit.
- **Parking :** cocher et décocher, avec hall, escalier, commerce et logement dessinés : 0 m² puis retour exact. RDC et RDJ.
- **Séparation :** barre, L, T, U et forme libre, coupées de biais et d’équerre : les surfaces s’additionnent à 0,01 m² près, aucun recouvrement, aucun vide.
- Changer niveaux, attique ou toit d’une partie ne change rien à l’autre.
- « Le même bâtiment » : altitude et hauteurs suivent des deux côtés, un seul escalier.
- Passer trois fois d’un choix à l’autre : les plans des deux versions sont intacts.
- **Un seul étage :** tirer, pousser, puis annuler sur une barre, un L, un U et une forme libre : les contours, hauteurs et plans des autres niveaux restent identiques.
- Étirer, tourner et déplacer le bâtiment entier après avoir modifié un étage : l’écart est gardé.
- Ajouter et retirer des niveaux, des attiques et des sous-sols : chaque contour reste à son étage.
- Séparer un bâtiment dont deux étages ont leur propre contour : la somme des surfaces ne change pas.
- Un bâtiment sans étage modifié donne exactement les mêmes chiffres et le même dessin qu’avant.
- Séparer avec un RDJ, des sous-sols, une rampe et un RDC en parking : rien ne disparaît sans message.
- Annuler une séparation rend le bâtiment et ses plans à l’identique, dans toutes les variantes.
- Enregistrer, rouvrir, télécharger et recharger garde tout.

### À vérifier à l’écran

- [ ] Tracer une forme de travers, avec un pan coupé de moins de 1,50 m, puis lui donner 2 attiques et ensuite des combles
- [ ] Poser un point exactement sous l’étiquette de mesure
- [ ] « Angles droits » allumé, puis éteint
- [ ] Cocher le parking : le bandeau change tout de suite, en 2D comme en 3D
- [ ] Double-cliquer sur chaque étage, dessus, dessous et de côté : c’est toujours le bon qui s’éclaire
- [ ] Avancer un étage, en reculer un autre : terrasse et dessous propres, vus d’en haut et d’en bas
- [ ] Un double-clic un peu rapide ne déplace rien
- [ ] Séparer un L à l’angle, donner 5 niveaux à une partie et 3 à l’autre
- [ ] Le mur commun : ni fenêtre, ni scintillement, une vraie façade au-dessus
- [ ] Le même bâtiment, puis deux cages, avec les plans remplis
- [ ] Un bâtiment séparé dans la pente, avec RDJ d’un seul côté, vu en coupe
- [ ] La perspective et les huit styles sur un bâtiment séparé, avec 2 attiques
- [ ] 1 440, 1 366, 1 280 et 1 180 px de large : rien de coupé ni de superposé
- [ ] Mode sombre

## 10. Hors de ce road book

Ne pas commencer ces points sans une demande écrite de Simon.

| Sujet | Limite actuelle |
| --- | --- |
| Parking dans les étages | La case n’existe que pour le RDC et le RDJ |
| Réunir deux bâtiments dessinés à part | Le lien vient seulement d’une séparation |
| Coupe en plusieurs traits | Un trait droit à la fois |
| Hauteur différente pour un seul étage | Tous les étages courants ont la même |
| Demi-niveaux avec une seule cage d’escalier | Il faut deux cages d’escalier |
| Surface sous 1,80 m dans les combles | Elle n’est pas encore retirée de la SHAB |

Les surfaces restent des **estimations** pour une faisabilité.
