'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
test('Chaque sous-partie validée possède un accès aux données correspondantes',()=>{
 const win={};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/synthese-donnees.js'),'utf8'),{window:win,Map,Set});
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/synthese-contenu.js'),'utf8'),{window:win,Map,Set});
 const catalogue=win.AtlasSynthesePage.catalogue;
 const mapping=win.AtlasSyntheseContenu.mapping;
 const special=new Set(['programmation','commercialisation']);
 for(const group of catalogue){
  if(group.id==='equipements'){
   assert.equal(group.items.length,2,'Cartographie temporairement retirée : deux sous-parties Équipements exportables');
  }
  for(const [sub]of group.items){
   assert.ok(special.has(group.id)||Array.isArray(mapping[group.id]?.[sub]),
    'Aucune source associée à '+group.id+'.'+sub);
  }
 }
 assert.ok(mapping.population.evolution.includes('.atlas-pop-overview'));
 assert.ok(mapping.population.ages.includes('[data-population-section="ages"]'));
});
