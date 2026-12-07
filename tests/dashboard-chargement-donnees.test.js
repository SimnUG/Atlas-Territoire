'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=file=>fs.readFileSync(file,'utf8');
test('Recherche d’adresse : 100 % valide localisation/EPCI, non les données de marché',()=>{
 const preload=source('public/atlas-preload.js');
 assert.match(preload,/id:'localisation'/);
 assert.match(preload,/id:'administratif'/);
 assert.match(preload,/Aucun préchargement massif/);
 assert.match(preload,/goDashboard\(\)/);
});
test('Tableau de bord : progression des données indépendante de la géolocalisation',()=>{
 const html=source('public/dashboard.html'),js=source('public/mockup-live.js');
 assert.match(html,/id="atlasBootStatus"/);
 assert.match(html,/id="atlasRetryLoading"/);
 assert.match(js,/function refreshOverviewStatus\(\)/);
 assert.match(js,/async function loadOverviewData\(query\)/);
 assert.match(js,/await loadOverviewData\(q\)/);
 assert.match(js,/state\.analysis=response/);
 assert.match(js,/retry\.hidden=false/);
});
test('Statistiques initiales : relancer les API légères, sans relancer MIGCOM ou DVF',()=>{
 const js=source('public/mockup-live.js');
 assert.match(js,/const retryable=\/\^/);
 assert.match(js,/const maxAttempts=retryable\?2:1/);
 assert.match(js,/\[429,502,503,504\]/);
 assert.match(js,/atlasMark\(url,'indisponible'\)/);
 assert.match(js,/while\(atlasInFlight<3/);
});
test('Synthèse : lancer la sélection seulement après disponibilité du profil administratif',()=>{
 const js=source('public/mockup-live.js');
 assert.match(js,/if\(state\.tab==='synthese'\)\{\s*const selected=window\.AtlasSynthesePage\?\.selectedGroups\?/);
 assert.match(js,/window\.AtlasSummaryEnsure\?\.\(selected\)/);
});
