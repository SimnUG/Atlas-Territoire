# Road book 11 : étude de marché et outils de la Maquette 3D

29 décembre 2026 · Simon

## À lire d’abord

Ce road book réunit deux demandes du 29 décembre 2026. Il **remplace** `ROADBOOK-ETUDE-DE-MARCHE.md` et `ROADBOOK-OUTILS-3D.md`, préparés le même jour. Il concerne le projet existant **Atlas**, dépôt GitHub SimnUG/Atlas-Territoire. Il ne crée ni nouveau site, ni nouveau dépôt.

- **Première partie, étapes 1 à 11 :** l’étude de marché, réparée et plus rapide.
- **Seconde partie, étapes 12 à 18 :** les outils de la Maquette 3D.

Les deux parties ne touchent pas aux mêmes fichiers. Si l’une est bloquée, continuer l’autre et le signaler.

### Première partie : l’étude de marché

| Demande de Simon | Résultat |
| --- | --- |
| Enlever « Programmation théorique » et « Commercialisation » pour l’instant | Les deux onglets disparaissent partout. Leur code et les variantes enregistrées sont gardés |
| Afficher les données le plus vite possible après une nouvelle recherche | Les chiffres arrivent avec la page, et les autres onglets se préparent pendant la lecture |
| Faire les corrections « À corriger » de l’analyse, sauf celles des deux onglets retirés | C1, C2 et C5 à C15 sont faites. C3 et C4 sont abandonnées pour l’instant |

### Seconde partie : la Maquette 3D

| Demande de Simon | Résultat |
| --- | --- |
| Le bâtiment tourne par crans | Il tourne librement, sans aucun cran |
| Un étage tiré doit pouvoir s’aligner sur celui du dessus ou du dessous | Un cran d’alignement à moins de 0,05 m |
| Pouvoir réinitialiser une séparation | Un bouton « Réinitialiser », à côté de « Quitter l’outil » |
| L’outil « Parking » tire directement une bande de 5 m | Deux clics, et les places s’affichent pendant le tracé |
| Même chose pour « Voirie » | Une voie de 5 m de large, avec ses virages |
| Ajouter une bande avec un nombre de places choisi | Un nombre et un bouton, dans la barre de l’outil « Parking » |
| Ne pas dépasser les limites du terrain | « Rester dans le terrain », coché au départ |
| Passer un élément au-dessus ou en dessous d’un autre | Un panneau « Couches » |

Il n’y a **pas de maquette** pour cette partie. L’apparence suit l’outil actuel et le road book 10 : mêmes boutons, mêmes couleurs, mêmes phrases courtes.

### Les étapes s’enchaînent sans accord

**Simon a donné son accord d’avance le 29 décembre 2026 pour toutes les étapes de ce road book, mise en ligne comprise.** Pour ce road book, cette règle remplace « branche, tests, puis demande » de CLAUDE.md. Claude Code s’arrête et demande seulement dans ces cas :

- une dépense, une suppression de données ou un changement d’accès ;
- un test ou un contrôle qui échoue encore après correction ;
- une contradiction avec ce road book qui changerait ce que Simon voit ou ses données.

Pour tout autre choix, il prend la solution la plus simple, la note dans son compte rendu et continue. Si une source publique est en panne, il finit le reste et le signale : une panne extérieure ne bloque pas les autres étapes.

### Ce que Simon doit faire

1. Télécharger ce fichier, **ROADBOOK-ETUDE-ET-MAQUETTE-3D.md**.
2. Vérifier qu’aucun autre travail n’est en cours sur Atlas.
3. Ouvrir Claude Code sur le projet Atlas, joindre le fichier, puis coller ce message :

```text
Voici un nouveau road book pour Atlas : étude de marché, puis outils de la Maquette 3D.
1. Range ROADBOOK-ETUDE-ET-MAQUETTE-3D.md dans docs/.
2. Lis tout le road book, puis fais toutes les étapes à la suite, de 0 à 18, sans attendre mon accord,
   mise en ligne comprise. Arrête-toi seulement dans les cas listés au début.
3. À la fin, donne-moi un compte rendu simple avec des captures et les temps mesurés avant et après.
```

### Ce qui fait foi

- **Ce road book** passe avant les dix précédents sur les sujets des deux tableaux ci-dessus. Les autres règles restent valables. Couleurs, polices et en-têtes suivent toujours `docs/ROADBOOK-IDENTITE-ACCUEIL.md`.
- **Point de départ :** main au 28 décembre 2026, commit 3a2cf17. Si main a avancé, partir de sa dernière version.
- **Les règles de CLAUDE.md restent valables**, en particulier : ne jamais inventer une donnée, et dire à l’écran quand une source manque.
- Les points « À changer » et « À ajouter » de l’analyse de l’étude ne sont **pas** demandés ici.

## Dix mises en ligne

| Lot | Étapes | Branche |
| --- | --- | --- |
| 1 | 1 à 3 : onglets retirés, compression, permis et risques | `etude-lot-1` |
| 2 | 4 : vitesse | `etude-lot-2` |
| 3 | 5 à 7 : revenus, prix, parc social | `etude-lot-3` |
| 4 | 8 à 11 : synthèse, bâtiments, textes, contrôle de l’étude | `etude-lot-4` |
| 5 | 12 : rotation libre et alignement d’un étage | `outils-3d-1` |
| 6 | 13 : réinitialiser une séparation | `outils-3d-2` |
| 7 | 14 : bandes de parking | `outils-3d-3` |
| 8 | 15 : voirie en bande | `outils-3d-4` |
| 9 | 16 : rester dans le terrain | `outils-3d-5` |
| 10 | 17 et 18 : couches et contrôles de la Maquette 3D | `outils-3d-6` |

Pour chaque lot : branche, `npm test`, `npm run prestart`, essai dans un vrai navigateur en 1440 × 900, fusion, attente de la mise en ligne, contrôle sur le site public. Si le site ne marche plus, revenir à la version précédente avec un commit d’annulation avant toute autre chose, puis prévenir Simon.

# Première partie : l’étude de marché

## Ce qui a déjà été vérifié

| Vérifié | Comment |
| --- | --- |
| 860 tests passent sur le commit 3a2cf17 | Lancés sur une copie |
| Retrait des onglets, menu, ouverture sur Focus commune | Essayé sur une copie dans Chromium, sans erreur |
| Risques (C2), choix de l’édition Sitadel (C1), compression | Code essayé sur une copie |
| Réponses de Géorisques, Sitadel, RPLS et BDNB | Lues en direct le 29 décembre 2026 |

Tout le reste est un diagnostic fait dans le code, à réaliser et à tester.

## Étape 0. Préparer et mesurer

1. Ranger ce road book dans `docs/`, ajouter à `CLAUDE.md` les lignes données à l’étape 11, et lancer `npm test` et `npm run prestart`.
2. Mesurer le site public avant de toucher au code, serveur réveillé (ouvrir l’accueil et attendre). Prendre trois communes jamais ouvertes dans ce navigateur, dont une petite, une moyenne et une de l’agglomération nantaise.
3. Pour chacune, noter : temps entre le clic sur l’adresse et les premiers chiffres, puis temps d’affichage de Population, Salaires, Revenus, Migrations, Équipements, Prix, Permis et Risques.

Garder ce tableau pour le compte rendu.

## Étape 1. Retirer les deux onglets

« Pour l’instant » : les deux onglets peuvent revenir. Rien n’est supprimé dans le navigateur de Simon.

| Fichier | À faire |
| --- | --- |
| `public/mockup-live.js` | Retirer le groupe « Programmation » de `groups`. Dans `state`, l’onglet de départ devient `focus-commune`. « Vue initiale » (`$('reset')`) ouvre `focus-commune` |
| `public/atlas-history.js` | `lastTab` par défaut : `focus-commune`. Une ancienne étude qui avait gardé `programmation` ou `commercialisation` s’ouvre sur Focus commune |
| `public/dashboard.html` | Titre, catégorie et fil d’Ariane de départ : Focus commune, Territoire. « 23 onglets » devient le nombre réel, calculé depuis la liste des onglets : 21 |
| `public/synthese-donnees.js` | Retirer les deux rubriques du `CATALOGUE` |
| `public/marche-projet.js` | Garder le calcul de solvabilité de l’onglet Revenus (voir étape 5) |
| `public/accueil/etude.*` | **Refaire le petit film de l’accueil** : vers la cinquième seconde, il ouvre Programmation théorique, et le menu montre les deux onglets. Même durée, mêmes formats (.mp4, .webm, -debut.webp, .webp), mêmes dimensions. Le parcours devient : recherche, Focus commune, Population, Parc social |

**Garder** `variantes-projet.js`, `variantes-calcul.js`, `bassin-acquereurs.js`, leurs données, leurs tests, et toutes les clés `atlas-marche-v1/…` et `atlas-synthese-selection-v1` du navigateur. Ne plus charger `variantes-projet.js` et `variantes-calcul.js` dans `dashboard.html` si rien d’autre ne s’en sert. Chercher aussi tout bouton ou phrase qui renvoie vers ces deux onglets, exports PDF et Word compris.

**Tests.** Sur la copie, sept tests échouent parce qu’ils comptent 23 onglets ou 18 rubriques. Les mettre à jour, sans en affaiblir d’autres : `emploi-insee`, `mockup-parity`, `population-insee`, `population-screenshot-layout`, `real-visual-parity`, `revenus-insee`, `synthese-donnees`. Ajouter un test : une étude enregistrée avec `lastTab: 'programmation'` s’ouvre sur Focus commune.

## Étape 2. Compresser les réponses

Les réponses de `/api/…` partent sans compression, contrairement aux pages. Migrations pèse ainsi 225 Ko au lieu de 23 Ko, Prix 32 Ko au lieu de 7 Ko. Dans `server.js`, fonction `finish()` :

```js
const zip=raw.length>1024&&/\bgzip\b/.test(res.req?.headers['accept-encoding']||'');
const body=zip?zlib.gzipSync(raw,{level:4}):raw;
// En-têtes à ajouter : 'Vary':'Accept-Encoding', et 'Content-Encoding':'gzip' si zip.
```

Garder si possible la version compressée dans `api-response-cache.js`, pour ne pas la recalculer à chaque demande.

## Étape 3. Permis et Risques

### C1. Permis de construire

**Cause.** Le ministère dépose l’édition du mois avant de l’ouvrir. Atlas demande toujours la dernière : tant qu’elle est fermée, l’API répond « Les données de ce millésime ne seront pas disponible avant 2026-12-30T07:45 ». L’onglet reste vide jusqu’à cette date, et la panne peut revenir chaque mois. **Elle ne sera donc peut-être plus visible au moment du travail : il faut la simuler dans un test.**

Deuxième défaut : `retrieveRows` demande 500 lignes par page, alors que l’API n’accepte que 10, 20, 50 ou 100. Cette voie échoue toujours et seul l’export CSV fonctionne.

Dans `permis-sitadel.js`, ajouter cette fonction, essayée sur une copie :

```js
const META=API.replace(/\/rows$/,'');
let edition=null;
async function editionPubliee(){
 if(edition&&edition.until>now())return edition.value;
 const r=await fetch(META,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('DiDo SDES : édition inconnue, HTTP '+r.status);
 const d=await r.json(),m=/^(\d{4})-(\d{2})$/.exec(d.millesime||'');
 if(!m)throw Error('DiDo SDES : édition illisible');
 const ouverture=Date.parse(d.date_diffusion||d.published||0),ouverte=ouverture<=now();
 const mois=new Date(Date.UTC(+m[1],+m[2]-1-(ouverte?0:1),1));
 // Une édition couvre les permis jusqu'à la fin du mois précédent.
 const value={millesime:mois.toISOString().slice(0,7),jusquau:new Date(mois-86400000).toISOString().slice(0,10)};
 edition={value,until:Math.min(now()+3600000,ouverte?Infinity:ouverture)};
 return value;
}
```

- Passer `millesime` aux deux voies. Prendre **le CSV d’abord** (une seule demande), puis les pages de 100 en secours.
- Si la fiche de l’édition est illisible, essayer sans `millesime`, puis avec les deux mois précédents.
- Ajouter `edition` et `jusquau` à la réponse. Afficher « Permis connus jusqu’au 31 octobre 2026 · édition de novembre 2026 ».
- En cas de panne, afficher une phrase simple et un bouton « Réessayer », sans texte technique.

**Attendu le 29 décembre 2026 :** édition 2026-11, 1 551 lignes lues pour La Roche-sur-Yon avant le tri des permis. **Tests à ajouter :** édition fermée, édition ouverte, passage d’une année à l’autre. `permis-connexion` et `permis-dido-fallback` supposent la voie JSON en premier et 500 lignes par page : les adapter au nouvel ordre.

### C2. Risques territoriaux

**Cause.** Géorisques range les risques dans `data[].risques_detail`. Atlas ne lit que le premier niveau. Dans `territory-extra.js`, fonction `risks()` :

```js
const rows=objectArray(raw).flatMap(r=>Array.isArray(r?.risques_detail)?r.risques_detail:[r]);
// puis, pour chaque ligne p :
const text=value(p?.libelle_risque_long)||label(p)||value(p?.nomRisque);
```

- Séparer trois cas à l’écran : des risques sont recensés, aucun risque n’est recensé, Géorisques n’a pas répondu (avec « Réessayer »).
- Grouper l’affichage : `num_risque` à deux chiffres est une famille, à trois chiffres un détail de cette famille. Exemple : 11 Inondation, 112 Par une crue à débordement lent.

**Attendu :** La Roche-sur-Yon 11 lignes, Rezé 15, L’Île-d’Yeu 17.

## Étape 4. Aller le plus vite possible

### Pourquoi c’est lent

1. **Rien n’est demandé avant l’ouverture d’un onglet.** Chaque clic lance une nouvelle attente (`ensureTab`).
2. **Beaucoup de données annuelles sont redemandées en direct** à l’Insee ou à data.gouv à chaque nouvelle commune, alors qu’elles changent une fois par an. Salaires, Revenus, Migrations, Loi SRU et Zonage téléchargent même un fichier national entier après chaque réveil du serveur.
3. **Population, Familles, Emploi et Salaires attendent d’abord l’intercommunalité**, demandée à un service extérieur avec jusqu’à trois essais de 18 secondes. Atlas la connaît déjà : `data/focus-commune-44-85.json.gz`.
4. **Trois demandes au plus** partent en même temps du navigateur.
5. **Une page d’attente** s’ouvre entre la recherche et l’étude, même quand l’adresse est déjà localisée.
6. **L’hébergement gratuit s’endort.** Le premier réveil prend environ 45 secondes. Ce point ne se règle pas dans le code.

Ce qui répond déjà sans service extérieur : Focus, Logements, Parc social, Élections, Prix, Loyers et le détail des migrations. Sur la copie, chacune de ces réponses prend moins d’un dixième de seconde.

### 4A. Préparer les données annuelles d’avance

Faire comme pour les prix et les loyers (`scripts/prepare-dvf.js`, `prepare-indicateurs.yml`) : un script prépare un fichier par commune du 44 et du 85, et le serveur le lit.

| À préparer | Route |
| --- | --- |
| Commune, intercommunalité, département, comparaisons | `/api/profil-administratif` |
| Population, Familles, Emploi, Salaires, Revenus | `/api/population-insee`, `/api/familles-insee`, `/api/emploi-insee`, `/api/salaires-insee`, `/api/revenus-insee` |
| Migrations | `/api/migrations-insee`, `/api/migrations-melodi` |
| Portrait des habitants dans Élections | `/api/elections-persona-insee` |
| Équipements par commune | `/api/equipements-bpe` |
| Loi SRU, Zonage ABC | `/api/loi-sru`, `/api/zonage-abc` |

- Nouveau script `scripts/prepare-etudes.js`, résultat dans `data/etudes-44-85/<code>.json.gz`. **Réutiliser les fonctions actuelles des modules**, pour garder exactement les mêmes calculs.
- **Ne pas appeler l’API Insee commune par commune**, à cause de ses limites d’appels. Télécharger une fois les fichiers complets des jeux utilisés, sous la forme `https://api.insee.fr/melodi/file/<jeu>/…`, garder les lignes utiles, puis les donner aux fonctions existantes. Vérifier l’adresse exacte de chaque fichier.
- Lancer la préparation par un workflow GitHub, qui publie **sur la branche en cours** et non directement sur main. Rester dans le quota gratuit, sinon s’arrêter et demander.
- Le serveur lit le fichier préparé d’abord et n’appelle le service en direct que s’il manque.
- Une réponse incomplète n’est jamais enregistrée comme complète. Chaque fichier porte son millésime et sa date.
- **Contrôle obligatoire :** pour dix communes, dont Nantes, La Roche-sur-Yon et deux petites, comparer réponse préparée et réponse en direct. Les chiffres doivent être identiques.

### 4B. Tout envoyer en une fois

- Nouvelle route `/api/etude-prete?code_insee=…` : elle renvoie, compressées, les réponses préparées de la commune, avec Focus, Logements, Parc social, Élections, Prix et Loyers.
- La demander dès l’ouverture de l’étude. Placer chaque réponse dans la mémoire que `get()` consulte déjà (`atlasAnswers`), sous l’adresse que l’onglet demandera. Les onglets n’ont pas à être réécrits.
- `atlasAnswers` garde 24 réponses et les demandes de Prix et de Bâtiments n’y passent pas : adapter ces deux points.
- Les grosses parties (détail des migrations, bureaux de vote) partent ensuite, en second envoi.
- Le nom de l’intercommunalité vient du fichier local. Les onglets ne l’attendent plus.

### 4C. Préparer le reste pendant la lecture

Une fois Focus commune affiché, demander en arrière-plan, sans gêner l’onglet ouvert : Permis, Risques, Quartier et ventes, Artificialisation. Un clic sur un onglet passe toujours avant. Tout s’arrête si l’adresse change. **Ne pas** préparer Bâtiments, les temps de trajet ni les cartes : ils restent demandés à l’ouverture.

### 4D. Supprimer l’attente entre la recherche et l’étude

- Quand l’adresse est choisie dans la liste, elle est déjà localisée : aller directement à `dashboard.html`. Garder `chargement.html` pour les autres cas.
- Dès que les suggestions apparaissent, réveiller le serveur et charger à l’avance `dashboard.html` et ses fichiers.
- Pendant une attente, montrer la mise en page de l’onglet en gris clair plutôt qu’un message seul. Aucun chiffre provisoire inventé.

### Objectifs, serveur réveillé et commune jamais ouverte

| Moment | Objectif |
| --- | --- |
| Clic sur l’adresse, puis premiers chiffres à l’écran | 1,5 seconde au plus |
| Clic sur un onglet préparé | Immédiat, 0,3 seconde au plus |
| Permis et Risques, ouverts après dix secondes de lecture | Immédiat |
| Bâtiments | Premiers points en moins de 5 secondes |

Mesurer sur le site public, comme à l’étape 0. Si un objectif n’est pas tenu, donner le temps réel et la cause. Surveiller la mémoire : l’hébergement gratuit offre 512 Mo. Ne supprimer aucune rubrique pour gagner du temps.

**Décision laissée à Simon, à ne pas prendre à sa place :** un hébergement payant supprimerait les 45 secondes du premier réveil. Ne pas installer de système qui réveille le site en permanence.

## Étape 5. Revenus disponibles (C5 et C6)

### C5. Le crédit

| Réglage | Aujourd’hui | Nouveau |
| --- | --- | --- |
| Endettement maximal | 33 % | 35 %, assurance comprise |
| Taux | 3,5 % assurance comprise | 3,72 % **hors assurance**, sur 25 ans |
| Assurance | Mélangée au taux | Champ séparé, 0,30 % par an, présenté comme une hypothèse à ajuster |
| Date | Absente | « Observatoire Crédit Logement/CSA, novembre 2026 » |

- Calcul, dans `public/marche-projet.js` : `capital = mensualité ÷ (r ÷ (1 − (1 + r)^−n) + assurance ÷ 1200)`, avec `r = taux ÷ 1200` et `n` en mois. L’assurance porte sur le capital de départ. Même règle dans `borrowing()` et `calculate()`.
- Reprendre partout les mêmes valeurs : `revenus-reference.js`, `synthese-pdf-tableaux.js` (dont le calcul de secours et le commentaire « 33 % »), `revenus-insee.js`.
- **Une hypothèse déjà enregistrée par Simon garde ses chiffres :** son ancien taux reste tel quel, avec une assurance à 0 et la mention « assurance comprise ».
- Écrire les taux avec une virgule : « 3,72 % ».

**Contrôle :** revenu de 3 011 € par mois, 25 ans, sans apport. Avant : 994 € et 198 478 €. Après : 1 054 € et 196 065 €.

**Le formulaire de Revenus** contient des champs qui dépendent de l’ancien onglet Commercialisation. Masquer « Hypothèse », « Segment », « Prix de référence », le nombre de lots et « Reprendre le prix des comparables ». Garder prix, surface, apport, durée, taux, assurance, endettement, revenu et résultat.

### C6. Un seul revenu médian

- Le revenu médian affiché devient celui de 2023 dans Revenus, Focus, la synthèse et la note PDF. Il est déjà dans `data/focus-commune-44-85.json.gz` (`values.income.2023`) pour 458 des 460 codes.
- `revenus-insee.js` renvoie `median` avec `annee: 2023`. La note PDF lit déjà ce champ.
- Les revenus par taille de ménage et par décile restent ceux de 2021, seuls publiés par commune, avec leur date écrite à côté.
- Si 2023 manque, afficher 2021 en le disant. Ne jamais calculer d’évolution entre 2021 et 2023 : l’Insee déconseille cette comparaison.
- Ajouter « € » aux montants de la médiane.

**Attendu :** La Roche-sur-Yon 25 090 € par an, Challans 25 830 €, Nantes 26 720 €.

## Étape 6. Prix (C7 et C8)

### C7. 2021 est une année entière

Les données préparées contiennent 19 048 ventes au premier semestre 2021 et 21 173 au second, pour 454 communes sur 457. Le code impose pourtant « 2e semestre ».

- `prix-dvf.js` (lignes 194 et 339) : 2021 est `disponible` dès que les données du département contiennent des ventes d’avant le 1er juillet 2021. Une commune sans vente au premier semestre reste donc en année entière. Sinon, garder `semestre_2`.
- Corriger aussi cette valeur à la lecture des fichiers déjà préparés de `data/cache-dvf/`, sans attendre leur prochaine mise à jour.
- Reprendre les textes de `prix-reference.js` (lignes 105, 257 et 306), l’étoile « 2021* » et l’export CSV. 2026 reste « 1er semestre, provisoire ».

### C8. Des médianes, comme l’annoncent les titres

- Afficher la **médiane** par défaut : menu « Afficher » (`volume-median`), chiffres du haut, barres du graphique et tableau détaillé. La moyenne reste disponible dans le menu et dans l’export.
- Pour un semestre toutes typologies confondues, la médiane n’est pas dans les données : afficher « — » et l’expliquer. Ne pas la remplacer par une moyenne.
- Remplacer « Structure des ventes » et « Évolution récente » par deux vrais chiffres : ventes de la dernière année complète, et évolution du prix médian sur un an. Au moins cinq ventes chaque année, sinon « Trop peu de ventes ».

**Attendu pour La Roche-sur-Yon, appartements :** 374 ventes en 2025, contre 330 en 2024. Prix médian de 2 380 € à 2 428 €, soit +2,0 %.

## Étape 7. Carte du parc social (C9)

**Cause.** `social-rpls-geo.js` refuse plus de 2 500 logements. Le refus s’affiche comme « aucun point publié », ce qui est faux. Montaigu (603 logements) et Les Sables-d’Olonne (2 155) échouent aussi sur le site, alors que le ministère répond bien : la cause exacte reste à trouver, la préparation d’avance évite le problème.

- Préparer les points des deux départements dans un script : fichier RPLS `f3c2f2cb-8fb1-40fd-8733-964247744c9a`, millésime 2025-01, export CSV filtré par `DEP_CODE` 44 puis 85, colonnes DEPCOM, X, Y, EPSG, CONSTRUCT et DISTANCE_PRECISION. Réutiliser `aggregate()`.
- Aucun identifiant de logement, bailleur ou locataire dans le fichier produit.
- Garder l’appel en direct seulement en secours, sans la limite de 2 500 affichée comme une absence.
- Écrire sous la carte : « x logements placés, y sans position connue ». Le total peut différer un peu de celui de l’onglet : 7 027 lignes détaillées contre 7 007 logements au tableau communal pour La Roche-sur-Yon. L’expliquer en une phrase.
- Quatre messages différents : chargement, points affichés, aucun logement social, source en panne.

## Étape 8. Synthèse des données (C10)

- Les deux populations différentes et les prix « indisponibles » venaient de la rubrique Programmation : l’étape 1 les fait disparaître. Vérifier qu’aucune autre rubrique ne lit `state.analysis.categories` à la place des données de l’onglet.
- Ajouter quatre rubriques, dans l’ordre du menu : **Focus commune**, **Quartier et ventes DVF**, **Risques territoriaux**, **Artificialisation**. Aperçu, PDF et Word, avec les mêmes chiffres, dates et sources qu’à l’écran.
- Cocher une rubrique charge ses données si elles manquent. L’export attend qu’elles soient là.
- **Test :** pour une même commune, la population, le revenu médian et le prix médian sont identiques dans l’onglet, l’aperçu, le PDF et le Word.

## Étape 9. Bâtiments et DPE (C11)

Atlas lit une partie seulement de la ville, puis affiche des pourcentages comme si c’était la commune.

- Limiter l’onglet **au quartier de l’adresse** : un carré de 500 mètres de côté centré sur l’adresse. Titre : « Bâtiments autour de l’adresse, environ 250 mètres ». Carte ouverte sur ce carré.
- La BDNB le permet, essai réussi : `…/donnees/batiment_groupe_complet/bbox?xmin=…&ymin=…&xmax=…&ymax=…`. Coordonnées en Lambert 93, **10 résultats au plus par appel**, même en demandant 100. Garder la lecture par pages, quatre à la fois, et afficher les points au fur et à mesure.
- Un bâtiment du carré situé dans la commune voisine reste affiché.
- Conversion essayée, précise à 3 centimètres :

```js
function versLambert93(lng,lat){const a=6378137,e=0.08181919104281579,R=Math.PI/180;
 const m=p=>Math.cos(p)/Math.sqrt(1-e*e*Math.sin(p)**2);
 const t=p=>Math.tan(Math.PI/4-p/2)/Math.pow((1-e*Math.sin(p))/(1+e*Math.sin(p)),e/2);
 const p1=44*R,p2=49*R,n=Math.log(m(p1)/m(p2))/Math.log(t(p1)/t(p2)),F=m(p1)/(n*t(p1)**n);
 const rho=p=>a*F*t(p)**n,g=n*(lng-3)*R,r=rho(lat*R);
 return {x:700000+r*Math.sin(g),y:6600000+rho(46.5*R)-r*Math.cos(g)};}
```

- Masquer un filtre dont toutes les réponses sont « Non renseigné » (Nature et Propriétaires aujourd’hui).
- Remplacer « Page 82 : BDNB HTTP 500 » par une phrase simple. Si la lecture est incomplète, l’écrire et ne pas afficher de pourcentages.
- Sans adresse précise, demander d’en choisir une.

## Étape 10. Focus, Équipements, Élections et textes (C12 à C15)

### C12. Suroccupation

**Confirmé.** L’Insee publie désormais ce chiffre en comptant les studios occupés par une personne seule. Dans ses études, il les classe en occupation normale. Pour Nantes Métropole, l’Insee annonce 3 % de suroccupation en 2022, là où le calcul d’Atlas donne 11,6 % en 2023. La Roche-sur-Yon affiche 10,9 %.

1. Dans `focus-commune-planches.js`, renommer la part en « Suroccupation, studios d’une personne compris » et ajouter la note : « Un studio occupé par une personne seule est compté ici comme suroccupé. L’Insee le considère adapté dans ses études. »
2. Chercher le taux « hors studio d’une personne » dans la base Insee « Logement en 2022 » (`https://www.insee.fr/fr/statistiques/fichier/8581474/base-cc-logement-2022_csv.zip`), variables `C22_RP_HSTU1P` et `C22_RP_HSTU1P_SUROCC`. **Leur présence n’est pas confirmée.** Si elles y sont, afficher ce taux en premier, avec 2022, et vérifier que Nantes Métropole donne environ 3 %.
3. Sinon, s’arrêter au point 1. Ne pas estimer ce taux.

### C13. Équipements

Ajouter les 161 noms manquants dans `LABELS` de `equipements-bpe-2025.js`. Avec les 74 présents, cela fait les 235 types de la liste Insee 2025. La liste est en annexe. **Test :** aucun libellé ne commence par « Type ».

### C14. Élections

- **Cause :** la carte attend `nuances_departement_2026`, que `elections-officielles-44-85.js` n’envoie jamais. Le calculer depuis l’index 2026 déjà présent : liste en tête du dernier tour, avec sa nuance.
- 146 communes sur 460 ont une nuance. Les autres ont moins de 3 500 habitants : les laisser en gris avec « Pas de nuance publiée ».
- Remplacer la recherche de lettres (`/UD/`, `/DVG/`…) par une table de codes exacts. Aujourd’hui, `LDVC` (36 communes) resterait gris et `LUDI` serait rangé à droite par erreur. Codes gagnants présents : LDVD, LDVG, LDVC, LDIV, LUD, LUG, LUDI.
- Reprendre les noms officiels des nuances du ministère de l’Intérieur. La légende ne montre que les nuances visibles sur la carte.

**Attendu :** 8 des 13 communes de La Roche-sur-Yon Agglomération en couleur.

### C15. Textes et couleurs

| Où | Aujourd’hui | Corrigé |
| --- | --- | --- |
| Loi SRU | « exercice non indiqué » en bas, « prélèvement 2026 » en haut | La même phrase aux deux endroits : « inventaire publié en 2026 » |
| Parc social | « −0,0 pt » | « 0,0 pt », en couleur neutre. Arrondir avant de choisir le signe |
| Loyers | « se classe 1e » | « 1re », puis « 2e », « 3e » |
| Bandeau du haut | « 0,9 % depuis 2017 » | « +0,9 % depuis 2017 », et le signe moins si la population baisse |
| Aperçu de la synthèse | Bandeau rouge vif `#ff4e60` (`.sy-document-group`) | Bordeaux `#421d22` |

Chercher les mêmes défauts dans les autres onglets et dans les exports.

## Étape 11. Études déjà enregistrées, règles et contrôle

### Les anciennes études doivent recevoir les corrections

Le navigateur garde les réponses d’une étude sans limite de durée. Sans action, une étude déjà ouverte garderait les erreurs. Dans `public/atlas-history.js`, compléter `beforeCorrection()` **dans le même lot que chaque correction**. Seule la réponse concernée est relue, l’étude et ses autres chiffres restent.

| Réponse | À relire si |
| --- | --- |
| `/api/contexte-foncier` | `risques` est vide |
| `/api/permis-sitadel` | `edition` est absent |
| `/api/revenus-insee` | `median.annee` est absent |
| `/api/prix-dvf` et `/api/prix-dvf-epci` | 2021 vaut `semestre_2` |
| `/api/parc-social-rpls-points` | Le statut est `limite`, ou le nouveau format manque |
| `/api/elections-officielles` | `nuances_departement_2026` est absent |
| `/api/equipements-bpe` | Un nom commence par « Type » |
| `/api/focus-commune` | La suroccupation a l’ancien nom |

Les variantes, hypothèses et sélections saisies par Simon ne sont jamais effacées.

### Les règles du projet

Ajouter dans `CLAUDE.md` :

```text
- Étude de marché et outils de la Maquette 3D : suivre docs/ROADBOOK-ETUDE-ET-MAQUETTE-3D.md. Simon a donné
  son accord d’avance le 29 décembre 2026 pour enchaîner toutes les étapes, mise en ligne comprise.
  S’arrêter seulement dans les cas listés au début de ce road book.
- Programmation théorique et Commercialisation : retirées de l’étude à la demande de Simon (29 décembre 2026),
  pour l’instant. Leur code et les variantes enregistrées sont gardés. Ne pas les remettre sans une demande de
  Simon. Avant leur retour : séparer immeuble et maisons dans la répartition T1 à T5+, reprendre les ventes de
  l’onglet Prix, et utiliser le taux et l’assurance séparés.
- Une donnée annuelle se prépare d’avance (scripts/prepare-*.js). Pas d’appel en direct à chaque recherche.
```

Mettre à jour `README.md` et `docs/PERFORMANCE_44_85.md`.

### Contrôle de l’étude sur le site public

| N° | Essai | Attendu |
| --- | --- | --- |
| 1 | Chercher une nouvelle adresse | Ouverture directe sur Focus commune, sans page d’attente |
| 2 | Parcourir les 21 onglets | Aucun onglet vide, aucune erreur dans la console |
| 3 | Chercher « Programmation » et « Commercialisation » | Absents du menu, de la synthèse, des exports et du film de l’accueil |
| 4 | Rouvrir une étude d’avant | Elle s’ouvre, avec les corrections |
| 5 | Risques à Rezé et à La Roche-sur-Yon | 15 et 11 lignes |
| 6 | Permis à Nantes, La Roche-sur-Yon et dans une petite commune | Permis affichés, avec la date de l’édition |
| 7 | Carte du parc social à La Roche-sur-Yon, Montaigu et Les Sables-d’Olonne | Points affichés |
| 8 | Changer d’adresse pendant un chargement | Aucun chiffre de l’ancienne commune |
| 9 | Exporter la note, la synthèse PDF, la synthèse Word et le Focus | Mêmes chiffres qu’à l’écran |
| 10 | Revenir à l’accueil, puis ouvrir Contacts et Maquette 3D | Rien n’a changé : la Maquette 3D n’est modifiée qu’à partir de l’étape 12 |

# Seconde partie : les outils de la Maquette 3D

## Les étapes de cette partie

| Étape | À faire | Décrit en |
| --- | --- | --- |
| 12 | Rotation libre et cran d’alignement | M1 et M2 |
| 13 | Réinitialiser une séparation | M3 |
| 14 | Bandes de parking, défaut du calcul des places compris | M4 |
| 15 | Voirie en bande | M5 |
| 16 | Rester dans le terrain, avec tous les outils précédents | M6 |
| 17 | Couches, en terrain plat, en relief et en perspective | M7 |
| 18 | Contrôles sur de vrais projets | M9 |

Ce qui est enregistré est décrit en M8 : le faire dans la même étape que l’outil concerné.

## Les règles communes

- **« Annuler » et « Rétablir »** défont et refont chaque action en une seule fois.
- **Une ancienne maquette** s’ouvre avec le même dessin, les mêmes surfaces et le même nombre de places.
- Pendant un tracé, les étiquettes laissent toujours passer les clics.
- Un nouvel outil marche dans les vues 3D et « Dessus », en terrain plat comme en relief.

## M1. Tourner librement

### La cause

Elle est dans `gestes.js`, au geste `tourner`. L’angle est arrondi **au degré**, et il est attiré à près de 3° autour de chaque multiple de 15° de l’axe du terrain. Exemples calculés sur le code actuel : 2,5° donne 0°, 12,3° donne 15°, 16° donne 15°. Les points du bâtiment n’y sont pour rien.

### Ce qui change

- Le bâtiment suit la souris **sans cran, sans arrondi et sans attraction**.
- Même règle pour tout ce qui se tourne avec cette poignée : bâtiment, parties réunies, parking, voirie, espace vert.
- Pendant le geste, l’angle s’affiche près de la poignée, au dixième de degré.
- La saisie d’un angle exact reste dans la fiche, ligne « Orientation ».
- Tourner puis revenir au même endroit ne déforme rien : le calcul part toujours du contour de départ.

## M2. Aligner un étage sur ses voisins

Ce cran ne sert que pour **un étage choisi seul**, après un double-clic.

- Quand une façade tirée arrive à **moins de 0,05 m** de celle de l’étage du dessous ou du dessus, elle se pose **exactement** dans l’alignement.
- Un coin s’aligne de la même façon, sur un coin ou dans le prolongement d’une façade.
- Vue de loin, un pixel d’écran représente souvent plus de 5 cm : la souris sauterait par-dessus le cran. Le seuil est donc 0,05 m **ou 2 pixels à l’écran**, le plus grand des deux.
- Seules des façades presque parallèles s’alignent, à moins de 1° d’écart.
- Entre deux alignements possibles, le plus proche gagne ; à égalité, l’étage du dessous.
- En dehors de ce seuil, le geste reste libre, au centimètre.
- Une ligne fine apparaît le long des deux façades, avec : « Aligné sur R+1 ». Elle disparaît au relâchement.
- Une valeur saisie au clavier n’est jamais modifiée par le cran.
- Un étage remis partout dans l’alignement du bâtiment redevient un étage ordinaire, sans contour propre.

## M3. Réinitialiser une séparation

Un bouton **« Réinitialiser »** dans la barre du bas, juste à côté de « Quitter l’outil ».

| Moment | Ce que fait le bouton |
| --- | --- |
| Le premier point est posé | Le trait disparaît. L’outil reste actif, prêt pour un nouveau premier point |
| La séparation vient d’être faite | Le bâtiment redevient entier. L’outil « Séparer » reprend |
| Le bâtiment choisi a été séparé plus tôt | Ses deux parties redeviennent un seul bâtiment |
| Rien à réinitialiser | Le bouton n’est pas affiché |

Aujourd’hui, l’outil se ferme dès le second clic : garder le bouton visible tant que la question « Ces deux parties, c’est… » est ouverte.

### Retrouver le bâtiment entier

- **Si les deux parties n’ont pas changé** depuis la coupe : le bâtiment et ses plans 2D reviennent à l’identique. Ce qui a été fait ailleurs dans le projet reste.
- **Si elles ont changé :** le contour est la réunion des deux. Les niveaux, hauteurs, toit et style sont ceux de la partie qui porte le nom d’origine. Les plans 2D des deux parties sont réunis, et l’aide dit ce qui a changé : « Bâtiment réuni, avec les 5 niveaux de Bâtiment A. »
- Un logement, un escalier ou un niveau qui n’a plus sa place est signalé, jamais retiré sans le dire.
- Bâtiment séparé plusieurs fois : le bouton défait **la dernière coupe** de la partie choisie. Un second clic défait la précédente.
- Si les deux parties ne se touchent plus : « Ces deux parties ne se touchent plus. Les rapprocher pour les réunir. »

## M4. Les bandes de parking

L’outil « Parking » ne demande plus de tracer une forme point par point.

### Tirer une bande

1. Cliquer au départ de la bande.
2. Bouger la souris : une bande de **5 m de large** suit, avec **ses places déjà dessinées**. Une étiquette donne « 8 places · 22,00 m ».
3. Cliquer à la fin : la bande est posée. L’outil reste actif pour en tirer une autre.

- Le trait entre les deux clics est **le bord** de la bande : on peut ainsi suivre une limite ou une façade.
- La bande se place du côté où il y a le plus de terrain. Un bouton **« Changer de côté »**, dans la barre du bas, la retourne pendant le tracé.
- Elle s’arrête là où l’on clique, au centimètre. Le reste trop court pour une place reste sans marquage.
- « Angles droits » reste disponible, dès le premier trait : il suit alors l’axe du terrain.
- La largeur de 5 m suit la « Longueur d’une place » du projet, de 5 m au départ : si Simon la change, les **nouvelles** bandes la suivent.

### Ajouter un nombre de places

Dans la barre du bas, à côté de « Quitter l’outil », pendant l’outil « Parking » :

> **− 2 +** places · **Ajouter la bande**

- Le nombre va de 1 à 50. Il se change avec − et +, ou au clavier. Au départ : 2.
- « Ajouter la bande » attache à la souris une bande avec **exactement ce nombre de places**. Un clic la pose. Échap l’abandonne sans quitter l’outil.
- Elle se met parallèle à la limite, à la voie ou à la bande la plus proche, sans être forcée à s’y coller.
- Une fois posée, elle se déplace et se tourne comme un autre parking.
- Avec deux places sélectionnées, deux places s’affichent, ni plus ni moins.

### Un défaut à corriger dans le calcul des places

Vérifié sur le code actuel : `places`, dans `calculs.js`, part toujours du **plus grand côté**. Une bande de moins de 5 m de long est donc lue dans le mauvais sens.

| Bande de 5 m de large | Places attendues | Places comptées aujourd’hui |
| --- | --- | --- |
| 2,75 m de long | 1 | **0** |
| 4,90 m de long | 1 | **0** |
| 5,50 m de long | 2 | 2 |
| 22,60 m de long | 8 | 8 |

Chaque bande enregistre le côté le long duquel ses places se rangent, et ce côté fait foi. Un parking déjà enregistré n’a pas cette information : il garde le calcul actuel, et son nombre de places ne change pas.

### Ensuite

- Une bande posée est un parking ordinaire : fiche, poignées, point « + », altitude, remblai et comptage du projet ne changent pas.
- Tirer son bout ajoute ou retire des places. Les parkings déjà dessinés restent modifiables.
- Les places d’une bande se comptent comme aujourd’hui. Une voie devant elle n’est pas exigée.

## M5. La voirie en bande

- Cliquer au départ, puis à chaque virage : une bande de **5 m de large** suit la souris, avec sa longueur.
- Ici, le trait est **le milieu** de la voie.
- Fin : « Terminer la voie », la touche Entrée, ou un double-clic sur le dernier point. Un seul tronçon suffit.
- Retour arrière enlève le dernier point.
- Les virages sont fermés : ni trou, ni pointe qui dépasse, ni recouvrement. Un virage trop serré est refusé : « Ce virage est trop serré pour une voie de 5 m. »
- La fiche de la voie ajoute une ligne « Largeur, m », de 5 au départ, de 3 à 12. La changer garde le milieu de la voie en place.
- Si la voie est ensuite modifiée à la main, coin par coin, la ligne « Largeur » disparaît et la forme est gardée.
- En relief, une voie qui touche un parking garde sa rampe. La pente se calcule **le long de la voie**, virages compris.

« Espace vert », « Mon terrain » et la « Forme libre » du bâtiment gardent leur tracé point par point.

## M6. Rester dans le terrain

### Le bouton

Dans le menu « Terrain », après « Parcelles » et « Mon terrain » : **« Rester dans le terrain »**, avec une coche. **Coché au départ**, pour toutes les maquettes, anciennes comprises. Le choix est gardé avec chaque maquette.

- Le cliquer coche ou décoche, sans quitter l’outil en cours.
- Sans terrain choisi, il est grisé : « Choisir d’abord les parcelles. »

### Ce qu’il empêche

Rien de ce que l’on dessine ne peut dépasser les limites des parcelles choisies, ou de « Mon terrain » : bâtiments, étages modifiés seuls, attiques, parkings, voies, espaces verts et arbres.

| Action | Résultat à la limite |
| --- | --- |
| Déplacer | L’objet s’arrête contre la limite et **glisse le long** |
| Tirer une façade, un coin ou un « + » | La façade s’arrête exactement sur la limite |
| Tourner | L’objet s’arrête au dernier angle possible |
| Tracer une forme, une bande ou une voie | Le point se pose sur la limite, et la forme ne sort pas |
| Saisir une longueur, un angle ou une largeur | Valeur refusée : « Cette valeur dépasse du terrain. L’ancienne est conservée. » |
| Poser une forme prête | Tournée ou réduite pour tenir. Si elle devait faire moins de la moitié : « Cette forme ne tient pas dans le terrain. » |
| Dupliquer | La copie se place là où elle tient, sinon le même message |

- **Toucher la limite est permis**, au centimètre près : un bâtiment en limite et une voie qui rejoint la rue doivent être possibles.
- Contrôler tout le contour, pas seulement les coins. Une façade ne doit pas couper un angle rentrant du terrain. L’alerte actuelle, `deborde`, ne regarde que les coins et les milieux : elle ne suffit pas.
- Si le terrain est en plusieurs morceaux, un objet reste entièrement dans l’un d’eux. Il peut passer de l’un à l’autre quand on le déplace.
- Le bâtiment réuni en plusieurs parties est contrôlé en entier.
- Un arbre se contrôle à son pied : son feuillage peut dépasser.
- Le geste reste fluide, même sur un terrain à 100 côtés.

### Ce qui dépasse déjà

- **Rien n’est déplacé ni coupé tout seul**, ni à l’ouverture, ni quand on recoche le bouton, ni quand on change les parcelles.
- L’alerte « Ce bâtiment dépasse du terrain » reste affichée.
- Un objet qui dépasse peut être rapproché ou réduit, mais pas sortir davantage. Une fois rentré, il ne ressort plus.
- Décoché : tout redevient libre, avec l’alerte actuelle.

## M7. Les couches

### Pourquoi

Aujourd’hui, l’ordre est écrit dans le code (`rang` dans `scene.js`, `RANG` dans `relief-scene.js` et `relief.js`) : l’espace vert en dessous, puis la voirie, puis le parking. On ne peut pas le changer. Deux éléments du même type sont à la même hauteur, sans ordre entre eux.

### Le panneau « Couches »

Un bouton **« Couches »** dans la barre d’outils, après « Terrain ». Il ouvre une petite liste à gauche de la scène, sans cacher la fiche. Elle reste ouverte pendant que l’on travaille.

- La liste va **du dessus vers le dessous** : la première ligne passe au-dessus de toutes les autres.
- Chaque ligne montre une icône, le nom et la surface de l’élément.
- **Glisser une ligne** change l’ordre. Deux flèches, « Monter » et « Descendre », font la même chose.
- Cliquer sur une ligne choisit l’élément dans la scène. Le choisir dans la scène éclaire sa ligne.
- La scène change **pendant** le glissement.
- Les noms sont ceux des fiches. S’il y en a plusieurs pareils : « Parking 1 », « Parking 2 », seulement dans cette liste.

La fiche d’un parking, d’une voie ou d’un espace vert reçoit les deux mêmes boutons : **« Passer au-dessus »** et **« Passer en dessous »**. Ils sautent directement par-dessus le prochain élément qui se recouvre avec lui.

### Ce qui se range

| Élément | Dans la liste |
| --- | --- |
| Parkings, voies, espaces verts | Oui, dans n’importe quel ordre, tous types mélangés |
| Terrain | Dernière ligne, verrouillée : toujours en dessous |
| Bâtiments et arbres | Non : ce sont des volumes, posés sur les couches |

Une ligne en bas du panneau le rappelle : « Les bâtiments et les arbres restent toujours visibles au-dessus. »

### L’ordre de départ

- Une ancienne maquette garde l’ordre actuel : espaces verts, puis voies, puis parkings. Entre deux éléments du même type, le plus récent au-dessus.
- Un nouvel élément se place juste au-dessus des autres du même type.
- Une copie se place juste au-dessus de son original.

### Ce que cela change

- **À l’écran :** l’élément du dessus cache celui du dessous, marquage des places compris. Aucun scintillement, même avec 30 éléments superposés.
- **À la souris :** cliquer choisit toujours l’élément visible, donc celui du dessus.
- **En relief :** là où deux éléments se recouvrent, celui du dessus décide de la hauteur du sol, du talus et de la terre. La terre n’est jamais comptée deux fois.
- **Partout pareil :** 3D, vue « Dessus », coupe et perspective suivent le même ordre, lu à un seul endroit du code.
- **Les chiffres du projet ne changent pas** quand on change l’ordre, sauf la terre en relief. Quand une partie est cachée, le panneau le dit sur la ligne : « 45 m² recouverts » ou « 3 places recouvertes ».

## M8. Ce qui est enregistré

| Où | Contenu | Contrôle à la relecture |
| --- | --- | --- |
| Projet | « Rester dans le terrain » décoché | Vrai ou absent. Absent : coché |
| Projet | Ordre des couches | Éléments existants, une fois chacun. Un oublié reprend sa place de départ. Absent : ordre de départ |
| Parking | Côté le long duquel les places se rangent | Numéro d’un côté existant, sinon retiré |
| Voirie | Milieu de la voie et largeur | Au moins deux points, 3 à 12 m, sinon retirés : le contour reste |

`bibliotheque.js` ne garde que les champs connus : **y ajouter ceux-ci**. Tout passe par l’enregistrement, « Nouvelle variante », « Dupliquer », le téléchargement et la relecture du fichier. Une ancienne maquette ne change pas de contenu tant que rien n’est modifié.

## M9. Les contrôles

### Tests automatiques à ajouter

- **Rotation :** viser 0,4°, 2,5°, 12,3°, 14° et 16° donne ces angles, à 0,05° près. Un tour complet rend le contour de départ, au millimètre.
- **Alignement :** à 4 cm, la façade s’aligne exactement ; à 6 cm, vue de près, elle reste à 6 cm. Vue de loin, on peut quand même trouver l’alignement. Au-dessus, au-dessous, et entre deux étages différents.
- **Réinitialiser :** après le premier point ; juste après la coupe ; plus tard, sans puis avec des changements ; après deux coupes. Sans changement, bâtiment, plans et surfaces sont identiques, dans toutes les variantes.
- **Parking, bande de 5 m :** 1, 2, 3, 5, 10, 25 et 50 places demandées donnent ce nombre exact, dans toutes les directions. Avec des places de 2,50 m aussi.
- Longueurs de 2,75, 4,90, 5,50 et 22,60 m : 1, 1, 2 et 8 places.
- Tous les parkings des maquettes de test gardent leur nombre de places.
- **Voirie :** un tronçon de 20 m fait 100 m². Deux tronçons de 20 et 10 m à angle droit font 150 m². Virages de 30°, 90° et 150°, à gauche et à droite : contour simple, sans recouvrement, ou refus clair.
- **Terrain :** après 1 000 gestes au hasard sur un terrain en L, en pointe, en plusieurs morceaux et à 100 côtés, aucun objet ne dépasse de plus de 1 cm.
- Un objet posé exactement sur la limite est accepté et peut glisser le long.
- Un objet qui dépassait n’est pas modifié à l’ouverture, peut rentrer, et ne peut pas sortir davantage.
- **Couches :** trois éléments superposés, dans les six ordres possibles : celui du dessus est vu, choisi au clic, dessiné en perspective et suivi par la coupe.
- Changer l’ordre ne change ni surface, ni nombre de places. En relief, la terre d’un recouvrement est comptée une seule fois.
- Ajouter, dupliquer, supprimer, puis annuler : l’ordre reste juste. Un ordre abîmé dans un fichier est réparé.
- Annuler et rétablir chaque action. Enregistrer, rouvrir, télécharger et recharger garde tout.

### À vérifier à l’écran

- [ ] Tourner un bâtiment très lentement : il suit la souris sans à-coup
- [ ] Tirer un étage, puis le remettre dans l’alignement du dessous, de près et de loin
- [ ] Séparer, réinitialiser, séparer autrement, sans quitter l’outil
- [ ] Tirer une bande le long d’une limite, la changer de côté, en tirer une seconde en face d’une voie
- [ ] Ajouter une bande de 2 places, puis de 1 et de 12
- [ ] Une voie en deux virages, de la rue jusqu’à un parking, à plat puis dans la pente
- [ ] Pousser un bâtiment contre une limite en biais : il glisse le long
- [ ] Un vrai terrain étroit du 44, un du 85, et un terrain en plusieurs morceaux
- [ ] Passer un espace vert au-dessus d’un parking, puis en dessous, vu de près, de loin et du dessus
- [ ] Deux voies qui se croisent : rien ne scintille quand on tourne la vue
- [ ] Le panneau « Couches » avec 20 éléments : la liste défile et la fiche reste visible
- [ ] La barre du bas à 1 440, 1 366, 1 280 et 1 180 px de large : tous les boutons tiennent, rien ne se superpose
- [ ] Mode sombre
- [ ] Le petit film « Maquette 3D » de l’accueil : s’il montre l’ancien tracé d’un parking ou d’une voie, le refaire, avec la même durée, les mêmes formats et les mêmes dimensions

# Pour finir

## Le compte rendu pour Simon

Une page, sans jargon : ce qui est corrigé, les temps avant et après, ce qui n’a pas pu être fait et pourquoi, quelques captures, et la question de l’hébergement payant.

Il couvre les deux parties. Pour la Maquette 3D : ce qui est en ligne, les choix faits et une capture par outil.

## Hors de ce road book

Ne pas commencer ces points sans une demande écrite de Simon.

| Sujet | Pourquoi, ou limite actuelle |
| --- | --- |
| C3 et C4 de l’analyse | Elles portent sur les deux onglets retirés |
| Points « À changer » et « À ajouter » | Pas demandés pour l’instant |
| Étude graphique, Radar foncier, « Rendre réaliste » | En attente ou retirés : ne pas y toucher |
| Retraits imposés par le PLU | « Rester dans le terrain » suit la limite des parcelles, pas les reculs du PLU |
| Places en épi ou en long dans une bande extérieure | Les places sont perpendiculaires au bord tiré |
| Balcons, sous-sols et rampes du plan 2D | Ils gardent leurs contrôles actuels |
| Réunir deux bâtiments dessinés à part | « Réinitialiser » ne défait qu’une séparation |
| Retirer du total les surfaces recouvertes | Le panneau les signale, le bilan ne change pas |
| Masquer ou verrouiller une couche | Le panneau ne change que l’ordre |
| Couches dans le plan 2D | Elles concernent la vue 3D et les extérieurs |

## Sources

- Taux du crédit : [Observatoire Crédit Logement/CSA, relevé de novembre 2026, repris par Actual Immo](https://www.actual-immo.fr/taux-credit-immobilier/)
- Suroccupation : [Insee Analyses Pays de la Loire n° 158, août 2026](https://www.insee.fr/fr/statistiques/fichier/9035640/pa_ina_158.pdf)
- Équipements : [liste Insee des types, 2025](https://www.insee.fr/fr/metadonnees/source/fichier/BPE25_liste_hierarchisee_TYPEQU.html)
- Permis : [Sitadel, édition en cours](https://data.statistiques.developpement-durable.gouv.fr/dido/api/v1/datafiles/8b35affb-55fc-4c1f-915b-7750f974446a)
- Risques : [Géorisques, La Roche-sur-Yon](https://georisques.gouv.fr/api/v1/gaspar/risques?code_insee=85191&page_size=100)

## Annexe. Les 161 noms d’équipements à ajouter

Une entrée par code, séparées par « | ».

```text
A104 Gendarmerie|A105 Cour d’appel|A108 Conseil de prud’hommes|A109 Tribunal de commerce|A120 Direction régionale des finances publiques|A121 Direction départementale des finances publiques|A122 Réseau de proximité France Travail|A124 Maison de justice et du droit|A125 Antenne de justice|A126 Conseil départemental d’accès au droit|A128 France services|A130 Bureau d’aide juridictionnelle|A131 Tribunal judiciaire|A132 Tribunal de proximité|A133 Déchèterie|A134 Cour criminelle départementale|A135 Cour d’assises|A136 Juridiction administrative|A137 Tribunal correctionnel|A138 Tribunal de police|A139 Tribunal pour enfants|A140 Police|A203 Banque, caisse d’épargne|A205 Services funéraires|A207 Relais poste
B304 Magasin de chaussures|B306 Magasin de meubles|B307 Magasin d’articles de sports et de loisirs|B308 Magasin de revêtements murs et sols|B309 Droguerie, quincaillerie, bricolage|B310 Parfumerie, cosmétique|B311 Horlogerie, bijouterie|B312 Fleuriste, jardinerie, animalerie|B313 Magasin d’optique|B315 Matériel médical et orthopédique|B316 Station-service|B317 Tissus et mercerie|B318 Jeux et jouets|B319 Maroquinerie et articles de voyage|B320 Combustibles domestiques|B321 Électroménager, audio, vidéo, informatique|B322 Matériel de télécommunication|B323 Biens d’occasion
C304 Section d’enseignement général et technologique (SGT)|C305 Section d’enseignement professionnel (SEP)|C401 STS, classe préparatoire aux grandes écoles|C403 Formation commerce|C409 Autre formation post-bac non universitaire|C410 Formation aux professions sanitaires et sociales|C411 Formation aux métiers de la culture|C501 UFR|C502 Institut universitaire|C503 École d’ingénieurs|C504 Enseignement général supérieur privé|C505 Enseignement supérieur agricole|C509 Autre enseignement supérieur|C602 GRETA|C603 Formation continue agricole|C604 Formation aux métiers du sport|C610 Organisme de formation en apprentissage|C701 Résidence universitaire|C702 Restaurant universitaire
D101 Établissement de soins de courte durée|D102 Établissement de soins de suite et de réadaptation|D103 Établissement de soins de longue durée|D104 Établissement psychiatrique|D105 Centre de lutte contre le cancer|D106 Urgences|D107 Maternité|D108 Centre de santé|D109 Structure psychiatrique en ambulatoire|D110 Centre de médecine préventive|D111 Dialyse|D112 Hospitalisation à domicile|D113 Maison de santé pluridisciplinaire|D114 Service de prise en charge des addictions|D115 Services de santé maternelle et infantile
D245 Professionnels de l’appareillage|D246 Audioprothésiste|D247 Ergothérapeute|D248 Psychomotricien|D249 Diététicien|D250 Psychologue|D251 Allergologue|D252 Anesthésiste-réanimateur|D253 Chirurgie générale|D254 Chirurgie orthopédique, plastique et traumatologique|D255 Endocrinologue|D256 Gériatre|D257 Hématologue|D258 Médecine physique et de réadaptation|D259 Neurologue|D260 Oncologie, anatomie et cytologie pathologiques|D261 Rhumatologue|D262 Urologue, néphrologue|D266 Cardiologie|D267 Dermatologie, vénéréologie|D268 Gastro-entérologie, hépatologie|D269 Psychiatrie|D270 Ophtalmologie|D271 Oto-rhino-laryngologie|D272 Pédiatrie|D273 Pneumologie|D274 Radiodiagnostic et imagerie médicale|D275 Stomatologie|D276 Gynécologie médicale ou obstétrique|D304 Transfusion sanguine|D305 Établissement thermal|D307 Pharmacie
D401 Personnes âgées : hébergement|D402 Personnes âgées : soins à domicile|D403 Personnes âgées : services d’aide|D502 Accueil du jeune enfant|D503 Lieu d’accueil enfant-parent|D504 Relais petite enfance|D505 Accueil de loisirs sans hébergement|D506 Centre social|D507 Médiation familiale|D508 Espace de vie sociale|D509 Micro-crèche|D601 Enfants handicapés : hébergement|D602 Enfants handicapés : services à domicile ou ambulatoires|D603 Adultes handicapés : accueil, hébergement|D604 Adultes handicapés : services d’aide|D605 Travail protégé|D606 Adultes handicapés : soins à domicile|D607 Aide aux déficients visuels ou auditifs|D701 Protection de l’enfance : hébergement|D702 Protection de l’enfance : action éducative|D703 Hébergement et réinsertion sociale|D704 Centre provisoire d’hébergement|D705 Accueil de demandeurs d’asile|D710 Autres hébergements pour adultes et familles en difficulté|D711 Aide aux femmes en situation de vulnérabilité
F105 Domaine skiable|F110 Sports de glace|F122 Piste de sports mécaniques|F123 Mur et fronton|F124 Pas de tir|F125 Site d’activités aériennes|F126 Site de modélisme|F127 Structure artificielle d’escalade|F128 Équipements de cyclisme|F129 Salles spécialisées|F130 Skatepark et vélo freestyle|F201 Baignade aménagée|F202 Port de plaisance, mouillage|F203 Boucle de randonnée, course d’orientation|F204 Équipements de sports de nature|F303 Cinéma|F305 Conservatoire|F307 Bibliothèque|F312 Exposition et médiation culturelle|F313 Espace remarquable et patrimoine|F314 Archives|F315 Arts du spectacle
G101 Agence de voyage|G102 Hôtel|G103 Camping|G104 Information touristique|G105 Autres hébergements collectifs touristiques
```
