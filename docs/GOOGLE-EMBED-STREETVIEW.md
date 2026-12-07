# Atlas Territoires — Google Maps et Street View (Maps Embed API)

Atlas propose désormais deux vues **en lecture seule** dans l'Étude graphique et Parcelle Radar :
- **Google Maps**, carte de la localisation ;
- **Google Street View**, panorama 360° lorsque disponible.

Ces vues sont des **iframes Google Maps Embed API**, distinctes du fond cadastral IGN et des couches dynamiques d'Atlas. La recherche cadastrale ne s'exécute pas à l'intérieur de l'iframe Google.

## Configuration sécurisée

1. Dans Google Cloud Console, **révoquer ou régénérer toute clé qui a été partagée dans une conversation**. Ne pas transmettre la nouvelle clé dans les messages ou GitHub.
2. Activer **Maps Embed API** (`maps-embed-backend.googleapis.com`) sur le projet Google Cloud ; un compte de facturation associé est requis même si l'usage de Maps Embed API est sans frais.
3. Créer une **nouvelle clé dédiée exclusivement** à Maps Embed API. Lui appliquer deux restrictions :
   - **Restrictions des applications** → Sites Web → `https://atlas-territoires-simnug.onrender.com/*`
   - **Restrictions des API** → Maps Embed API **uniquement**
4. Dans Render, ouvrir le service Web `atlas-territoires-simnug` → **Environment** et définir :
   - `GOOGLE_MAPS_EMBED_KEY` = la nouvelle clé restreinte.
5. Sauvegarder et redéployer le service si nécessaire. L'endpoint authentifié `/api/google-embed-config` indiquera `mapsEmbedEnabled:true` sans qu'il soit nécessaire de toucher à GitHub.

La clé est visible dans l'adresse de l'iframe Google lors de l'affichage, comme prévu par Google : **la sécurité dépend des restrictions Google Cloud**, pas de la confidentialité de la valeur.

**À ne pas confondre :** `GOOGLE_MAPS_BROWSER_KEY` / `GOOGLE_MAPS_ENABLED` pilotent le fond Google Maps JavaScript API, potentiellement payant. Ils ne sont pas requis pour les vues Maps Embed / Street View ; ne pas les activer pour ce besoin.

## Comportement et contrôles

- **Étude graphique** : boutons *Plan / cadastre*, *Imagerie IGN*, *Google Maps*, *Street View*. Revenir à *Plan / cadastre* pour interroger et sélectionner les parcelles.
- **Parcelle Radar** : boutons *Plan cadastral*, *Google Maps*, *Street View*, associés au secteur choisi sur la carte Atlas.
- Sans clé configurée, Atlas conserve la carte IGN et affiche un message explicite dans la vue Google.
- En cas d'absence de panorama, Google peut indiquer que Street View n'est pas disponible à l'emplacement demandé.
- Les iframes utilisent `referrerpolicy="strict-origin-when-cross-origin"` afin que la restriction de référent HTTP fonctionne malgré la politique globale d'Atlas.

Google confirme que **Maps Embed API est gratuite avec usage illimité**, mais impose clé et facturation activée :
https://developers.google.com/maps/documentation/embed/quickstart
https://developers.google.com/maps/documentation/embed/get-api-key
https://developers.google.com/maps/documentation/embed/embedding-map
