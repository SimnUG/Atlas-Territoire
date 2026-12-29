# ATLAS Territoires

Site public : https://atlas-territoires-simnug.onrender.com

## Périmètre autorisé

**Seules les sources expressément autorisées par l'utilisateur** peuvent fournir les données :
INSEE, DVF (République française / DGFiP), ministère de la Transition écologique et de la Cohésion des territoires, ministère de l'Intérieur, Urssaf, Sitadel (SDES), ANCT, Observatoire des territoires, BDNB, CSTP (identité à préciser), ADEME, DPE–Audit, data.gouv.fr et DGCL–OFGL.

**Important :** data.gouv.fr héberge des jeux produits par de nombreux acteurs. La recherche de jeux de données filtre sur une liste de producteurs officiels reconnus ; un jeu référencé n'est pas automatiquement un indicateur intégré ou géolocalisé.

## Points d'accès (API)

- `GET /` — page d'accueil (design conservé)
- `GET /dashboard.html?adresse=...` — tableau de bord
- `GET /api/recherche?adresse=...` — recherche par adresse
- `GET /api/analyse?adresse=...` — identification de la commune et localisation
- `GET /api/indicateurs?code_insee=44109&adresse=...&code_postal=44000` — appel des connecteurs actifs
- `GET /api/catalogue` — registre des 14 sources autorisées et jeux documentés
- `GET /api/catalogue?categorie=population` — filtrage du registre
- `GET /api/jeux-de-donnees?q=logement` — découverte de jeux sur data.gouv.fr, limitée aux producteurs reconnus
- `GET /api/health` — disponibilité du service

## Ce qui est réellement intégré

| Ensemble | État |
|---|---|
| Adresse et commune | Connecteur actif (géocodage Géoplateforme, référencé sur data.gouv.fr) |
| Population INSEE | Connecteur actif mais retour réel à valider pour chaque demande |
| Revenus INSEE | Connecteur actif mais schéma/millésime à valider |
| Logements INSEE | Connecteur actif mais résultat communal à valider |
| ADEME DPE | Connecteur actif, rapprochement strict d'adresse |
| DGCL / OFGL | Connecteur actif, contrôles de schéma et d'exercice |
| DVF+ | Connecteur expérimental, disponibilité/pagination à valider |
| Sitadel / DiDo | Connecteur expérimental, colonnes/ventilations à valider |
| Autres sources | Catalogue, pas de données chiffrées importées |

Les connecteurs ne transforment jamais un échec, un code de réponse inattendu ou une observation ambiguë en valeur inventée.

## Stratégie de collecte

Les données annuelles du 44 et du 85 sont préparées dans `data/` (voir plus bas). Les autres sont récupérées à la demande et mises temporairement en cache dans la mémoire du processus Render. Cette mémoire ne persiste pas après un redémarrage. Ce projet **ne contient pas de réplication nationale** des bases DVF, BDNB, RPLS, Sitadel ou INSEE. Le téléchargement national intégral nécessiterait une infrastructure adaptée (stockage persistant, chargements planifiés, normalisation, dédoublonnage, traitements RGPD).

Les statistiques d'une commune ne doivent jamais être présentées comme les données d'un bien immobilier individuel.

## Déploiement

Le site est un service Node.js qui démarre avec `npm start`, déployé automatiquement depuis la branche `main` sur Render. Aucune clé ni donnée privée n'est incluse dans le dépôt.

### Accès privé

| Variable Render | Rôle |
|---|---|
| `ATLAS_PRIVE_MOT_DE_PASSE` | Mot de passe de l'espace privé, 16 caractères au minimum. Sans elle, l'espace privé reste fermé. |
| `ATLAS_PRIVE_IDENTIFIANT` | Facultatif, `atlas-prive` par défaut. |
| `ATLAS_PUBLIC_ACCESS` | `true` ouvre les outils sans mot de passe, sauf la maquette 3D ; toute autre valeur ferme le site. |

Le mot de passe se change dans Render → Environment. Il ne doit jamais être écrit dans le dépôt.

## Tableau de bord v0.4 — novembre 2026

- La page d’accueil `public/index.html` a été volontairement **préservée**.
- Les pages de résultats sont construites dans `public/dashboard.html`, `public/market-dashboard.css` et `public/market-dashboard.js`.
- Navigation inspirée de la capture fournie : barre latérale, rubriques socio-démographiques, immobilières, énergie et finances.
- Les séries / tableaux s’affichent **uniquement** si les réponses API fournissent des valeurs contrôlées, le millésime et la bonne échelle ; les graphiques vides ne contiennent aucune donnée simulée.
- Population : source INSEE (dont répartition par âge lorsqu’une distribution disjointe est disponible).
- Emploi : actifs résidents employés et emplois au lieu de travail, selon les filtres officiels du RP ; ne pas confondre les deux.
- Finances : montants DGCL–OFGL, sans extrapolation.
- DVF : mutations, prix et surfaces bâties ; attention aux mutations multi-biens et aux résultats incomplets.
- Sitadel : les chiffres annuels nécessitent une identification non ambiguë de la série officielle.
- Tests de non-régression au démarrage : `npm test` et `node --check`.

### Limites actuelles

Le tableau de bord est une interface d'analyse en cours d'alimentation, **pas une copie certifiée des données commerciales de Terre de Données**. Les rubriques famille, élections, migrations, parc social, zonage ABC, BDNB et environnement demandent encore leurs connecteurs de données. Les analyses et les recommandations de programme ne peuvent pas être chiffrées sans séries de logements, de ménages et de ventes comparables. Les appels extérieurs peuvent échouer, et les résultats réels par commune restent à contrôler.

## Bâtiments et DPE — décembre 2026

L'onglet « Bâtiments et DPE » exploite la BDNB Open (CSTB) pour afficher les bâtiments du carré de 500 mètres centré sur l'adresse, y compris ceux d'une commune voisine. Il ajoute un panneau cartographique de filtres, une couche Parcellaire Express IGN/DGFiP, un export CSV et une fiche latérale comportant cinq sous-onglets (Bâtiments, Propriétaires personnes morales, Copropriétés, DPE, DVF).

| Source | Données effectivement branchées | Restrictions |
|---|---|---|
| BDNB Open / CSTB | Points, surfaces au sol, années, hauteurs, étages, usages, aléas, DPE représentatifs et identifiants | Non exhaustif si la pagination atteint la limite ; certaines variables ne sont pas publiées |
| BAN | Géocodage de l'adresse recherchée et références BAN associées via BDNB | Adresse groupée ≠ identification d'un logement précis |
| Cadastre DGFiP / IGN | Relation groupe–parcelles BDNB + couche cartographique Parcellaire Express | Parcelles multiples possibles, pas de déduction de propriété |
| Géorisques | Aléas de la BDNB d'origine Géorisques (argile, radon, sismicité, etc.) | Pas d'état des risques réglementaire à l'adresse ; API Géorisques v2 directe non activée |
| RNIC | Numéros de copropriété disponibles dans BDNB + relation BDNB/RNIC | Pas de téléchargement exhaustif du RNIC, certains champs indisponibles |
| DGFiP personnes morales | Listes publiques l_denomination_proprietaire et l_siren reprises par BDNB | Les noms et les SIREN des listes multiples ne sont jamais appariés par leur ordre |
| SIRENE INSEE | Vérification du SIREN par Recherche d'entreprises (API publique gouv.fr) | La vérification d'une entreprise ne démontre pas à elle seule une propriété |
| ADEME DPE | Champs ADEME rapprochés par BDNB + diagnostics à l'adresse déjà présents dans l'analyse | Un DPE représentatif n'est pas le diagnostic de tous les logements |
| DVF DGFiP | Ventes mono-logement de 2024–2026 sur les parcelles BDNB liées | Une mutation parcellaire n'est pas automatiquement la vente du groupe de bâtiments |

Endpoints : `GET /api/batiments-bdnb?lon=-1.43&lat=46.67` (puis `&debut=40`, `80`… tant que `suite` n'est pas vide), `GET /api/batiments-fiche?code_insee=85081&id=bdnb-bg-...`, `GET /api/batiments-mutations?code_insee=85081&parcelles=...`, `GET /api/batiments-sirene?siren=...`.

Depuis le 29 décembre 2026, l'onglet ne lit plus toute la commune : l'API BDNB Open ne renvoie que **10 objets par appel**, et la lecture restait partielle dans les villes. Il lit le carré autour de l'adresse, quatre pages à la fois, et affiche les points au fur et à mesure. Si une page manque, il l'écrit et n'affiche pas de pourcentages. Sans adresse précise, il demande d'en choisir une.

Les scripts sont vérifiés par la commande `npm run prestart` et les tests unitaires par `npm test`. La réponse réelle des services externes et le déploiement Render doivent être vérifiés sur le serveur, sans se fier aux seuls tests simulés.

## Historique et préchargement des études — décembre 2026

- Depuis l'accueil, une **nouvelle recherche** ouvre directement l'étude, sur Focus commune. `/chargement.html` reste en place pour les anciens liens.
- Les données annuelles du 44 et du 85 sont **préparées d'avance** par GitHub Actions (`scripts/prepare-*.js`) et lues dans `data/`. Un fichier absent fait revenir à l'appel en direct.
- Un seul envoi (`/api/etude-prete`) regroupe les rubriques préparées. Les autres se chargent pendant la lecture : Permis, Risques, Quartier, Artificialisation.
- Les résultats sont sauvegardés par adresse dans **IndexedDB du navigateur**, sans expiration programmée. Une réponse qui porte une erreur corrigée depuis est relue, le reste de l'étude ne change pas (`beforeCorrection` dans `public/atlas-history.js`).
- Les cartes de l'**Historique** sur la page d'accueil restent des liens directs vers `/dashboard.html` : **aucune barre de chargement** pour rouvrir une recherche passée.
- La reprise d'une analyse relit les réponses sauvegardées. Les requêtes d'approfondissement dépendant d'un bâtiment, d'un filtre ou d'un élément sélectionné qui n'a **jamais** été consulté peuvent encore nécessiter un premier appel au serveur.
- Les données non publiées ou temporairement indisponibles ne sont pas inventées.
- Les données historiques sont **locales à l'appareil et au navigateur**. Elles peuvent disparaître si les données du site sont effacées ou si le navigateur supprime son stockage. Aucun stockage Cloud durable ou service payant supplémentaire n'a été activé.
