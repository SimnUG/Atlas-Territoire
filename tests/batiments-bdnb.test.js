'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const bdnb=require('../batiments-bdnb');

test('BDNB : normalisation sans inventer les attributs manquants',()=>{
 const r=bdnb.transform({batiment_groupe_id:'bdnb-bg-TEST',code_commune_insee:'85081',
  latitude:46.73,longitude:-1.35,s_geom_groupe:105,
  dpe_representatif_classe_bilan:'D',nb_log:5});
 assert.equal(r.dpe,'D');assert.equal(r.surface,105);
 assert.equal(r.logements,5);assert.equal(r.latitude,46.73);
 assert.equal(r.annee_construction,null);
 assert.equal(r.parc_social,null);
 const empty=bdnb.transform({batiment_groupe_id:'bdnb-bg-VIDE'});
 assert.equal(empty.dpe,null);assert.equal(empty.surface,null);
 assert.equal(bdnb.transform({}),null);
});
test('BDNB : recherche nationale autorisée pour un code INSEE hors 44/85',async()=>{
 const original=global.fetch;
 const urls=[];
 global.fetch=async url=>{
  urls.push(String(url));
  return {ok:true,json:async()=>[
   {batiment_groupe_id:'bdnb-bg-PARIS',code_commune_insee:'75056',latitude:48.85,longitude:2.35},
   {batiment_groupe_id:'bdnb-bg-OTHER',code_commune_insee:'85081',latitude:46.7,longitude:-1.3}
  ]};
 };
 try{
  const result=await bdnb.commune('75056');
  assert.equal(result.statut,'disponible');
  assert.equal(result.batiments.length,1);
  assert.equal(result.batiments[0].id,'bdnb-bg-PARIS');
  assert.equal(result.exhaustif,true);
  assert.match(urls[0],/code_commune_insee=eq.75056/);
 }finally{global.fetch=original}
});
test('BDNB : un code INSEE non valide est rejeté',async()=>{
 await assert.rejects(bdnb.commune('4400'),/Code INSEE invalide/);
});
