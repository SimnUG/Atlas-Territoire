# Road book 7 : sous-sol, parking couvert et rendu réaliste

23 décembre 2026 · Simon

## À lire d’abord

Trois ajouts dans l’outil Maquette 3D d’Atlas : des **sous-sols**, un **rez-de-chaussée en parking couvert**, et un bouton **« Rendre réaliste »** sur les vues en perspective. S’y ajoutent une **correction des lignes de parking** et le **réglage des dimensions des places**.

Ce road book concerne le projet existant **Atlas Territoires**, dépôt GitHub SimnUG/Atlas-Territoire. Il ne crée ni nouveau site, ni nouveau dépôt.

| Demande de Simon | Résultat |
| --- | --- |
| Pouvoir faire un sous-sol | Un à trois sous-sols par bâtiment, chacun avec son plan 2D |
| Du stationnement au RDC à la place des logements | Une case à cocher dans le plan 2D du RDC |
| Cochée : parking couvert. Décochée : logements | Rien n’est perdu : chaque version revient quand on change la case |
| Des outils de parking pour modeler librement | Un groupe « Parking » dans la barre du plan 2D |
| Des lignes blanches qui manquent sur une bande de 5 m | Les places apparaissent dès que la cote affiche « 5,00 m » |
| Connaître et choisir les dimensions des places | Largeur, longueur et circulation réglables pour tout le projet |
| Rendre une vue réaliste | Un bouton envoie la vue à Gemini, puis télécharge le résultat |

Il n’y a **pas de maquette** pour ce road book. L’apparence suit l’outil actuel : mêmes boutons, mêmes couleurs, mêmes gestes, mêmes phrases courtes.

### Les étapes s’enchaînent sans accord

**Simon a donné son accord d’avance pour toutes les étapes de ce road book, mise en ligne comprise.** Pour ce road book, cette règle remplace « branche, tests, puis demande » de CLAUDE.md. Claude Code s’arrête et demande seulement dans ces cas :

- une dépense, une suppression de données ou un changement d’accès ;
- un test ou un contrôle qui échoue encore après correction ;
- une contradiction avec ce road book qui changerait ce que Simon voit ou ses données.

Pour tout autre choix, il prend la solution la plus simple, la note dans son compte rendu et continue.

### Ce que Simon doit faire

1. Télécharger ce fichier, **ROADBOOK-PARKING-SOUS-SOL-RENDU.md**.
2. Créer la clé Gemini et la coller dans Render sous le nom `GEMINI_API_KEY`. Cela peut se faire après : tout le reste fonctionne sans elle.
3. Ouvrir Claude Code sur le projet Atlas, joindre le fichier, puis coller ce message :

```text
Voici un nouveau road book pour Atlas Territoires : sous-sol, parking couvert et rendu réaliste.
1. Range ROADBOOK-PARKING-SOUS-SOL-RENDU.md dans docs/.
2. Ajoute dans CLAUDE.md : « Sous-sol, parking couvert et rendu réaliste : suivre
   docs/ROADBOOK-PARKING-SOUS-SOL-RENDU.md. Simon a donné son accord d’avance le 23 décembre 2026
   pour enchaîner toutes les étapes, mise en ligne comprise. S’arrêter seulement dans les cas
   listés au début de ce road book. »
3. Lis tout le road book, puis fais toutes les étapes à la suite, de 0 à 6, sans attendre mon accord.
4. N’appelle jamais Gemini toi-même : chaque image est payante. Teste avec un faux service.
   À la fin, donne-moi un compte rendu simple avec des captures.
```

### Ce qui fait foi

- **Ce road book** passe avant les six précédents sur les sous-sols, le parking couvert, le calcul des surfaces de ces niveaux et le rendu réaliste.
- **Les six road books précédents** restent valables pour tout le reste.
- **Point de départ :** main au 23 décembre 2026, commit d8b37b4. Si main a avancé, partir de sa dernière version.

## 1. Les règles communes

- **Valable partout :** tous les terrains, tous les bâtiments, toutes les formes, nouveaux ou déjà enregistrés. Aucune valeur de l’exemple dans l’outil.
- **Rien ne se perd.** Cocher, décocher ou retirer un sous-sol met le plan de côté. Il revient tel quel si Simon change d’avis.
- **« Annuler » et « Rétablir »** fonctionnent pour chaque action.
- **Une ancienne maquette** s’ouvre à l’identique : sans sous-sol, avec un RDC en logements.
- **Un volume posé en hauteur** n’a pas de RDC : ni case parking, ni sous-sol.

### Qui commande quoi

| Élément | Appartient à | Se règle dans |
| --- | --- | --- |
| Nombre et hauteur des sous-sols | Un bâtiment, pour toutes ses variantes | La vue 3D, onglet « Volume » |
| RDC en parking ou en logements | Un bâtiment, dans une variante | Le plan 2D du RDC |
| Places, rampes, poteaux, murs | Un niveau, d’un bâtiment, dans une variante | Le plan 2D |

Simon peut donc comparer une variante « RDC en logements » et une variante « RDC en parking » sur le même projet. La 3D, la perspective et le bilan suivent la **variante active**, comme les façades aujourd’hui.

## 2. Le sous-sol

### Dans la vue 3D

- Dans l’onglet « Volume », une ligne **« Sous-sols »** avec − et +, de 0 à 3. Au départ : 0.
- Si le nombre est supérieur à 0, une ligne « Hauteur d’un sous-sol », de sol à sol : 2,80 m au départ, de 2,20 à 5 m.
- Le sous-sol a **le même contour que le bâtiment** et le suit quand on l’étire, le tourne ou le déplace.
- Il ne change ni la hauteur du bâtiment, ni son emprise, ni les distances aux limites.
- Dans « Afficher », une case **« Sous-sols »**, décochée au départ. Cochée, le sol devient transparent et montre le volume enterré, ses places et ses rampes. Elle fonctionne aussi dans la vue « Façade ».

### Dans le plan 2D

- Les boutons de niveau s’ajoutent sous « RDC » : « Sous-sol » s’il est seul, sinon « Sous-sol −1 », « Sous-sol −2 », « Sous-sol −3 ».
- À sa création, un sous-sol reprend l’escalier et l’ascenseur du RDC, **à la même place**. Si le RDC est vide, le sous-sol est vide aussi.
- Un sous-sol est un parking. On peut aussi y dessiner des caves et des locaux avec les outils Cloison et Mur, puis les nommer.
- Pas de logement en sous-sol : l’outil « Logement », la granulométrie, les fenêtres et les balcons n’y sont pas proposés.
- « Copier ce niveau vers » fonctionne entre sous-sols. D’un sous-sol vers un étage, il n’est pas proposé.

## 3. Le RDC en parking couvert

### La case

Dans le plan 2D, quand le RDC est affiché, une case **« RDC en parking couvert »** se trouve en haut de l’onglet « Composer », bien visible, au-dessus de la granulométrie. Elle concerne le bâtiment affiché.

| Action | Résultat |
| --- | --- |
| Cocher la première fois | Les logements sont mis de côté. L’escalier, l’ascenseur, le hall et les locaux communs restent. Le reste devient un parking ouvert, sans places |
| Décocher | Le parking est mis de côté et les logements d’avant reviennent |
| Cocher à nouveau | Le parking déjà dessiné revient |
| Décocher un RDC qui n’avait pas de logements | Le RDC est vide, prêt à être composé |

- Une phrase confirme : « RDC en parking couvert. Tes logements sont gardés : décoche pour les retrouver. »
- Quand la case est cochée, la granulométrie laisse la place aux réglages du parking (partie 4).
- Simon peut garder une partie du RDC pour un hall, un local vélos ou un commerce : il trace des murs et nomme la pièce. Un logement reste possible dans une pièce fermée du RDC, avec l’outil « Logement ».

### Les façades

En 3D et dans la perspective, un RDC en parking ne garde pas ses fenêtres de logement :

- des **ouvertures grillagées** régulières, dans la couleur des garde-corps du style ;
- une **porte de parking** de 3,50 m, posée par défaut côté accès voiture s’il est dessiné, sinon sur la façade la plus proche de la rue ;
- la porte du hall, si elle existe.

Ces ouvertures sont dans le plan 2D. Simon peut les déplacer, les élargir ou les supprimer. Elles suivent les styles, sans changer aucune surface.

## 4. Les outils de parking

Un groupe **« Parking »** s’ajoute dans la barre du plan 2D, à côté de « Circulation ». Il apparaît sur un sous-sol et sur un RDC en parking.

| Outil | Geste | Dimensions au départ |
| --- | --- | --- |
| Place | Un clic la pose, elle s’aligne sur le mur ou la place voisine | 2,75 × 5 m |
| Rangée | Glisser : autant de places que la longueur le permet | 2,75 × 5 m chacune |
| Place PMR | Un clic | 3,30 × 5 m |
| Rampe | Un clic la pose, puis on la tourne | 3,50 m de large, pente de 15 % |
| Poteau | Un clic | 0,30 × 0,30 m |
| Porte de parking | Un clic sur une façade | 3,50 m |
| Ouverture grillagée | Un clic sur une façade du RDC | 2,50 m |

Les places de 2,75 × 5 m et la circulation de 5 m sont celles des parkings extérieurs d’Atlas.

### Les dimensions des places

Un réglage **« Dimensions des places »** vaut pour tout le projet : parkings extérieurs, RDC et sous-sols.

| Réglage | Au départ | Limites |
| --- | --- | --- |
| Largeur d’une place | 2,75 m | 2,20 à 4 m |
| Longueur d’une place | 5 m | 4,50 à 6 m |
| Circulation devant les places | 5 m | 4 à 8 m |

- Il se trouve dans la fiche d’un parking extérieur, en 3D, et dans les réglages du parking, en 2D. C’est le même réglage aux deux endroits.
- Le changer redessine les parkings extérieurs et met à jour leur nombre de places. En 2D, il s’applique aux prochaines places posées et à « Remplir de places ». Les places déjà posées gardent leur taille, avec un bouton « Appliquer aux places de ce niveau ».
- La largeur d’une place PMR reste à 3,30 m. Sa longueur suit le réglage, sans descendre sous 5 m.
- **Une maquette existante garde 2,75 × 5 m et 5 m** : ses chiffres ne changent pas.
- Les valeurs s’enregistrent avec le projet. Celles de départ restent écrites à un seul endroit du code.
- Une phrase rappelle : « Le PLU peut imposer d’autres dimensions. »

### Corriger les lignes blanches qui manquent

**Le défaut.** Une bande tirée à 5 m peut mesurer 4,996 m. L’écran affiche « 5,00 m », mais le calcul la juge trop étroite : 0 place et aucune ligne blanche. Il faut tirer au-dessus de 5 m pour les voir.

**La correction est déjà écrite et testée**, sur la branche correction-lignes-parking, demande de fusion n° 15. Elle n’est pas en ligne. La reprendre telle quelle à l’étape 0, ne pas la refaire.

- Places et lignes apparaissent dès que la cote affichée atteint la dimension demandée, à 6 mm près, en largeur comme en longueur, même si le parking est tourné.
- À 4,99 m affiché, il n’y a toujours pas de place.
- La même tolérance s’applique aux dimensions réglées par Simon, aux places du RDC et à celles des sous-sols.

### Modeler librement

- Déplacer, tourner, dupliquer et supprimer chaque élément, seul ou à plusieurs.
- Changer largeur, longueur, pente et angle dans la fiche. Une place peut être droite ou en épi.
- Les guides et l’aimant du plan 2D actuel s’appliquent aussi aux places, aux poteaux et aux rampes.

### Les réglages du parking

À la place de la granulométrie, l’onglet « Composer » montre :

- **« Remplir de places »**, rose : propose des rangées avec circulation, en évitant escalier, ascenseur, locaux, poteaux et rampes. Il essaie plusieurs sens et garde celui qui donne le plus de places. « Annuler » rend le plan d’avant.
- **« Vider les places »** : retire les places, garde le reste.
- **Le résultat :** places, dont PMR, surface du parking, surface par place.

### Les rampes

- Une rampe relie un niveau à celui du dessus. Sa longueur se calcule : hauteur à franchir divisée par la pente. Pour 2,80 m à 15 %, elle mesure 18,70 m.
- Elle se dessine sur les deux niveaux, à la même place. Elle peut sortir du bâtiment, sans dépasser du terrain de Simon.
- En 3D et dans la perspective, une rampe extérieure se voit comme une descente dans le sol.

### Compter les places

Une place est comptée si elle tient entièrement dans le niveau et ne touche ni mur, ni poteau, ni rampe, ni autre place. Sinon elle s’affiche en rouge, avec la raison, et n’est pas comptée.

Des avis, jamais bloquants, préviennent Simon :

- une place sans circulation de 5 m devant elle ;
- un sous-sol sans rampe qui y mène ;
- un RDC en parking sans porte de parking ;
- une rampe de plus de 18 % ;
- un poteau, un escalier ou un ascenseur qui ne tombe pas au même endroit qu’au niveau voisin ;
- moins de places PMR que 5 % des places du projet, arrondi au-dessus (arrêté du 24 décembre 2015, article 3).

## 5. Les surfaces et le bilan

Le code de l’urbanisme, article R111-22, retire de la surface de plancher les surfaces de stationnement, rampes et circulations comprises. Dans Atlas, ces surfaces restent une **estimation de faisabilité**.

| Niveau | Surface de plancher | Surface habitable |
| --- | --- | --- |
| Sous-sol | 0 m² | 0 m² |
| RDC en parking | Les pièces fermées hors parking, mesurées sur le plan : hall, escalier, locaux, commerce | 0 m², ou la SHAB des logements dessinés s’il y en a |
| Autres niveaux | Comme aujourd’hui | Comme aujourd’hui |

- L’**emprise** ne change jamais : le bâtiment garde la même empreinte au sol.
- La **SHAB dessinée** et le nombre de logements ne comptent plus les logements mis de côté.
- Le tableau par niveau montre les sous-sols et le RDC avec le mot « Parking » et leur nombre de places.
- Le bilan ajoute « Stationnement couvert », en m², et détaille les places : **extérieures, RDC, sous-sol, total**. Le chiffre « Places » en haut est le total.
- Il ajoute « Places par logement » quand des logements sont dessinés.
- Même calcul partout : bilan, fiche, chiffres du haut et liste « Mes maquettes ».

## 6. Le bouton « Rendre réaliste »

### Ce que voit Simon

Dans la fenêtre d’une vue en perspective, le bouton **« Rendre réaliste »** se place à gauche de « Télécharger l’image ».

1. Au clic, Atlas envoie l’image et le texte de demande à Gemini. Le bouton se bloque et affiche « Image en préparation… ».
2. L’image revient, s’affiche et **se télécharge toute seule**, sous un nom comme `Atlas-Vue-1-realiste.jpg`.
3. L’**original est conservé**. L’image réaliste se range à côté dans « Mes vues », avec la mention « Réaliste, par IA ».
4. Un **curseur avant/après** permet de comparer les deux images et de repérer une fenêtre ou un balcon modifié.

« Télécharger l’image » donne l’image affichée. Si le navigateur bloque le téléchargement automatique, ce bouton suffit.

### En cas d’échec

L’original n’est jamais perdu, et un message clair s’affiche :

| Cas | Message |
| --- | --- |
| Clé absente | « Le rendu réaliste n’est pas encore activé : il manque la clé Gemini dans Render. » |
| Clé refusée ou crédit épuisé | « Gemini a refusé la demande. Vérifie ta clé et ton crédit sur ton compte Google. » |
| Service lent, coupé ou surchargé | « Gemini ne répond pas. Réessaie dans quelques minutes. » |
| Pas d’image dans la réponse | « Gemini n’a pas rendu d’image. Réessaie, ou change légèrement de vue. » |

**Un clic, une demande.** Ne jamais relancer tout seul après un échec : la première demande a peut-être été facturée. Simon ne veut **ni limite d’images, ni plafond de dépense** : ne pas en ajouter.

### Le texte envoyé

```text
Transforme cette image 3D en photographie d’architecture réaliste, digne d’une plaquette
commerciale de promoteur immobilier. Rends-la plus belle et plus vraie, sans rien changer.

NE CHANGE PAS, c’est un vrai projet :
- le cadrage, l’angle de vue, la perspective et le format ;
- la forme, la hauteur, le nombre d’étages et le toit des bâtiments ;
- le nombre, la taille et la place exacte des fenêtres, portes et balcons ;
- le dessin des garde-corps ;
- les couleurs et les matériaux de chaque partie de la façade ;
- la place des bâtiments voisins, des arbres, des haies, des personnes, des voitures et de la rue ;
- le moment de la journée, la direction de la lumière et le temps qu’il fait.
N’ajoute et n’enlève aucun élément d’architecture. Aucun texte, aucun logo.

REND SEULEMENT PLUS RÉALISTES :
- les matières de façade : vrai enduit, vraie pierre, vrai métal, joints fins ;
- les vitrages : reflets naturels, intérieurs à peine visibles ;
- la végétation et la pelouse ;
- les personnes, avec des tenues simples et des attitudes naturelles ;
- les voitures, sans marque visible ;
- le sol, le ciel et la douceur des ombres.

Résultat : une photo nette à hauteur d’œil, aux couleurs naturelles, sans effet dessin ni effet 3D.
```

Ce texte se range dans **un seul fichier**, pour que Simon puisse demander à le modifier facilement.

### Côté serveur

- Nouvelle route `POST /api/maquette-3d/rendu-realiste`. Ce chemin a déjà la protection d’accès de la Maquette 3D : le vérifier par un test.
- La clé se lit dans `GEMINI_API_KEY`. Elle ne sort jamais du serveur : ni page, ni journal, ni message d’erreur, ni dépôt.
- Le navigateur envoie seulement l’image et son format. **Le texte est ajouté par le serveur**, pour que la clé ne puisse pas servir à autre chose.
- N’accepter qu’une image JPEG ou PNG, de 10 Mo au plus. Refuser les demandes venues d’un autre site.
- Modèle : `gemini-nano-banana-3`. Relire la documentation officielle au moment de coder, car le nom et l’adresse d’appel changent souvent.
- Taille demandée : 2K pour « Écran », 4K pour « Impression ». Garder le format de la vue.
- Le modèle n’accepte peut-être pas les formats 3:2 et 4:5. Dans ce cas, envoyer l’image dans le format voisin avec des bords neutres, puis recouper le résultat. Ne jamais déformer l’image.
- Attendre la réponse 3 minutes au plus.

### Garder l’image réaliste

« Mes vues » garde aujourd’hui une petite image et recalcule la grande. **Une image de Gemini ne se recalcule pas** : la redemander coûterait à nouveau et donnerait un autre résultat.

- Garder la grande image réaliste et son original dans le navigateur, avec IndexedDB.
- Garder dans la maquette la petite version de l’image réaliste, comme pour les autres vues.
- Sur un autre ordinateur, montrer la petite et écrire : « La grande image est restée dans le navigateur où elle a été créée. »
- « Supprimer » sur l’image réaliste ne supprime pas l’original. Supprimer l’original demande si l’image réaliste doit partir aussi.

## 7. Le code

Points relevés dans le code actuel, à ne pas manquer :

| Fichier | Point d’attention |
| --- | --- |
| calculs.js | etages, plancher, habitable et totaux ne connaissent que le bâtiment. Ils doivent recevoir l’usage du RDC et les pièces du plan actif. places(o) lit des dimensions fixes et ne range que deux rangées : lui donner celles du projet, et prévoir un calcul plus complet pour le remplissage |
| plans.js | Les niveaux sont repérés par leur numéro, de 0 au dernier. **Ranger les sous-sols à part**, sans décaler ces numéros, sinon les anciens plans seraient mélangés |
| plans.js | niveau() et controler() ne gardent que les champs connus : ajouter usage, places, rampes, poteaux, nouvelles ouvertures, versions mises de côté et sous-sols |
| bibliotheque.js | objet() a la même règle : ajouter le nombre et la hauteur des sous-sols. controler() aussi, pour les dimensions des places du projet |
| facades.js | Lire les nouvelles ouvertures. La même fonction sert à la 3D et à la perspective |
| mes-maquettes.js | Le résumé calcule sans les plans : lui donner la variante active |
| perspective-vues.js | Fenêtre d’une vue, « Mes vues », téléchargement |
| scene.js, rendu-reel.js | Sol percé par une rampe extérieure, affichage des sous-sols |

Contrôler chaque valeur lue dans un fichier. Un parking abîmé est laissé de côté et signalé, sans abîmer la maquette. Aucune dépendance npm nouvelle n’est nécessaire.

## 8. Les étapes

Travailler sur une branche. À la fin de chaque étape : npm test, npm run prestart, une capture d’écran, un commit clair, puis **passer directement à la suivante**.

0. **Préparer.** Ranger le fichier, compléter CLAUDE.md, reprendre la correction des lignes blanches (partie 4), noter le nombre de tests qui passent : 627 avec cette correction.
1. **Calculs et enregistrement.** Sous-sols, usage du RDC, éléments de parking, dimensions des places, surfaces, places, relecture des anciennes maquettes. Sans écran.
2. **Sous-sols.** Réglages en 3D, niveaux en 2D, affichage du volume enterré.
3. **RDC en parking.** Case, mise de côté, façades, bilan.
4. **Outils de parking.** Groupe d’outils, fiche, remplissage, rampes, avis.
5. **Rendre réaliste.** Route du serveur, bouton, curseur, « Mes vues », messages d’échec, avec un faux service Gemini.
6. **Vrais projets et mise en ligne.** Contrôles de la partie 9 sur des terrains du 44 et du 85. Quand tout passe, fusionner dans main sans attendre d’accord.

### Après la mise en ligne

1. Vérifier que Render a bien déployé et que la Maquette 3D fonctionne. Fermer la demande n° 15 si elle est encore ouverte.
2. En cas de panne, revenir aussitôt à la version précédente avec un commit d’annulation, puis prévenir Simon.
3. Écrire un compte rendu court : ce qui est en ligne, les choix faits, ce qui n’a pas pu être vérifié. Rappeler que **le premier vrai essai de « Rendre réaliste » est à faire par Simon**, une fois la clé dans Render.

## 9. Les contrôles

### Chiffres à retrouver

Avec l’exemple de docs/reference/perspective-reference.html et la variante « A, balcons dehors ». S’en servir dans les tests, jamais dans l’outil.

| Mesure | Avant | RDC du bâtiment A en parking |
| --- | --- | --- |
| Emprise | 1 030 m² | 1 030 m² |
| Surface de plancher estimée | 3 172,5 m² | 2 502,9 m², plus les communs du RDC mesurés sur le plan |
| Surface habitable estimée | 2 950,4 m² | 2 327,7 m² |
| Logements dessinés | 43 | 35 |
| SHAB dessinée | 2 167 m² | 1 735 m² |

Décocher la case redonne exactement la colonne « Avant ». Ajouter un, deux ou trois sous-sols ne change aucun de ces chiffres : seuls les places et le stationnement couvert augmentent.

### Tests automatiques à ajouter

- Cocher, décocher, cocher : logements puis parking reviennent identiques. Annuler et rétablir aussi.
- Changer le RDC d’une variante ne change ni l’autre variante, ni l’autre bâtiment.
- Ajouter puis retirer un sous-sol : plans, numéros de niveaux et numéros de logements inchangés.
- « Remplir de places » sur une barre, un L, un U, un plot, une maison et une forme libre : aucune place ne sort, ne se chevauche ni ne touche un escalier.
- Une bande affichée « 5,00 m » a toujours ses places et ses lignes, dans tous les sens.
- Changer les dimensions des places : le nombre suit partout, et une ancienne maquette garde 2,75 × 5 m.
- Le nombre de places est le même dans le plan, la fiche, le bilan et « Mes maquettes ».
- Étirer le bâtiment en 3D : parkings et sous-sols suivent, les places qui dépassent sont signalées et ne comptent plus.
- Enregistrer, rouvrir, télécharger et recharger une maquette garde tout. Une ancienne maquette reste identique.
- Rendu réaliste, avec un faux service : réussite, clé absente, refus, attente trop longue, réponse vide. Un clic fait une seule demande.
- La clé n’apparaît dans aucune réponse ni aucun journal, et la route est refusée sans accès à la Maquette 3D.

### À vérifier à l’écran

- [ ] Ajouter deux sous-sols, les aménager, les montrer puis les cacher en 3D
- [ ] Cocher la case du RDC : les façades changent en 3D et dans la perspective
- [ ] Poser, déplacer, tourner, dupliquer et supprimer une place, une rampe, un poteau
- [ ] Tirer une bande de parking à 5 m, puis à 5 m sur un parking tourné : les lignes blanches sont là
- [ ] Passer les places à 2,50 m de large et la circulation à 5,50 m, puis revenir
- [ ] Remplir de places, vider, annuler
- [ ] Une rampe extérieure se voit en 3D et dans la perspective
- [ ] Une variante en logements et une variante en parking : les chiffres changent avec la variante
- [ ] Les huit styles avec un RDC en parking
- [ ] « Rendre réaliste » avec le faux service : attente, retour, téléchargement, curseur, « Mes vues »
- [ ] Recharger la page : la grande image réaliste est toujours là
- [ ] 1 440, 1 366, 1 280 et 1 180 px de large : aucun bouton coupé ni superposé
- [ ] Mode sombre
- [ ] Un vrai terrain à Nantes, un en Vendée

## 10. Hors de ce road book

Ne pas commencer ces points sans une demande écrite de Simon.

| Sujet | Limite actuelle |
| --- | --- |
| Sous-sol plus grand que le bâtiment | Il garde le contour du bâtiment, même si un parking enterré déborde souvent sous la cour |
| Parking dans les étages | Seuls le RDC et les sous-sols peuvent être en parking |
| Relief du terrain et demi-niveaux | Le sol est plat |
| Coût des sous-sols et des parkings | Atlas ne calcule pas de coût de construction |

Les surfaces et les places restent des **estimations**. Le nombre de places exigé dépend du PLU de chaque commune, et les règles de sécurité incendie, de ventilation et d’accessibilité sont à vérifier avec un architecte.
