# Road book 6 : nouveau menu et perspective 3D

23 décembre 2026 · Simon

## À lire d’abord

Deux changements dans l’outil Maquette 3D d’Atlas : un **menu plus aéré**, qui laisse la place à la maquette, et un bouton **Perspective**, qui montre le projet à hauteur d’œil avec un rendu proche d’une plaquette commerciale.

Ce road book concerne le projet existant **Atlas Territoires**, dépôt GitHub SimnUG/Atlas-Territoire. Il ne crée ni nouveau site, ni nouveau dépôt.

| Demande de Simon | Résultat |
| --- | --- |
| Des menus moins encombrants | Outils groupés en bas, chiffres en haut, fiche en onglets que l’on peut masquer |
| Garder l’affichage de la maquette | La vue 3D et le plan 2D se dessinent comme aujourd’hui |
| Une perspective d’architecte, depuis n’importe où | On clique au sol, on regarde, on marche, puis on prend la vue |
| Une image fidèle au projet | Murs, fenêtres, balcons, couleurs et matières viennent de la 3D, du plan 2D et du style |
| Un rendu réaliste | Vrais ciels, vrais feuillages, personnages, lumière douce |

### Les étapes s’enchaînent sans accord

**Simon a donné son accord d’avance, le 23 décembre 2026, pour toutes les étapes de ce road book, mise en ligne comprise.** Claude Code passe d’une étape à la suivante sans attendre de réponse. Pour ce road book, cette règle remplace « branche, tests, puis demande » de CLAUDE.md.

Claude Code s’arrête et demande seulement dans ces cas :

- une dépense, une suppression de données ou un changement d’accès ;
- un test ou un contrôle qui échoue encore après correction ;
- une contradiction avec ce road book qui changerait ce que Simon voit ou ses données.

Pour tout autre choix, il prend la solution la plus simple, la note dans son compte rendu et continue.

### Ce que Simon doit faire

1. Télécharger les deux fichiers joints dans la conversation : **ROADBOOK-PERSPECTIVE-ET-MENUS.md** et **perspective-reference.html**.
2. Ouvrir Claude Code sur le projet Atlas, joindre les deux fichiers, puis coller ce message :

```text
Voici un nouveau road book pour Atlas Territoires : nouveau menu et perspective 3D.
1. Range ROADBOOK-PERSPECTIVE-ET-MENUS.md dans docs/ et perspective-reference.html dans
   docs/reference/. Le fichier de référence ne se modifie pas.
2. Ajoute dans CLAUDE.md : « Nouveau menu et perspective 3D : suivre
   docs/ROADBOOK-PERSPECTIVE-ET-MENUS.md. Simon a donné son accord d’avance le 23 décembre 2026
   pour enchaîner toutes les étapes, mise en ligne comprise. S’arrêter seulement dans les cas
   listés au début de ce road book. docs/reference/perspective-reference.html ne se modifie pas. »
3. Lis tout le road book et ouvre la maquette de référence dans un navigateur.
4. Fais toutes les étapes à la suite, de 0 à 6, sans attendre mon accord.
   À la fin, donne-moi un compte rendu simple avec des captures.
```

### Ce qui fait foi

- **Ce road book** passe avant la maquette en cas de désaccord.
- **La maquette de référence** fait foi pour l’apparence, les textes et les gestes. Simon a validé son menu et sa façon de faire : ne pas les redessiner.
- **Les cinq road books précédents** restent valables pour tout le reste. Celui-ci passe avant eux sur la place des menus.
- **Point de départ :** main au 22 décembre 2026, commit 31a728a. Si main a avancé, partir de sa dernière version.

## 1. Le nouveau menu

Aucun bouton ne disparaît et aucun ne change d’effet. Ils changent seulement de place.

### Où va chaque chose

| Zone | Contenu |
| --- | --- |
| En haut à gauche | Nom de la maquette, avec « Mes maquettes » et « Nouvelle variante » dans son menu ; annuler et rétablir en icônes |
| En haut au centre | Chiffres du projet en ligne ; un clic ouvre le bilan complet |
| En haut à droite | 3D, Dessus, Façade ; « Afficher » (œil) ; Perspective ; Plan 2D |
| En bas de la scène | Barre d’outils flottante |
| À droite | Fiche en onglets, avec un bouton pour la masquer |

- **Chiffres en 3D :** terrain, emprise, plancher, habitable, places.
- **Chiffres en 2D :** SHAB, logements, moyenne par logement, niveaux aménagés. Le choix de la variante du plan apparaît aussi en haut.
- **« Afficher »** regroupe les cases des cotes, des poignées, des surfaces et du mobilier.

### Les outils du bas

| Vue | Outils seuls | Groupes |
| --- | --- | --- |
| 3D | Choisir, Mesurer | **Bâtiment** : barre, L, U, plot, maison, forme libre. **Extérieurs** : parking, voirie, espace vert, arbre. **Terrain** : parcelles, mon terrain |
| Plan 2D | Choisir, Mesurer, Logement | **Murs** : cloison, mur. **Ouvertures** : porte, fenêtre, balcon. **Circulation** : escalier, ascenseur. **Mobilier** : les neuf meubles |

- Un groupe s’ouvre au-dessus de la barre et se referme après un choix, un clic ailleurs ou Échap.
- Le bouton du groupe prend le dessin et le nom de l’outil en cours.

### La fiche de droite

| Vue | Onglets |
| --- | --- |
| Bâtiment choisi, en 3D | Volume, Style, Surfaces |
| Plan 2D | Composer, Logements, Niveau |

- « Côtés, orientation et base » se replie dans l’onglet Volume.
- « Dupliquer » et « Supprimer » restent visibles dans les trois onglets du bâtiment.
- Un parking, un arbre ou un terrain garde une fiche simple, sans onglets.

### Comment le faire

- Dans la maquette, menus.js **déplace les boutons après coup**. C’est une méthode d’essai. Dans Atlas, écrire la bonne structure dans maquette-3d.html et garder les identifiants actuels, que le reste du code utilise.
- Ne reprendre que le **rangement B**. Les rangements A et C de menus.js et de menus.css ne servent plus.
- De 1 180 à 1 360 px de large, les libellés se réduisent comme dans la maquette, sans chevauchement.

## 2. Le bouton Perspective

Le bouton rose « Perspective » se place juste avant « Plan 2D ». Un nouveau clic, « 3D » ou « Plan 2D » le referme.

### Se placer

1. Au premier clic, un bandeau demande « Où veux-tu te placer ? ». Une silhouette de 1,70 m suit la souris au sol de la maquette, avec son champ de vision.
2. **Un clic au sol** place l’œil à cet endroit, tourné vers le bâtiment le plus proche.
3. **Glisser avant de relâcher** choisit aussi la direction du regard.
4. Sur un bâtiment, rien ne se passe : « Ici, c’est un bâtiment. Clique au sol, dehors. »
5. La molette et les autres gestes de la vue 3D restent actifs pendant ce choix.

Le point de vue est gardé si Simon repasse en 3D ou en 2D, puis revient. « Me replacer » permet d’en choisir un autre.

### Regarder et marcher

| Geste | Effet |
| --- | --- |
| Glisser dans l’image | Tourner la tête |
| Flèches, ZQSD ou boutons du bas | Marcher ; Maj pour aller plus vite |
| Molette | Avancer ou reculer |
| Page haut, Page bas | Monter ou descendre les yeux |
| Point du petit plan | Se déplacer ; glisser autour du point pour tourner |

- On ne traverse ni les bâtiments du projet, ni les voisins.
- Pendant le mouvement, l’image est rapide. À l’arrêt, elle s’affine ; un trait rose en haut montre l’avancement.

### Les réglages

| Réglage | Choix | Au départ |
| --- | --- | --- |
| Points de vue proposés | À l’angle, Depuis la rue, L’entrée, Côté jardin | Aucun |
| Cadrage | Très large 20 mm, Large 28, Naturel 40, Serré 60 | Large |
| Format | 16:9, 3:2, 1:1, 4:5 | 16:9 |
| Hauteur des yeux | De 0,80 à 12 m | 1,65 m |
| Murs bien verticaux | Oui, non | Oui |
| Lumière | Matin, Midi, Après-midi, Soir, ou heure de 7 h à 21 h 30 | 17 h 30 |
| Ciel | Ciel bleu, Nuages, Couvert | Nuages |
| Décor | Arbres, haies et massifs, personnes, voitures, voisins | Tout affiché |
| Taille de l’image | Écran 1 920 px, Impression 3 200 px | Écran |

Un point de vue proposé que le terrain ne permet pas n’apparaît pas. **Aucune branche ni aucun feuillage n’est accroché à l’image** : Simon l’a fait retirer.

### Prendre la vue

1. « Prendre la vue » calcule une image fine, avec une barre d’avancement et « Annuler ».
2. L’image s’ouvre en grand : « Revenir à ce point de vue », « Télécharger l’image », « Supprimer », « Fermer ».
3. Elle reste dans l’onglet « Mes vues ».

**À ajouter par rapport à la maquette :** les vues doivent rester après un rechargement. Enregistrer avec la maquette le point de vue, les réglages, le nom et une petite image de 320 px, pour 12 vues au plus. « Télécharger l’image » recalcule la grande image si elle n’est plus en mémoire.

## 3. Ce que l’image respecte

**La perspective ne modifie jamais le projet.** Ni surface, ni forme, ni plan, ni style.

| Élément | D’où il vient |
| --- | --- |
| Façades, fenêtres, balcons, toits | MaquetteFacades.construire, la même fonction que la 3D |
| Couleurs et matières | Le style du bâtiment, réglages compris |
| Variante du plan 2D | La variante active |
| Parkings, voiries, espaces verts, arbres | Les objets dessinés par Simon |
| Voisins | Volumes et hauteurs déjà affichés dans la 3D |
| Haies, massifs, trottoirs, lampadaires, arbres au loin, personnes, voitures, plantes de balcon | **Décor ajouté** |

- Un changement de style, de variante ou de volume se voit au retour dans la perspective.
- Un niveau sans plan garde ses fenêtres pâles et indicatives.
- Un voisin sans hauteur connue n’est pas dessiné. Ne pas lui inventer de façade ni de hauteur.
- Ajouter une courte phrase sous « Décor » : « Rue, haies, plantations, personnes et voitures sont un décor. Les voisins sont de simples volumes. » La règle d’Atlas est de ne jamais inventer une donnée sans le dire.

## 4. L’adapter aux vrais terrains

La maquette n’a été essayée que sur l’exemple fictif. **Cette partie est la plus importante à vérifier.**

- **La rue.** La maquette dessine de la chaussée dans les espaces sans parcelle, et sur 7,5 m autour de l’ensemble. Sur un vrai cadastre, vérifier que cela tombe bien sur le domaine public. Au bord de la zone chargée, là où rien n’est connu, mettre un sol neutre plutôt qu’une fausse rue.
- **Les voisins.** En ville, ne pas semer d’arbres dans les cours étroites ni sur les toits : garder les distances aux murs du code.
- **Les arbres au loin.** En centre-ville, les cacher s’ils dépassent derrière les immeubles de façon étrange.
- **Le soleil.** Dans Atlas, les mètres vont vers l’est et vers le nord : le code compte dessus. Prendre la latitude réelle du terrain au lieu de 47,2° fixe.
- **Tous les bâtiments** du road book 5 : barre, L, U, plot, maison, forme libre ; toit plat, attique et en pente.
- **Aucune valeur de l’exemple dans l’outil.**

## 5. Le code à reprendre

Dans perspective-reference.html, chaque fichier est annoncé par une ligne « ===== fichier : … ===== ». Les fichiers marqués **NOUVEAU** sont ceux de ce road book.

| Fichier | Rôle | Dans Atlas |
| --- | --- | --- |
| rendu-reel.js | Le moteur d’image | Le reprendre dans public/maquette-3d/ |
| perspective.js, perspective.css | Le bouton, les gestes, les réglages, les vues | Les reprendre |
| biens.js | Ciels, feuillages, personnages, voiture (environ 6 Mo) | Le reprendre |
| menus.js, menus.css | L’essai de menu | Refaire proprement, voir partie 1 |

**À ne pas reprendre :** le stockage en mémoire, l’exemple agrandi et ses plans, le style mis d’office sur les bâtiments, la protection retirée dans plan-etat.js et le bouton « Mes maquettes » neutralisé.

### Chargement

- La page Maquette 3D ne doit **pas** devenir plus lente. Ne charger biens.js, rendu-reel.js et le reste de l’outil qu’au premier clic sur « Perspective », avec le message « Préparation du décor… ».
- Si le chargement échoue, le dire simplement et laisser la 3D utilisable.
- Servir ces fichiers avec la protection d’accès actuelle de la Maquette 3D, et les laisser en cache dans le navigateur.
- Si la carte graphique ne convient pas : « Cet ordinateur ne peut pas calculer la perspective. »

### Enregistrement des vues

La fonction controler() de bibliotheque.js ne garde que les champs connus : y ajouter les vues, sinon elles seraient perdues. Contrôler chaque valeur et la taille des petites images. Une vue abîmée est ignorée sans abîmer la maquette. Une ancienne maquette, sans vue, s’ouvre à l’identique.

### Auteurs à citer

Les ressources ajoutées sont libres, mais leurs auteurs doivent être cités. Créer docs/CREDITS-PERSPECTIVE.md avec le texte des licences, et garder le commentaire en tête de biens.js.

| Ressource | Auteur | Licence |
| --- | --- | --- |
| Personnages | Microsoft Rocketbox | MIT |
| Arbres, écorces, feuilles, herbe | EZ-Tree, Daniel Greenheck | MIT |
| Voiture | osrf/car_demo, dossier prius_description | Apache 2.0, déclarée dans package.xml |
| Ciels, asphalte | Poly Haven, repris des dépôts three.js et Babylon.js | CC0 |

Ne pas ajouter d’autre image ou modèle sans vérifier sa licence. Aucune dépendance npm nouvelle et aucun appel réseau vers un autre site ne sont nécessaires.

### Vitesse

| Action | Objectif sur un ordinateur de bureau courant |
| --- | --- |
| Premier clic sur « Perspective » | Moins de 5 secondes |
| Marcher et tourner | Au moins 20 images par seconde |
| Prendre une vue « Écran » | Moins de 45 secondes |

Ces objectifs n’ont **pas** été mesurés : la maquette a été vérifiée sur une machine sans carte graphique. Si c’est trop lent, réduire dans cet ordre l’herbe, la densité des haies, puis les arbres au loin. Ne pas toucher aux façades. Libérer la mémoire des formes remplacées et arrêter les calculs quand la perspective est fermée.

## 6. Les étapes

Travailler sur une branche. À la fin de chaque étape : npm test, npm run prestart, une capture d’écran, un commit clair, puis **passer directement à la suivante**.

0. **Préparer.** Ranger les fichiers, compléter CLAUDE.md, noter le nombre de tests qui passent.
1. **Nouveau menu en 3D.** Bandeau, chiffres, barre du bas, fiche en onglets, bouton pour masquer.
2. **Nouveau menu en plan 2D.** Groupes, onglets, variantes, chiffres du plan.
3. **Moteur d’image.** Chargement au premier clic, façades, lumière, ciel, décor, crédits.
4. **Outil Perspective.** Placement, marche, petit plan, réglages, prise de vue, « Mes vues » enregistrées.
5. **Vrais terrains.** Partie 4, contrôles de la partie 7, vitesse, puis corrections.
6. **Mise en ligne.** Quand tous les tests et contrôles passent, fusionner dans main sans attendre d’accord.

### Après la mise en ligne

1. Vérifier que Render a bien déployé, que le site s’ouvre et que la Maquette 3D fonctionne.
2. En cas de panne, revenir aussitôt à la version précédente avec un commit d’annulation, puis prévenir Simon.
3. Écrire un compte rendu court : ce qui est en ligne, les choix faits, ce qui n’a pas pu être vérifié, avec des captures.

## 7. Les contrôles

### Tests automatiques à ajouter

- Ouvrir la perspective, marcher, changer les réglages et prendre une vue laisse le projet identique.
- Les fenêtres, portes et balcons de la perspective sont exactement ceux de la 3D, pour chaque variante.
- On ne peut pas se placer dans un bâtiment ni le traverser.
- Les points de vue proposés sont dehors et sans mur devant l’œil.
- Enregistrer, rouvrir, télécharger et recharger une maquette garde les vues. Une vue abîmée ne bloque rien.
- Une ancienne maquette s’ouvre et reste identique.
- Les nouveaux fichiers ne sont pas chargés avant le clic, et restent protégés comme la Maquette 3D.
- Chaque bouton d’avant existe encore, une seule fois.

### Chiffres à retrouver

Avec l’exemple du fichier de référence, avant et après la perspective : terrain 2 829 m², emprise 36 %, surface de plancher 3 172,5 m², surface habitable 2 950,4 m², 10 places. En plan 2D, avec la variante « A, balcons dehors » : SHAB 2 167 m², 43 logements. S’en servir dans les tests, jamais dans l’outil.

### À vérifier à l’écran

- [ ] 1 440, 1 366, 1 280 et 1 180 px de large : aucun bouton coupé ni superposé, en 3D et en 2D
- [ ] Chaque outil des groupes fonctionne, en 3D et en 2D
- [ ] Masquer puis montrer la fiche : la maquette se recadre bien
- [ ] Vues 3D, Dessus, Façade et plan 2D : même dessin qu’avant
- [ ] Clic au sol, clic glissé, clic sur un bâtiment, annulation
- [ ] Marcher contre un mur, déplacer le point du petit plan
- [ ] Aucun feuillage ne reste fixé en haut à droite de l’image
- [ ] Matin, midi, après-midi, soir ; ciel bleu, nuages, couvert
- [ ] Les huit styles, avec les couleurs de la 3D
- [ ] Changer une fenêtre en 2D et le style en 3D : la perspective suit
- [ ] Prendre une vue, la télécharger, recharger la page, y revenir
- [ ] Un vrai terrain en centre-ville de Nantes, un en lotissement, un en Vendée
- [ ] Mode sombre

## 8. Hors de ce road book

Ne pas commencer ces points sans une demande écrite de Simon.

| Sujet | Limite actuelle |
| --- | --- |
| Façades réalistes des voisins | Atlas ne connaît que leur volume |
| Relief du terrain | Le sol est plat, comme dans la 3D |
| Retouche des images par une intelligence artificielle | Elle aurait un coût et pourrait changer le projet |
| Vidéo ou visite animée | Non prévue |

Les images restent des **vues d’intention**. Elles ne prouvent ni le respect du PLU, ni l’accord d’un architecte des Bâtiments de France.
