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

## Focalisation supplémentaire du 1er décembre 2026 — Loire-Atlantique et Vendée
- La sélection de nouvelles adresses et de communes utilise les filtres officiels
  `depcode=44` et `depcode=85` de la Géoplateforme (paramètre introduit en avril 2026).
  Les deux requêtes sont parallèles et les résultats sont dédupliqués par identifiant BAN.
- La recherche par nom de commune passe les filtres officiels
  `codeDepartement=44` et `codeDepartement=85` à l'API Géo,
  ce qui évite que les communes homonymes d'autres départements
  supplantent celles du périmètre.
- Les codes INSEE autres que 44/85 ne sont pas proposés dans les
  nouvelles recherches. Les études déjà enregistrées sont conservées.
- Le cache RAM du serveur est réservé aux communes 44/85.
- Les fiches administratives tentent de récupérer commune, EPCI, département
  et région en une seule réponse officielle. Les données manquantes sont
  récupérées via les endpoints dédiés et les populations EPCI sont conservées.
- Une incohérence entre le code INSEE et le département ou entre les identifiants
  d'une réponse communale et le profil EPCI est détectée : le site ne substitue
  jamais un EPCI appartenant à une autre commune.
- Une ancienne étude peut être relue sans date limite programmée ; la réutilisation
  de ses statistiques pour une **nouvelle** adresse est limitée à un échantillon
  de réponses de moins de 7 jours pour réduire le risque de données périmées.
- Les tests du périmètre 44/85, des communes homonymes et de la composition
  du profil EPCI sont ajoutés au contrôle automatique des builds.

### Statut de mise en service
Les modifications ci-dessus sont enregistrées sur GitHub. Les déploiements
Render doivent être vérifiés individuellement, sans considérer qu'un commit
sauvegardé vaut confirmation de sa mise en production.

### Limites restant à résoudre
Les archives locales BDNB 44/85 ne sont pas importées tant qu'aucun stockage
persistant adapté n'est créé. Les fichiers DVF, DPE, INSEE et Sitadel restent
dépendants des APIs/exports officiels : les latences externes ne peuvent pas
être éliminées par une modification frontend. Ne pas supprimer d'indicateurs,
de millésimes ou de rapports pour contourner ces délais.

## Une étude qui s'ouvre tout de suite, 29 décembre 2026
Cette partie remplace « Préchargement avant ouverture de l'étude ».

- L'écran d'attente n'est plus dans le parcours : la recherche ouvre l'étude, qui demande ses données dès le début de
  la page.
- `scripts/prepare-etudes.js` prépare population, familles, emploi, salaires, revenus, migrations, logements,
  équipements, SRU et zonage pour chaque commune, à partir des fichiers complets de l'Insee. GitHub Actions le lance
  (`.github/workflows/prepare-etudes.yml`), `scripts/controle-etudes.js` compare dix communes aux réponses en direct,
  puis les fichiers sont publiés dans `data/etudes-44-85/`. À relancer à chaque nouveau millésime.
- `scripts/prepare-parc-social.js` prépare de même la carte du parc social.
- `/api/etude-prete` envoie en une fois la première partie, puis la seconde pendant la lecture. Réponses compressées.
- Permis, Risques, Quartier et Artificialisation se chargent en arrière-plan, six demandes au plus à la fois.
- Bâtiments : seulement le carré de 500 mètres autour de l'adresse, affiché au fur et à mesure.
- Hébergement gratuit : après un quart d'heure sans visite, Render endort le site. Le premier affichage attend alors
  son réveil. Seul un hébergement payant l'évite ; c'est une décision de Simon.
