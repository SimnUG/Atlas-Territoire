# Atlas

- Parler français, simplement. Simon n'est pas développeur.
- Node.js 22, sans framework. Pages simples dans public/.
- Une fusion dans main met le site en ligne : branche, tests, puis demande.
- Lancer npm test et npm run prestart avant chaque demande de fusion.
- Jamais de mot de passe, de clé ou de fichier .env dans le dépôt.
- Simon saisit lui-même les réglages secrets dans Render.
- Ne jamais inventer une donnée : si une source manque, le dire à l'écran.
- Demander avant toute dépense, suppression de données ou changement d'accès.
- Étude graphique et Radar foncier : retirés du site à la demande de Simon (23 décembre 2026), voir pages-retirees.js.
  Leur code et leurs données sont gardés. Ne pas remettre de lien vers eux sans une demande de Simon.
- Maquette 3D : suivre docs/ROADBOOK-MAQUETTE-3D.md.
  docs/reference/maquette-3d-reference.html fait foi et ne se modifie pas.
- Maquette 3D, choix de l'adresse et des parcelles : suivre
  docs/ROADBOOK-MAQUETTE-3D-PARCELLES.md, une étape à la fois.
  Rien n'est mis en ligne avant l'accord de Simon (étape 5).
- Maquette 3D, corrections (un seul terrain, surfaces et ratio, points, parkings) : suivre
  docs/ROADBOOK-MAQUETTE-3D-CORRECTIONS.md, qui fait foi sur ces quatre points. Rien n'est mis
  en ligne avant l'accord de Simon (étape 5).
- Plan 2D par niveau et variantes : suivre docs/ROADBOOK-PLAN-2D.md, une étape à la fois. Il passe
  avant les trois road books de la maquette 3D sur le bandeau. docs/reference/plan-2d-reference.html
  montre le résultat attendu et ne se modifie pas. Rien n'est mis en ligne avant l'accord de Simon (étape 7).
- Façades et styles en 3D : suivre docs/ROADBOOK-FACADES-STYLES.md, une étape à la fois. Rien n'est mis
  en ligne avant l'accord de Simon (étape 6). docs/reference/facades-styles-reference.html ne se modifie pas.
- Nouveau menu et perspective 3D : suivre docs/ROADBOOK-PERSPECTIVE-ET-MENUS.md. Simon a donné son accord
  d'avance le 23 décembre 2026 pour enchaîner toutes les étapes, mise en ligne comprise. S'arrêter seulement
  dans les cas listés au début de ce road book. docs/reference/perspective-reference.html ne se modifie pas.
- Sous-sol, parking couvert et rendu réaliste : suivre docs/ROADBOOK-PARKING-SOUS-SOL-RENDU.md. Simon a donné
  son accord d'avance le 23 décembre 2026 pour enchaîner toutes les étapes, mise en ligne comprise. S'arrêter
  seulement dans les cas listés au début de ce road book. Ne jamais appeler Gemini soi-même : chaque image est payante.
  L'étape 5 (« Rendre réaliste ») est en attente à la demande de Simon : son début est sur la branche
  rendu-realiste-en-attente. Ne pas la reprendre ni la fusionner sans une demande de Simon.
- Relief du terrain, RDJ et parkings dans la pente : suivre docs/ROADBOOK-RELIEF.md. Simon a donné son accord
  d’avance le 23 décembre 2026 pour enchaîner toutes les étapes, mise en ligne comprise. S’arrêter seulement
  dans les cas listés au début de ce road book. docs/reference/relief-reference.html ne se modifie pas.
- Attiques, étage par étage, tracé libre, parking et séparation : suivre
  docs/ROADBOOK-FORMES-ET-SEPARATION.md. Simon a donné son accord d’avance le 24 décembre 2026
  pour enchaîner toutes les étapes, mise en ligne comprise. S’arrêter seulement dans les cas
  listés au début de ce road book.
- Maquette 3D, saisir une longueur : demande de Simon du 24 décembre 2026. Seule la longueur saisie change, les
  autres côtés gardent la leur, les angles s’adaptent. « Garder les angles » rend l’ancien comportement.
- Le nom est « Atlas », jamais « Atlas Territoires », dans tout ce qui se voit.
- Couleurs, polices et en-têtes : suivre docs/ROADBOOK-IDENTITE-ACCUEIL.md et public/atlas-theme.css.
  Ne plus utiliser l’ancien rose ni l’ancien bleu marine. docs/reference/identite/ ne se modifie pas
  et appliquer.js ne se relance pas.
  Les matériaux des façades, la lumière de la scène 3D et les styles de bâtiments gardent leurs couleurs.
- Fond blanc partout : demande de Simon du 25 décembre 2026, elle remplace le beige du road book 10.
  Fond de page #fff ; survol et en-têtes de tableau en gris très clair.
- Version téléphone : abandonnée à la demande de Simon (28 décembre 2026). Ne plus la travailler, l’essayer ni en
  parler, pour aucune tâche. Atlas se juge sur ordinateur. Cette règle passe avant les road books. Laisser l’existant.
- Accueil : demande de Simon du 28 décembre 2026. Une fenêtre façon navigateur Apple remplace l’atelier et son
  personnage. Survoler un onglet ouvre sa fenêtre, avec un petit film de l’outil en train de servir (public/accueil/ :
  .mp4, .webm, -debut.webp pour la première image, .webp si les animations sont réduites). Un clic l’agrandit.
  Les fiches de contacts du film sont des exemples : ne jamais y mettre de vrai contact.
- Une nouvelle page d’outil charge /atlas-theme.css et /atlas-cadre.js, et son logo mène à « / ».
- Étude de marché et outils de la Maquette 3D : suivre docs/ROADBOOK-ETUDE-ET-MAQUETTE-3D.md. Simon a donné
  son accord d’avance le 29 décembre 2026 pour enchaîner toutes les étapes, mise en ligne comprise.
  S’arrêter seulement dans les cas listés au début de ce road book.
- Programmation théorique et Commercialisation : retirées de l’étude à la demande de Simon (29 décembre 2026),
  pour l’instant. Leur code et les variantes enregistrées sont gardés. Ne pas les remettre sans une demande de
  Simon. Avant leur retour : séparer immeuble et maisons dans la répartition T1 à T5+, reprendre les ventes de
  l’onglet Prix, et utiliser le taux et l’assurance séparés.
- Une donnée annuelle se prépare d’avance (scripts/prepare-*.js). Pas d’appel en direct à chaque recherche.
- Maquette 3D : l’ordre des couches (parkings, voies, espaces verts) ne se lit que dans public/maquette-3d/couches.js, et la
  limite du terrain dans limites.js. Un parking se pose en bande (bandes.js), une voie par son milieu (voies.js).
- Couleurs « Grand large » : demande de Simon du 29 décembre 2026, elles remplacent celles du road book 10 (bordeaux, brique,
  beige). Fond toujours blanc. Une couleur par famille d’onglets : Territoire bleu, Socio / Démo rouge brique, Immo vert,
  Terrain et quartier ocre ; une par outil : Étude bleu, Contacts rouge brique, Maquette 3D vert. Elles se règlent en haut de
  public/atlas-theme.css (--c-…, --f). Une icône différente par onglet : public/atlas-icones.js.
  Restent à part : couleurs des DPE, des nuances politiques, des cartes et des matériaux de la maquette.
