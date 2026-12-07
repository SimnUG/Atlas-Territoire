'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const geo=require('../communes-geo');
test('API Géo : identifier une commune en Loire-Atlantique ou Vendée',()=>{
 assert.deepEqual(geo.toLocation({code:'85081',nom:'Dompierre-sur-Yon',
  centre:{coordinates:[-1.37,46.74]},codesPostaux:['85170']}),
 {adresse:'Dompierre-sur-Yon',commune:'Dompierre-sur-Yon',code_insee:'85081',
  code_postal:'85170',ban_id:null,type:'municipality',score:1,longitude:-1.37,latitude:46.74});
 assert.equal(geo.toLocation({code:'123',nom:'Erreur'}),null);
});
test('API Géo : recherche nom de ville et code INSEE, les résultats exacts en priorité',async()=>{
 const original=global.fetch;
 const urls=[];
 global.fetch=async url=>{
  const u=new URL(String(url));urls.push(u);
  return {ok:true,json:async()=>[
   {code:'85080',nom:'La commune annexe',codesPostaux:['85000']},
   {code:'85081',nom:'Dompierre-sur-Yon',codesPostaux:['85170']}
  ]};
 };
 try{
  const c=await geo.search('Dompierre-sur-Yon',5);
  assert.equal(c[0].code_insee,'85081');
  const q=await geo.search('85081',5);
  assert.equal(q.length,1);
  assert.equal(q[0].code_insee,'85081');
  assert.ok(urls[0].searchParams.get('nom')==='Dompierre-sur-Yon');
  assert.ok(urls.some(u=>u.pathname.endsWith('/communes/85081')),'La recherche directe par code INSEE doit être appelée');
  assert.ok(urls.some(u=>u.searchParams.get('codeDepartement')==='44'));
  assert.ok(urls.some(u=>u.searchParams.get('codeDepartement')==='85'));
 }finally{global.fetch=original}
});
