# Optimisations des recherches territoriales — 1er décembre 2026

## Objectif
Réduire le temps de chargement initial, le temps de reprise d'une analyse et les
requêtes redondantes **sans supprimer de rubriques, de millésimes, de tableaux ou
de détails**, et sans service payant supplémentaire.

## Contraintes vérifiées sur Render
- Service Render Free `atlas-territoires-simnug`.
- CPU attribué ~0,15 vCPU et mémoire maximale ~512 Mio, d'après les métriques Render du 1er décembre 2026.
- Un relevé de mémoire était proche de 447 Mo : le cache RAM ne doit pas grossir sans limite.
- Pas de base PostgreSQL persistante BDNB 44/85 actuellement provisionnée.
- Les API tierces (INSEE, ADEME, BDNB, DVF, Sitadel) peuvent ralentir ou être indisponibles.

## Changements appliqués

### Serveur
- Mise en cache LRU des réponses de statistiques **par code INSEE et paramètres
  complets**, avec contrôle strict des requêtes contenant une adresse, un BAN ID,
  une parcelle ou des coordonnées.
- Plafond strict du cache : 24 Mio en mémoire, 4 Mio par résultat, 200 entrées.
- Durée normale 6 h ; les résultats explicitement partiels restent identifiés
  et sont revalidés au bout de 10 min. Aucune valeur n'est corrigée ou inventée.
- Regroupement des demandes identiques en cours d'exécution (*single-flight*) :
  un seul calcul officiel alimente tous les requérants simultanés.
- En-tête HTTP `Server-Timing: atlas;dur=<ms>` sur les réponses API, ainsi que
  `X-Atlas-Cache: HIT|SHARED|MISS`. Journalisation des API de plus de 3 secondes
  sous le préfixe `[ATLAS-PERF]`, sans adresses ni données personnelles.
- `ETag` et réponses HTTP 304 pour les fichiers publics non modifiés,
  validation de la version des fichiers HTML/JS/CSS.
- L'analyse `/api/indicateurs` mutualise les **neuf calculs communaux** entre
  plusieurs adresses : le DPE exact reste calculé séparément pour chaque adresse.
- Trois sous-requêtes Melodi indépendantes de population/revenus sont exécutées
  en parallèle, sans modifier la série ni le millésime renvoyé.

### Préchargement avant ouverture de l'étude
- Tous les endpoints existants restent présents et requis.
- Deux groupes de travailleurs sont prévus : 2 chargements lourds simultanés,
  5 chargements ordinaires, adaptés à la faible mémoire et au CPU Render.
- Les durées réelles sont affichées et conservées dans l'historique de l'étude ;
  les données indisponibles sont indiquées explicitement.
- Après choix d'une suggestion BAN officielle, la localisation est transmise
  temporairement à l'écran de chargement afin d'éviter un second géocodage.
- Les requêtes très longues ne sont pas relancées automatiquement après un échec.

### Historique et affichage
- L'historique IndexedDB possède un index `by_url` pour retrouver une réponse
  communale déjà téléchargée pour **une autre maison de la même commune**.
- Chaque nouvelle étude qui emprunte cette réponse conserve sa propre copie,
  pour que la suppression d'une étude ne supprime pas les données d'une autre.
- Aucun rapprochement inter-adresse n'est autorisé pour les réponses impliquant
  une adresse, une parcelle, des coordonnées, un identifiant de bâtiment ou un
  identifiant BAN.
- Les données propres à la maison sont conservées et consultées séparément.
- Les redraws du tableau de bord sont regroupés par frame afin d'éviter une
  reconstruction entière des cartes et graphiques à chaque réponse arrivant
  au cours du même cycle d'affichage.
- Aucune limite d'expiration n'est programmée pour l'historique local ;
  sa conservation reste dépendante des règles de stockage du navigateur.

## Vérification et mesure
- Les tests se lancent avec `npm test` et un sous-ensemble de tests de
  non-régression est exécuté automatiquement pendant les builds sur Render.
- L'écran `/chargement.html` affiche le temps par rubrique. Comparer les
  données avant/après sur la même commune, à une adresse neuve puis une deuxième
  adresse de la commune, enfin une recherche déjà historisée.
- Les en-têtes `X-Atlas-Cache` distinguent les données calculées (`MISS`),
  données partagées en direct (`SHARED`) et données trouvées en cache (`HIT`).
- Pour les vrais temps réseau, utiliser l'onglet *Network* du navigateur ou
  consulter les journaux Render `[ATLAS-PERF]` et ses métriques HTTP.
- Aucun classement de rapidité définitif n'est revendiqué sans un échantillon de
  mesures réelles (communes rurales et urbaines du 44/85, caches froids/chauds).

## Limite structurelle
Il est impossible de garantir qu'aucune amélioration future ne sera possible.
La vitesse du **premier** chargement reste fonction de l'hébergement gratuit et
des sources externes. Le téléchargement de données nationales (notamment
MIGCOM), la pagination BDNB et les grands calculs EPCI sont intrinsèquement
plus coûteux qu'une réponse déjà stockée. Une base locale BDNB persistante et
pré-indexée augmenterait encore les performances et la couverture, mais son
hébergement suffisant nécessite une décision explicite sur le stockage.
