'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const moduleCarto=require('../cadastre-parcelle-ign');
const example={type:'Polygon',coordinates:[[[-1.556,47.216],[-1.555,47.216],
 [-1.555,47.217],[-1.556,47.217],[-1.556,47.216]]]};
test('Parcelle IGN : calcul graphique positif, mais jamais interprété comme bornage',()=>{
 const area=moduleCarto.surface(example);
 assert.ok(area>5000&&area<12000,'Surface graphique raisonnable pour un rectangle');
 assert.equal(moduleCarto.surface(null),null);
 assert.ok(moduleCarto.valid('44109',-1.55,47.21));
 assert.equal(moduleCarto.valid('75056',2.35,48.85),false);
});
test('Parcelle IGN : référence, section et contenance uniquement quand officielles',()=>{
 const payload={type:'FeatureCollection',features:[{type:'Feature',
  geometry:example,properties:{code_insee:'44109',section:'AX',numero:'0035',contenance:9120,id:'44109000AX0035'}}]};
 const p=moduleCarto.extractParcel(payload,'44109');
 assert.equal(p.section,'AX');assert.equal(p.numero,'0035');assert.equal(p.contenance_officielle_m2,9120);
 assert.equal(p.id,'44109000AX0035');
 assert.equal(moduleCarto.extractParcel({features:[]},'44109'),null);
});
test('GPU : extraction dédoublonnée de zones officielles',()=>{
 const result=moduleCarto.extractZones({features:[
  {properties:{libelle:'UA',typezone:'U'}},
  {properties:{libelle:'UA',typezone:'U'}},
  {properties:{libelle:'N',typezone:'N'}}
 ]});
 assert.equal(result.length,2);
 assert.equal(result[0].libelle,'UA');
});
test('Étude graphique : sélection et suppression de parcelles sans valeur fictive',()=>{
 const page=fs.readFileSync('public/etude-graphique.html','utf8');
 const server=fs.readFileSync('server.js','utf8');
 assert.match(page,/id="selectParcels"/);
 assert.match(page,/id="selectedParcels"/);
 assert.match(page,/\/api\/parcelle-cadastre/);
 assert.match(server,/\/api\/parcelle-cadastre/);
});
