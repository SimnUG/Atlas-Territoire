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
  id:String(id),latitude:lat!==null&&Math.abs(lat)<=90?lat:null,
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
 // API BDNB Open : 10 objets maximum par requête (documentation CSTB).
 // La couverture est explicitement partielle dès que la limite du
 // nombre de pages est atteinte. Pour afficher toutes les emprises,
 // le client utilise en parallèle les tuiles vectorielles BDNB.
 const pageSize=10,maxPages=110,rows=[],seen=new Set();
 let truncated=false,errors=[],returned=0,stoppedByQuota=false;
 for(let page=0;page<maxPages;page++){
  const u=new URL(BASE);
  u.searchParams.set('code_commune_insee','eq.'+code);
  u.searchParams.set('limit',String(pageSize));
  u.searchParams.set('offset',String(page*pageSize));
  let response;
  try{response=await fetch(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(25000)})}
  catch(e){if(!rows.length)throw e;errors.push('Page '+(page+1)+' : '+e.message);truncated=true;break}
  if(!response.ok){
   if(!rows.length)throw Error('BDNB HTTP '+response.status);
   errors.push('BDNB HTTP '+response.status+' page '+(page+1));
   stoppedByQuota=response.status===429;
   truncated=true;break;
  }
  const payload=await response.json();
  if(!Array.isArray(payload))throw Error('BDNB : structure de réponse inattendue');
  returned+=payload.length;
  for(const item of payload){
   if(String(item.code_commune_insee||'').toUpperCase()!==code)continue;
   const val=transform(item);
   if(val&&!seen.has(val.id)){rows.push(val);seen.add(val.id)}
  }
  if(payload.length<pageSize)break;
  if(page===maxPages-1)truncated=true;
 }
 return {statut:'disponible',code_insee:code,batiments:rows,
  groupes_lus:rows.length,couverture:truncated?'partielle':'pages_recuperees',
  exhaustif:!truncated,avertissements:errors,
  extraction:{taille_page:pageSize,max_pages:maxPages,retournes:returned,limitation_quota:stoppedByQuota},
  source:SOURCE,methodologie:'Un point = un groupe de bâtiments BDNB. Pagination Open de 10 lignes. Pour les grandes communes, les tuiles vectorielles donnent la vue géométrique ; les filtres et pourcentages issus des lignes téléchargées restent partiels.'};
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
module.exports={commune,transform,SOURCE};
