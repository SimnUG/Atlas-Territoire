'use strict';
// Lecture des seuls fichiers de publication. Un repli réseau serait un
// faux positif, donc le test le signale et ne contacte aucune API.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {performance}=require('node:perf_hooks');
const focus=require('../focus-commune').reperes();
const rental=require('../rental-data');
const epci=require('../loyers-epci');
const dvf=require('../prix-dvf');
const rentYield=require('../loyers-rendement');
const bureaux=require('../elections-bureaux-2026');
const mig=require('../migrations-detail-insee');
const json=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const plans={
 loyers:async code=>[await rental.rent({code,historique:true}),await epci.compare(code,true)],
 dvf:async code=>[await dvf.commune(code,new URLSearchParams({vue:'statistiques'})),await dvf.epci(code),await rentYield.rendement(code)],
 bureaux:async code=>[await bureaux.prepared(code)],
 migrations:async code=>[await mig.prepared(code)]
};
async function run(keys){
 if(!keys.length)keys=Object.keys(plans);
 const unexpected=[];
 global.fetch=async()=>{unexpected.push('appel');throw Error('Source externe requise')};
 if(keys.includes('dvf')){
  const {byCode,groups}=json('data/cache-dvf/epci.json');
  const prepared=Object.keys(json('data/cache-dvf/indicateurs.json').parCommune);
  for(const code of prepared){
   const town=await dvf.commune(code,new URLSearchParams({vue:'statistiques'}));
   assert(town.prepare_le&&town.code_insee===code&&town.ventes.length===0);
   // Les volumes historiques 2019 et 2020 ne contiennent pas de ventes
   // individuelles. Le contrôle porte sur les mêmes années que la carte.
   let individual=0;
   for(const y of dvf.YEARS.filter(year=>year>=2021)){
    const volume=town.maisons.annees[y].count+town.appartements.annees[y].count;
    assert.equal(town.volumes[y],volume);
    individual+=volume;
   }
   assert.equal(town.total_ventes,individual);
   for(const category of ['maisons','appartements']){
    const count=town.note_dvf.annees.reduce((sum,y)=>sum+town[category].annees[y].count,0);
    assert.equal(town.note_dvf[category].count,count);
   }
   assert.equal(town.note_dvf.annees.length,4);
  }
  console.log('COUVERTURE prix communaux',prepared.length,'communes');
  console.log('COUVERTURE DVF',Object.keys(byCode).length,'communes',Object.keys(groups).length,'EPCI');
 }
 if(keys.includes('loyers'))console.log('COUVERTURE Loyers',json('data/loyers-44-85.json').groups.length,'EPCI');
 for(const key of keys){
  assert(Object.hasOwn(plans,key));
  for(const code of ['85160','85191','44109','44184']){
   const start=performance.now();
   const results=await plans[key](code);
   for(const result of results){
    assert.equal(result?.statut,'disponible',key+' absent, code '+code);
    if(result.code_insee)assert.equal(result.code_insee,code);
    if(key==='dvf'&&result.periodes)console.log('PÉRIODES',code,JSON.stringify(result.periodes));
   }
   assert(!unexpected.length,'Accès réseau inattendu pour '+code+' · '+key);
   console.log('LECTURE',key,code,Math.ceil(performance.now()-start),'ms');
  }
  if(key==='migrations'||key==='bureaux'){
   let n=0;
   for(const code of Object.keys(focus))if((await plans[key](code))[0]?.statut==='disponible')n++;
   console.log('COUVERTURE',key,n,'communes');assert(n>=435);
  }
 }
}
run(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1});
