# Atlas Contacts — accès collaboratif

Cette branche prépare la séparation des accès du site principal et de l'annuaire.

## Variables nécessaires sur le service Render principal

- `DATABASE_URL` : **Internal Database URL** de la base PostgreSQL Render (récupérée depuis le tableau de bord Render, sans la publier dans le dépôt GitHub ou dans une conversation).
- `ATLAS_COLLAB_USER` : identifiant réservé au collaborateur.
- `ATLAS_COLLAB_PASSWORD` : mot de passe fort réservé au collaborateur.

L'accès propriétaire actuel `atlas-prive` reste administrateur. Le compte collaborateur ne peut pas modifier le code, les déploiements, les comptes ni les études. Il peut utiliser les pages des études et appeler les seules API d'écriture `/api/contacts` (POST, PUT et DELETE). Les droits sont contrôlés **côté serveur**.

Les contacts existants dans les navigateurs peuvent être importés explicitement depuis la nouvelle page, sans effacer les anciens enregistrements locaux.

## Blocage actuel

La base `atlas-contacts-test` existe sur Render, mais le connecteur ne permet pas de lire son secret de connexion, ni de lui écrire directement : sa liste d'adresses IP autorisées est vide. Ajouter les variables de manière sécurisée dans le tableau de bord Render avant de déployer cette branche.

Attention : la base d'essai actuelle sur le forfait gratuit expire le **3 janvier 2027**. Pour une utilisation durable, prévoir une base sans expiration et une politique de sauvegardes. Ne pas publier cette branche en production tant que les variables ne sont pas définies et que le stockage n'est pas vérifié.

Les copies figées utilisent d'autres branches et ne sont pas concernées.
