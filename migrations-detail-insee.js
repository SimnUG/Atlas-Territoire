'use strict';
/* INSEE RP2023 MIGCOM — traitement en flux, pondéré par IPONDI.
 * Source : https://www.insee.fr/fr/statistiques/9004805
 * Ne persiste pas de données individuelles. Une analyse calculée par commune
 * n'inclut que des totaux statistiques agrégés, mis en cache temporairement.
 */
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const communesNoms=require('./communes-noms');
const readline=require('node:readline');
const {Readable}=require('node:stream');
const {pipeline}=require('node:stream/promises');
const {promisify}=require('node:util');
const gunzip=promisify(require('node:zlib').gunzip);
const {supported}=require('./scope-44-85');
const PREPARED_DIR=path.join(__dirname,'data','archives-44-85','migrations-2023');
const URL='https://www.insee.fr/fr/statistiques/fichier/9004805/RP2023_migcom.zip';
const SOURCE={nom:'INSEE — RP2023, fichier détail MIGCOM',url:'https://www.insee.fr/fr/statistiques/9004805',millesime:2023,ponderation:'IPONDI',geographie:'2025'};
const CACHE=new Map();
const DATA_DIR=path.join(__dirname,'public','data');
const RUNTIME_CACHE_DIR=path.join(os.tmpdir(),'atlas-insee-migcom-agregats-2023');
function runtimeCacheFile(code){return path.join(RUNTIME_CACHE_DIR,'migration-'+code+'.json')}
// La source INSEE MIGCOM est nationale. Télécharger l'archive UNE fois
// par instance et la réutiliser pour les communes successives, sans
// conserver les lignes individuelles dans la base du site.
let sharedZipPromise=null;
const SHARED_ZIP=path.join(os.tmpdir(),'atlas-insee-rp2023-migcom.zip');
async function sharedZip(){
 const supplied=process.env.MIGCOM_ZIP;
 if(supplied&&fs.existsSync(supplied))return supplied;
 if(sharedZipPromise)return sharedZipPromise;
 sharedZipPromise=(async()=>{
  if(fs.existsSync(SHARED_ZIP)&&(await fs.promises.stat(SHARED_ZIP)).size>50000)
   return SHARED_ZIP;
  const target=SHARED_ZIP+'.part-'+process.pid;
  try{
   const response=await fetch(URL,{signal:AbortSignal.timeout(175000),headers:{Accept:'application/zip'}});
   if(!response.ok||!response.body)throw Error('Téléchargement INSEE HTTP '+response.status);
   let read=0;
   const {Transform}=require('node:stream');
   const limiter=new Transform({transform(chunk,_enc,cb){
    read+=chunk.length;
    if(read>320*1024*1024)cb(Error('Archive INSEE trop volumineuse'));
    else cb(null,chunk);
   }});
   await pipeline(Readable.fromWeb(response.body),limiter,fs.createWriteStream(target));
   if(read<50000)throw Error('Archive INSEE téléchargée incomplète');
   await fs.promises.rename(target,SHARED_ZIP);
   return SHARED_ZIP;
  }finally{await fs.promises.rm(target,{force:true}).catch(()=>{})}
 })().catch(e=>{sharedZipPromise=null;throw e});
 return sharedZipPromise;
}
function precomputed(code){
 for(const file of [
  path.join(DATA_DIR,'migrations-'+code+'.json'),runtimeCacheFile(code)]){
  try{
   const obj=JSON.parse(fs.readFileSync(file,'utf8'));
   if(obj?.code_insee===code&&obj.statut==='disponible'&&obj.source?.millesime===2023)return obj;
  }catch(_){}
 }
 return null;
}
async function rememberAggregate(code,aggregate){
 try{
  await fs.promises.mkdir(RUNTIME_CACHE_DIR,{recursive:true});
  const filename=runtimeCacheFile(code),temp=filename+'.'+process.pid+'.tmp';
  await fs.promises.writeFile(temp,JSON.stringify(aggregate),'utf8');
  await fs.promises.rename(temp,filename);
 }catch(_){/* Cache facultatif : le calcul renvoie quand même les valeurs officielles */ }
}
const GROUPS={
 csp:[['6','Ouvriers'],['4','Professions intermédiaires'],['5','Employés'],['12','Chômeurs'],['21','Retraités'],['3','Cadres et professions intellectuelles supérieures'],['2','Artisans, commerçants, chefs d’entreprise'],['1','Agriculteurs exploitants'],['autres','Autres personnes']],
 age:[['00','Moins de 15 ans'],['15','15 à 19 ans'],['20','20 à 24 ans'],['25','25 à 39 ans'],['40','40 à 54 ans'],['55','55 à 64 ans'],['65','65 à 79 ans'],['80','80 ans ou plus']],
 occupation:[['10','Propriétaire'],['21','Locataire du parc privé (non HLM)'],['22','Locataire du parc social (HLM)'],['23','Locataire meublé / hôtel'],['30','Logé gratuitement']],
 menage:[['1','1 personne'],['2','2 personnes'],['3','3 personnes'],['4','4 personnes'],['5','5 personnes'],['6','6 personnes ou plus']]
};
const sum=(obj,key,v)=>{obj[key]=(obj[key]||0)+v};
function profile(cross=false){return{total:0,csp:{},age:{},occupation:{},menage:{},byCsp:cross?{}:null}}
function addProfile(p,f,w){
 p.total+=w;
 const csp=f.TACTM==='12'?'12':f.TACTM==='21'?'21':/^[1-6]$/.test(f.GSM)?f.GSM:'autres';
 sum(p.csp,csp,w);
 if(p.byCsp){if(!p.byCsp[csp])p.byCsp[csp]=profile(false);addProfile(p.byCsp[csp],f,w)}
 if(GROUPS.age.some(([c])=>c===f.AGEMEN8))sum(p.age,f.AGEMEN8,w);
 if(GROUPS.occupation.some(([c])=>c===f.STOCD))sum(p.occupation,f.STOCD,w);
 if(GROUPS.menage.some(([c])=>c===f.NPERR))sum(p.menage,f.NPERR,w);
}
function output(p){
 const rows={};
 for(const [kind,groups] of Object.entries(GROUPS)){
  rows[kind]=groups.map(([code,label])=>({code,label,valeur:p[kind][code]||0}))
   .filter(x=>x.valeur>0);
 }
return {total:p.total,distributions:rows,...(p.byCsp?{parCsp:Object.fromEntries(Object.entries(p.byCsp).map(([k,v])=>[k,output(v)]))}:{})};
}
function openZip(file){
 const yauzl=require('yauzl');
 return new Promise((resolve,reject)=>yauzl.open(file,{lazyEntries:true,autoClose:true},(e,zip)=>e?reject(e):resolve(zip)));
}
function csvEntry(zip){
 return new Promise((resolve,reject)=>{
  let resolved=false;
  zip.once('error',reject);
  zip.on('entry',e=>{
   if(!/\.csv$/i.test(e.fileName)){zip.readEntry();return}
   zip.openReadStream(e,(err,stream)=>{if(err)reject(err);else{resolved=true;resolve(stream)}});
  });
  zip.once('end',()=>{if(!resolved)reject(Error('Aucun fichier CSV dans MIGCOM'))});
  zip.readEntry();
 });
}
function parseRow(line,columns){
 const vals=line.split(';');
 const o={};
 for(const [key,i] of Object.entries(columns))o[key]=vals[i]||'';
 return o;
}
function aggregate(code,{all,movers,flows,movement}){
 const origins={};
 const sorted=[...flows.entries()].sort((a,b)=>b[1].total-a[1].total);
 for(const [key,value] of sorted)origins[key]=output(value);
 return {statut:'disponible',source:SOURCE,code_insee:code,total:all.total,
   memeLogement:movement['1']||0,intra:movement['2']||0,
   horsOrdinaire:movement['0']||0,
   repartition:Object.fromEntries(Object.entries(movement).filter(([k])=>/^[0-9]$/.test(k))),
   mobiles:output(movers),profilsParOrigine:origins,
   note:'Comptages pondérés des personnes de 1 an ou plus, caractéristiques du ménage observées à la date du recensement. Effectifs arrondis uniquement à l’affichage.'};
}
// Les lignes MIGCOM sont triées par commune. Ne conserver les profils que
// d'une commune à la fois, que l'on traite une adresse ou les deux départements.
async function* aggregateRows(lines,only=null,minRows=0){
 let columns,code,stats,count=0;
 for await(const line of lines){
  if(!columns){
   const h=line.replace(/^\uFEFF/,'').split(';');
   if(!h.includes('COMMUNE')||!h.includes('IPONDI')||!h.includes('IRAN'))continue;
   columns={};
   for(const key of ['COMMUNE','DCRAN','IPONDI','IRAN','GSM','TACTM','AGEMEN8','STOCD','NPERR']){
    columns[key]=h.indexOf(key);if(columns[key]<0)throw Error('Variable INSEE absente : '+key);
   }
   continue;
  }
  count++;
  const current=columns.COMMUNE===0?line.slice(0,5):line.split(';',columns.COMMUNE+1)[columns.COMMUNE];
  if(!current||columns.COMMUNE===0&&line[5]!==';')continue;
  if(only&&stats&&current>only)break;
  if(only?current!==only:!supported(current))continue;
  if(code&&current<code)throw Error('MIGCOM non trié par commune');
  const f=parseRow(line,columns);
  const w=Number(f.IPONDI.replace(',','.'));
  if(!Number.isFinite(w)||w<=0||!/^\d$/.test(f.IRAN))continue;
  if(code!==current){
   if(stats)yield aggregate(code,stats);
   code=current;
   stats={all:profile(),movers:profile(true),flows:new Map(),movement:{}};
  }
  const {all,movers,flows,movement}=stats;
  addProfile(all,f,w);
  sum(movement,f.IRAN,w);
  if(!/^[2-9]$/.test(f.IRAN))continue;
  addProfile(movers,f,w);
  const origin=f.IRAN==='2'?code:f.DCRAN;
  if(!origin)continue;
  if(!flows.has(origin))flows.set(origin,profile(true));
  addProfile(flows.get(origin),f,w);
 }
 if(!columns||count<minRows)throw Error('MIGCOM tronqué ou schéma illisible');
 if(stats)yield aggregate(code,stats);
}
async function* compileArchive(filename,only=null){
 const zip=await openZip(filename);
 try{
  const stream=await csvEntry(zip);
  const lines=readline.createInterface({input:stream,crlfDelay:Infinity});
  // L'INSEE annonce 17 515 462 observations pour ce millésime national.
  // Une compilation intégrale incomplète ne doit jamais être publiée.
  yield* aggregateRows(lines,only,only?10000:17515462);
 }finally{zip.close()}
}
async function compileZip(filename,code){
 for await(const item of compileArchive(filename,code))return item;
 throw Error('Aucune observation pour la commune '+code);
}
async function prepared(code,directory=PREPARED_DIR){
 if(!supported(code))return null;
 try{
  const packed=await fs.promises.readFile(path.join(directory,code+'.json.gz'));
  const item=JSON.parse(await gunzip(packed,{maxOutputLength:80*1024*1024}));
  if(item?.code_insee===code&&item.source?.millesime===SOURCE.millesime&&
     item.statut==='disponible'&&item.total>0&&item.mobiles&&item.profilsParOrigine)return item;
 }catch(_){/* L’archive nationale reste utilisable si l’index est absent. */}
 return null;
}
async function detail(code){
 if(!/^(?:\d{5}|2[AB]\d{3})$/i.test(code))throw Error('Commune invalide');
 const saved=precomputed(code);if(saved)return saved;
 const hit=CACHE.get(code);
 if(hit&&hit.until>Date.now())return hit.value;
 let fromIndex=false;
 const promise=(async()=>{
  const local=await prepared(code);
  if(local){fromIndex=true;return local}
  const filename=await sharedZip();
  return compileZip(filename,code);
 })();
 CACHE.set(code,{value:promise,until:Date.now()+180000});
 try{
  const result=await promise;
  if(fromIndex){CACHE.delete(code);return result}
  CACHE.set(code,{value:result,until:Date.now()+12*3600000});
  await rememberAggregate(code,result);
  if(CACHE.size>10)CACHE.delete(CACHE.keys().next().value);
  return result;
 }catch(e){CACHE.delete(code);throw e}
}
// Le fichier MIGCOM ne contient que des codes : les noms viennent du Code officiel géographique.
async function detailNomme(code){
 const result=await detail(code);
 if(!result?.profilsParOrigine)return result;
 return {...result,noms:communesNoms.pour(Object.keys(result.profilsParOrigine))};
}
module.exports={detail:detailNomme,GROUPS,SOURCE,precomputed,compileZip,compileArchive,aggregateRows,prepared,sharedZip};
