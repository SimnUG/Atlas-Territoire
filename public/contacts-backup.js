'use strict';
/* Sauvegarde/ restauration d'Atlas Contacts sans serveur et sans abonnement.
 * On conserve les photos en base64, contrairement à l'export XLSX.
 * La date du fichier ne dit rien sur la date de modification d'une fiche.
 * Une sauvegarde antérieure au suivi des modifications reste lisible.
 */
(function(){
 const MAX_CONTACTS=10000,MAX_SIZE=45*1024*1024;
 const stamp=c=>Number.isSafeInteger(c.updatedAt)&&c.updatedAt>0&&c.updatedAt<=Date.now()+60000?c.updatedAt:0;
 function validate(items){
  if(!Array.isArray(items)||items.length>MAX_CONTACTS)throw Error('Liste de contacts invalide ou trop volumineuse.');
  const result=[];
  const ids=new Set();
  for(const entry of items){
   if(!entry||typeof entry!=='object'||Array.isArray(entry))throw Error('Fiche contact invalide.');
   const get=(field,max)=>{const s=entry[field]??'';if(typeof s!=='string'||s.length>max)
    throw Error('Champ '+field+' invalide.');return s.trim()};
   const contact={
    id:get('id',140),nom:get('nom',160),organisation:get('organisation',160),
    commune:get('commune',100),departement:get('departement',2),
    email:get('email',254),telephone:get('telephone',40),
    information:get('information',5000),photo:get('photo',150000)
   };
   if(!contact.id||!contact.nom||!contact.commune||!['44','85'].includes(contact.departement))
    throw Error('Une fiche est incomplète (identifiant, nom, commune, département).');
   if(contact.photo&&!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(contact.photo))
    throw Error('Photo de sauvegarde invalide.');
   if(stamp(entry))contact.updatedAt=entry.updatedAt;
   if(ids.has(contact.id))throw Error('Identifiant de contact en double dans la sauvegarde.');
   ids.add(contact.id);result.push(contact);
  }
  return result;
 }
 function data(contacts){
  return JSON.stringify({format:'atlas-contacts-backup',version:1,
   createdAt:new Date().toISOString(),contacts:validate(contacts)},null,2);
 }
 function download(contacts){
  const payload=data(contacts);
  const objectUrl=URL.createObjectURL(new Blob([payload],{type:'application/json;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=objectUrl;link.download='Atlas-Contacts-Sauvegarde-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(objectUrl),2500);
 }
 async function read(file){
  if(!file||file.size>MAX_SIZE)throw Error('Fichier absent ou supérieur à 45 Mo.');
  const raw=await file.text();
  let obj;try{obj=JSON.parse(raw)}catch{throw Error('Fichier JSON illisible.')}
  if(!obj||obj.format!=='atlas-contacts-backup'||obj.version!==1)throw Error('Il ne s’agit pas d’une sauvegarde Atlas Contacts compatible.');
  return validate(obj.contacts);
 }
 function merge(current,archived){
  const contacts=current.slice(),positions=new Map(current.map((x,i)=>[x.id,i]));
  let added=0,updated=0;
  for(const entry of archived){
   if(!positions.has(entry.id)){
    positions.set(entry.id,contacts.length);contacts.push(entry);added++;continue;
   }
   const i=positions.get(entry.id),local=contacts[i];
   if(stamp(entry)<=stamp(local))continue;
   // Un champ vide dans une sauvegarde ne supprime pas une donnée locale.
   const next={...local,updatedAt:entry.updatedAt};
   for(const k of ['nom','organisation','commune','departement','email','telephone','information','photo']){
    if(entry[k])next[k]=entry[k];
   }
   contacts[i]=next;updated++;
  }
  return {contacts,added,updated,ignored:archived.length-added-updated};
 }
 window.AtlasContactsBackup={download,read,merge,validate};
})();
