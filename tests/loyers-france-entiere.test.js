'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const epci=require('../loyers-epci');
const yieldService=require('../loyers-rendement');
const rental=require('../rental-data');
const administrative=require('../administrative-profile');

test('Rendements : codes de communes françaises acceptés (35, 75, Corse, outre-mer)',async()=>{
 const originalFetch=global.fetch;
 const originalRent=rental.rent;
 const requests=[];
 global.fetch=async input=>{
  const u=new URL(String(input));
  requests.push(u);
  assert.equal(u.searchParams.get('code_insee'),global.__testCommune);
  return {ok:true,json:async()=>({count:5,next:null,results:
   Array.from({length:5},(_,i)=>({
    codcomm:global.__testCommune,idmutation:'vente-'+i,anneemut:'2025',
    codtypbien:'111',vefa:false,valeurfonc:200000,sbati:100
   }))
  })};
 };
 rental.rent=async({code,historique})=>{
  assert.equal(code,global.__testCommune);
  assert.equal(historique,true);
  return {types:[{id:'maisons',serie:[{annee:2025,loyer:10}]}]};
 };
 try{
  for(const code of ['35238','75056','2A004','97411']){
   global.__testCommune=code;
   const data=await yieldService.rendement(code);
   assert.equal(data.statut,'disponible',code);
   assert.equal(data.code_insee,code);
   assert.equal(data.annees[2025].maisons.ventes,5);
   assert.equal(data.annees[2025].maisons.rendement,6);
  }
  assert.equal(requests.length,4);
 }finally{
  delete global.__testCommune;
  global.fetch=originalFetch;
  rental.rent=originalRent;
 }
});
test('Rendements : Alsace-Moselle et Mayotte identifiés comme hors couverture DVF',async()=>{
 for(const code of ['67001','68066','57463','97601']){
  const data=await yieldService.rendement(code);
  assert.equal(data.statut,'indisponible',code);
  assert.match(data.raison,/DVF/);
  assert.equal(Object.keys(data.annees).length,0);
 }
});
test('Loyers par EPCI : commune de Rennes hors 44/85 prise en charge',async()=>{
 const originalProfile=administrative.profile;
 const originalMany=rental.many;
 const originalFetch=global.fetch;
 administrative.profile=async code=>({
  commune:{code,nom:'Rennes'},epci:{code:'243500139',nom:'Rennes Métropole'}
 });
 global.fetch=async input=>{
  const u=new URL(String(input));
  assert.ok(u.pathname.includes('/epcis/243500139/communes'));
  return {ok:true,json:async()=>[
   {code:'35238',nom:'Rennes',population:225000},
   {code:'35047',nom:'Bruz',population:19000}
  ]};
 };
 rental.many=async(codes,y,kind)=>{
  assert.deepEqual(codes,['35238','35047']);
  assert.equal(y,2025);
  return {35238:{loyer:12,observations:100},35047:{loyer:10,observations:60}};
 };
 try{
  const result=await epci.compare('35238',false);
  assert.equal(result.statut,'disponible');
  assert.equal(result.communes.length,2);
  assert.equal(result.references[2025].maisons.mediane,11);
  assert.equal(result.epci.nom,'Rennes Métropole');
 }finally{
  administrative.profile=originalProfile;
  rental.many=originalMany;
  global.fetch=originalFetch;
 }
});
