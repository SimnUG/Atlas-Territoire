'use strict';
/* Séries historiques communales DVF pour 2019 et 2020.
 * Dataset 2014-2024 Boris Mericskay (ODbL), publié sur data.gouv.fr.
 * Les colonnes Prixm2Moyen et PrixMoyen portent sur l'ensemble des biens
 * (maisons + appartements). Les prix par typologie ne sont PAS publiés.
 */
const DATASET='https://www.data.gouv.fr/api/1/datasets/indicateurs-immobiliers-par-commune-et-par-annee-prix-et-volumes-sur-la-periode-2014-2024/';
const SOURCE={
 nom:'Indicateurs immobiliers communaux historiques — Boris Mericskay, à partir de DVF géolocalisées DGFiP',
 url:'https://www.data.gouv.fr/datasets/indicateurs-immobiliers-par-commune-et-par-annee-prix-et-volumes-sur-la-periode-2014-2024',
 licence:'ODbL',
 regle:'Statistiques 2019–2020 par commune, mutations mono-ventes : volumes maisons et appartements, prix moyens et prix au m² uniquement tous types confondus. Non comparable directement aux prix par typologie calculés à partir des ventes 2021–2026.'
};
const YEARS=[2019,2020];
const geo=require('./dvf-communes-officielles');
let meta=null,metaUntil=0,metaPromise=null;
const stored=new Map();
const number=v=>{
 if(v===null||v===undefined||String(v).trim()==='')return null;
 const n=Number(String(v).trim().replace(/[\s\u00a0\u202f]/g,'').replace(',','.'));
 return Number.isFinite(n)?n:null;
};
function split(line,separator){
 const cells=[];let buf='',quoted=false;
 for(let i=0;i<line.length;i++){
  const c=line[i];
  if(c==='"'){if(quoted&&line[i+1]==='"'){buf+='"';i++}else quoted=!quoted}
  else if(c===separator&&!quoted){cells.push(buf.trim());buf=''}
  else buf+=c;
 }
 cells.push(buf.trim());
 return cells;
}
function parse(text,year){
 const lines=String(text||'').replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean);
 if(lines.length<200)throw Error('Archive '+year+' : trop peu de communes');
 const sep=lines[0].includes(';')?';':',';
 const fields=split(lines[0],sep).map(x=>x.toLowerCase().replace(/[^a-z0-9]/g,''));
 const col=(...choices)=>choices.map(c=>fields.indexOf(c)).find(i=>i>=0)??-1;
 const ix={
  code:col('inseecom','codeinsee','codecommune','codgeo','insee'),
  year:col('annee','year'),
  mutations:col('nbmutations','nbmutation'),
  house:col('nbmaisons','nbmaison'),
  apartment:col('nbapparts','nbappart','nbappartements'),
  avg:col('prixm2moyen','prixmoyenm2'),
  value:col('prixmoyen')
 };
 if(Object.values(ix).some(x=>x<0))throw Error('Colonnes historiques manquantes : '+JSON.stringify({fields,ix}));
 const found=new Map();
 for(let i=1;i<lines.length;i++){
  const cells=split(lines[i],sep);
  const code=String(cells[ix.code]||'').trim().toUpperCase();
  if(!/^(?:\d{5}|2[AB]\d{3})$/.test(code)||Number(cells[ix.year])!==year)continue;
  const mutations=number(cells[ix.mutations]),houses=number(cells[ix.house]),apartments=number(cells[ix.apartment]);
  const avg=number(cells[ix.avg]),value=number(cells[ix.value]);
  if(mutations===null||houses===null||apartments===null)continue;
  if(mutations<0||houses<0||apartments<0||houses+apartments>mutations+1)continue;
  found.set(code,{annee:year,code,mutations,maisons:houses,appartements:apartments,
   prix_moyen_m2_tous_logements:avg!==null&&avg>0?avg:null,
   prix_moyen_tous_logements:value!==null&&value>0?value:null,
   source_niveau:'commune',source_nom:SOURCE.nom});
 }
 if(found.size<15000)throw Error('Archive '+year+' : échantillon de communes anormal ('+found.size+')');
 return found;
}
async function metadata(){
 if(meta&&metaUntil>Date.now())return meta;
 if(metaPromise)return metaPromise;
 metaPromise=(async()=>{
  const r=await fetch(DATASET,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(18000)});
  if(!r.ok)throw Error('Métadonnées historiques : HTTP '+r.status);
  const j=await r.json(),files={};
  for(const year of YEARS){
   const resource=(j.resources||[]).find(x=>
    new RegExp('DVF_Communes_?'+year+'\\.csv','i').test(x.title||''));
   if(!resource?.url)throw Error('Archive DVF '+year+' introuvable dans le catalogue');
   const u=new URL(resource.url);
   if(u.protocol!=='https:'||!['static.data.gouv.fr','www.data.gouv.fr'].includes(u.hostname))
    throw Error('Hôte archive DVF non autorisé');
   files[year]={url:resource.url,id:resource.id};
  }
  meta=files;metaUntil=Date.now()+86400000;
  return files;
 })();
 try{return await metaPromise}
 finally{metaPromise=null}
}
async function load(year){
 if(!YEARS.includes(Number(year)))throw Error('Millésime historique non pris en charge');
 const prev=stored.get(year);
 if(prev?.until>Date.now())return prev.promise;
 const promise=(async()=>{
  const entries=await metadata(),resource=entries[year];
  const r=await fetch(resource.url,{headers:{Accept:'text/csv'},signal:AbortSignal.timeout(35000)});
  if(!r.ok)throw Error('Archive '+year+' : HTTP '+r.status);
  const size=Number(r.headers?.get?.('content-length')||0);
  if(size>6000000)throw Error('Archive '+year+' trop volumineuse');
  const csv=await r.text();
  if(csv.length>6000000)throw Error('Archive '+year+' trop volumineuse');
  return {year,rows:parse(csv,year),url:resource.url,source:SOURCE};
 })();
 stored.set(year,{promise,until:Date.now()+86400000});
 try{return await promise}catch(e){stored.delete(year);throw e}
}
function lookup(rows,code,year){
 const direct=rows.get(code);
 if(direct)return direct;
 const arr=geo.CITY_ARRONDISSEMENTS[code];
 if(!arr?.length)return null;
 const matches=arr.map(id=>rows.get(id));
 if(matches.some(x=>!x))return null;
 const mutations=matches.reduce((s,x)=>s+x.mutations,0),
  maisons=matches.reduce((s,x)=>s+x.maisons,0),
  appartements=matches.reduce((s,x)=>s+x.appartements,0);
 const prices=matches.filter(x=>Number.isFinite(x.prix_moyen_m2_tous_logements));
 return {annee:year,code,mutations,maisons,appartements,
  prix_moyen_m2_tous_logements:prices.length===matches.length&&mutations>0?
   prices.reduce((s,x)=>s+x.prix_moyen_m2_tous_logements*x.mutations,0)/mutations:null,
  prix_moyen_tous_logements:null,source_niveau:'agregation_des_arrondissements',
  source_nom:SOURCE.nom};
}
async function many(codes){
 const wanted=new Set(codes.map(x=>String(x).toUpperCase()));
 const results=await Promise.allSettled(YEARS.map(load));
 const entries={},errors=[];
 for(let i=0;i<YEARS.length;i++){
  const year=YEARS[i],r=results[i];
  if(r.status!=='fulfilled'){errors.push({annee:year,erreur:String(r.reason.message||r.reason)});continue}
  for(const code of wanted){
   if(!entries[code])entries[code]={};
   const value=lookup(r.value.rows,code,year);
   if(value)entries[code][year]=value;
  }
 }
 return {par_commune:entries,annees:YEARS,
  sources:results.filter(x=>x.status==='fulfilled').map(x=>({annee:x.value.year,url:x.value.url})),
  erreurs:errors,source:SOURCE};
}
module.exports={load,many,lookup,parse,metadata,SOURCE,YEARS};
