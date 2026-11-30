'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const housing=require('../logements-insee-complet');
const administrative=require('../administrative-profile');

test('Logements : recherche par ville seule, résolution automatique du code EPCI',async()=>{
 const original=administrative.profile;
 administrative.profile=async code=>{
  assert.equal(code,'85081');
  return {
   commune:{code:'85081',nom:'Dompierre-sur-Yon',code_epci:'248500589'},
   epci:{code:'248500589',nom:'La Roche-sur-Yon Agglomération'}
  };
 };
 try{
  const args=await housing.resolveCommuneAndEpci({commune:'85081'});
  assert.equal(args.commune,'85081');
  assert.equal(args.epci,'248500589');
  assert.equal(args.nomCommune,'Dompierre-sur-Yon');
  assert.equal(args.nomEpci,'La Roche-sur-Yon Agglomération');
 }finally{administrative.profile=original}
});
test('Logements : code EPCI fourni par le navigateur conservé',async()=>{
 const original=administrative.profile;
 administrative.profile=async()=>{throw Error('Réseau inaccessible')};
 try{
  const args=await housing.resolveCommuneAndEpci({
   commune:'44109',epci:'244400404',nomCommune:'Nantes',nomEpci:'Nantes Métropole'
  });
  assert.equal(args.epci,'244400404');
  assert.equal(args.nomCommune,'Nantes');
 }finally{administrative.profile=original}
});
test('Logements : erreur explicite si commune introuvable et EPCI inconnu',async()=>{
 const original=administrative.profile;
 administrative.profile=async()=>({commune:null,epci:null});
 try{
  await assert.rejects(housing.resolveCommuneAndEpci({commune:'85081'}),/EPCI non identifié/);
  await assert.rejects(housing.resolveCommuneAndEpci({commune:'Nantes'}),/Codes INSEE/);
 }finally{administrative.profile=original}
});
