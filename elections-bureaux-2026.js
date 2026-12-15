'use strict';
/* Résultats municipaux 2026 par bureau de vote, à la demande.
 * Source : ministère de l'Intérieur, CSV officiels data.gouv.fr.
 * Priorité aux agrégats locaux du 44 et du 85. Si absents, une seule passe
 * par tour dans chaque CSV, sans conserver les lignes nationales en mémoire.
 */
const official=require('./elections-2026-live');
const fs=require('node:fs/promises');
const path=require('node:path');
const gunzip=require('node:util').promisify(require('node:zlib').gunzip);
const {supported}=require('./scope-44-85');
const PREPARED_DIR=path.join(__dirname,'data','archives-44-85','bureaux-2026');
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
function indexBureaux(text,tour,accept=supported){
 const first=String(text).split(/\r?\n/,1)[0]||'';
 const delim=[';','\t',','].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
 let header=null,deptIndex=-1,communeIndex=-1,bvIndex=-1,lines=0;
 const index=new Map();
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
  const code=commune.length===5&&commune.startsWith(dept)?commune:dept+commune.padStart(length,'0');
  if(!valid(code)||!accept(code))return;
  const bv=String(parts[bvIndex]||'').trim();
  if(!bv)return;
  const row=Object.fromEntries(header.map((h,i)=>[h,parts[i]??'']));
  const parsed=official.parseRound(row,tour);
  if(!parsed||parsed.code!==code)return;
  if(!index.has(code))index.set(code,new Map());
  const offices=index.get(code);
  if(offices.has(bv))throw Error('Doublon de bureau '+bv+' dans la commune '+code);
  offices.set(bv,{
    code:bv,inscrits:parsed.inscrits,votants:parsed.votants,
    abstentions:parsed.abstentions,exprimes:parsed.exprimes,
    blancs:parsed.blancs,nuls:parsed.nuls,candidats:parsed.candidats
  });
 });
 if(!header)throw Error('Colonnes code de commune ou code BV absentes');
 for(const [code,offices] of index){
  index.set(code,[...offices.values()].sort((a,b)=>a.code.localeCompare(b.code,'fr',{numeric:true})));
 }
 return index;
}
function parseBureaux(text,tour,code){
 return indexBureaux(text,tour,x=>x===code).get(code)||[];
}
async function loadFile(source){
 const r=await fetch(BASE+source.id,{signal:AbortSignal.timeout(90000),
   headers:{Accept:'text/csv,application/octet-stream;q=0.9,*/*;q=0.5'}});
 if(!r.ok)throw Error('Fichier par bureau '+source.tour+' : HTTP '+r.status);
 const bytes=await r.arrayBuffer();
 if(bytes.byteLength<10000||bytes.byteLength>90000000)throw Error('Fichier bureaux incomplet ou trop volumineux');
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
 catch(_){return new TextDecoder('windows-1252').decode(bytes)}
}
async function localIndex(source){
 const previous=cache.get(source.tour);
 if(previous&&previous.until>Date.now())return previous.promise;
 const promise=loadFile(source).then(text=>{
  const index=indexBureaux(text,source.tour);
  if(!index.size)throw Error('Aucun bureau de vote reconnu en Loire-Atlantique ou en Vendée');
  return index;
 });
 cache.set(source.tour,{promise,until:Date.now()+TTL});
 try{return await promise}catch(e){cache.delete(source.tour);throw e}
}
function report(code,outcomes){
 const tours=[],errors=[];
 for(let i=0;i<outcomes.length;i++){
  const r=outcomes[i];
  if(r.status==='fulfilled'){
   if(r.value.bureaux.length)tours.push({annee:2026,tour:r.value.source.tour,bureaux:r.value.bureaux,source:r.value.source.url});
  }else errors.push('Tour '+FILES[i].tour+' : '+r.reason.message);
 }
 return {statut:tours.length?'disponible':'indisponible',code_insee:code,tours,
  ...(errors.length?{partiel:true,erreurs:errors}:{}),
  erreur:tours.length?null:errors.join('; ')||'Aucun détail par bureau trouvé pour la commune dans les fichiers officiels.',
  sources:FILES.map(f=>({annee:2026,tour:f.tour,url:f.url})),
  note:'Bureaux de vote agrégés officiels, sans adresse précise de bureau ni données sur les électeurs'};
}
async function prepared(code,directory=PREPARED_DIR){
 if(!supported(code))return null;
 try{
  const packed=await fs.readFile(path.join(directory,code+'.json.gz'));
  const item=JSON.parse(await gunzip(packed,{maxOutputLength:8*1024*1024}));
  if(item?.code_insee===code&&item.statut==='disponible'&&!item.partiel&&item.tours?.length&&
   item.tours.every(t=>t.annee===2026&&FILES.some(f=>f.tour===t.tour&&t.source===f.url)&&t.bureaux?.length))return item;
 }catch(_){/* Repli sur les deux fichiers officiels si l'index manque. */}
 return null;
}
async function get(code){
 code=String(code||'').toUpperCase();
 if(!valid(code))throw Object.assign(Error('Code INSEE invalide'),{status:400});
 const local=await prepared(code);
 if(local)return local;
 const outcomes=await Promise.allSettled(FILES.map(async source=>({source,
  bureaux:supported(code)?(await localIndex(source)).get(code)||[]:
   parseBureaux(await loadFile(source),source.tour,code)})));
 return report(code,outcomes);
}
module.exports={get,parseBureaux,FILES,indexBureaux,localIndex,report,prepared};
