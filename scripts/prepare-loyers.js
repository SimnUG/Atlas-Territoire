#!/usr/bin/env node
'use strict';
// Exécuter hors requête. Toute erreur laisse en place le dernier index validé.
const fs=require('node:fs');
const path=require('node:path');
const rental=require('../rental-data');
const {epciMembers}=require('../loyers-epci');

async function membres44_85(isolees=[]){
 const links=new Map(),intercommunalites=new Map();
 for(const dep of ['44','85']){
  const url='https://geo.api.gouv.fr/departements/'+dep+'/communes?fields=code,codeEpci,epci&format=json';
  const reply=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});
  if(!reply.ok)throw Error('API Géo '+dep+' : HTTP '+reply.status);
  const items=await reply.json();
  if(!Array.isArray(items)||!items.length)throw Error('Communes du '+dep+' absentes');
  for(const {code,codeEpci,epci} of items){
   // L’Île-d’Yeu figure au recensement communal sans EPCI. Ne pas
   // inventer de rattachement ni priver les autres communes de données.
   if(code==='85113'&&!codeEpci&&!epci?.code){isolees.push(code);continue}
   if(!/^\d{5}$/.test(code)||!code.startsWith(dep)||!/^\d{9}$/.test(codeEpci)||
      !epci?.nom||epci.code!==codeEpci||links.has(code))throw Error('Rattachement non vérifié pour '+code);
   links.set(code,codeEpci);
   intercommunalites.set(codeEpci,{code:codeEpci,nom:epci.nom});
  }
 }
 const groups=[];
 for(const id of [...intercommunalites.keys()].sort()){
  const communes=await epciMembers(id);
  for(const {code} of communes){
   if(!/^(44|85)/.test(code))continue;
   if(links.get(code)!==id)throw Error('Composition intercommunale incohérente pour '+code);
   links.delete(code);
  }
  groups.push({epci:intercommunalites.get(id),communes:communes.sort((a,b)=>a.code.localeCompare(b.code))});
 }
 if(links.size)throw Error(links.size+' communes manquantes dans la liste des EPCI');
 return groups;
}
async function prepare(destination=rental.indexPath){
 const isolees=[],groups=await membres44_85(isolees);
 const codes=groups.flatMap(g=>g.communes.map(c=>c.code)).concat(isolees).sort();
 const series={};
 for(const y of rental.years){
  const files=await rental.manifest(y);
  for(const kind of rental.groups){
   const records=await rental.many(codes,y,kind,{live:true});
   const rows={};
   for(const code of codes){
    const row=records[code];
    rows[code]=row?.loyer>0?[row.loyer,row.niveau_prediction,row.observations,row.r2,
     row.borne_basse,row.borne_haute,row.indicateur_colonne]:null;
   }
   series[y+':'+kind]={source:files[kind].url,rows};
  }
 }
 const result={version:1,groups,isolees,series};
 const json=JSON.stringify(result);
 rental.readIndex(JSON.parse(json));
 fs.mkdirSync(path.dirname(destination),{recursive:true});
 const tmp=destination+'.'+process.pid+'.tmp';
 try{
  fs.writeFileSync(tmp,json+'\n');
  fs.renameSync(tmp,destination);
 }finally{fs.rmSync(tmp,{force:true})}
 return {epci:groups.length,communes:codes.length,series:Object.keys(series).length};
}
if(require.main===module)prepare().then(result=>console.log('Index ANIL validé',result))
 .catch(e=>{console.error('Index ANIL inchangé : '+e.message);process.exitCode=1});
module.exports={membres44_85,prepare};
