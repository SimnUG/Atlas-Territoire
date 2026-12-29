'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../public/atlas-history.js'),'utf8');
function app(){
 const window={
  location:{href:'https://atlas.test/dashboard.html',origin:'https://atlas.test'},
  fetch:async()=>({ok:true}),
  navigator:{storage:{}},
  dispatchEvent:()=>{}
 };
 vm.runInNewContext(code,{window,URL,URLSearchParams,Response,CustomEvent:class{}});
 return window.AtlasHistorique;
}
test('L’historique identifie les adresses de manière stable et sépare les maisons',()=>{
 const history=app();
 assert.equal(history.keyOf('44109','44109_0001_00001','1 rue X'),
              history.keyOf('44109','44109_0001_00001','1 RUE X'));
 assert.notEqual(history.keyOf('44109','44109_0001_00001','1 rue X'),
                 history.keyOf('44109','44109_0001_00002','2 rue X'));
 assert.equal(history.keyOf('INVALID','','rue X'),null);
});
test('N’enregistre pas les routes non officielles, ni les clés Google Maps',()=>{
 const history=app();
 assert.equal(history.normalizeUrl('https://outside.test/api/indicateurs?code_insee=44109'),null);
 assert.equal(history.normalizeUrl('/api/google-maps-config'),null);
 assert.equal(history.normalizeUrl('/api/recherche?adresse=Nantes'),null);
 assert.equal(history.normalizeUrl('/dashboard.html'),null);
});
test('Les paramètres INSEE/commune sont canonisés sans confondre les requêtes',()=>{
 const history=app();
 const a=history.normalizeUrl('/api/population-insee?code_epci=244400404&code_insee=44109');
 const b=history.normalizeUrl('/api/population-insee?code_insee=44109&code_epci=244400404');
 assert.equal(a,b);
 assert.notEqual(a,history.normalizeUrl('/api/population-insee?code_insee=44109'));
});
test('Partager uniquement les réponses communales, jamais les parcelles ou adresses',()=>{
 const history=app();
 assert.equal(history.shareable('/api/population-insee?code_insee=44109'),true);
 assert.equal(history.shareable('/api/batiments-bdnb?code_insee=85081'),true);
 assert.equal(history.shareable('/api/prix-dvf?code_insee=44109'),true);
 assert.equal(history.shareable('/api/indicateurs?code_insee=44109&adresse=1+rue+X'),false);
 assert.equal(history.shareable('/api/contexte-foncier?code_insee=44109&lat=47.2&lon=-1.5'),false);
 assert.equal(history.shareable('/api/population-insee?code_insee=invalid'),false);
 assert.equal(history.shareable('/api/batiments-fiche?code_insee=44109&id=bdnb-bg-001'),false);
});
test('Les réponses enregistrées avant les corrections du 22 décembre 2026 sont relues, les autres conservées',()=>{
 const {usableResponse:ok}=app();
 const social='/api/parc-social-rpls?code_insee=44109',logements='/api/logements-detail?code_insee=44109',
  migrations='/api/migrations-detail-insee?code_insee=44109',permis='/api/permis-sitadel?code_insee=44109';
 assert.equal(ok(social,{statut:'disponible',occupation:{occupied:1,vacants:1}}),false);
 assert.equal(ok(social,{statut:'disponible',occupation:{occupied:null,vacants:null,association:null}}),true);
 assert.equal(ok(social,{statut:'absent'}),true);
 assert.equal(ok(logements,{commune:{pieces:[{piece:'4 pièces',valeur:1}]}}),false);
 assert.equal(ok(logements,{commune:{pieces:[{piece:'4 pièces',valeur:1},{piece:'5 pièces ou plus',valeur:2}]}}),true);
 assert.equal(ok(migrations,{statut:'disponible',profilsParOrigine:{}}),false);
 assert.equal(ok(migrations,{statut:'disponible',profilsParOrigine:{},noms:{}}),true);
 assert.equal(ok(permis,{statut:'disponible',edition:'2026-11',dossiers:[{adresse:'LOUA\u00c3\u0082\u00c2\u008bTRIE'}]}),false);
 assert.equal(ok(permis,{statut:'disponible',edition:'2026-11',dossiers:[{adresse:'LOUËTRIE',demandeur:null}]}),true);
});
test('Permis sans édition et risques vides : relus après les corrections du 29 décembre 2026',()=>{
 const {usableResponse:ok}=app(),permis='/api/permis-sitadel?code_insee=44109',risques='/api/contexte-foncier?code_insee=44109&lat=47&lon=-1';
 assert.equal(ok(permis,{statut:'disponible',dossiers:[]}),false);
 assert.equal(ok(permis,{statut:'disponible',edition:null,dossiers:[]}),true);
 assert.equal(ok(risques,{urbanisme:null,risques:null}),false);
 assert.equal(ok(risques,{urbanisme:null,risques:{statut:'aucun',risques:[]}}),true);
});
test('Une étude arrêtée sur un onglet retiré s’ouvre sur Focus commune',()=>{
 const {openable}=app();
 assert.equal(openable({id:'x',lastTab:'programmation'}).lastTab,'focus-commune');
 assert.equal(openable({id:'x',lastTab:'commercialisation'}).lastTab,'focus-commune');
 assert.equal(openable({id:'x',lastTab:'prix'}).lastTab,'prix');
 assert.equal(openable(null),null);
});
