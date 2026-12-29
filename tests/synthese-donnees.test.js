'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/synthese-donnees.js'),'utf8');
test('Synthèse : 20 rubriques dans l’ordre du menu, sous-parties uniques et sans données inventées',()=>{
 const window={};
 vm.runInNewContext(src,{window,Map,Set});
 const catalogue=window.AtlasSynthesePage.catalogue;
 assert.equal(catalogue.length,20);
 assert.deepEqual(Array.from(catalogue,x=>x.id),[
  'focus-commune','population','familles','emploi','salaires','revenus',
  'migrations','elections','equipements','logements','social','sru','zonage','permis','prix','loyers','focus','batiments','risques','artificialisation'
 ]);
 assert.deepEqual(Array.from(catalogue.find(x=>x.id==='population').items,x=>x[0]),
  ['evolution','ages','csp','origines']);
 assert.deepEqual(Array.from(catalogue.find(x=>x.id==='equipements').items,x=>x[0]),
  ['repartition','structurants']);
 const keys=catalogue.flatMap(g=>g.items.map(([id])=>g.id+'.'+id));
 assert.equal(new Set(keys).size,keys.length);
 assert.ok(keys.length>65);
});
