#!/usr/bin/env node
'use strict';
/* Vérifie tous les modules JS dans un SEUL processus Node.
 * Évite des dizaines de démarrages de Node sur un serveur 0,15 vCPU.
 */
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const files=[
  "focus-commune-planches.js",
  "public/focus-planches.js",
  "public/focus-commune.js",
  "focus-commune-pdf.js",
  "foncier-index.js",
  "foncier-service.js",
  "recherche-parcelles-annonce.js",
  "recherche-parcelles-dpe.js",
  "recherche-parcelles-moteur.js",
  "recherche-parcelles-online.js",
  "public/recherche-parcelles-pilote.js",
  "public/recherche-parcelles-google.js",
  "site-auth.js",
  "scope-44-85.js",
  "population-insee.js",
  "population-historique-epci.js",
  "familles-insee.js",
  "emploi-insee.js",
  "salaires-insee.js",
  "revenus-insee.js",
  "migrations-insee.js",
  "migrations-melodi.js",
  "elections-persona-insee.js",
  "elections-2026-live.js",
  "elections-bureaux-2026.js",
  "communes-geo.js",
  "communes-contour.js",
  "public/cadastre-zone.js",
  "elections-officielles-44-85.js",
  "migrations-detail-insee.js",
  "server.js",
  "api-response-cache.js",
  "public/atlas-history.js",
  "public/atlas-preload.js",
  "public/synthese-donnees.js",
  "public/synthese-contenu.js",
  "synthese-word.js",
  "synthese-pdf.js",
  "official-data.js",
  "market-data.js",
  "data-catalog.js",
  "rental-data.js",
  "dvf-communes-officielles.js",
  "prix-dvf.js",
  "prix-dvf-archives.js",
  "prix-dvf-2026.js",
  "prix-dvf-batiment.js",
  "batiments-bdnb.js",
  "batiments-fiche.js",
  "bdnb-store.js",
  "scripts/import-bdnb-departement.js",
  "public/batiments-reference.js",
  "public/prix-reference.js",
  "loyers-epci.js",
  "loyers-rendement.js",
  "public/loyers-reference.js",
  "housing-data.js",
  "logements-insee-complet.js",
  "sru-inventaire.js",
  "public/sru-reference.js",
  "zonage-abc-2026.js",
  "public/zonage-reference.js",
  "permis-sitadel.js",
  "public/permis-reference.js",
  "social-rpls.js",
  "social-rpls-geo.js",
  "public/social-reference.js",
  "demographics.js",
  "public/market-dashboard.js",
  "public/market-live.js",
  "public/mockup-live.js",
  "public/population-reference.js",
  "public/familles-reference.js",
  "public/emploi-reference.js",
  "public/salaires-reference.js",
  "public/revenus-reference.js",
  "public/migrations-reference.js",
  "public/elections-reference.js",
  "public/elections-map-points.js",
  "public/logements-reference.js",
  "public/atlas-real-panels.js",
  "public/mockup-layout-data.js",
  "official-extras.js",
  "territory-extra.js"
];
let failures=0;
for(const entry of files){
 const file=path.resolve(__dirname,'..',entry);
 try{
  const source=fs.readFileSync(file,'utf8').replace(/^#![^\n]*\n/,'');
  vm.compileFunction(source,['require','module','exports','__filename','__dirname'],{filename:entry});
 }catch(e){failures++;console.error('ERREUR SYNTAXE',entry,e.message)}
}
if(failures){console.error(failures+' erreur(s) de syntaxe');process.exitCode=1}
else console.log(files.length+' fichiers JavaScript vérifiés dans un seul processus');
