'use strict';
/* Prix DVF : ventes géolocalisées DGFiP / Etalab par commune et EPCI.
 * Les filtres évitent d'attribuer le prix d'une opération multi-logements
 * à une seule unité. Pas de valeur fictive, pas de VEFA.
 */
const geo=require('./dvf-communes-officielles');
const admin=require('./administrative-profile');
const historical=require('./prix-dvf-archives');
const tabular2026=require('./prix-dvf-2026');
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
   const lot=[1,2,3,4,5].map(i=>String(r['lot_'+i+'_numero']||r['lot'+i+'_numero']||'')).join('/');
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
 if(year===2026){
  const res=await tabular2026.load(code);
  return {ventes:extract(res.lignes,year,code),nombre_lignes:res.total_lignes,
   annee:year,code,source:tabular2026.SOURCE.url,disponible:true,couverture:'semestre_1'};
 }
 if(year<2021)return {annee:year,code,ventes:[],nombre_lignes:0,
  disponible:false,motif:'Année disponible uniquement en archive communale agrégée'};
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
 code=String(code||'').trim().toUpperCase();
 if(!valid(code))throw Object.assign(Error('Code INSEE invalide'),{status:400});
 return ttl('town:'+code,async()=>{
  const contemporary=YEARS.filter(y=>y>=2021);
  const [results,archive]=await Promise.all([
   Promise.allSettled(contemporary.map(y=>yearFile(y,code))),
   historical.many([code]).catch(e=>({par_commune:{},sources:[],
    erreurs:[{annee:2019,erreur:e.message},{annee:2020,erreur:e.message}]}))
  ]);
  const errors=results.map((r,i)=>r.status==='rejected'?
   {annee:contemporary[i],erreur:String(r.reason.message||r.reason)}:null).filter(Boolean);
  const files=results.filter(x=>x.status==='fulfilled').map(x=>x.value);
  const published=files.filter(x=>x.disponible);
  const old=archive.par_commune?.[code]||{};
  if(!published.length&&!Object.keys(old).length)
   throw Error('Aucun historique de ventes DVF accessible pour cette commune. Aucune valeur n’est inventée : certaines communes ne disposent pas de transactions publiées.');
  const sales=published.flatMap(x=>x.ventes).sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
  const periods={};
  for(const y of YEARS){
   if(y<=2020){
    periods[y]=old[y]?'agrégé':archive.erreurs?.some(x=>x.annee===y)?'erreur':'non_publié';
   }else{
    const found=results[contemporary.indexOf(y)];
    periods[y]=found.status==='rejected'?'erreur':found.value.disponible?
     y===2021?'semestre_2':y===2026?'semestre_1':'disponible':'non_publié';
   }
  }
  return {statut:'disponible',code_insee:code,ventes:sales,annees:YEARS,
   periodes:periods,erreurs:[...errors,...(archive.erreurs||[])],
   historique_agrege:old,sources_historique:archive.sources||[],
   volumes:Object.fromEntries(YEARS.map(y=>[y,y<=2020?(old[y]?.mutations??null):sales.filter(s=>s.annee===y).length])),
   source:SOURCE,maj:'Ventes individuelles géolocalisées 2021–2026 ; 2019 et 2020 issus des indicateurs communaux historiques agrégés (Boris Mericskay, ODbL). Les prix par typologie ne sont pas publiés pour 2019 et 2020.'};
 },30*60000);
}
function overlayHistorical(series,kind,hist){
 for(const year of [2019,2020]){
  const h=hist?.[year];
  if(!h)continue;
  const count=Number(h[kind]);
  if(!Number.isFinite(count)||count<0)continue;
  series.annees[year]={
   ...series.annees[year],count,prix_median:null,prix_moyen:null,
   types:Object.fromEntries(TYPES.map(t=>[t,{
    count:null,prix_median:null,prix_moyen:null,non_ventile:true
   }])),semestres:{},source:'historique_agrege',ventilation_pieces:false,
   prix_moyen_global_tous_logements:h.prix_moyen_m2_tous_logements??null
  };
  series.count+=count;
 }
 series.perimetre_prix='Les prix moyens/medians par typologie ne comprennent que les transactions individuelles (2021–2026).';
 return series;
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
  appartements:overlayHistorical(summariseType(full,'appartements'),'appartements',d.historique_agrege),
  maisons:overlayHistorical(summariseType(full,'maisons'),'maisons',d.historique_agrege)};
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
 code=String(code||'').trim().toUpperCase();
 if(!valid(code))throw Object.assign(Error('Code INSEE invalide'),{status:400});
 const {epci:group,communes}=await members(code);
 if(!group)return {statut:'indisponible',code_insee:code,raison:'EPCI non identifié pour cette commune'};
 const large=communes.length>45;
 const years=large?[2025]:YEARS.filter(y=>y>=2021);
 return ttl('epci:'+group.code+':'+years.join(','),async()=>{
  const all=[],errors=[],periods={},rawResults=[];
  const archivePromise=historical.many(communes.map(c=>c.code))
   .catch(e=>({par_commune:{},erreurs:[{annee:2019,erreur:e.message},{annee:2020,erreur:e.message}],sources:[]}));
  const tasks=communes.flatMap(c=>years.map(y=>({code:c.code,year:y})));
  // Les lots de 6 lancés successivement retenaient l'ensemble de la
  // comparaison EPCI jusqu'au retour du plus lent de chaque lot.
  // Une file de travailleurs bornée limite la concurrence sans bloquer
  // le lancement de la tâche suivante dès qu'une requête est terminée.
  let cursor=0;
  await Promise.all(Array.from({length:Math.min(10,tasks.length)},async()=>{
   while(cursor<tasks.length){
    const t=tasks[cursor++];
    try{rawResults.push(await yearFile(t.year,t.code))}
    catch(error){errors.push({code:t.code,annee:t.year,erreur:String(error?.message||error)})}
   }
  }));
  for(const y of years){
   const matched=rawResults.filter(x=>x.annee===y);
   const complete=matched.length===communes.length&&matched.every(x=>x.disponible);
   periods[y]=complete?(y===2021?'semestre_2':y===2026?'semestre_1':'disponible'):'incomplet';
   if(!complete)continue;
   all.push(...matched.flatMap(x=>x.ventes));
  }
  if(large)for(const y of [2021,2022,2023,2024,2026])periods[y]='non_calculé';
  const archives=await archivePromise,old={};
  for(const year of [2019,2020]){
   const rows=communes.map(c=>archives.par_commune?.[c.code]?.[year]).filter(Boolean);
   if(rows.length!==communes.length){
    periods[year]=archives.erreurs?.some(x=>x.annee===year)?'erreur':'incomplet';
    continue;
   }
   const maisons=rows.reduce((s,x)=>s+x.maisons,0),appartements=rows.reduce((s,x)=>s+x.appartements,0),
    mutations=rows.reduce((s,x)=>s+x.mutations,0);
   const priced=rows.filter(x=>Number.isFinite(x.prix_moyen_m2_tous_logements));
   old[year]={annee:year,mutations,maisons,appartements,
    prix_moyen_m2_tous_logements:priced.length===rows.length&&mutations>0?
     priced.reduce((s,x)=>s+x.prix_moyen_m2_tous_logements*x.mutations,0)/mutations:null,
    source_niveau:'epci_agrégation_des_communes',source_nom:historical.SOURCE.nom};
   periods[year]='agrégé';
  }
  // Ne jamais présenter comme zéro vente un EPCI dont aucun millésime
  // complet n'a pu être chargé. L'interface conserve alors l'erreur source.
  if(!all.length&&!Object.keys(old).length&&!Object.values(periods).some(x=>['disponible','semestre_1','semestre_2','agrégé'].includes(x)))
   return {statut:'indisponible',code_insee:code,epci:group,
    communes_total:communes.length,periodes:periods,
    raison:'Aucun millésime EPCI complet disponible pour une comparaison fiable.',
    erreurs:[...errors.slice(0,20),...(archives.erreurs||[])]};
  return {statut:'disponible',code_insee:code,epci:group,
   communes_total:communes.length,partiel:large,
   avertissement:large?'EPCI de grande taille : les transactions détaillées sont calculées pour 2025 seulement, avec les archives agrégées 2019–2020 pour l’historique.':null,
   annees:YEARS,periodes:periods,erreurs:[...errors.slice(0,20),...(archives.erreurs||[])],
   historique_agrege:old,sources_historique:archives.sources||[],
   appartements:overlayHistorical(summariseType(all,'appartements'),'appartements',old),
   maisons:overlayHistorical(summariseType(all,'maisons'),'maisons',old),
   source:SOURCE};
 },60*60000);
}
module.exports={commune,epci,town,yearFile,extract,summariseType,summarize,members,YEARS,SOURCE};
