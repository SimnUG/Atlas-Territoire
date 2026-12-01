'use strict';
/* Référentiel administratif diffusé sur geo.api.gouv.fr, jeu de données public
   rattaché au portail data.gouv.fr. Aucun indicateur de millésime inventé. */
const source={nom:'Référentiel administratif national — API Géo (data.gouv.fr)',
 url:'https://geo.api.gouv.fr/decoupage-administratif/communes',niveau:'commune, EPCI, département, région'};
const cache=new Map();
async function get(url){
 const parsed=new URL(url);
 if(parsed.hostname!=='geo.api.gouv.fr'||parsed.protocol!=='https:')throw Error('Invalid domain');
 const r=await fetch(parsed.toString(),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(11500)});
 if(!r.ok)throw Error('No data');
 return r.json();
}
async function memo(key,fn){
 const previous=cache.get(key);
 if(previous&&previous.until>Date.now())return previous.value;
 const v=await fn();cache.set(key,{value:v,until:Date.now()+86400000});
 if(cache.size>300)cache.delete(cache.keys().next().value);
 return v;
}
function normalize(raw,kind){
 if(!raw||typeof raw!=='object'||!raw.code||!raw.nom)return null;
 const population=typeof raw.population==='number'&&raw.population>0?raw.population:null;
 return {nom:raw.nom,code:raw.code,type:kind,population,
  code_epci:raw.codeEpci||null,code_departement:raw.codeDepartement||null,
  code_region:raw.codeRegion||null};
}
async function object(kind,code){
 if(!code||!/^[0-9A-Z]{2,10}$/.test(code))return null;
 const url=new URL('https://geo.api.gouv.fr/'+kind+'/'+encodeURIComponent(code));
 const fields={
   communes:'nom,code,population,codeEpci,codeDepartement,codeRegion',
   epcis:'nom,code,population',
   departements:'nom,code,codeRegion',
   regions:'nom,code'
 };
 // Le référentiel Géo peut joindre directement EPCI, département et
 // région à la commune : éviter jusqu'à trois appels réseau supplémentaires.
 if(kind==='communes')fields.communes+=',epci,departement,region';
 url.searchParams.set('fields',fields[kind]);
 url.searchParams.set('format','json');
 try{return normalize(await memo(kind+':'+code,()=>get(url.toString())),
   {communes:'commune',epcis:'epci',departements:'département',regions:'région'}[kind])}
 catch(_){return null}
}
async function profile(code){
 if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code||''))throw Error('Code INSEE invalide');
 const key=String(code).toUpperCase();
 // Une seule réponse officielle est suffisante si tous les liens
 // administratifs y sont renseignés ; sinon repli sur les API dédiées.
 const u=new URL('https://geo.api.gouv.fr/communes/'+encodeURIComponent(key));
 u.searchParams.set('fields','nom,code,population,codeEpci,codeDepartement,codeRegion,epci,departement,region');
 u.searchParams.set('format','json');
 let raw=null;
 try{raw=await memo('commune-enrichie:'+key,()=>get(u.toString()))}catch(_){}
 const commune=normalize(raw,'commune')||await object('communes',key);
 if(!commune)return {source,commune:null,epci:null,departement:null,region:null,comparaisons:[]};
 if(['44','85'].includes(key.slice(0,2))&&commune.code_departement!==key.slice(0,2)){
  // Un rattachement erroné ne doit jamais déclencher une recherche DVF
  // ou EPCI sur le mauvais territoire.
  return {source,commune:null,epci:null,departement:null,region:null,comparaisons:[],
   avertissement:'Incohérence entre code INSEE et département officiel (44/85).'};
 }
 const linked=(kind,rawLink,expected)=>{
  const value=normalize(rawLink,kind);
  return value&&value.code===expected?value:null;
 };
 const partialEpci=linked('epci',raw?.epci,commune.code_epci);
 const partialDep=linked('département',raw?.departement,commune.code_departement);
 const partialRegion=linked('région',raw?.region,commune.code_region);
 const [officialEpci,officialDep,officialRegion]=await Promise.all([
  // Ne pas faire disparaître la population de comparaison : la
  // récupération EPCI reste nécessaire si l'objet joint ne l'a pas.
  partialEpci?.population!=null?Promise.resolve(null):object('epcis',commune.code_epci),
  partialDep?Promise.resolve(null):object('departements',commune.code_departement),
  partialRegion?Promise.resolve(null):object('regions',commune.code_region)
 ]);
 const epci=officialEpci?.code===commune.code_epci?officialEpci:partialEpci;
 const departement=officialDep?.code===commune.code_departement?officialDep:partialDep;
 const region=officialRegion?.code===commune.code_region?officialRegion:partialRegion;
 const comparaisons=[commune,epci,departement,region].filter(x=>x&&typeof x.population==='number');
 return {source,commune,epci,departement,region,comparaisons,
  population_millesime:null,
  avertissement:'L’API Géo ne précise pas systématiquement le millésime de population. Ne pas mélanger ces chiffres avec des séries INSEE datées.'};
}
module.exports={profile,normalize};
