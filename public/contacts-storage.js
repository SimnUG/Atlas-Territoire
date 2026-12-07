'use strict';
/* Atlas Contacts — conservation locale redondante.
 * Garde l'ancien format pour migrer sans supprimer les contacts existants.
 * Les données restent sur ce navigateur tant qu'il ne les efface pas.
 */
(()=> {
 const LEGACY='atlas-contacts-local-v1';
 const SNAPSHOT='atlas-contacts-state-v2';
 const DBNAME='atlas-contacts-permanent-v1';
 const STORE='snapshots';
 function parse(raw){try{return JSON.parse(raw)}catch{return null}}
 function valid(value){return Array.isArray(value)&&value.every(c=>c&&typeof c==='object'&&!Array.isArray(c))}
 function readLocal(){
  let current=null,old=[];
  try{const x=parse(localStorage.getItem(SNAPSHOT));if(x&&valid(x.contacts)&&Number.isFinite(x.updatedAt))current=x}catch{}
  try{const x=parse(localStorage.getItem(LEGACY));if(valid(x))old=x}catch{}
  if(!current)return {version:2,updatedAt:0,contacts:old};
  // Préserver également les contacts d'une ancienne version si le snapshot est vide.
  if(!current.contacts.length&&old.length&&current.updatedAt===0)return {version:2,updatedAt:0,contacts:old};
  return current;
 }
 function openDB(){
  return new Promise((resolve,reject)=>{
   if(!('indexedDB' in window))return reject(Error('IndexedDB indisponible'));
   const request=indexedDB.open(DBNAME,1);
   request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE)};
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error||Error('Ouverture du stockage impossible'));
  });
 }
 async function readIndexed(){
  const db=await openDB();
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,'readonly');
   const request=tx.objectStore(STORE).get('contacts');
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error||Error('Lecture impossible'));
  })}finally{db.close()}
 }
 async function writeIndexed(snapshot){
  const db=await openDB();
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,'readwrite');
   tx.objectStore(STORE).put(snapshot,'contacts');
   tx.oncomplete=resolve;
   tx.onerror=()=>reject(tx.error||Error('Enregistrement impossible'));
   tx.onabort=()=>reject(tx.error||Error('Enregistrement annulé'));
  })}finally{db.close()}
 }
 let lastTimestamp=0;
 async function restore(){
  const local=readLocal();
  let selected=local;
  try{
   const disk=await readIndexed();
   if(disk&&valid(disk.contacts)&&Number.isFinite(disk.updatedAt)&&disk.updatedAt>local.updatedAt)selected=disk;
  }catch{}
  // La lecture n'écrase jamais un changement créé entre-temps.
  if(lastTimestamp>selected.updatedAt)return readLocal().contacts;
  try{
   if(selected.updatedAt>local.updatedAt){
    localStorage.setItem(SNAPSHOT,JSON.stringify(selected));
    localStorage.setItem(LEGACY,JSON.stringify(selected.contacts));
   }
  }catch{}
  if(selected.updatedAt===local.updatedAt&&valid(local.contacts))return local.contacts;
  return selected.contacts;
 }
 function save(contacts){
  if(!valid(contacts))return false;
  const stamp=Math.max(Date.now(),lastTimestamp+1,readLocal().updatedAt+1);
  const snapshot={version:2,updatedAt:stamp,contacts};
  // Ecriture synchrone avant confirmation à l'utilisateur.
  try{
   localStorage.setItem(SNAPSHOT,JSON.stringify(snapshot));
   localStorage.setItem(LEGACY,JSON.stringify(contacts));
   lastTimestamp=stamp;
  }catch(error){
   // La copie IndexedDB ne doit pas masquer un échec de sauvegarde.
   console.error('Atlas Contacts : sauvegarde locale impossible',error?.name||'Erreur');
   return false;
  }
  writeIndexed(snapshot).catch(()=>{/* localStorage garde la copie principale */});
  return true;
 }
 window.AtlasContactsStorage={save,restore,readLocal:()=>readLocal().contacts,storageKey:LEGACY};
})();