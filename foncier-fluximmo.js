'use strict';
// Lecture ponctuelle d'une vente immobilière, uniquement sur demande dans le Radar.
// Aucune requête de liste, de recharge de crédits ou d'écriture sur le portail.
const {idFiche,urlFiche}=require('./public/foncier-leboncoin');
const {parseText}=require('./recherche-parcelles-annonce');
const arret=message=>({statut:'acces_refuse',source:'Fluximmo',champs:{},message});
const nonConcordant=()=>arret('La source ne confirme pas le numéro de cette annonce Leboncoin. Aucune parcelle proposée.');
const nombre=(x,max,min=1)=>Number.isFinite(x)&&x>=min&&x<=max?x:null;
const classe=x=>typeof x==='string'?x.match(/^(?:(?:ENERGY|GREENHOUSE)_CLASSIFICATION_)?([A-G])$/)?.[1]:undefined;
const code=x=>/^\d{5}$/.test(String(x))?String(x):null;
const court=(x,n)=>typeof x==='string'?x.replace(/\s+/g,' ').trim().slice(0,n):'';
const types=new Map([['CLASS_HOUSE','maison'],['CLASS_FLAT','appartement'],['CLASS_LAND','terrain']]);
const exploitable=c=>c.surface_terrain>0||c.surface_habitable>0||c.energie>0||c.ges>0||
 !!(c.classe_dpe||c.numero_dpe||c.date_dpe||c.annee);

function convertir(ad,id){
 if(!id||idFiche(ad?.source?.url)!==id)return nonConcordant();
 if(ad.isOnline!==true)return {...arret('Cette annonce n’est plus signalée en ligne. Aucune parcelle proposée.'),retiree:ad.isOnline===false};
 const type=types.get(ad.type);
 if(!type||ad.offer?.type&&ad.offer.type!=='OFFER_BUY')
  return arret('Choisissez une annonce de vente de maison, d’appartement ou de terrain.');
 const loc=ad.location||{},cp=code(loc.postalCode),insee=code(loc.inseeCode);
 if([cp,insee].some(v=>v&&!/^(44|85)/.test(v)))return arret('Ce bien se situe hors de Loire-Atlantique et de Vendée.');
 if(cp&&insee&&cp.slice(0,2)!==insee.slice(0,2))return nonConcordant();
 const h=ad.habitation||{},d=h.climate||{},car=h.characteristics||{};
 // La description sert uniquement à repérer les indices manquants de la fiche.
 // On ne stocke ni description, ni coordonnées du vendeur, ni réponse brute.
 const titre=court(ad.title,180),indices=parseText(titre+'\n'+court(ad.description,15000));
 const commune=court(loc.city,90);
 const terrain=nombre(ad.land?.surface,2000000)??nombre(indices.surface_terrain,2000000);
 const habitable=nombre(h.surface?.livingSpace,5000,5)??nombre(h.surface?.total,5000,5)??nombre(indices.surface_habitable,5000,5);
 const champs={
  type_bien:type,commune,code_postal:cp,
  surface_terrain:type==='appartement'?null:terrain,surface_habitable:type==='terrain'?null:habitable,
  prix_eur:ad.currency&&ad.currency!=='CURRENCY_EUR'?null:nombre(ad.currentPrice?.value,1e9),
  projet_construction:indices.projet_construction,secteur:indices.secteur,
  neuf:indices.neuf===true||ad.isNew===true||h.propertyCondition?.isNew===true
 };
 if(type!=='terrain')Object.assign(champs,{
  pieces:nombre(h.roomCount,100)??nombre(indices.pieces,100),chambres:nombre(h.bedroomCount,100)??nombre(indices.chambres,100),
  annee:nombre(h.propertyCondition?.constructionYear,new Date().getFullYear(),1500)??indices.annee,
  etage:type==='appartement'?nombre(h.features?.propertyFloor,100,-2)??indices.etage:null,
  classe_dpe:classe(d.epcEnergy)??indices.classe_dpe,classe_ges:classe(d.epcClimate)??indices.classe_ges,
  energie:nombre(d.epcEnergyScore,1600)??indices.energie,ges:nombre(d.epcClimateScore,600)??indices.ges,
  numero_dpe:indices.numero_dpe,date_dpe:indices.date_dpe,cout_min:indices.cout_min,cout_max:indices.cout_max,
  garage:typeof car.hasGarage==='boolean'?car.hasGarage:indices.garage,
  piscine:typeof car.hasPool==='boolean'?car.hasPool:indices.piscine,
  chauffage:indices.chauffage,plain_pied:indices.plain_pied,sous_sol:indices.sous_sol
 });
 for(const k of Object.keys(champs))if(champs[k]==null||champs[k]==='')delete champs[k];
 if((!commune&&!insee)||!exploitable(champs))
  return arret('La fiche a été retrouvée, mais sa localisation ou ses caractéristiques restent insuffisantes pour identifier le bien.');
 const photos=[];
 for(const image of Array.isArray(ad.medias?.images)?ad.medias.images:[]){
  try{
   const u=new URL(image?.url);
   if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^img\d*\.leboncoin\.fr$/.test(u.hostname)&&
      u.href.length<1600&&!photos.includes(u.href))photos.push(u.href);
  }catch{}
  if(photos.length===8)break;
 }
 return {statut:'lecture_partielle',source:'Fluximmo',apprentissage:false,titre,photos,champs,
  localite_lien:{commune,code_postal:cp,code_insee:insee},conflits:[],date:new Date().toISOString()};
}

function creerLecture({cle,fetcher=fetch,maintenant=Date.now}={}){
 const enCours=new Map(),memoire=new Map();
 let pause=0;
 const attente=secondes=>({statut:'indexation_en_cours',champs:{},retry_after_s:secondes,
  message:'Fluximmo prépare la fiche Leboncoin. Le Radar réessaiera automatiquement.'});
 async function lire(id){
  const u=new URL('https://api.flux.immo/v2/protected/adverts/url');
  u.searchParams.set('url',urlFiche(id));
  // La collecte d'une annonce non indexée peut durer 45 secondes.
  const r=await fetcher(u,{method:'GET',redirect:'error',signal:AbortSignal.timeout(52000),
   headers:{Accept:'application/json','x-api-key':cle}});
  if(![200,202].includes(r.status)){
   await r.body?.cancel();
   if(r.status===401||r.status===403)return arret('La connexion à Fluximmo est à vérifier dans la configuration du Radar.');
   if(r.status===402||r.status===429){
    pause=maintenant()+60000;
    return arret('La limite de Fluximmo est atteinte. Réessayez plus tard. Aucun crédit supplémentaire acheté.');
   }
   if(r.status===404||r.status===422)return arret('Cette fiche Leboncoin est introuvable ou ne peut pas être traitée.');
   return arret('Fluximmo est temporairement indisponible. Réessayez plus tard.');
  }
  const ad=(await r.json())?.data;
  if(r.status===202){
   if(ad?.status!=='pending'||ad.website_ref&&ad.website_ref!=='leboncoin.fr_'+id)return nonConcordant();
   const delai=Number(ad.retry_after_s);
   if(delai>600)return arret('La fiche est en cours de préparation. Réessayez plus tard.');
   return attente(Number.isFinite(delai)&&delai>0?Math.ceil(delai):120);
  }
  return convertir(ad,id);
 }
 return async function completer(url,direct){
  if(!cle||!direct)return direct;
  const id=idFiche(url);
  if(!id)return direct;
  const c=direct.champs||{};
  // Une suppression, une liste ou une fiche déjà exploitable ne consomme rien.
  const partiel=direct.statut==='lecture_partielle'&&(!c.commune||!exploitable(c));
  if(!partiel&&direct.motif!=='lecture_bloquee'){
   memoire.delete(id);
   // Une lecture plus récente l'emporte sur une requête encore en vol.
   enCours.delete(id);
   return direct;
  }
  if(enCours.has(id))return enCours.get(id);
  const recu=memoire.get(id),reste=(recu?.fin||0)-maintenant();
  if(reste>0){
   if(recu.resultat.statut==='indexation_en_cours')return attente(Math.ceil(reste/1000));
   if(recu.resultat.statut==='lecture_partielle')return {...recu.resultat,date_index:recu.resultat.date};
   return recu.resultat;
  }
  if(pause>maintenant()||enCours.size>=4)return arret('Fluximmo est momentanément indisponible. Réessayez dans une minute.');
  const p=lire(id).catch(()=>arret('La lecture de la fiche a été interrompue. Réessayez dans quelques instants.'))
   .then(resultat=>{
    if(enCours.get(id)!==p)return arret('La fiche a changé. Relancez l’analyse.');
    const secondes=resultat.retry_after_s||(resultat.statut==='lecture_partielle'?3600:60);
    memoire.delete(id);
    memoire.set(id,{fin:maintenant()+secondes*1000,resultat});
    if(memoire.size>300)memoire.delete(memoire.keys().next().value);
    return resultat;
   }).finally(()=>{if(enCours.get(id)===p)enCours.delete(id)});
  enCours.set(id,p);
  return p;
 };
}
module.exports={creerLecture,convertir};
