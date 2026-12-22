# Road book 5 : façades et styles en 3D

Dec 22, 2026 · @Simon

## À lire d’abord

La vue 3D d’Atlas montre les **vraies façades** de chaque bâtiment, tirées de son plan 2D, et Simon choisit un **style d’architecture** par bâtiment. Le style habille le bâtiment sans jamais changer une surface.

Ce road book concerne le projet existant **Atlas Territoires**, dépôt GitHub SimnUG/Atlas-Territoire. Il ne crée ni nouveau site, ni nouveau dépôt.

| Demande de Simon | Résultat |
| --- | --- |
| Une 3D cohérente avec le plan 2D | Fenêtres, portes et balcons de la 3D viennent du plan, niveau par niveau |
| Un style par bâtiment | Un menu avec une image et un nom par style |
| Couleurs et matériaux différents selon les projets | Chaque réglage se change à la main après le choix du style |
| Une surface qui ne change pas | Un test compare surfaces, hauteurs et plan avant et après |
| Les huit styles de son document 2026 | Les huit styles, plus une « Maquette blanche » pour travailler |
| Voir ce que cela donne | « Comparer tous les styles » dessine le projet dans chaque style |

### Ce que Simon doit faire

1. Télécharger le fichier **facades-styles-reference.html** joint dans la conversation.
2. Télécharger ce road book en Markdown, sous le nom **ROADBOOK-FACADES-STYLES.md**.
3. Ouvrir Claude Code sur le projet Atlas, joindre les deux fichiers, puis coller le message ci-dessous.

```text
Voici un nouveau road book pour Atlas Territoires : façades et styles en 3D.
1. Range ROADBOOK-FACADES-STYLES.md dans docs/ et facades-styles-reference.html dans docs/reference/.
   Le fichier de référence ne se modifie pas.
2. Ajoute dans CLAUDE.md : « Façades et styles en 3D : suivre docs/ROADBOOK-FACADES-STYLES.md,
   une étape à la fois. Rien n’est mis en ligne avant l’accord de Simon (étape 6). »
3. Lis tout le road book, ouvre la maquette de référence dans un navigateur, puis dis-moi en
   quelques lignes simples ce que tu as compris et ce qui te semble risqué.
4. Commence par l’étape 0. Arrête-toi à la fin de chaque étape, montre-moi une capture et attends mon accord.
```

### Ce qui fait foi

- **Ce road book** passe avant la maquette en cas de désaccord.
- **La maquette** fait foi pour l’apparence, les textes, les couleurs et les gestes. Son code peut être repris : voir la partie 5.
- **Les road books précédents** restent valables pour tout le reste. Celui-ci passe avant eux seulement sur l’aspect des bâtiments en 3D.
- **Point de départ :** la version de main du 22 décembre 2026, commit bc3ff90.

## 1. Les règles qui ne se discutent pas

**Un style ne change que l’apparence.** Choisir un style ou modifier un réglage ne touche jamais aux données suivantes :

- surface de plancher, surface habitable, SHAB dessinée et emprise ;
- contour, nombre de niveaux, hauteurs, forme et pente du toit ;
- plan 2D, logements, variantes et granulométrie.

Les bandeaux, corniches, débords de toit, montants et poteaux sont des **décors**. Ils dépassent du volume à l’écran, sans compter dans l’emprise ni dans les distances aux limites.

### Qui commande quoi

| Élément | Se modifie dans | La 3D |
| --- | --- | --- |
| Volume, niveaux, toit | La vue 3D | Le dessine |
| Place et largeur des fenêtres, portes et balcons | Le plan 2D | Les lit |
| Matières, couleurs, garde-corps, décors | Le menu Style | Les applique |

Une fenêtre ou un balcon ne se déplace donc pas depuis la 3D.

### Valable pour tous les projets

- **Tous les terrains** du 44 et du 85, nouveaux ou déjà enregistrés.
- **Tous les bâtiments** : barre, L, U, plot, maison et forme libre, avec toit plat, attique ou toit en pente.
- **Aucune valeur de l’exemple dans l’outil** : ni dimension, ni nom de bâtiment, ni aménagement.
- **Un style par bâtiment.** Changer le bâtiment A ne change pas le bâtiment B, sauf avec « Mettre partout » ou « Comparer tous les styles ».
- **Une maquette ancienne** s’ouvre en « Maquette blanche », sans message ni perte.

L’exemple de la maquette a été agrandi d’une parcelle et d’un bâtiment B pour montrer un toit en pente. Cet ajout reste dans le fichier de référence et ne remplace pas l’exemple actuel d’Atlas.

## 2. Du plan 2D aux façades 3D

La 3D lit le plan de la **variante active**. Changer de variante, supprimer une fenêtre ou ajouter un balcon en 2D se voit dès le retour en 3D.

### Les ouvertures

La largeur et la place viennent du plan. Les hauteurs n’y sont pas : ce sont des valeurs par défaut, mesurées depuis le sol du niveau.

| Ouverture | Bas | Haut |
| --- | --- | --- |
| Fenêtre de moins de 1,80 m | 0,95 m, réglable de 0 à 1,60 m | 2,20 m |
| Fenêtre de 1,80 m et plus, coulissante, ou devant un balcon | 0,04 m | 2,20 m |
| Porte | 0,04 m | 2,15 m |
| Réglage « Hautes » | 0,45 m | 2,45 m |
| Réglage « Toute hauteur » | 0,04 m | Jusqu’à 0,30 m sous le niveau du dessus |

- Le haut s’arrête toujours au moins 0,30 m sous le niveau du dessus.
- Le mur est réellement percé : tableau de 18 cm, châssis, vitrage et montants selon la largeur.
- Le réglage « Bas des fenêtres » appartient au bâtiment et reste quand on change de style.

### Les balcons

| Cas | Dessin en 3D |
| --- | --- |
| Balcon extérieur, en étage | Dalle de 20 cm et garde-corps de 1,02 m sur trois côtés |
| Balcon au rez-de-chaussée | Terrasse au sol, sans garde-corps |
| Terrasse d’attique | Sol, avec un garde-corps au bord du toit du dessous |
| Balcon dans l’emprise | Volume **creusé** : sol, plafond, murs du fond et leurs fenêtres |

Un balcon dans l’emprise se reconnaît ainsi : une pièce nommée Balcon, Loggia ou Terrasse, avec une ouverture de type « ouvert » sur la façade.

Un balcon « arrondi » garde **la même surface** que le rectangle du plan : sa profondeur augmente un peu pour compenser les angles.

### Les niveaux sans plan

Un niveau sans plan garde des fenêtres régulières, plates et pâles. Le panneau l’écrit : « 2 niveaux sans plan 2D : ses fenêtres pâles sont indicatives. », accordé au singulier ou au pluriel.

### Les toits

- **Toit plat et attique :** couvertine au bord, au ras de la hauteur du bâtiment.
- **Toit en pente :** couverture du style ; les fenêtres du plan des combles deviennent des fenêtres de toit, ou des fenêtres de pignon.
- **Débord de toit :** 45 cm de décor. Le faîtage garde sa hauteur.

### Pendant un geste

Étirer un bâtiment doit rester fluide. Le volume suit la souris avec des fenêtres pâles, puis les vraies façades reviennent 0,2 seconde après la fin du geste. Déplacer ou tourner un bâtiment garde ses façades.

## 3. Le menu « Style »

Le menu se trouve en haut du panneau de droite, sous le nom du bâtiment choisi.

| Élément | Ce qu’il fait |
| --- | --- |
| Bouton « Style du bâtiment » | Montre l’image et le nom du style en cours ; ouvre la liste |
| Liste des styles | Une image et un nom par style ; un clic applique et referme |
| « Changer un détail » | Ouvre les réglages |
| « Mettre partout » | Copie le style et ses réglages sur tous les bâtiments, s’il y en a plusieurs |
| « Comparer tous les styles », rose | Dessine le projet dans chaque style |
| « Plan 2D affiché » | Change de variante depuis la 3D, s’il y en a plusieurs |
| Case « Poignées », en haut | Cache les repères de modification pour regarder la façade |

### Les images

- Elles sont **dessinées par l’outil**, sur un petit bâtiment type, toujours sous le même angle. Aucune photo extérieure n’est utilisée.
- Elles se préparent après l’affichage de la page, sans le retarder. Si elles échouent, le nom du style suffit.

### Comparer tous les styles

1. Une fenêtre montre le projet dans chaque style, sous l’angle de vue en cours.
2. Chaque image porte le nom du style, son coût relatif et une phrase.
3. Un clic applique ce style à **tous les bâtiments** et ferme la fenêtre.
4. « Fermer » ou Échap rend le projet exactement comme avant, réglages compris.

### Les réglages

| Réglage | Choix | Couleur |
| --- | --- | --- |
| Façade | Lisse, enduit, béton, bardage bois, métal nervuré, pierre, schiste, brique, ardoise | Oui |
| Rez-de-chaussée, dernier niveau, fond des balcons | Comme la façade, ou une matière ci-dessus | Oui |
| Fenêtres | Normales, hautes, toute hauteur | Menuiseries |
| Garde-corps | Barreaux, verre, plein, lisses, lames de bois, croix, barreaux et frise, Art déco, grille, tôle perforée | Oui |
| Balcons | Droits, arrondis | Non |
| Bandeaux | Sans, droits, arrondis | Décors |
| Corniche, montants, poteaux | Sans, avec | Celle des bandeaux |
| Claustras, colombages | Sans, avec | Bois |
| Encadrements | Sans, fins, larges | Oui |
| Volets, soubassement | Sans, avec | Oui |
| Couverture et débord, si le toit est en pente | Zinc, tuiles, ardoises, lisse | Oui |

- Un style modifié s’affiche « Contemporain résidentiel, modifié ». « Reprendre le style d’origine » efface les réglages.
- Choisir un autre style efface les réglages du précédent, sauf « Bas des fenêtres ».
- « Annuler » et « Rétablir » fonctionnent pour chaque style et chaque réglage.
- Après chaque changement, une phrase confirme : « Surfaces, hauteurs et plan 2D inchangés. » Elle vient d’une vraie comparaison, pas d’un texte fixe.

## 4. Les huit styles

Les huit styles viennent du document de Simon « Styles architecturaux du logement collectif 2026 ». Le coût relatif en est repris tel quel ; le toit conseillé s’en inspire.

| Style | Façade | Éléments marquants | Garde-corps | Toit conseillé | Coût |
| --- | --- | --- | --- | --- | --- |
| Contemporain économique | Enduit blanc | Attique et fonds de balcon terre cuite, soubassement gris | Lames de bois | Plat ou attique | € |
| Contemporain résidentiel | Enduit clair | Pierre au rez-de-chaussée, dernier niveau en métal sombre | Barreaux sombres | Attique | €€ |
| Néo-régionaliste | Enduit clair | Schiste, encadrements, pignons en bois, ardoise | Verre | En pente | €€ à €€€ |
| Naturel et biosourcé | Bardage bois | Bandeaux, poteaux, claustras | Grille claire | Plat ou attique | €€ à €€€ |
| Minéral haut de gamme | Brique claire | Pierre, larges encadrements, menuiseries bronze, ardoise | Barreaux et frise | Attique | €€€ |
| Balnéaire revisité | Enduit sable | Colombages, débord de toit, corniche, poteaux, tuiles | Croix blanches | En pente | €€ à €€€€ |
| Organique et sculptural | Béton blanc | Balcons et bandeaux arrondis, baies toute hauteur | Tôle perforée | Plat ou attique | €€€€ |
| Néoclassique et Art déco | Enduit gris clair | Montants blancs, bandeaux, corniches | Art déco noir | En pente ou attique | €€€ à €€€€ |

S’y ajoute la **Maquette blanche**, choisie au départ pour tout bâtiment. Les couleurs exactes sont dans la liste STYLES du fichier de référence.

### Quand le toit ne convient pas

Le style n’impose jamais un toit. Si un toit en pente est conseillé et que le bâtiment n’en a pas, une note l’explique :

- **Bâtiment à quatre côtés :** la note renvoie à la ligne « Toit » et prévient que cela change le volume.
- **Autre forme :** la note dit que l’outil ne sait pas encore dessiner ce toit. Retirer du texte de la maquette « voir le bâtiment B », propre à l’exemple.

## 5. Code et enregistrement

### Reprendre le code de la maquette

Le fichier de référence contient le code de Maquette 3D à la version bc3ff90, plus quatre fichiers neufs. Chacun commence par un commentaire qui le décrit.

| Fichier à créer dans public/maquette-3d/ | Rôle | Lien avec l’écran |
| --- | --- | --- |
| styles.js | Liste des styles, des choix et des réglages | Aucun |
| facades.js | Du plan 2D aux formes 3D, rangées par matière | Aucun |
| peau.js | Matières, dessin d’un bâtiment, images des styles | Oui |
| style-menu.js | Menu, réglages, comparaison | Oui |

Les trois premiers se chargent dans cet ordre, juste avant scene.js, et style-menu.js juste après panneau.js. De petits changements touchent aussi scene.js, cotes.js, panneau.js, page.js et style.css.

**À ne pas reprendre :** le stockage en mémoire, l’exemple agrandi et ses plans tout faits, l’angle de départ forcé, et le bouton « Mes maquettes » neutralisé. La lumière plus claire de la scène est à reprendre.

### Enregistrer le style

Le style s’enregistre dans le bâtiment, avec le dessin :

```js
o.style = { id: 'residentiel', plus: { murC: '#e8e2d6', garde: 'verre' }, allege: 0.9 }
```

- **Point à ne pas manquer :** la fonction objet() de bibliotheque.js ne garde que les champs connus. Sans modification, le style serait perdu à la réouverture et dans les fichiers téléchargés.
- N’accepter que les styles, réglages et choix connus, les couleurs du type #a1b2c3, et une hauteur de 0 à 1,60 m. Un style illisible devient « Maquette blanche », sans abîmer la maquette.
- Le style suit « Dupliquer », « Nouvelle variante », le téléchargement et le rechargement d’un fichier.
- Un style n’est écrit que s’il a été choisi : ouvrir une ancienne maquette ne la modifie pas.

### Vitesse

| Action | Limite |
| --- | --- |
| Étirer ou déplacer un bâtiment | 40 ms par image |
| Redessiner les façades d’un bâtiment comme le A de l’exemple | 300 ms |
| Comparer tous les styles sur l’exemple | 5 secondes |

- Un bâtiment n’est refait que si sa forme, son plan ou son style ont changé.
- Regrouper les formes par matière. Libérer la mémoire des formes remplacées.
- Mesurer aussi avec plusieurs bâtiments sur un vrai terrain.

Aucune dépendance nouvelle, aucune image extérieure et aucun appel réseau ne sont nécessaires. L’accès à la Maquette 3D garde sa protection actuelle.

## 6. Les étapes

Une étape à la fois, sur une branche. À la fin de chacune : tests, capture d’écran, puis accord de Simon.

0. **Préparer.** Ranger les fichiers, compléter CLAUDE.md, lancer npm test et npm run prestart, puis noter le nombre de tests qui passent.
1. **Fenêtres et portes.** La 3D lit le plan de la variante active. Niveaux sans plan en fenêtres pâles.
2. **Balcons et toits.** Balcons extérieurs, terrasses, balcons creusés, couvertines, fenêtres de toit et de pignon.
3. **Styles.** Menu avec images, huit styles et Maquette blanche, enregistrement, annulation.
4. **Réglages et comparaison.** « Changer un détail », « Mettre partout », « Comparer tous les styles », case « Poignées ».
5. **Vrais projets.** Contrôles de la partie 7 sur des terrains du 44 et du 85, vitesse et téléphone.
6. **Mise en ligne.** Seulement après l’accord écrit de Simon.

## 7. Les contrôles

### Chiffres à retrouver

Ces chiffres viennent de l’exemple du fichier de référence. S’en servir dans les tests, jamais dans l’outil.

| Contrôle | Plan « A, balcons dehors » | Plan « B, balcons creusés » |
| --- | --- | --- |
| Bâtiment A : fenêtres | 77 | 98 |
| Bâtiment A : portes | 1 | 1 |
| Bâtiment A : balcons et terrasses | 31 | 31 |
| Bâtiment B : fenêtres | 24 | 24 |
| Bâtiment B : balcons et terrasses | 8 | 6 |
| SHAB dessinée, deux bâtiments | 2 167 m² | 2 097 m² |

Avec les deux plans, la surface de plancher reste à 3 172,5 m², la surface habitable estimée à 2 950,4 m² et l’emprise à 1 030 m².

### Tests automatiques à ajouter

- Chaque style, puis chaque choix de chaque réglage : surfaces, hauteurs, contours et plans identiques avant et après.
- Chaque fenêtre, porte et balcon d’un plan est dessiné une seule fois, à la bonne place et à la bonne largeur.
- Un balcon arrondi a la même surface que le rectangle du plan, à 0,01 m² près.
- Enregistrer, rouvrir, télécharger et recharger une maquette garde les styles. Un style abîmé ne bloque rien.
- Une ancienne maquette, sans style, s’ouvre et reste identique.

### À vérifier à l’écran

- [ ] Supprimer une fenêtre puis un balcon en 2D : ils disparaissent en 3D
- [ ] Déplacer une fenêtre en 2D : elle se déplace en 3D, dans le bon sens
- [ ] Changer de variante depuis la 3D : les façades changent
- [ ] Barre, L, U, plot, maison et forme libre, chacun avec un plan
- [ ] Toit plat, attique et toit en pente dans les huit styles
- [ ] Deux bâtiments avec deux styles différents sur le même terrain
- [ ] Changer un réglage, annuler, rétablir
- [ ] Ouvrir la comparaison puis fermer : rien n’a changé
- [ ] Recharger la page : styles et réglages sont là
- [ ] Vues « Dessus » et « Façade », cotes et poignées toujours utilisables
- [ ] Un vrai terrain à Nantes, un en Vendée, avec leurs bâtiments voisins
- [ ] Mode sombre et téléphone

## 8. Hors de ce road book

Ces points changent le volume ou les calculs, pas seulement l’apparence. **Ne pas les commencer sans une demande écrite de Simon.**

| Sujet | Limite actuelle |
| --- | --- |
| Toit en pente sur un L, un U ou une forme libre | L’outil ne le dessine que sur quatre côtés |
| Pignons successifs du Néo-régionaliste | Ils demandent plusieurs toits sur un même bâtiment |
| Façades courbes de l’Organique | Les murs restent droits ; balcons et bandeaux sont arrondis |
| Balcons filants | Ils se dessinent un par un dans le plan 2D |

Le toit en pente en L et en U est la suite la plus utile : les styles Néo-régionaliste, Balnéaire et Art déco en dépendent. Il touche la hauteur totale, les combles et les surfaces, donc il mérite son propre road book.

Les images restent des **vues d’intention**. Elles ne prouvent ni le respect du PLU ni l’accord d’un architecte des Bâtiments de France.
