'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {evenement}=require('./public/foncier-apprentissage');

function ouvrir(fichier){
 const db=new DatabaseSync(fichier);
 db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS meta (base TEXT NOT NULL); CREATE TABLE IF NOT EXISTS retour (seq INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, contenu TEXT NOT NULL)');
 if(!db.prepare('SELECT base FROM meta LIMIT 1').get())db.prepare('INSERT INTO meta VALUES (?)').run(randomUUID());
 const {base}=db.prepare('SELECT base FROM meta LIMIT 1').get();
 const inserer=db.prepare('INSERT INTO retour(id,contenu) VALUES (?,?) ON CONFLICT(id) DO NOTHING');
 const lire=db.prepare('SELECT seq,contenu FROM retour WHERE seq>? ORDER BY seq LIMIT 13');
 function echanger(input){
  if(!Array.isArray(input.evenements)||input.evenements.length>12||!Number.isSafeInteger(input.apres)||input.apres<0)
   throw Object.assign(Error('Lot de retours invalide.'),{status:422});
  const events=input.evenements.map(evenement);
  if(events.some(e=>!e))throw Object.assign(Error('Retour de recherche invalide.'),{status:422});
  db.exec('BEGIN IMMEDIATE');
  try{
   for(const e of events)inserer.run(e.id,JSON.stringify(e));
   const apres=base===input.base?input.apres:0;
   const page=lire.all(apres),suite=page.length>12;
   if(suite)page.pop();
   db.exec('COMMIT');
   return {base,apres:page.at(-1)?.seq??apres,suite,evenements:page.map(r=>JSON.parse(r.contenu))};
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 return {echanger,fermer:()=>db.close()};
}
let instance;
module.exports={ouvrir,echanger(input){
 if(!instance){
  const dossier=path.join(__dirname,'.foncier');
  fs.mkdirSync(dossier,{recursive:true});
  instance=ouvrir(path.join(dossier,'retours-radar.sqlite'));
 }
 return instance.echanger(input);
}};
