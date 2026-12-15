'use strict';
/** Indicateurs publics de loyers du ministère chargé du logement / ANIL,
 *  référencés sur data.gouv.fr. Les colonnes ou ressources non vérifiables
 *  sont laissées indisponibles, sans valeur simulée. */
const fs=require('node:fs');
const path=require('node:path');
const root='https://www.data.gouv.fr/api/1/datasets/';
const source={nom:'Ministère de la Transition écologique — Carte des loyers (estimations ANIL)',url:'https://www.data.gouv.fr/datasets/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025',niveau:'commune'};
const years=[2022,2023,2024,2025];
const types=[
 {id:'appartements',nom:'Appartements',category:'all'},
 {id:'petits',nom:'Appartements T1/T2',category:'small'},
 {id:'grands',nom:'Appartements T3 et plus',category:'large'},
 {id:'maisons',nom:'Maisons',category:'house'}
];
const verified2025={
 appartements:'55b34088-0964-415f-9df7-d87dd98a09be',
 petits:'14a1fe11-b2d1-49b3-9f6b-83d12df9482c',
 grands:'5e3b28a4-cf56-43a3-ae79-43cceeb27f8c',
 maisons:'129f764d-b613-44e4-952c-5ff50a8c9b73'
};
const groups=types.map(t=>t.id);
const memo=new Map();
const indexPath=path.join(__dirname,'data','loyers-44-85.json');
const regional=/^(44|85)\d{3}$/;
let prepared;

// L'index est optionnel. Une absence ou une version illisible ne bloque pas
// les recherches en direct. Les EPCI incluent leurs communes hors 44/85.
function readIndex(data){
 if(data?.version!==1||!Array.isArray(data.groups)||!data.groups.length)throw Error('Index ANIL invalide');
 const byCity=new Map();
 for(const group of data.groups){
  if(!/^\d{9}$/.test(group?.epci?.code)||!group.epci.nom||!Array.isArray(group.communes)||!group.communes.length)
   throw Error('EPCI invalide');
  for(const city of group.communes){
   if(!/^\d{5}$/.test(city.code)||!city.nom||byCity.has(city.code))throw Error('Rattachement communal invalide');
   byCity.set(city.code,group);
  }
 }
 const isolees=new Set(data.isolees||[]);
 for(const code of isolees){
  if(code!=='85113'||byCity.has(code))throw Error('Commune isolée invalide');
 }
 for(const year of years)for(const kind of groups){
  const series=data.series?.[year+':'+kind];
  if(!series?.rows||!series.source)throw Error('Série ANIL absente : '+year+' '+kind);
  let covered=0;
  for(const code of [...byCity.keys(),...isolees]){
   const row=series.rows[code];
   if(row===null)continue; // Commune absente de ce millésime (changement de périmètre)
   if(!Array.isArray(row)||row.length!==7||!(row[0]>0&&row[0]<150)||
      ![row[0],...row.slice(2,6)].every(v=>v===null||Number.isFinite(v)))
    throw Error('Valeur ANIL invalide pour '+code+' '+year+' '+kind);
   covered++;
  }
  // Tolérer les quelques changements de géographie sans accepter une source tronquée.
  if(covered<0.95*(byCity.size+isolees.size))throw Error('Couverture ANIL insuffisante : '+year+' '+kind);
 }
 return {byCity,isolees,series:data.series};
}
function index(){
 if(prepared===undefined){
  try{prepared=readIndex(JSON.parse(fs.readFileSync(indexPath,'utf8')))}
  catch(e){
   if(e.code!=='ENOENT')console.warn('[ATLAS] Index ANIL ignoré : '+e.message);
   prepared=null;
  }
 }
 return prepared;
}
function membresPour(code){return index()?.byCity.get(code)||null}

async function cached(key,fn,ttl=6*3600000){
 const e=memo.get(key);if(e&&e.expires>Date.now())return e.value;
 const promise=Promise.resolve().then(fn);
 memo.set(key,{value:promise,expires:Date.now()+ttl});
 try{const result=await promise;memo.set(key,{value:result,expires:Date.now()+ttl});if(memo.size>60)memo.delete(memo.keys().next().value);return result}
 catch(e){memo.delete(key);throw e}
}
async function get(url,timeout=13000){
 const target=new URL(url);
 const allow=new Set(['www.data.gouv.fr','data.gouv.fr','static.data.gouv.fr']);
 if(!allow.has(target.hostname)||target.protocol!=='https:')throw Error('Hôte non autorisé');
 const r=await fetch(target.toString(),{signal:AbortSignal.timeout(timeout),headers:{Accept:'text/csv,application/json,text/plain'}});
 if(!r.ok)throw Error('Données publiques HTTP '+r.status);
 const final=new URL(r.url);
 if(!allow.has(final.hostname))throw Error('Redirection externe refusée');
 const length=Number(r.headers.get('content-length')||0);
 if(length>12*1024*1024)throw Error('Fichier trop volumineux pour une requête à la demande');
 const raw=await r.text();
 if(raw.length>12*1024*1024)throw Error('Volume de données trop important');
 return raw;
}
function norm(s){return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')}
function category(resource){
 // Les descriptions data.gouv peuvent lister PLUSIEURS types de logements.
 // Ne pas les utiliser pour classer les ressources : cela avait attribué
 // « appartements de 3 pièces » à « T1/T2 » en 2022 et fait disparaître
 // « ensemble des appartements » en 2023.
 const path=norm(String(resource?.url||'').split('/').pop()?.split('?')[0]||'');
 if(path.startsWith('predmai'))return 'maisons';
 if(path.startsWith('predapp12'))return 'petits';
 if(path.startsWith('predapp3'))return 'grands';
 if(path.startsWith('predapp'))return 'appartements';
 const label=norm(resource?.title||'');
 if(/maison/.test(label))return 'maisons';
 if(/3pieces|t3|3ouplus|3etplus/.test(label))return 'grands';
 if(/1ou2|12pieces|t1t2/.test(label))return 'petits';
 if(/appartement/.test(label))return 'appartements';
 return null;
}
async function manifest(y){
 return cached('rentmanifest'+y,async()=>{
  const raw=await get(root+'carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-'+y+'/',10000);
  const d=JSON.parse(raw);
  const producer=norm(d.organization?.name||'');
  if(!producer.includes('ministere')||!producer.includes('transition')||!producer.includes('ecolog')){
   throw Error('Producteur officiel non confirmé');
  }
  const out={};
  for(const res of d.resources||[]){
   if(!/csv/i.test(res.format||'')&&!(res.url||'').toLowerCase().endsWith('.csv'))continue;
   const cat=category(res);
   if(cat&&!out[cat])out[cat]=res;
  }
  // Identifiants vérifiés du jeu officiel 2025 : aucune attribution
  // hypothétique d'un autre fichier à une typologie.
  if(y===2025){
   for(const [type,id] of Object.entries(verified2025)){
    const verified=(d.resources||[]).find(r=>r.id===id);
    if(verified)out[type]=verified;
   }
  }
  return out;
 },86400000);
}
// L'API tabulaire interroge une seule commune, évitant le transfert de 16
// fichiers nationaux de près de 5 Mo pour les séries 2022-2025.
async function getTabular(resource,code){
 const id=String(resource?.id||'');
 if(!/^[0-9a-f-]{36}$/i.test(id))return null;
 const base='https://tabular-api.data.gouv.fr/api/resources/'+id+'/';
 const profile=await cached('rent-profile:'+id,async()=>{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),16000);
  try{
   const r=await fetch(base+'profile/',{headers:{Accept:'application/json'},signal:controller.signal});
   if(!r.ok)throw Error('Profil API tabulaire '+r.status);
   return r.json();
  }finally{clearTimeout(timeout)}
 },86400000);
 const keys=profile?.profile?.header||profile?.header||[];
 const codeField=keys.find(k=>['insee','inseec','codeinsee','codinsee','codecommune','comcode','codgeo','inseecom','codcom'].includes(norm(k)));
 if(!codeField)return null;
 const url=new URL(base+'data/');
 url.searchParams.set(codeField+'__exact',code);
 url.searchParams.set('page_size','10');
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
 try{
  const r=await fetch(url.toString(),{headers:{Accept:'application/json'},signal:controller.signal});
  if(!r.ok)throw Error('API tabulaire '+r.status);
  const content=await r.json();
  const rows=Array.isArray(content?.data)?content.data:content?.data?.data||[];
  const found=rows.filter(x=>String(x[codeField]??'').trim().padStart(5,'0')===code);
  return found.length===1?found[0]:null;
 }finally{clearTimeout(timeout)}
}
function parseLine(line,delim){
 const out=[];let part='',q=false;
 for(let i=0;i<line.length;i++){
  const ch=line[i];
  if(ch==='"'&&q&&line[i+1]==='"'){part+='"';i++}
  else if(ch==='"')q=!q;
  else if(ch===delim&&!q){out.push(part.trim());part=''}
  else part+=ch;
 }out.push(part.trim());return out;
}
function parseRecords(text){
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean);
 const header=lines[0]||'';
 const delim=(header.match(/;/g)||[]).length>(header.match(/,/g)||[]).length?';':',';
 const keys=parseLine(header,delim);
 return {keys,delim,lines};
}
function nval(value){
 if(value===null||value===undefined)return null;
 const str=String(value).trim().replace(/\s/g,'');
 if(!str||/^(NA|ND|NR|N\/A|null|nan|\.)$/i.test(str))return null;
 const n=Number(str.replace(',','.'));
 return Number.isFinite(n)?n:null;
}
function rowFor(csv,code){
 const {keys,delim,lines}=parseRecords(csv);
 const kn=keys.map(norm);
 const index=kn.findIndex(k=>['insee','inseec','codeinsee','codinsee','codecommune','comcode','codgeo','inseecom','codcom'].includes(k));
 if(index<0)return {row:null,keys,issue:'Colonne du code INSEE non identifiée'};
 for(const line of lines.slice(1)){
  const parts=parseLine(line,delim);
  const v=String(parts[index]||'').trim().replace(/^"/,'').replace(/"$/,'');
  if(v===code){
   const row={};keys.forEach((k,i)=>row[k]=parts[i]||null);
   return {row,keys,issue:null};
  }
 }
 return {row:null,keys,issue:'Aucune ligne pour le code INSEE dans ce fichier'};
}
// Au repli réseau, un seul téléchargement par ressource en cours, partagé par
// la commune, le rendement et tous les EPCI. On conserve les seules lignes
// utiles, jamais les 16 fichiers nationaux. Deux CSV en mémoire au maximum.
const filesInFlight=new Map(),regionalFiles=new Map(),queue=[];
let active=0;
async function limited(fn){
 if(active>=2)await new Promise(resolve=>queue.push(resolve));
 else active++;
 try{return await fn()}
 finally{if(queue.length)queue.shift()();else active--}
}
async function liveMany(codes,year,kind){
 const res=(await manifest(year))[kind];
 if(!res?.url)throw Error('Fichier officiel ANIL '+year+' de type '+kind+' non identifié');
 const key=year+':'+kind+':'+res.url;
 const saved=regionalFiles.get(key);
 if(saved?.expires>Date.now()&&codes.every(code=>saved.covered.has(code)||regional.test(code)))return saved.rows;
 const pending=filesInFlight.get(key);
 if(pending){
  codes.forEach(code=>pending.wanted.add(code));
  return pending.promise;
 }
 const wanted=new Set(codes);
 const promise=limited(async()=>{
  const {keys,delim,lines}=parseRecords(await get(res.url,40000));
  const ix=keys.map(norm).findIndex(k=>['insee','inseec','codeinsee','codinsee','codecommune','comcode','codgeo','inseecom','codcom'].includes(k));
  if(ix<0)throw Error('Colonne INSEE manquante dans le fichier ANIL '+year+' '+kind);
  const rows={};
  for(let i=1;i<lines.length;i++){
   const parts=parseLine(lines[i],delim);
   const code=String(parts[ix]||'').trim().toUpperCase();
   if((!wanted.has(code)&&!regional.test(code))||Object.hasOwn(rows,code))continue;
   rows[code]=interpret(Object.fromEntries(keys.map((k,j)=>[k,parts[j]||null])),year,kind);
  }
  if(!Object.values(rows).some(r=>r.loyer!==null))throw Error('Aucun loyer ANIL exploitable pour '+year+' '+kind);
  if(wanted.size<=1200){
   regionalFiles.set(key,{rows,covered:wanted,expires:Date.now()+6*3600000});
   if(regionalFiles.size>16)regionalFiles.delete(regionalFiles.keys().next().value);
  }
  return rows;
 });
 filesInFlight.set(key,{wanted,promise});
 try{return await promise}finally{filesInFlight.delete(key)}
}
async function many(codes,y,kind,{live=false}={}){
 const wanted=[...new Set(codes.map(x=>String(x).toUpperCase()).filter(x=>/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(x)))];
 if(!wanted.length)return {};
 const preparedFile=!live&&index()?.series[y+':'+kind];
 const result={};
 if(preparedFile&&wanted.every(code=>Object.hasOwn(preparedFile.rows,code))){
  for(const code of wanted){
   const item=preparedFile.rows[code];
   if(item)result[code]=observation(y,kind,...item);
  }
 }else{
  const rows=await liveMany(wanted,y,kind);
  for(const code of wanted)if(rows[code])result[code]=rows[code];
 }
 return result;
}
function colValue(row,patterns){
 const keys=Object.keys(row||{});
 for(const regex of patterns){
  const key=keys.find(k=>regex.test(norm(k)));
  if(key)return {key,value:row[key]};
 }
 return {key:null,value:null};
}
function interpret(row,year,kind){
 const val=colValue(row,[
 /^loypredm2$/, /^loypredm2[0-9]{4}$/, /^loyerpredm2$/,
 /^loyerestimee?m2$/, /^loyerm2$/, /^loyerparmetrecarre$/,
 /^loypred/, /^loyer.*m2$/, /^medianloyer/
 ]);
 const n=nval(val.value);
 const geo=colValue(row,[/^typpred$/, /^niveaugeo$/, /^nivgeo$/, /^niveauprediction$/, /^niveaugeographique$/, /^echgeo$/]);
 const obs=colValue(row,[/^nbobscom$/, /^nbobs$/, /^nobs$/, /^nombreannonces$/, /^nbannonces$/, /^nombreobservations$/, /^nbann/]);
 const r2=colValue(row,[/^r2adj$/, /^r2$/, /^r2ajuste$/]);
 const lo=colValue(row,[/^lwripm2$/, /^loypredm2min$/, /^loybasse$/, /^low$/, /^ipbas/, /^borneinf/]);
 const hi=colValue(row,[/^upripm2$/, /^loypredm2max$/, /^loyhaute$/, /^high$/, /^iphaut/, /^bornesup/]);
 return observation(year,kind,n!==null&&n>0&&n<150?n:null,String(geo.value||'').trim()||null,
  nval(obs.value),nval(r2.value),nval(lo.value),nval(hi.value),val.key||null);
}
function observation(year,kind,loyer,level,observations,r2,borne_basse,borne_haute,indicateur_colonne){
 return {
  type:kind,annee:year,loyer,unite:'€/m²/mois',source,
  producteur:'Ministère de la Transition écologique',estimation:'ANIL',
  niveau_prediction:level,observations,r2,borne_basse,borne_haute,indicateur_colonne,
  comparaison_autorisee:/^(commune|communale|com)$/i.test(level)?true:null,
  fiabilite:observations!==null&&observations<30?'Nombre d’annonces inférieur à 30':r2!==null&&r2<.5?'R² inférieur à 0,5':null
 };
}
async function one(code,y,kind,historique){
 if(membresPour(code)||index()?.isolees.has(code)){
  const item=index().series[y+':'+kind].rows[code];
  if(item)return observation(y,kind,...item);
  return {type:kind,annee:y,loyer:null,erreur:'Aucune estimation ANIL pour cette commune à ce millésime'};
 }
 // Le détail historique et le classement demandent les mêmes séries.
 // La demande isolée du dernier millésime privilégie l’API tabulaire légère.
 return cached('loyer:'+code+':'+y+':'+kind,async()=>{
  const res=(await manifest(y))[kind];
  if(!res?.url)throw Error('Ressource ANIL non identifiée pour '+y+' '+kind);
  const bulk=historique&&regional.test(code);
  const byCsv=async()=> (await many([code],y,kind))[code];
  const byTable=async()=>{
   const row=await getTabular(res,code);
   return row&&interpret(row,y,kind);
  };
  let message='';
  for(const read of bulk?[byCsv,byTable]:[byTable,byCsv]){
   try{
    const record=await read();
    if(record?.loyer>0)return record;
   }catch(e){message=e.message}
  }
  throw Error(message||'Aucune estimation ANIL pour cette commune à ce millésime');
 });
}
async function rent({code,historique=false}){
 if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code||''))throw Error('Code INSEE invalide');
 code=String(code).toUpperCase();
 const periods=historique?years:[2025];
 const entries=periods.flatMap(y=>types.map(t=>[y,t.id]));
 const results=await Promise.all(entries.map(async([y,t])=>{
  try{return await one(code,y,t,historique)}catch(e){return {type:t,annee:y,loyer:null,erreur:e.message}}
 }));
 const charts=types.map(t=>{
  const rows=results.filter(x=>x.type===t.id).sort((a,b)=>a.annee-b.annee);
  const comparable=rows.filter(x=>x.loyer!==null).every(x=>x.comparaison_autorisee===true);
  const last=rows.find(x=>x.annee===2025);
  return {...t,serie:rows,dernier:last?.loyer??null,
   historique_comparable:comparable&&rows.filter(x=>x.loyer!==null).length>=2,
   note:!comparable?'Comparaison interannuelle déconseillée : niveau communal non prouvé pour chaque millésime.':null};
 });
 const usable=results.filter(item=>item.loyer>0).length;
 return {code_insee:code,statut:usable?'disponible':'indisponible',partiel:usable<results.length,source,reference:'Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin',
  couverture:'France hors Mayotte, données de loyers d’annonces non meublées charges comprises',
  millesime_courant:2025,types:charts,
  avertissement:'Le loyer est une estimation pour un bien type, pas celui du bien recherché. Les chiffres 2022-2025 ne sont comparables que si la prédiction est communale à chaque millésime.',
  date_recherche:new Date().toISOString()};
}
module.exports={rent,many,membresPour,indexPath,readIndex,years,groups,parseRecords,rowFor,interpret,category,getTabular,manifest};
