'use strict';
// Instantané complet et autorisé, conservé par le fournisseur, jamais par Git.
// {complet:true,date:"2026-12-15T07:00:00Z",annonces:[
//   {url,champs:{type_bien,commune,code_postal,surface_terrain,...},date_publication:"2026-12-15"},
//   {url,retiree:true,date_retrait:"2026-12-15"}]}
// Les avis de retrait concernent le périmètre suivi. Une absence n'est pas un retrait.
const {idFiche}=require('./public/foncier-leboncoin');
const {criteres}=require('./public/veille-fonciere');
const {safeUrl,publicFetch}=require('./foncier-lien-public');
const calendrier=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'});
const jour=instant=>calendrier.format(instant);
const limite=16*1024*1024;

async function instantane(r,maintenant){
 if(r.status!==200||!/^application\/(?:[\w.+-]+\+)?json\b/i.test(r.headers.get('content-type')||'')||
    Number(r.headers.get('content-length'))>limite){
  await r.body?.cancel();
  throw Error('Flux indisponible');
 }
 const fragments=[];
 let taille=0;
 for await(const part of r.body){
  taille+=part.length;
  if(taille>limite)throw Error('Flux trop volumineux');
  fragments.push(part);
 }
 const doc=JSON.parse(Buffer.concat(fragments).toString('utf8'));
 const instant=Date.parse(doc?.date);
 if(doc?.complet!==true||!Array.isArray(doc.annonces)||doc.annonces.length>40000||
    !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d\d:\d\d)$/.test(doc.date)||
    !Number.isFinite(instant)||instant>maintenant)throw Error('Instantané incomplet');
 const date=jour(instant),fiches=new Map(),vus=new Set();
 const suivi={date,actives:0,nouvelles:0,retirees:0};
 for(const ligne of doc.annonces){
  const id=idFiche(ligne?.url);
  if(!id||vus.has(id))throw Error('Référence absente ou ambiguë');
  vus.add(id);
  if(ligne.retiree===true){
   fiches.set(id,null);
   if(ligne.date_retrait===date)suivi.retirees++;
   continue;
  }
  if(ligne.retiree!=null&&ligne.retiree!==false)throw Error('État incohérent');
  // Même filtrage et même liste de champs autorisés que dans le navigateur.
  const champs=criteres(ligne);
  if(!champs)continue;
  fiches.set(id,champs);
  suivi.actives++;
  if(ligne.date_publication===date)suivi.nouvelles++;
 }
 return {suivi,fiches,instant};
}

function creer({adresse,jeton,fetcher=publicFetch,maintenant=Date.now}={}){
 let source;
 try{
  if(adresse)source=safeUrl(adresse);
 }catch{}
 if(!source||/(?:^|\.)leboncoin\.fr$/i.test(source.hostname))return {rechercher:async()=>null,bilan:async()=>null};
 const headers={Accept:'application/json'};
 if(jeton)headers.Authorization='Bearer '+jeton;
 let courant,dernierJour,lecture,prochainEssai=0;
 async function actualiser(){
  try{
   const r=await fetcher(source,{headers,signal:AbortSignal.timeout(4500),redirect:'error'});
   const suivant=await instantane(r,maintenant());
   if(!courant||suivant.instant>courant.instant)courant=suivant;
  }catch{/* Jamais de corps fournisseur, de jeton ou d'URL dans les erreurs publiques. */}
 }
 async function etat(){
  const date=jour(maintenant());
  if(dernierJour!==date||courant?.suivi.date!==date&&maintenant()>=prochainEssai){
   dernierJour=date;
   prochainEssai=maintenant()+30*60000;
   lecture=actualiser();
  }
  await lecture;
  const perime=courant?.suivi.date!==jour(maintenant())||maintenant()-courant.instant>=86400000;
  if(perime)courant?.fiches.clear();
  return {date:null,actives:null,nouvelles:null,retirees:null,...courant?.suivi,perime};
 }
 async function rechercher(url){
  const id=idFiche(url);
  if(!id||(await etat()).perime||!courant.fiches.has(id))return null;
  const c=courant.fiches.get(id),date_index=new Date(courant.instant).toISOString();
  if(!c)return {retiree:true,statut:'acces_refuse',champs:{},date_index,
   message:'Le fournisseur a confirmé le retrait de cette annonce.'};
  return {statut:'lecture_partielle',date_index,source:'Flux autorisé',apprentissage:false,
   champs:{...c},photos:[],conflits:[],
   localite_lien:{commune:c.commune,code_postal:c.code_postal,code_insee:c.code_insee}};
 }
 return {rechercher,bilan:etat};
}
module.exports={creer,...creer({adresse:process.env.ATLAS_VEILLE_FLUX_URL,jeton:process.env.ATLAS_VEILLE_FLUX_TOKEN})};
