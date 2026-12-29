'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const {risks,analyze}=require('../territory-extra');
async function avec(reponse,action){
 const vrai=global.fetch;
 global.fetch=async()=>reponse instanceof Error?Promise.reject(reponse):{ok:true,json:async()=>reponse};
 try{return await action()}finally{global.fetch=vrai}
}
const lignes=[{num_risque:'11',libelle_risque_long:'Inondation'},{num_risque:'112',libelle_risque_long:'Par une crue à débordement lent'},
 {num_risque:'13',libelle_risque_long:'Séisme'}];
test('Géorisques : les risques sont lus dans risques_detail, avec leur numéro',()=>
 avec({data:[{code_insee:'85191',risques_detail:lignes}]},async()=>{
  const r=await risks({code_insee:'85191'});
  assert.equal(r.statut,'recenses');
  assert.deepEqual(r.risques,lignes.map(l=>l.libelle_risque_long));
  assert.deepEqual(r.details[1],{code:'112',libelle:'Par une crue à débordement lent'});
 }));
test('Géorisques : aucun risque recensé n’est pas une panne',()=>
 avec({data:[{code_insee:'44001',risques_detail:[]}]},async()=>{
  const r=await risks({code_insee:'44001'});
  assert.equal(r.statut,'aucun');assert.deepEqual(r.risques,[]);
 }));
test('Géorisques en panne : réponse partielle, qui n’est jamais conservée',()=>
 avec(Error('panne'),async()=>{
  const r=await analyze({code_insee:'44002',longitude:NaN,latitude:NaN});
  assert.equal(r.risques,null);assert.equal(r.partiel,true);
 }));
test('Affichage : les précisions sont rangées sous leur famille, rien n’est perdu',()=>{
 const window={};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/contexte-marche.js'),'utf8'),{window});
 const g=JSON.parse(JSON.stringify(window.AtlasContexteMarche.grouper([
  ...lignes.map(l=>({code:l.num_risque,libelle:l.libelle_risque_long})),{code:'215',libelle:'Seule'},{code:null,libelle:'Sans numéro'}])));
 assert.deepEqual(g.map(f=>[f.libelle,f.precisions]),
  [['Inondation',['Par une crue à débordement lent']],['Séisme',[]],['Sans numéro',[]],['Seule',[]]]);
});
