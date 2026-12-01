'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(path.join(__dirname,'../administrative-profile.js'),'utf8');
test('Profil INSEE 44/85 : priorité aux jointures officielles, population EPCI conservée',async()=>{
 const requests=[];
 const mockFetch=async url=>{
  const u=new URL(String(url));requests.push(u.pathname);
  const responses={
   '/communes/44109':{
    code:'44109',nom:'Nantes',population:325070,codeEpci:'244400404',
    codeDepartement:'44',codeRegion:'52',
    epci:{code:'244400404',nom:'Nantes Métropole'},
    departement:{code:'44',nom:'Loire-Atlantique',codeRegion:'52'},
    region:{code:'52',nom:'Pays de la Loire'}
   },
   '/epcis/244400404':{code:'244400404',nom:'Nantes Métropole',population:677879}
  };
  return {ok:!!responses[u.pathname],json:async()=>responses[u.pathname]};
 };
 const mod={exports:{}};
 vm.runInNewContext(source,{module:mod,fetch:mockFetch,URL,AbortSignal,Date,Map,Promise,Error,Number,Object,String,RegExp});
 const p=await mod.exports.profile('44109');
 assert.equal(p.commune.code,'44109');
 assert.equal(p.epci.code,'244400404');
 assert.equal(p.epci.nom,'Nantes Métropole');
 assert.equal(p.epci.population,677879);
 assert.equal(p.departement.nom,'Loire-Atlantique');
 assert.equal(p.region.nom,'Pays de la Loire');
 assert.equal(requests.length,2,'Une requête commune enrichie + une requête population EPCI');
 assert.equal(p.comparaisons.length,2);
});
