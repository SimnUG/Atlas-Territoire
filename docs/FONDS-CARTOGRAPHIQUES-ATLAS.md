# ATLAS Territoires — fonds de cartes (mise à jour du 7 décembre 2026)

## Ce qui a changé

Les quatre interfaces utilisant Leaflet utilisent désormais un socle unique `public/atlas-map-provider.js` :
- **Étude graphique** : plan et satellite, avec couche cadastrale indépendante.
- **Parcelle Radar** : fond IGN et polygones de parcelles candidates.
- **Équipements et transports** : isochrones et arrêts GTFS.
- **Permis de construire** : géolocalisation des opérations et contour communal.

Par défaut, le fond provient de **l'IGN Géoplateforme**, via son service WMTS `https://data.geopf.fr/wmts`. En cas de série d'erreurs de chargement des tuiles, un fond Esri de secours remplace automatiquement le fond défaillant, sans détruire les couches vectorielles.

Les liens « Google Maps » dans l'étude graphique et Parcelle Radar ouvrent immédiatement la localisation recherchée dans Google Maps, **sans clé d'API et sans facturation API par Atlas**. Ce sont des liens externes, pas un fond Google dans les cartes Leaflet.

## Activer Google Maps COMME fond intégré (facultatif)

Une clé Google Maps JavaScript API et un projet Google Cloud avec la facturation activée sont nécessaires en production. La capacité de gratuité mensuelle dépend des plafonds des SKUs Google Maps et ne garantit **aucune absence de frais**.

1. Créer/configurer un projet dans Google Cloud Console et activer **Maps JavaScript API**.
2. Restreindre la clé Google à **Maps JavaScript API**, avec restriction **Sites Web (HTTP referrers)**, au minimum `https://atlas-territoires-simnug.onrender.com/*`. Si l'administrateur utilise un autre domaine, ajouter son domaine.
3. Définir les variables d'environnement sur le **service Web Atlas Territoires** dans Render :
   - `GOOGLE_MAPS_BROWSER_KEY` = clé navigateur restreinte.
   - `GOOGLE_MAPS_ENABLED` = `true`.
4. Redéployer pour recharger la configuration. Les pages affichent immédiatement IGN puis basculent sur Google Maps via **l'API officielle** et le composant GoogleMutant Leaflet si ce dernier est disponible. Les parcelles et autres couches proviennent toujours des jeux cadastraux/territoriaux officiels.
5. Pour désactiver Google, mettre `GOOGLE_MAPS_ENABLED=false` ou retirer la variable. **La version actuelle ne contient aucune clé et n'active pas Google Maps** : aucune facturation Google n'est déclenchée par le fond gratuit.

**IMPORTANT :** les budgets/alertes Google Cloud ne constituent pas une coupure de facturation automatique ; configure aussi des quotas restrictifs et surveille l'usage. Google interdit de copier/extraire ses tuiles pour les redistribuer hors des APIs officielles.

La clé navigateur n'est pas un secret serveur : sa valeur est visible dans les requêtes des clients. Sa protection doit donc être obtenue via les restrictions HTTP et API. Ne pas mettre de clé dans le dépôt GitHub.

## Diagnostic

- Vérifier les tuiles réseau `/wmts?...GetTile...` depuis le navigateur (onglet Réseau).
- Vérifier les erreurs `/api/map-config` : `googleMapsEnabled:false` signifie que Google n'est pas connecté.
- En cas d'API Google indisponible, Atlas conserve un fond IGN/Esri.
- Les couches cadastrales WMS restent indépendantes du fond de carte et peuvent présenter leurs propres pannes.
- Une carte intégrée doit rester visible sans connecter Google Cloud ; ne jamais désactiver le secours gratuit.

Sources :
- Google Maps JavaScript API : https://developers.google.com/maps/documentation/javascript/get-api-key
- Google Maps quotas et tarification : https://developers.google.com/maps/documentation/javascript/usage-and-billing
- IGN Géoplateforme / WMTS : https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/tutoriels-api/maplibre/
