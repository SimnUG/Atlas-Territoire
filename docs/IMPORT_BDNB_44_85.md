# Atlas Territoires — import BDNB Open 44/85

## État
Ce dépôt contient **le pipeline de préparation et de lecture**, pas les fichiers BDNB eux-mêmes.
L'option reste inactive tant que les exports officiels ne sont pas importés dans PostgreSQL.
Le site conserve alors la lecture BDNB Open en ligne, avec son avertissement de couverture partielle.

## Millésime officiel
BDNB Open **2026-02.b**, modèle **v0.7.12**.
- [Téléchargements officiels par département](https://www.bdnb.io/archives_data/bdnb_millesime_2026_02_b/)
- Choisir **Département 44 — dep_44_csv** et **Département 85 — dep_85_csv**.
- Le CSTB distribue aussi des archives départementales GPKG et PostgreSQL.
- Les archives sont volumineuses : utiliser un stockage temporaire et un hébergement de base de données dimensionné. Les limites des offres gratuites sont susceptibles d'empêcher cet import.

## Pré-requis
- PostgreSQL persistant, hébergé dans l'espace Render voulu, ou chez un autre hébergeur. **Aucune base n'est créée automatiquement**.
- Node.js ≥20, disque temporaire suffisant pour les archives téléchargées.
- URL PostgreSQL dans la variable secrète `BDNB_DATABASE_URL` du service Atlas. Ne **jamais** mettre le mot de passe dans le dépôt GitHub.
- Si une configuration TLS hors Render est nécessaire, utiliser `BDNB_DATABASE_SSL=require` uniquement avec un certificat reconnu.
- `npm install` pour installer `pg`, `tar-stream` et `csv-parse`.

## Import automatisé depuis le catalogue CSTB
Une fois la base PostgreSQL configurée et dimensionnée, les archives CSV
officielles sont repérées automatiquement dans le catalogue et téléchargées
par flux, sans saisie d'URL ni téléchargement manuel :

```bash
BDNB_DATABASE_URL="$PRIVATE_DATABASE_URL" npm run import:bdnb -- --department 44 --official true
BDNB_DATABASE_URL="$PRIVATE_DATABASE_URL" npm run import:bdnb -- --department 85 --official true
```

Le téléchargement ne démarre pas tant qu'aucune base PostgreSQL persistante
n'est configurée. L'importeur procède dans une table de transit et ne remplace
le millésime actif qu'après vérification des groupes BDNB valides. Une erreur
de téléchargement ou de schéma ne supprime pas l'ancien millésime.

## Import sécurisé
1. Télécharger l'archive `dep_44_csv` officielle.
2. Sur un environnement capable d'accéder au PostgreSQL choisi :
   ```bash
   BDNB_DATABASE_URL="$PRIVATE_DATABASE_URL" npm run import:bdnb -- --department 44 --archive /chemin/dep_44_csv.tar.gz --millesime 2026-02.b
   ```
3. Pour la Vendée :
   ```bash
   BDNB_DATABASE_URL="$PRIVATE_DATABASE_URL" npm run import:bdnb -- --department 85 --archive /chemin/dep_85_csv.tar.gz --millesime 2026-02.b
   ```
4. Si l'archive est publiée avec un séparateur point-virgule plutôt qu'une virgule, ajouter `--delimiter ';'`.
5. L'importeur accepte aussi `--url https://.../dep_44_csv.tar.gz` au lieu de `--archive`, avec une URL d'archive **exacte** issue du site officiel. Il ne faut pas fournir l'URL de la page HTML.

L'importeur lit les fichiers de manière séquentielle sans décompresser l'archive entière sur le disque, charge la table `batiment_groupe` ou `batiment_groupe_complet` et certaines relations (parcelles, copropriétés, DPE, risques, propriétaires). Il n'active un département que si l'import se termine et s'il contient des groupes de bâtiments valides. Une erreur laisse ce département en statut `error` et le site bascule sur l'API BDNB historique.

Le remplacement des lignes du département est **atomique**, après import dans une table de transit. Un millésime complet précédent reste disponible tant que la nouvelle version n'a pas été validée. Les deux départements sont indépendants.

## Vérification
- `GET /api/batiments-import-status` : les départements importés doivent avoir `statut: "complete"`, un millésime et des nombres de lignes positifs.
- `GET /api/batiments-bdnb?code_insee=44109` : Nantes, `source_mode: "import_bdnb_departemental"`.
- `GET /api/batiments-bdnb?code_insee=85081` : Dompierre-sur-Yon, même marqueur.
- `GET /api/batiments-bdnb?code_insee=85191` : La Roche-sur-Yon, même marqueur si le code INSEE est reconnu.
- La fiche latérale `/api/batiments-fiche` utilise l'import local en priorité.
- Le reste de la France demeure sur l'API distante ; aucune extension nationale implicite.

## Limites importantes
- Les archives BDNB Open ne contiennent pas tous les champs de BDNB Expert ou les données foncières réservées aux ayants droit.
- Les fichiers `batiment_groupe.csv` ne sont pas équivalents à la vue API enrichie `batiment_groupe_complet` : les attributs complémentaires sont dans des tables distinctes, à rapprocher selon les identifiants disponibles.
- Un export local exhaustif des groupes n'implique pas que chaque bâtiment possède un DPE, une copropriété, une date ou une surface utile.
- La version actuelle charge les groupes depuis la base en interrogeant la commune, avec une limite de transfert à 60 000 lignes par réponse ; la carte d'emprises BDNB reste un service externe.
- Ne pas déclarer l'import « terminé » avant observation du statut `complete` **et** vérification du nombre de groupes pour plusieurs communes.
