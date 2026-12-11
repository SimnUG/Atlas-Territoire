'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const semaine=7*86400000;
function cle(url){
 const u=new URL(url);
 if(['www.seloger.com','seloger.com'].includes(u.hostname)){
  const id=/^\/annonces?\//i.test(u.pathname)&&u.pathname.match(/\/([A-Z0-9]{6,20})(?:\.htm[l]?)?\/?$/i)?.[1];
  if(id)return 'bien:seloger:'+id.toUpperCase();
  u.searchParams.sort();
  return (/^\/(?:recherche|classified-search|list|immobilier)(?:\/|\.|$)/i.test(u.pathname)?'liste:seloger:':'seloger:')+createHash('sha256').update(u.pathname+'?'+u.searchParams.toString()).digest('hex');
 }
 if(!['www.leboncoin.fr','leboncoin.fr'].includes(u.hostname))return null;
 const id=u.pathname.match(/^\/(?:ad\/)?ventes_immobilieres\/(\d{6,14})(?:\.htm)?\/?$/)?.[1];
 if(id)return 'bien:'+id;
 if(!/^\/recherche\/?$/.test(u.pathname))return null;
 u.searchParams.sort();
 return 'liste:'+createHash('sha256').update(u.searchParams.toString()).digest('hex');
}
function ouvrir(file,initial){
 const db=new DatabaseSync(file);
 db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS annonces (cle TEXT PRIMARY KEY,date INTEGER NOT NULL,contenu TEXT)');
 const put=db.prepare('INSERT INTO annonces VALUES(?,?,?) ON CONFLICT(cle) DO UPDATE SET date=excluded.date, contenu=excluded.contenu WHERE annonces.date<=excluded.date');
 const get=db.prepare('SELECT date,contenu FROM annonces WHERE cle=? AND date>=?');
 const trim=db.prepare('DELETE FROM annonces WHERE date<? OR cle IN (SELECT cle FROM annonces ORDER BY date DESC LIMIT -1 OFFSET 5000)');
 function ecrire(key,data,date=Date.now()){
  if(!key||!Number.isFinite(date)||date<Date.now()-semaine||date>Date.now()+60000)return;
  db.exec('BEGIN IMMEDIATE');
  try{
   if(data?.statut==='selection_annonce'){
    const refs=[];
    for(const row of data.annonces){
     const id=cle(row.url);if(!id?.startsWith('bien:'))continue;
     refs.push({url:row.url,titre:row.titre,commune:row.commune,prix:row.prix});
     put.run(id,date,JSON.stringify(row.fiche));
    }
    put.run(key,date,JSON.stringify(refs));
   }else put.run(key,date,data?JSON.stringify(data):null);
   trim.run(Date.now()-semaine);db.exec('COMMIT');
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 function lire(key){
  const cutoff=Date.now()-semaine;
  const entry=get.get(key,cutoff);if(!entry?.contenu)return null;
  const data=JSON.parse(entry.contenu),date=new Date(entry.date).toISOString();
  if(!Array.isArray(data))return {...data,date_index:date};
  const annonces=data.flatMap(row=>{
   const ad=get.get(cle(row.url),cutoff);
   return ad?.contenu?[{...row,fiche:{...JSON.parse(ad.contenu),date_index:new Date(ad.date).toISOString()}}]:[];
  });
  return {statut:'selection_annonce',champs:{},annonces,date_index:date,message:annonces.length?'Choisissez le bien à analyser.':'Aucun bien disponible pour cette recherche.'};
 }
 for(const lot of [initial].flat()){
  if(lot?.key?.startsWith('liste:')&&Array.isArray(lot.rows))ecrire(lot.key,{statut:'selection_annonce',annonces:lot.rows},lot.date);
 }
 return {lire,ecrire,fermer:()=>db.close()};
}
let instance;
function index(){
 if(!instance){
  const folder=path.join(__dirname,'.foncier');fs.mkdirSync(folder,{recursive:true});
  const sources=[process.env.ATLAS_INDEX_ANNONCES_INITIAL,process.env.ATLAS_INDEX_SELOGER_INITIAL];
  const initial=sources.filter(Boolean).map(env=>JSON.parse(require('node:zlib').gunzipSync(Buffer.from(env,'base64'),{maxOutputLength:1000000}).toString()));
  instance=ouvrir(process.env.NODE_TEST_CONTEXT?':memory:':path.join(folder,'annonces-public.sqlite'),process.env.NODE_TEST_CONTEXT?null:initial);
 }
 return instance;
}
module.exports={cle,ouvrir,index};
