'use strict';
/* Vue cartographique nationale par code INSEE. Source BDNB/CSTB.
 * Une ligne représente un groupe de bâtiments, pas nécessairement un bâtiment
 * individuel ni une adresse unique. Aucune classe DPE n'est inférée.
 */
const BASE='https://api.bdnb.io/v1/bdnb/donnees/batiment_groupe_complet';
const SOURCE={nom:'Base de données nationale des bâtiments (BDNB) — CSTB',url:'https://bdnb.io/',documentation:'https://docs.bdnb.io/api/tutoriels/tutoriel-api-bdnb.html'};
const cache=new Map();
const fields=(o,...names)=>{for(const n of names){const v=o?.[n];if(v!==undefined&&v!==null&&v!=='')return v}return null};
const numeric=v=>v===null||v===undefined||v===''?null:Number.isFinite(Number(v))?Number(v):null;
const boolean=v=>v===true||v==='true'||v==='t'||v==='oui'?true:v===false||v==='false'||v==='f'||v==='non'?false:null;
function transform(r){
 const id=fields(r,'batiment_groupe_id');
 if(!id)return null;
 const lat=numeric(fields(r,'latitude')),lon=numeric(fields(r,'longitude'));
 const dpe=fields(r,'dpe_representatif_classe_bilan','etiquette_dpe_representatif_logement','classe_bilan_dpe','classe_dpe','etiquette_dpe','etiquette_dpe_representatif_logement');
 const range=fields(r,'annee_construction','annee_construction_mean','annee_construction_min','an_construction');
 const owner=fields(r,'type_propriete','type_proprietaire','nature_proprietaire');
 const usage=fields(r,'usage_principal_batiment_groupe','usage_principal_bdnb_open','usage_niveau_1_txt','usage_batiment','type_usage_batiment');
 return {
  id:String(id),code_insee:fields(r,'code_commune_insee'),latitude:lat!==null&&Math.abs(lat)<=90?lat:null,
  longitude:lon!==null&&Math.abs(lon)<=180?lon:null,
  adresse:(()=>{const v=fields(r,'libelle_adr_principale_ban','adresse_principale','libelle_adresse','l_libelle_adr');return Array.isArray(v)?v.join(' · '):v===null?null:String(v)})(),
  surface:numeric(fields(r,'s_geom_groupe','surface_emprise_sol','surface_emprise')),
  annee_construction:numeric(range),
  dpe:typeof dpe==='string'&&/^[A-G]$/i.test(dpe.trim())?dpe.trim().toUpperCase():null,
  logements:numeric(fields(r,'nb_log','nb_log_rnc','nb_lgt')),
  usage:usage===null?null:String(usage),
  hauteur:numeric(fields(r,'hauteur_mean')),
  niveaux:numeric(fields(r,'nb_niveau')),
  parcelles:Array.isArray(r.l_parcelle_id)?r.l_parcelle_id.filter(x=>typeof x==='string'):[],
  copro_immatriculation:fields(r,'numero_immat_principal'),
  parc_prive:boolean(fields(r,'est_parc_prive','parc_prive')),
  parc_social:boolean(fields(r,'est_parc_social','parc_social')),
  proprietaire_type:owner===null?null:String(owner),
  type_batiment:fields(r,'type_batiment','type_usage_batiment','usage_niveau_1_txt','usage_niveau_1'),
  stationnements:numeric(fields(r,'nb_lot_garpark_rnc','nb_stationnement')),
  statut_dpe:'representatif_bdnb'
 };
}
async function request(code){
 // Requêtes BDNB Open paginées : la lecture séquentielle pouvait bloquer
 // un onglet entier pendant 110 allers-retours HTTP. Lire des lots de
 // quatre pages en parallèle avec des délais bornés.
 const pageSize=10,maxPages=110,concurrency=4;
 const rows=[],seen=new Set(),errors=[];let returned=0,truncated=false;
 let stoppedByQuota=false,lastPage=-1;
 async function page(index){
  const u=new URL(BASE);
  u.searchParams.set('code_commune_insee','eq.'+code);
  u.searchParams.set('limit',String(pageSize));
  u.searchParams.set('offset',String(index*pageSize));
  const response=await fetch(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)});
  if(!response.ok){
   const err=Error('BDNB HTTP '+response.status);
   err.status=response.status;throw err;
  }
  const payload=await response.json();
  if(!Array.isArray(payload))throw Error('BDNB : structure de réponse inattendue');
  return payload;
 }
 for(let offset=0;offset<maxPages;offset+=concurrency){
  const indexes=Array.from({length:Math.min(concurrency,maxPages-offset)},(_,i)=>offset+i);
  const pages=await Promise.allSettled(indexes.map(page));
  let endOfData=false;
  for(let i=0;i<pages.length;i++){
   const index=indexes[i],outcome=pages[i];
   if(outcome.status==='rejected'){
    const e=outcome.reason;
    errors.push('Page '+(index+1)+' : '+String(e?.message||e));
    stoppedByQuota=stoppedByQuota||e?.status===429;
    truncated=true;endOfData=true;break;
   }
   const payload=outcome.value;lastPage=index;returned+=payload.length;
   for(const item of payload){
    if(String(item.code_commune_insee||'').toUpperCase()!==code)continue;
    const value=transform(item);
    if(value&&!seen.has(value.id)){seen.add(value.id);rows.push(value)}
   }
   if(payload.length<pageSize){endOfData=true;break}
  }
  if(endOfData)break;
  if(offset+concurrency>=maxPages)truncated=true;
 }
 if(errors.length&&!rows.length)throw Error(errors[0]);
 return {statut:'disponible',code_insee:code,batiments:rows,
  groupes_lus:rows.length,couverture:truncated?'partielle':'pages_recuperees',
  exhaustif:!truncated,avertissements:errors,
  extraction:{taille_page:pageSize,max_pages:maxPages,retournes:returned,
   derniere_page:lastPage+1,limitation_quota:stoppedByQuota,parallele:concurrency},
  source:SOURCE,methodologie:'Points BDNB chargés par pages de 10 avec 4 requêtes simultanées maximum. L’extraction reste partielle si le plafond de pages ou une erreur empêche la couverture ; les emprises vectorielles sont affichées indépendamment.'};
}
async function commune(code){
 code=String(code||'').trim().toUpperCase();
 if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(code))
  throw Object.assign(Error('Code INSEE invalide'),{status:400});
 // Utiliser les archives départementales complètes dès qu'elles sont
 // importées et vérifiées. En l'absence de base prête, conserver l'API
 // historique et son avertissement d'extraction partielle.
 if(['44','85'].includes(code.slice(0,2))){
  try{
   const imported=await require('./bdnb-store').commune(code);
   if(imported)return imported;
  }catch(e){console.warn('Import BDNB non exploitable, repli API : '+e.message)}
 }
 const prev=cache.get(code);if(prev&&prev.expires>Date.now())return prev.promise;
 const promise=request(code);cache.set(code,{promise,expires:Date.now()+45*60000});
 if(cache.size>70)cache.delete(cache.keys().next().value);
 return promise.catch(e=>{cache.delete(code);throw e});
}
// Longitude et latitude vers Lambert 93, la projection de la BDNB. Précision essayée : 3 centimètres.
function versLambert93(lng,lat){
 const a=6378137,e=0.08181919104281579,R=Math.PI/180;
 const m=p=>Math.cos(p)/Math.sqrt(1-e*e*Math.sin(p)**2);
 const t=p=>Math.tan(Math.PI/4-p/2)/Math.pow((1-e*Math.sin(p))/(1+e*Math.sin(p)),e/2);
 const p1=44*R,p2=49*R,n=Math.log(m(p1)/m(p2))/Math.log(t(p1)/t(p2)),F=m(p1)/(n*t(p1)**n);
 const rho=p=>a*F*t(p)**n,g=n*(lng-3)*R,r=rho(lat*R);
 return {x:700000+r*Math.sin(g),y:6600000+rho(46.5*R)-r*Math.cos(g)};
}
const DEMI_COTE=250,PAGE=10,PAGES=4,MAX=4000;
async function pageAutour(boite,offset){
 const u=new URL(BASE+'/bbox');
 for(const [k,v] of Object.entries(boite))u.searchParams.set(k,String(v));
 u.searchParams.set('limit',String(PAGE));u.searchParams.set('offset',String(offset));
 let erreur;
 for(let essai=0;essai<2;essai++){
  try{
   const r=await fetch(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
   if(r.ok){const d=await r.json();if(Array.isArray(d))return d}
   erreur=r.status;if(r.status===429)break;
  }catch(e){erreur=e}
 }
 console.warn('BDNB, bâtiments autour d’une adresse : page non lue ('+(erreur?.message||erreur)+')');
 return null;
}
/* Un lot de quatre pages dans le carré de 500 m centré sur l'adresse. Le
 * navigateur demande les lots l'un après l'autre et affiche les points au fur
 * et à mesure. Aucun filtre de commune : un voisin du carré reste affiché. */
async function lireAutour(lon,lat,debut){
 const c=versLambert93(lon,lat);
 const boite={xmin:Math.round(c.x-DEMI_COTE),ymin:Math.round(c.y-DEMI_COTE),xmax:Math.round(c.x+DEMI_COTE),ymax:Math.round(c.y+DEMI_COTE)};
 const pages=await Promise.all(Array.from({length:PAGES},(_,i)=>pageAutour(boite,debut+i*PAGE)));
 const lues=pages.filter(Boolean);
 if(!lues.length)throw Error('La Base nationale des bâtiments ne répond pas pour le moment.');
 const fin=lues.some(p=>p.length<PAGE),suivant=debut+PAGES*PAGE;
 return {statut:'disponible',batiments:lues.flat().map(transform).filter(Boolean),
  suite:fin||suivant>=MAX?null:suivant,exhaustif:lues.length===PAGES&&(fin||suivant<MAX),source:SOURCE};
}
function autour(lon,lat,debut=0){
 lon=Number(lon);lat=Number(lat);debut=Number(debut)||0;
 if(!(lon>=-6&&lon<=10&&lat>=41&&lat<=52)||!Number.isInteger(debut)||debut<0||debut>=MAX||debut%(PAGES*PAGE))
  return Promise.reject(Object.assign(Error('Position invalide'),{status:400}));
 const key='autour:'+lon.toFixed(5)+':'+lat.toFixed(5)+':'+debut;
 const prev=cache.get(key);if(prev&&prev.expires>Date.now())return prev.promise;
 const promise=lireAutour(lon,lat,debut);cache.set(key,{promise,expires:Date.now()+45*60000});
 if(cache.size>70)cache.delete(cache.keys().next().value);
 // Un lot incomplet ou en erreur se redemande : seul un lot entier reste en mémoire.
 return promise.then(d=>{if(!d.exhaustif)cache.delete(key);return d},e=>{cache.delete(key);throw e});
}
module.exports={commune,autour,versLambert93,transform,SOURCE};
