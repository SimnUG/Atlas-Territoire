'use strict';
/* Prix DVF : ventes géolocalisées DGFiP / Etalab par commune et EPCI.
 * Les filtres évitent d'attribuer le prix d'une opération multi-logements
 * à une seule unité. Pas de valeur fictive, pas de VEFA.
 */
const geo=require('./dvf-communes-officielles');
const admin=require('./administrative-profile');
const SOURCE=geo.SOURCE;
const YEARS=[2019,2020,2021,2022,2023,2024,2025,2026];
const TYPES=['T1','T2','T3','T4','T5+'];
const cache=new Map();
const num=v=>v===null||v===undefined||String(v).trim()===''?null:Number.isFinite(Number(String(v).trim().replace(/\s/g,'').replace(',','.')))?Number(String(v).trim().replace(/\s/g,'').replace(',','.')):null;
const median=geo.median;
const average=ns=>ns.length?ns.reduce((s,n)=>s+n,0)/ns.length:null;
const valid=code=>/^(?:\d{5}|2[AB]\d{3})$/.test(String(code||'').toUpperCase());
const typeOf=p=>p>=1&&p<=4?'T'+p:p>=5?'T5+':null;
function summarize(rows){
 const values=rows.filter(x=>Number.isFinite(x.prix_m2)).map(x=>x.prix_m2);
 return {count:rows.length,prix_median:median(values),prix_moyen:average(values),
  prix_min:values.length?values.reduce((v,n)=>Math.min(v,n),Infinity):null,
  prix_max:values.length?values.reduce((v,n)=>Math.max(v,n),-Infinity):null};
}
function extract(rows,year,code){
 const buckets=new Map();
 for(const r of rows){
  if(r.code_commune&&String(r.code_commune).toUpperCase()!==code)throw Error('CSV DVF avec code commune incohérent');
  const id=String(r.id_mutation||'')+'/'+String(r.numero_disposition||'');
  if(id==='/')continue;
  if(!buckets.has(id))buckets.set(id,[]);
  buckets.get(id).push(r);
 }
 const out=[];
 for(const [id,lines] of buckets){
  if(lines.some(x=>String(x.nature_mutation||'').trim().toLowerCase()!=='vente'))continue;
  const prices=[...new Set(lines.map(x=>num(x.valeur_fonciere)).filter(v=>v!==null))];
  if(prices.length!==1||prices[0]<=0)continue;
  const property=new Map(),lots=new Set();
  let unsuitable=false,dependencies=0;
  for(const r of lines){
   const kind=String(r.type_local||'').trim().toLowerCase();
   if(kind.includes('commercial')||String(r.code_type_local||'')==='4'){unsuitable=true;break}
   if(kind==='dépendance'||String(r.code_type_local||'')==='3'){
    dependencies+=1;continue;
   }
   if(!['appartement','maison'].includes(kind))continue;
   const surface=num(r.surface_reelle_bati),pieces=num(r.nombre_pieces_principales);
   if(!surface||surface<10||surface>1200){unsuitable=true;break}
   const lot=[1,2,3,4,5].map(i=>String(r['lot_'+i+'_numero']||'')).join('/');
   const signature=[kind,surface,pieces,lot,String(r.id_parcelle||'')].join('|');
   property.set(signature,{
    type:kind==='maison'?'maisons':'appartements',
    surface,pieces:pieces!==null&&pieces>=1&&pieces<=20?pieces:null
   });
   if(lot.replace(/\//g,''))lots.add(lot);
  }
  if(unsuitable||property.size!==1)continue;
  const local=[...property.values()][0],pp=prices[0]/local.surface;
  if(pp<400||pp>25000)continue;
  const chosen=lines.find(r=>r.type_local?.trim().toLowerCase()=== (local.type==='maisons'?'maison':'appartement'))||lines[0];
  const lon=num(chosen.longitude),lat=num(chosen.latitude);
  const locality=String(chosen.nom_commune||'').trim();
  const address=[chosen.adresse_numero,chosen.adresse_suffixe,chosen.adresse_nom_voie].map(v=>String(v||'').trim()).filter(Boolean).join(' ');
  const d=String(chosen.date_mutation||year+'-01-01').slice(0,10);
  if(!/^\d{4}-\d\d-\d\d$/.test(d))continue;
  out.push({
   id:id+'-'+code,annee:Number(d.slice(0,4)),date:d,semestre:Number(d.slice(5,7))<=6?1:2,
   type:local.type,typologie:typeOf(local.pieces),pieces:local.pieces,
   valeur:prices[0],surface:local.surface,prix_m2:pp,
   adresse:address||null,commune:locality||null,code_postal:chosen.code_postal||null,
   parcelle:chosen.id_parcelle||null,dependances:dependencies,
   longitude:lon!==null&&lon>=-180&&lon<=180?lon:null,
   latitude:lat!==null&&lat>=-90&&lat<=90?lat:null
  });
 }
 return out;
}
function ttl(key,fn,ms=90*60000){
 const previous=cache.get(key);
 if(previous&&previous.until>Date.now())return previous.promise;
 const promise=Promise.resolve().then(fn);
 cache.set(key,{promise,until:Date.now()+ms});
 if(cache.size>420)cache.delete(cache.keys().next().value);
 return promise.catch(e=>{cache.delete(key);throw e});
}
async function rawFile(year,code){
 const urls=geo.paths(year,code),errors=[],missing=[];
 for(const url of urls){
  try{
   const response=await fetch(url,{headers:{Accept:'text/csv,text/plain;q=0.9,*/*;q=0.5'},
    signal:AbortSignal.timeout(24000)});
   if(response.status===404){missing.push(url);continue}
   if(!response.ok)throw Error('HTTP '+response.status);
   const size=Number(response.headers?.get?.('content-length')||0);
   if(size>24000000)throw Error('CSV trop volumineux');
   const csv=await response.text();
   if(csv.length>24000000)throw Error('CSV trop volumineux');
   const lines=geo.parseCSV(csv);
   return {ventes:extract(lines,year,code),nombre_lignes:lines.length,annee:year,code,source:url,disponible:true};
  }catch(e){errors.push(new URL(url).hostname+' : '+e.message)}
 }
 if(missing.length===urls.length)return {ventes:[],nombre_lignes:0,annee:year,code,source:null,disponible:false,motif:'Fichier non publié'};
 throw Error('DVF '+code+' '+year+' : '+errors.join('; '));
}
async function yearFile(year,code){
 return ttl('dvf:'+year+':'+code,async()=>{
  const districts=geo.CITY_ARRONDISSEMENTS[code];
  if(!districts)return rawFile(year,code);
  const files=[];
  for(let i=0;i<districts.length;i+=4){
   const block=await Promise.all(districts.slice(i,i+4).map(x=>rawFile(year,x)));
   files.push(...block);
  }
  const available=files.filter(x=>x.disponible);
  if(available.length!==files.length)
   return {ventes:[],nombre_lignes:0,annee:year,code,disponible:false,motif:'Archives manquantes dans un arrondissement'};
  return {ventes:files.flatMap(x=>x.ventes),nombre_lignes:files.reduce((s,x)=>s+x.nombre_lignes,0),
   annee:year,code,disponible:true,source:SOURCE.url,agregation:districts.length};
 },120*60000);
}
async function town(code){
 code=String(code||'').toUpperCase();
 if(!valid(code))throw Object.assign(Error('Code INSEE invalide'),{status:400});
 return ttl('town:'+code,async()=>{
  const data=await Promise.allSettled(YEARS.map(y=>yearFile(y,code)));
  const errors=data.map((r,i)=>r.status==='rejected'?{annee:YEARS[i],erreur:String(r.reason.message||r.reason)}:null).filter(Boolean);
  if(errors.length===YEARS.length)
   throw Error('Aucun fichier DVF accessible pour cette commune : '+errors.map(x=>x.annee).join(', '));
  const files=data.filter(x=>x.status==='fulfilled').map(x=>x.value),active=files.filter(x=>x.disponible);
  if(!active.length)throw Error('Aucun fichier DVF géolocalisé publié pour cette commune dans l’archive actuellement accessible.');
  const sales=active.flatMap(x=>x.ventes).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
  const periods=Object.fromEntries(YEARS.map((y,i)=>[y,data[i].status==='fulfilled'&&data[i].value.disponible?'disponible':data[i].status==='fulfilled'?'non_publié':'erreur']));
  return {statut:'disponible',code_insee:code,ventes:sales,annees:YEARS,
   periodes:periods,erreurs:errors,
   volumes:Object.fromEntries(YEARS.map(y=>[y,sales.filter(s=>s.annee===y).length])),
   source:SOURCE,maj:'Fichiers DVF géolocalisés, version courante. Ventes hors VEFA et mutations multi-logements non individualisables exclues.'};
 },30*60000);
}
function summariseType(items,kind){
 const filtered=items.filter(x=>x.type===kind);
 const summary=summarize(filtered);
 const byType=Object.fromEntries(TYPES.map(t=>[t,summarize(filtered.filter(x=>x.typologie===t))]));
 const byYear=Object.fromEntries(YEARS.map(y=>[y,{
   ...summarize(filtered.filter(x=>x.annee===y)),
   types:Object.fromEntries(TYPES.map(t=>[t,summarize(filtered.filter(x=>x.annee===y&&x.typologie===t))])),
   semestres:Object.fromEntries([1,2].map(s=>[s,Object.fromEntries(TYPES.map(t=>[t,summarize(filtered.filter(x=>x.annee===y&&x.semestre===s&&x.typologie===t))]))]))
 }]));
 return {...summary,types:byType,annees:byYear};
}
async function commune(code){
 const d=await town(code);
 const full=d.ventes;
 // Conserver toutes les ventes pour les statistiques, mais limiter la
 // restitution cartographique à 500 ventes par millésime dans les mégapoles.
 const limitPerYear=500;
 const sampled=YEARS.flatMap(y=>full.filter(x=>x.annee===y).slice(0,limitPerYear));
 return {...d,total_ventes:full.length,ventes:sampled,
  ventes_geolocalisees_partielles:sampled.length<full.length,
  limite_par_annee:sampled.length<full.length?limitPerYear:null,
  appartements:summariseType(full,'appartements'),
  maisons:summariseType(full,'maisons')};
}
async function members(code){
 const profile=await admin.profile(code);
 const epci=profile?.epci;
 if(!epci?.code)return {epci:null,communes:[]};
 const u='https://geo.api.gouv.fr/epcis/'+encodeURIComponent(epci.code)+'/communes?fields=nom,code,population&format=json';
 const r=await fetch(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('API Géo : membres EPCI introuvables (HTTP '+r.status+')');
 const content=await r.json();
 if(!Array.isArray(content)||!content.length)throw Error('Membres EPCI indisponibles');
 return {epci,communes:content.map(x=>({code:x.code,nom:x.nom})).filter(x=>valid(x.code))};
}
async function epci(code){
 code=String(code||'').toUpperCase();
 if(!valid(code))throw Object.assign(Error('Code INSEE invalide'),{status:400});
 const {epci:group,communes}=await members(code);
 if(!group)return {statut:'indisponible',code_insee:code,raison:'EPCI non identifié pour cette commune'};
 const large=communes.length>45;
 const years=large?[2025]:YEARS;
 return ttl('epci:'+group.code+':'+years.join(','),async()=>{
  const all=[],errors=[],periods={},rawResults=[];
  const tasks=communes.flatMap(c=>years.map(y=>({code:c.code,year:y})));
  for(let i=0;i<tasks.length;i+=6){
   const block=await Promise.allSettled(tasks.slice(i,i+6).map(t=>yearFile(t.year,t.code)));
   for(let j=0;j<block.length;j++){
    const r=block[j],t=tasks[i+j];
    if(r.status==='rejected')errors.push({code:t.code,annee:t.year,erreur:String(r.reason?.message||r.reason)});
    else rawResults.push(r.value);
   }
  }
  for(const y of years){
   const matched=rawResults.filter(x=>x.annee===y);
   const complete=matched.length===communes.length&&matched.every(x=>x.disponible);
   periods[y]=complete?'disponible':'incomplet';
   if(!complete)continue;
   all.push(...matched.flatMap(x=>x.ventes));
  }
  return {statut:'disponible',code_insee:code,epci:group,
   communes_total:communes.length,partiel:large,
   avertissement:large?'EPCI de grande taille : comparaison calculée uniquement sur 2025 pour limiter les appels aux fichiers communaux.':null,
   annees:years,periodes:periods,erreurs:errors.slice(0,20),
   appartements:summariseType(all,'appartements'),maisons:summariseType(all,'maisons'),
   source:SOURCE};
 },60*60000);
}
module.exports={commune,epci,town,yearFile,extract,summariseType,summarize,members,YEARS,SOURCE};
