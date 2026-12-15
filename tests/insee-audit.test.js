'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const cache=require('../api-response-cache');
const {families}=require('../familles-insee');
const {employment}=require('../emploi-insee');
const {salaries}=require('../salaires-insee');
const {population}=require('../population-insee');
const {regionalReader,parseCsvBuffer}=require('../revenus-insee');
const {qualify}=require('../insee-etat');
const area={commune:'44109',epci:'244400404'};
const fail=()=>new Response(null,{status:503});
const obs=(GEO,d,value=0)=>({dimensions:{GEO,TIME_PERIOD:'2023',...d},measures:{OBS_VALUE_NIVEAU:{value}}});
function familyResponse(url){
 const u=new URL(url),geo=u.searchParams.get('GEO');
 const dimensions=u.pathname.endsWith('MENAGES_COMP')?
  [{RP_MEASURE:'DWELLINGS',OCS:'DW_MAIN',PCS:'_T',TPH:'2'}]:
  [{RP_MEASURE:'NBFAM',TFN:'21',NCH:'_T'},{RP_MEASURE:'NBFAM',TFN:'_T',NCH:'CH0_Y_LT25'}];
 return Response.json({observations:dimensions.map(d=>obs(geo,d))});
}
const familyKey='/api/familles-insee?code_epci=244400404&code_insee=44109';
const put=(key,data)=>cache.put(key,200,JSON.stringify(data),'application/json');
test('Familles : 6 échecs ou réponses vides, reprise partielle puis relance de la seule source manquante',async t=>{
 assert.equal(put(familyKey,{}),false);
 assert.equal(put(familyKey,{sections:{menages:{commune:{rows:[{value:null}]}}}}),false);
 let step='error',calls=0;
 t.mock.method(globalThis,'fetch',async url=>{
  calls++;
  if(step==='error')return fail();
  if(step==='empty')return Response.json({observations:[]});
  if(step==='partial'&&url.includes('COM-44109')&&url.includes('MENAGES_COMP'))return fail();
  return familyResponse(url);
 });
 for(step of ['error','empty']){
  calls=0;
  const bad=await families(area);
  assert.equal(calls,6);
  assert.equal(bad.errors.length,6);
  assert.equal(bad.statut,'indisponible');
  assert.equal(put(familyKey,bad),false);
  assert.equal(cache.get(familyKey),null);
 }
 step='partial';calls=0;
 const partial=await families(area);
 assert.equal(calls,6);
 assert.equal(partial.partiel,true);
 assert.equal(partial.sections.menages.commune,null);
 assert.equal(partial.sections.menages.epci.rows[0].value,0);
 assert.equal(put(familyKey,partial),false);
 step='good';calls=0;
 const ready=await families(area);
 assert.equal(calls,1);
 assert.equal(ready.partiel,false);
 assert.equal(ready.statut,'disponible');
 assert.equal(put(familyKey,ready),true);
 assert.equal(put(familyKey,partial),false);
 assert.equal(JSON.parse(cache.get(familyKey).raw).partiel,false);
});
test('Emploi, salaires et population vides restent indisponibles',async t=>{
 t.mock.method(globalThis,'fetch',async()=>fail());
 for(const load of [employment,salaries,population]){
  const result=await load(area);
  assert.equal(result.statut,'indisponible');
  assert.ok(result.errors.length>0);
 }
 assert.equal(qualify({profiles:{},median:{annual:null},composition:{impots:null}}).statut,'indisponible');
 assert.equal(qualify({composition:{impots:0}}).statut,'disponible');
});
test('Population : une requête par source France et EPCI, même pour deux communes simultanées',async t=>{
 const counts=new Map();
 t.mock.method(require('../population-historique-epci'),'get',async()=>Array.from({length:9},(_,i)=>({year:2000+i,value:500})));
 t.mock.method(globalThis,'fetch',async url=>{
  const u=new URL(url),geo=u.searchParams.get('GEO');
  counts.set(geo,1+(counts.get(geo)||0));
  return Response.json({observations:[obs(geo,{AGE:'_T',SEX:'_T',RP_MEASURE:'POP'},geo==='COM-44109'?200:500)]});
 });
 const [one,two]=await Promise.all([population(area),population({...area,commune:'44143'})]);
 assert.equal(one.series.commune[0].value,200);
 assert.equal(two.series.commune[0].value,500);
 assert.equal(counts.get('FRANCE-FM'),4);
 assert.equal(counts.get('EPCI-'+area.epci),4);
 assert.equal(counts.get('COM-44109'),5);
 assert.equal(counts.get('COM-44143'),5);
});
test('FiLoSoFi : une seule décompression pour le 44 et le 85, même résultat que le fichier national',()=>{
 const bytes=Buffer.from('CODGEO;Q221;TME2Q221\r\n44109;22000;s\r\n35001;21500;25000\r\n85081;25123;25270');
 let reads=0;
 const read=regionalReader({read:()=>{reads++;return bytes}});
 for(const code of ['44109','85081','85082','44109'])assert.deepEqual(read(code),parseCsvBuffer(bytes,code));
 assert.equal(reads,1);
 assert.deepEqual(read('35001'),parseCsvBuffer(bytes,'35001'));
 assert.equal(reads,2);
});
function browser(){
 const entries=new Map(),storage=new Map(),calls=[];
 const objectStore=map=>({
  get:key=>({result:map.get(key)}),put:item=>{map.set(item.key||item.id,item);return {}},
  index:()=>({get:url=>({result:[...map.values()].find(x=>x.url===url)})})
 });
 const indexedDB={open(){
  const req={result:{transaction(store){
   const tx={objectStore:()=>objectStore(store==='recherches'?entries:storage)};
   queueMicrotask(()=>tx.oncomplete());
   return tx;
  }}};
  queueMicrotask(()=>req.onsuccess());
  return req;
 }};
 const window={location:{href:'https://atlas.test/dashboard.html',origin:'https://atlas.test'},
  fetch:async url=>{calls.push(url);return Response.json({statut:'indisponible'})},dispatchEvent(){}};
 vm.runInNewContext(fs.readFileSync('public/atlas-history.js','utf8'),
  {window,indexedDB,Response,URL,URLSearchParams,TextDecoder,CustomEvent:class{}});
 return {history:window.AtlasHistorique,window,calls,storage};
}
test('Historique : ignorer les anciennes études sans chiffres, les mauvaises communes et les extraits DVF tronqués',async()=>{
 const {window,history,calls,storage}=browser();
 const entry=await history.remember({code_insee:'44109',ban_id:'44109_fixture'});
 const ask=async(url,data,hit)=>{
  const normalized=history.normalizeUrl(url),key=entry.id+'|'+normalized;
  storage.set(key,{entryId:entry.id,url:normalized,key,data,saved:Date.now()});
  const response=await window.fetch(url);
  assert.equal(response.headers.get('X-Atlas-Historique'),hit?'HIT':null);
  await history.flush();
 };
 const old={sections:{menages:{commune:{rows:[{value:null}]}}},errors:[]};
 await ask(familyKey,old,false);
 old.sections.menages.commune.rows[0].value=0;
 await ask(familyKey,{...old,errors:['EPCI 503']},false);
 await ask(familyKey,old,true);
 const dvf='/api/prix-dvf?code_insee=44109';
 const partial={code_insee:'44109',ventes_geolocalisees_partielles:true};
 await ask(dvf,partial,false);
 await ask(dvf,{...partial,note_dvf:{appartements:{}}},true);
 await ask('/api/prix-dvf-epci?code_insee=44109',{code_insee:'44143'},false);
 const detail=dvf+'&detail=ventes&annee=2025';
 assert.equal(history.normalizeUrl(detail),null);
 assert.equal(history.shareable(detail),false);
 assert.equal(calls.length,4);
});
