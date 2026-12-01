'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const scope=require('../scope-44-85');
const commune=require('../communes-geo');
test('Périmètre strict 44/85 : Nantes, Saint-Nazaire, Dompierre-sur-Yon, La Roche-sur-Yon',()=>{
 for(const code of ['44109','44184','85081','85191']){
  assert.equal(scope.supported(code),true);
  assert.equal(scope.verify(code),code);
 }
 for(const code of ['75056','33063','2A004','4410','8519','440000']){
  assert.equal(scope.supported(code),false);
  assert.throws(()=>scope.verify(code),/44.*85/);
 }
});
test('Recherche API Géo limitée directement aux deux départements et sans commune homonyme extérieure',async()=>{
 const real=global.fetch;const requested=[];
 global.fetch=async input=>{
  const u=new URL(String(input));requested.push(u.searchParams.get('codeDepartement'));
  const d=u.searchParams.get('codeDepartement');
  return {ok:true,json:async()=>d==='44'?
   [{nom:'Saint-Aubin',code:'44101',codesPostaux:['44100'],centre:{coordinates:[-1.6,47.3]}}]:
   [{nom:'Saint-Aubin',code:'85190',codesPostaux:['85000'],centre:{coordinates:[-1.5,46.6]}},
    {nom:'Saint-Aubin',code:'33001',codesPostaux:['33000']}]};
 };
 try{
  const result=await commune.search('Saint-Aubin',8);
  assert.deepEqual(requested.sort(),['44','85']);
  assert.deepEqual(result.map(x=>x.code_insee).sort(),['44101','85190']);
 }finally{global.fetch=real}
});
