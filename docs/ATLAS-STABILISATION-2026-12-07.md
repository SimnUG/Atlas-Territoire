# ATLAS Territoires — bilan de stabilisation (7 décembre 2026)

## Ce qui est inclus dans la version

- **Contacts** : deux mécanismes de stockage sur le navigateur, restauration après réouverture, demande de persistance du navigateur, export Excel, **export JSON complet** (photos incluses) et import JSON **non destructif** (fusion par identifiant). Les catégories professionnelles restent supprimées.
- **Qualité** : les tests API et navigation sont alignés sur les 18 onglets réellement présents ; la commande de préinstallation vérifie désormais toute la suite `npm test` et pas seulement quelques tests. Node 22 est déclaré côté application.
- **Chargement** : les requêtes des pages d'étude sont limitées à trois traitements simultanés, avec priorité pour l'adresse, l'EPCI et les données de base ; le cache mémoire du navigateur est plafonné. La recherche initiale n'attend plus les archives nationales.
- **Traçabilité** : un état de disponibilité des sources est affiché en haut de l'étude de marché.
- **Note PDF** : les périodes de transactions, de construction et de loyers sont lues dans les données disponibles ; elles ne restent plus figées sur les mêmes années.
- **Étude graphique** : une parcelle peut être choisie au clic via l'API Carto de l'IGN. Elle affiche géométrie, référence et surface indicative, ainsi que les éventuels zonages publiés au point cliqué sur le GPU. La sélection multiple est limitée à 30 terrains et peut être effacée. Aucun règlement de constructibilité ni bornage n'est déduit.

## Important : conservation et partage des contacts

La sauvegarde locale d'Atlas Contacts n'est **pas** une base distante. Les contacts persistent normalement après fermeture et réouverture du **même navigateur**, tant que ses données locales ne sont pas effacées. La persistance accordée par le navigateur ne garantit pas une conservation à perpétuité.

Pour conserver les données malgré un changement d'ordinateur, une suppression du cache ou un changement d'hébergeur, utiliser **Sauvegarde complète** : le JSON contient toutes les fiches et les photos ; conserver ce fichier dans un emplacement privé et fiable. **Restaurer** fusionne les nouvelles fiches sans supprimer les contacts déjà présents.

Une base partagée, sécurisée et sauvegardée (par exemple Firestore avec authentification individuelle et règles d'accès) est indispensable pour permettre à plusieurs collaborateurs de travailler sur les mêmes fiches avec des rôles et un journal de modifications. **Ce module n'est pas activé** : il nécessite une connexion du service externe et des paramètres de sécurité. Aucune connexion serveur n'utilise la base PostgreSQL d'essai.

## Améliorations restant à réaliser

1. **Stockage partagé permanent et comptes** : base externe, règles d'accès (consultation des études / écriture des contacts), traçabilité, export et sauvegardes côté serveur.
2. **Data warehouse léger** : pré-calculs territoriaux vérifiés, datés et versionnés pour migrations (MIGCOM), DVF et sources lourdes. Les fichiers temporaires du serveur gratuit ne sont pas des sauvegardes.
3. **Normalisation systématique des indicateurs** : source, millésime, unité, niveau géographique, définition, état du jeu et date de téléchargement. Les données existantes sont hétérogènes.
4. **Équipements géolocalisés** : récupérer les équipements BPE détaillés et calculer leur appartenance aux isochrones IGN, avec distinction stricte entre comptages communaux et accès à proximité.
5. **Urbanisme opposable** : rechercher le règlement écrit par zone et prescrire les contrôles requis (OAP, servitudes, stationnement, hauteurs). Ne jamais inférer automatiquement une constructibilité.
6. **Analyse comparative des territoires** : comparateur multicommune (44/85) avec indicateurs strictement homogènes.
7. **Espace Projet** : sauvegarde serveur des études, versions de notes, parcelles et contacts liés, après sécurisation du stockage.
8. **Architecture et expérience utilisateur** : chargement différé des scripts par onglet, responsive et accessibilité contrôlés sur navigateur réel, tests E2E, instrumentation de temps de chargement côté utilisateur.
9. **Protection de la branche** : imposer sur GitHub la réussite du workflow de tests avant fusion vers main. Le workflow existe ; la règle de protection du dépôt reste à configurer avec des droits administrateur GitHub.

## Exploitation gratuite

Les trois copies figées et la version principale existent toujours sur Render Free. Elles consomment des quotas communs. Le site principal n'utilise actuellement aucune base de données distante pour les contacts. Une base d'essai non connectée peut exister dans Render ; l'éliminer dans le tableau de bord Render si elle n'a pas de données utiles, sans altérer les versions figées. Il n'y a pas de garantie contractuelle de disponibilité éternelle des offres gratuites.

Sources officielles : INSEE, DGFiP DVF, SDES Sitadel, IGN API Carto / Géoplateforme, API Géo et autres sources publiques explicitement indiquées dans chaque rubrique. Toutes les valeurs publiées doivent être vérifiées à leur millésime avant de servir à une décision foncière.
