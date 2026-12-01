'use strict';
/* Rendement brut indicatif à partir des loyers ANIL et des prix DVF+ Cerema.
 * Uniquement pour maisons ou appartements, si >=5 mutations valides et exhaustives.
 * Ni charges, ni fiscalité, ni vacance déduites (loyers d'annonces CC).
 */
const rentals=require('./rental-data');
const officialGeoDvf=require('./dvf-communes-officielles');
const SOURCE={nom:'DVF+ open data — DGFiP / Cerema',
 url:'https://www.data.gouv.fr/datasets/dvf-open-data',
 methode:'Prix de vente médian des mutations à destination exclusivement maison (111) ou appartement (121), prix foncier divisé par surface bâtie; min. 5 ventes par année et catégorie'};
const HOSTS=['https://apidf-preprod.cerema.fr','https://apidf.k8-dev.cerema.fr'];
const memo=new Map();
const numeric=v=>{
 if(v===null||v===undefined||v==='')return null;
 const n=Number(String(v).trim().replace(/[\s\u00a0\u202f]/g,'').replace(',','.'));
 return Number.isFinite(n)?n:null;
};
const median=ns=>{
 const a=ns.filter(Number.isFinite).sort((a,b)=>a-b);
 const k=Math.floor(a.length/2);
 return a.length?(a.length%2?a[k]:(a[k-1]+a[k])/2):null;
};
const field=(obj,...keys)=>{
 for(const k of keys)if(obj?.[k]!==undefined&&obj[k]!==null)return obj[k];
 return null;
};
function prepare(raw,code){
 const insee=field(raw,'codcomm','code_insee','codecomm','COMM');
 if(insee!==null&&String(insee).trim().toUpperCase().padStart(5,'0')!==code)return null;
 const type=String(field(raw,'codtypbien')??'');
 if(type!=='111'&&type!=='121')return null;
 const vefa=String(field(raw,'vefa')??'').toLowerCase().trim();
 if(['oui','1','true','vrai'].includes(vefa))return null;
 const year=String(field(raw,'anneemut','datemut','date_mutation')||'').slice(0,4);
 if(!/^(2022|2023|2024|2025)$/.test(year))return null;
 const prix=numeric(field(raw,'valeurfonc','valeur_fonciere'));
 const surface=numeric(field(raw,'sbati','surface_reelle_bati'));
 if(!prix||!surface||surface<10||surface>1200||prix/surface<400||prix/surface>25000)return null;
 const id=field(raw,'idmutation','idmut','idopendata','idnatmut');
 if(!id)return null;
 return {id:String(id),year:Number(year),type:type==='111'?'maisons':'appartements',prix:prix/surface};
}
async function getMutationsForHost(code,base){
 let url=new URL(base+'/dvf_opendata/mutations/');
 url.searchParams.set('code_insee',code);
 url.searchParams.set('anneemut_min','2022');
 url.searchParams.set('anneemut_max','2025');
 url.searchParams.set('page_size','500');
 url.searchParams.set('fields','all');
 url.searchParams.set('page','1');
 let all=[],visited=new Set(),page=0,reported=null;
 while(url&&page<60){
  const current=url.toString();
  if(visited.has(current))throw Error('Pagination DVF bouclée');
  visited.add(current);
  const response=await fetch(current,{signal:AbortSignal.timeout(22000),headers:{Accept:'application/json'}});
  if(!response.ok)throw Error('DVF+ '+response.status);
  const body=await response.json();
  const rows=Array.isArray(body)?body:body?.results||body?.data||body?.items;
  if(!Array.isArray(rows))throw Error('Format de DVF+ inconnu');
  all.push(...rows);page++;
  if(Number.isFinite(Number(body?.count)))reported=Number(body.count);
  const next=body?.next;
  if(!next){url=null;break}
  const dest=new URL(next,url);
  if(dest.protocol!=='https:'||dest.hostname!==new URL(base).hostname||!dest.pathname.startsWith('/dvf_opendata/mutations'))
   throw Error('Redirection DVF+ non reconnue');
  url=dest;
 }
 if(url||reported!==null&&all.length<reported)throw Error('Source DVF+ incomplète, prix annuels non calculés');
 if(!all.length)throw Error('Aucune transaction retournée par ce serveur DVF+ ; contrôle du second serveur requis');
 const unique=new Set(),groups={};
 for(const raw of all){
  const row=prepare(raw,code);
  if(!row)continue;
  const key=row.id+'/'+row.type;
  if(unique.has(key))continue;
  unique.add(key);
  const period=row.year+'/'+row.type;
  (groups[period]??=[]).push(row.prix);
 }
 const data={};
 for(const year of [2022,2023,2024,2025]){
  data[year]={};
  for(const type of ['appartements','maisons']){
   const values=groups[year+'/'+type]||[];
   data[year][type]={nombre_ventes:values.length,prix_m2:values.length>=5?median(values):null};
  }
 }
 return {data,mutations_lues:all.length,source:SOURCE,exhaustif:true,serveur:new URL(base).hostname};
}
async function getMutations(code){
 let error=null;
 for(const base of HOSTS){
  try{return await getMutationsForHost(code,base)}
  catch(e){error=e}
 }
 throw Error('Les deux endpoints officiels DVF+ du Cerema sont indisponibles : '+(error?.message||'erreur inconnue'));
}
async function rendement(code){
 code=String(code||'').trim().toUpperCase();
 if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(code))throw Error('Code INSEE invalide');
 // Les DVF de l'Alsace-Moselle et de Mayotte ne sont pas publiées.
 // Le calcul de rendement est donc impossible à partir des sources retenues.
 const dep=code.startsWith('97')?code.slice(0,3):code.slice(0,2);
 if(['57','67','68','976'].includes(dep)){
  return {statut:'indisponible',code_insee:code,annees:{},source:SOURCE,
   raison:'Les données DVF nécessaires au rendement brut ne sont pas publiées pour ce département ('+dep+'). Les loyers ANIL restent consultables lorsque disponibles.'};
 }
 if(memo.has(code)&&memo.get(code).until>Date.now())return memo.get(code).promise;
 const promise=(async()=>{
  let dvf;
  try{dvf=await officialGeoDvf.getMutations(code)}
  catch(e){return {statut:'indisponible',code_insee:code,raison:e.message,source:SOURCE,annees:{}}}
  // Une panne partielle d’un millésime ne doit pas masquer les autres années.
  const rent=await rentals.rent({code,historique:true});
  const annual={};
  for(const year of [2022,2023,2024,2025]){
   annual[year]={};
   for(const type of ['appartements','petits','grands','maisons']){
    const price=dvf.data[year][type],obs=rent.types?.find(x=>x.id===type)?.serie?.find(x=>x.annee===year);
    const loyer=typeof obs?.loyer==='number'&&obs.loyer>0?obs.loyer:null;
    const yieldRate=loyer&&price.prix_m2?loyer*12/price.prix_m2*100:null;
    annual[year][type]={prix_m2:price.prix_m2,ventes:price.nombre_ventes,
     source_complete:price.source_complete!==false,erreur_source:price.erreur_source||null,
     loyer,loyer_niveau:obs?.niveau_prediction||null,rendement:yieldRate};
   }
  }
  return {statut:'disponible',code_insee:code,annees:annual,
   source:dvf.source||officialGeoDvf.SOURCE,
   mode:dvf.mode,erreurs_annees:dvf.erreurs_annees||[],
   note:'Rendement brut indicatif fondé sur les ventes simples de logements uniques des fichiers DVF géolocalisés DGFiP / Etalab et sur les loyers ANIL charges comprises. Appartements T1/T2 et T3+ ventilés selon le nombre de pièces déclaré dans DVF. Au moins 5 ventes par année et segment. Hors vacance, frais, taxe foncière, autres charges et frais d’acquisition.'};
 })();
 memo.set(code,{until:Date.now()+2*3600000,promise});
 try{return await promise}catch(e){memo.delete(code);throw e}
}
module.exports={rendement,prepare,median,getMutationsForHost,HOSTS};
