'use strict';
/*
 * Rendements locatifs bruts indicatifs — Atlas Territoires.
 * Loyer : ANIL/DGALN 2022-2025 (annonces, charges comprises).
 * Prix : DVF géolocalisées DGFiP / Etalab, CSV par commune et année.
 * Seuil : 5 ventes simples valides par année et typologie.
 */
const rentals=require('./rental-data');
const dvf=require('./dvf-communes-officielles');
const SOURCE=dvf.SOURCE;
const memo=new Map();

// Compatibilité du traitement des anciennes lignes DVF+ (utilisé par les tests).
const numeric=v=>{
 if(v===null||v===undefined||v==='')return null;
 const n=Number(String(v).trim().replace(/[\s\u00a0\u202f]/g,'').replace(',','.'));
 return Number.isFinite(n)?n:null;
};
const median=values=>{
 const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
 const mid=Math.floor(sorted.length/2);
 return sorted.length?(sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2):null;
};
const field=(obj,...keys)=>{
 for(const key of keys)if(obj?.[key]!==undefined&&obj[key]!==null)return obj[key];
 return null;
};
function prepare(raw,code){
 const insee=field(raw,'codcomm','code_insee','codecomm','COMM');
 if(insee!==null&&String(insee).trim().toUpperCase().padStart(5,'0')!==String(code).toUpperCase())return null;
 const kind=String(field(raw,'codtypbien')??'');
 if(!['111','121'].includes(kind))return null;
 if(['oui','1','true','vrai'].includes(String(field(raw,'vefa')??'').toLowerCase().trim()))return null;
 const year=String(field(raw,'anneemut','datemut','date_mutation')||'').slice(0,4);
 if(!/^(2022|2023|2024|2025)$/.test(year))return null;
 const value=numeric(field(raw,'valeurfonc','valeur_fonciere'));
 const area=numeric(field(raw,'sbati','surface_reelle_bati'));
 if(!value||!area||area<10||area>1200||value/area<400||value/area>25000)return null;
 const id=field(raw,'idmutation','idmut','idopendata','idnatmut');
 if(!id)return null;
 return {id:String(id),year:Number(year),type:kind==='111'?'maisons':'appartements',prix:value/area};
}

async function compute(code){
 // Les comparaisons DVF partagent ces agrégats. Aucun téléchargement
 // supplémentaire lorsque les deux index régionaux sont disponibles.
 const readPrices=require('./prix-dvf').getMutations||dvf.getMutations;
 const [sales,prices]=await Promise.allSettled([readPrices(code),rentals.rent({code,historique:true})]);
 const unavailable=raison=>({statut:'indisponible',code_insee:code,annees:{},source:SOURCE,raison});
 if(sales.status==='rejected')return unavailable('DVF géolocalisées indisponibles : '+sales.reason?.message);
 if(prices.status==='rejected'||prices.value?.statut==='indisponible')return unavailable('Loyers ANIL indisponibles');
 const land=sales.value,rent=prices.value;
 const types=['appartements','petits','grands','maisons'];
 const annual={};
 for(const year of [2022,2023,2024,2025]){
  annual[year]={};
  for(const type of types){
   const price=land.data?.[year]?.[type]||{prix_m2:null,nombre_ventes:0,source_complete:false};
   const observation=rent.types?.find(x=>x.id===type)?.serie?.find(x=>x.annee===year);
   const loyer=Number.isFinite(observation?.loyer)&&observation.loyer>0?observation.loyer:null;
   annual[year][type]={
    prix_m2:price.prix_m2,
    ventes:price.nombre_ventes,
    source_complete:price.source_complete!==false,
    erreur_source:price.erreur_source||null,
    loyer,loyer_niveau:observation?.niveau_prediction||null,
    rendement:loyer&&price.prix_m2?loyer*12/price.prix_m2*100:null
   };
  }
 }
 return {
  statut:'disponible',code_insee:code,annees:annual,source:SOURCE,
  partiel:!!(rent.partiel||land.erreurs_annees?.length),
  mode:land.mode,erreurs_annees:land.erreurs_annees||[],
  note:'Rendement brut indicatif : médiane des prix DVF de ventes de logements uniques, au minimum cinq ventes par année et segment, et loyer d’annonce ANIL mensuel charges comprises. Appartements T1/T2 ou T3+ classés par nombre de pièces principal renseigné dans DVF. Hors charges de propriété, vacance, frais d’acquisition et fiscalité.'
 };
}
async function rendement(raw){
 const code=String(raw||'').trim().toUpperCase();
 if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(code))
  throw Object.assign(Error('Code INSEE communal invalide'),{status:400});
 const dep=code.startsWith('97')?code.slice(0,3):code.slice(0,2);
 if(['57','67','68','976'].includes(dep))
  return {statut:'indisponible',code_insee:code,annees:{},source:SOURCE,
   raison:'Les transactions DVF ne sont pas publiées pour ce département ('+dep+'). Les loyers ANIL restent consultables lorsqu’ils existent.'};
 const existing=memo.get(code);
 if(existing?.until>Date.now())return existing.promise;
 const promise=compute(code);
 memo.set(code,{until:Date.now()+180000,promise});
 if(memo.size>90)memo.delete(memo.keys().next().value);
 try{
  const result=await promise;
  // Ne pas mémoriser deux heures un incident réseau (la relance doit fonctionner).
  if(result.statut==='disponible'&&!result.partiel)memo.set(code,{until:Date.now()+7200000,promise:Promise.resolve(result)});
  else memo.delete(code);
  return result;
 }catch(e){memo.delete(code);throw e}
}
module.exports={rendement,prepare,median,getMutations:dvf.getMutations,SOURCE};
