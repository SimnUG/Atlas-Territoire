'use strict';
/* Résultats municipaux 2026 par bureau de vote, à la demande.
 * Source : ministère de l'Intérieur, CSV officiels data.gouv.fr.
 * Les fichiers volumineux ne sont lus que lorsqu'un utilisateur ouvre les
 * résultats détaillés : affichage immédiat des données communales.
 */
const official=require('./elections-2026-live');
const FILES=[
 {tour:1,id:'1428132c-ad5e-437e-a928-7c2a254e40eb',
  url:'https://www.data.gouv.fr/datasets/elections-municipales-2026-resultats-du-premier-tour'},
 {tour:2,id:'ac97f1d2-64b3-453e-90e6-485913aabd04',
  url:'https://www.data.gouv.fr/datasets/elections-municipales-2026-resultats-du-second-tour'}
];
const BASE='https://www.data.gouv.fr/api/1/datasets/r/';
const cache=new Map(),TTL=20*60*1000;
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const valid=code=>/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code||'');
function parseBureaux(text,tour,code){
 const first=String(text).split(/\r?\n/,1)[0]||'';
 const delim=[';','\t',','].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
 let header=null,deptIndex=-1,communeIndex=-1,bvIndex=-1,lines=0;
 const offices=new Map();
 official.forEachCsvRow(text,delim,parts=>{
  lines++;
  if(!header){
   if(lines>20)throw Error('En-têtes des bureaux de vote introuvables');
   const h=parts.map(norm);
   deptIndex=h.indexOf('code departement');communeIndex=h.indexOf('code commune');
   bvIndex=h.findIndex(x=>['code bv','code bureau','code bureau de vote','numero de bureau','bureau de vote'].includes(x));
   if(deptIndex>=0&&communeIndex>=0&&bvIndex>=0)header=parts;
   return;
  }
  const dept=String(parts[deptIndex]||'').trim().toUpperCase();
  const commune=String(parts[communeIndex]||'').trim();
  const length=dept.length===3?2:3;
  const target=dept+commune.padStart(length,'0');
  if(target!==code)return;
  const bv=String(parts[bvIndex]||'').trim();
  if(!bv)return;
  const row=Object.fromEntries(header.map((h,i)=>[h,parts[i]??'']));
  const parsed=official.parseRound(row,tour);
  if(!parsed)return;
  if(offices.has(bv))throw Error('Doublon de bureau '+bv+' dans la commune '+code);
  offices.set(bv,{
    code:bv,inscrits:parsed.inscrits,votants:parsed.votants,
    abstentions:parsed.abstentions,exprimes:parsed.exprimes,
    blancs:parsed.blancs,nuls:parsed.nuls,candidats:parsed.candidats
  });
 });
 if(!header)throw Error('Colonnes code de commune ou code BV absentes');
 return [...offices.values()].sort((a,b)=>a.code.localeCompare(b.code,'fr',{numeric:true}));
}
async function loadFile(source){
 const previous=cache.get(source.tour);
 if(previous&&previous.until>Date.now())return previous.promise;
 const promise=(async()=>{
  const r=await fetch(BASE+source.id,{signal:AbortSignal.timeout(90000),
    headers:{Accept:'text/csv,application/octet-stream;q=0.9,*/*;q=0.5'}});
  if(!r.ok)throw Error('Fichier par bureau '+source.tour+' : HTTP '+r.status);
  const bytes=await r.arrayBuffer();
  if(bytes.byteLength<10000||bytes.byteLength>90000000)throw Error('Fichier bureaux incomplet ou trop volumineux');
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
  catch(_){return new TextDecoder('windows-1252').decode(bytes)}
 })();
 cache.set(source.tour,{promise,until:Date.now()+TTL});
 try{return await promise}catch(e){cache.delete(source.tour);throw e}
}
async function get(code){
 code=String(code||'').toUpperCase();
 if(!valid(code))throw Object.assign(Error('Code INSEE invalide'),{status:400});
 const outcomes=await Promise.allSettled(FILES.map(async x=>({source:x,bureaux:parseBureaux(await loadFile(x),x.tour,code)})));
 const tours=[],errors=[];
 for(let i=0;i<outcomes.length;i++){
  const r=outcomes[i];
  if(r.status==='fulfilled'){
   if(r.value.bureaux.length)tours.push({annee:2026,tour:r.value.source.tour,bureaux:r.value.bureaux,source:r.value.source.url});
  }else errors.push('Tour '+FILES[i].tour+' : '+r.reason.message);
 }
 return {statut:tours.length?'disponible':'indisponible',code_insee:code,tours,
  erreur:tours.length?null:errors.join('; ')||'Aucun détail par bureau trouvé pour la commune dans les fichiers officiels.',
  sources:FILES.map(f=>({annee:2026,tour:f.tour,url:f.url})),
  note:'Bureaux de vote agrégés officiels, sans adresse précise de bureau ni données sur les électeurs'};
}
module.exports={get,parseBureaux,FILES};
