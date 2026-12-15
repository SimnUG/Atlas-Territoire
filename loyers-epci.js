'use strict';
/* Classement et repères annuels du parc locatif privé par EPCI.
 * Carte des loyers ANIL/DGALN (data.gouv.fr), découpage administratif officiel.
 * L'identifiant EPCI vient de l'API Géo (référentiel public).
 */
const rental=require('./rental-data');
const administrative=require('./administrative-profile');
const SOURCE='https://www.data.gouv.fr/datasets/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025';
const groups=['appartements','petits','grands','maisons'];
const cache=new Map();
const membresPour=rental.membresPour;
async function shared(key,fn){
 const old=cache.get(key);
 if(old?.until>Date.now())return old.promise;
 const item={promise:Promise.resolve().then(fn),until:Date.now()+3600000};
 cache.set(key,item);
 if(cache.size>96)cache.delete(cache.keys().next().value);
 try{
  const value=await item.promise;
  if((value?.statut==='indisponible'||value?.partiel)&&cache.get(key)===item)cache.delete(key);
  return value;
 }catch(e){
  if(cache.get(key)===item)cache.delete(key);
  throw e;
 }
}
function median(values){
 const s=values.filter(v=>typeof v==='number'&&Number.isFinite(v)&&v>0).sort((a,b)=>a-b);
 if(!s.length)return null;
 const n=s.length,mid=Math.floor(n/2);
 return n%2?s[mid]:(s[mid-1]+s[mid])/2;
}
async function epciMembers(epci){
 const u=new URL('https://geo.api.gouv.fr/epcis/'+encodeURIComponent(epci)+'/communes');
 u.searchParams.set('fields','nom,code,population');
 u.searchParams.set('format','json');
 const r=await fetch(u,{signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});
 if(!r.ok)throw Error('Liste des communes EPCI indisponible');
 const list=await r.json();
 if(!Array.isArray(list)||!list.length||list.length>1200)throw Error('Réponse des communes de l’EPCI invalide');
 const unique=new Map();
 for(const row of list){
  const code=String(row.code||'').toUpperCase();
  if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(code)||!row.nom)continue;
  unique.set(code,{code,nom:String(row.nom),population:Number(row.population)||null});
 }
 if(!unique.size)throw Error('Aucune commune identifiée pour cet EPCI');
 return [...unique.values()];
}
async function pool(items,fn,workers=4){
 let cursor=0;const out=new Array(items.length);
 await Promise.all(Array.from({length:Math.min(workers,items.length)},async()=>{
  for(;;){const i=cursor++;if(i>=items.length)return;try{out[i]=await fn(items[i],i)}catch(e){out[i]={error:e.message}}}
 }));
 return out;
}
function extractYear(rent,annee){
 const result={};
 for(const group of groups){
  const kind=rent?.types?.find(x=>x.id===group);
  const value=kind?.serie?.find(x=>x.annee===annee);
  result[group]=typeof value?.loyer==='number'&&value.loyer>0?{
   valeur:value.loyer,observations:value.observations??null,
   bas:value.borne_basse??null,haut:value.borne_haute??null,
   niveau:value.niveau_prediction||null,r2:value.r2??null
  }:null;
 }
 return result;
}
async function build(epci,members,historique){
 const dates=historique?[2022,2023,2024,2025]:[2025];
 const tasks=dates.flatMap(year=>groups.map(type=>({year,type})));
 const codes=members.map(member=>member.code);
 const reports=await pool(tasks,async task=>{
  try{return {...task,data:await rental.many(codes,task.year,task.type)}}
  catch(e){return {...task,data:{},error:e.message}}
 },4);
 const missed=reports.filter(x=>x.error).map(x=>x.year+' '+x.type+' : '+x.error);
 const rows=members.map(member=>{
  const annees=Object.fromEntries(dates.map(year=>[year,Object.fromEntries(groups.map(type=>{
   const report=reports.find(r=>r.year===year&&r.type===type);
   const item=report?.data?.[member.code];
   const ok=typeof item?.loyer==='number'&&item.loyer>0;
   return [type,ok?{
    valeur:item.loyer,observations:item.observations??null,
    bas:item.borne_basse??null,haut:item.borne_haute??null,
    niveau:item.niveau_prediction||null,r2:item.r2??null
   }:null]
  }))]));
  return {...member,annees};
 });
 const successful=rows.filter(member=>dates.some(y=>groups.some(type=>Number.isFinite(member.annees[y]?.[type]?.valeur))));
 if(!successful.length)
  return {statut:'indisponible',epci:{code:epci.code,nom:epci.nom},communes:[],
   raison:missed.length?'Sources ANIL indisponibles : '+missed.slice(0,4).join('; '):
    'Aucune valeur de la carte des loyers disponible pour les communes de cet EPCI'};
 const references={};
 for(const y of dates){
  references[y]={};
  for(const type of groups){
   const vals=successful.map(x=>x.annees[y]?.[type]?.valeur).filter(Number.isFinite);
   references[y][type]={mediane:median(vals),nombre_communes:vals.length};
  }
 }
 return {statut:'disponible',partiel:missed.length>0,epci:{code:epci.code,nom:epci.nom},
  annees:dates,communes:successful,communes_total:members.length,communes_avec_donnees:successful.length,
  references,erreurs_sources:missed,source:{nom:'Carte des loyers — ANIL/DGALN + découpage administratif API Géo',
    url:SOURCE,reference:'Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin'},
  methodologie:'Médiane non pondérée des indicateurs communaux disponibles. Les valeurs sur maille intercommunale ne sont pas des observations indépendantes et les changements de maillage limitent la comparaison des années.'};
}
async function compare(code,historique=false){
 code=String(code||'').trim().toUpperCase();
 if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(code))throw Error('Code INSEE communal invalide');
 const saved=membresPour(code);
 const epci=saved?.epci||(await administrative.profile(code))?.epci;
 if(!epci?.code||!/^\d{9}$/.test(epci.code))
  return {statut:'indisponible',code_insee:code,raison:'EPCI non identifié dans le référentiel administratif',communes:[]};
 const members=saved?.communes||await shared('members:'+epci.code,()=>epciMembers(epci.code));
 if(!members.some(x=>x.code===code))throw Error('Le code INSEE n’appartient pas à l’EPCI retourné');
 // Seul le rattachement de la réponse à la commune est spécifique à l’adresse.
 const report=await shared('rents:'+epci.code+':'+historique,()=>build(epci,members,historique));
 return {...report,code_insee:code};
}
module.exports={compare,median,epciMembers,extractYear,membresPour};
