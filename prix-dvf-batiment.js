'use strict';
/* Enrichissement facultatif d'une mutation DVF par la BDNB (CSTB).
 * Appariement par parcelle cadastrale, jamais par simple proximité.
 * Si plusieurs bâtiments existent sur la même parcelle, ne pas deviner.
 */
const URL_BASE='https://api.bdnb.io/v1/bdnb/donnees/batiment_groupe_complet/parcelle';
const SOURCE={nom:'BDNB (CSTB), bâtiments — parcelle cadastrale et DPE représentatif ADEME',
 url:'https://bdnb.io/',documentation:'https://docs.bdnb.io/api/accueil/api_bdnb.html'};
const memory=new Map();
const val=(row,...keys)=>{
 for(const k of keys){
  const v=row[k];
  if(v!==null&&v!==undefined&&String(v).trim()!=='')return v;
 }
 return null;
};
function selected(r){
 const year=val(r,'annee_construction','annee_construction_mean','annee_construction_min',
  'an_construction','annee_construction_batiment_groupe','annee_construction_rnc');
 const logements=val(r,'nb_log','nb_log_rnc','nb_log_ffo_bat','nb_lgt');
 const park=val(r,'nb_lot_garpark_rnc','nb_stationnement','nb_places_stationnement');
 const dpe=val(r,'dpe_representatif_classe_bilan','etiquette_dpe_representatif_logement',
  'etiquette_dpe','classe_dpe','classe_bilan_dpe','classe_bilan_representatif');
 const housingType=val(r,'usage_principal_batiment_groupe','type_usage_batiment',
  'usage_batiment','usage_niveau_1','usage_niveau_2');
 const cover=val(r,'materiau_couverture','mat_toit','materiau_toiture');
 const material=val(r,'mat_mur','materiau_mur','materiaux_murs');
 const copro=val(r,'numero_immat_principal','numero_immat');
 return {
  id:val(r,'batiment_groupe_id'),adresse:val(r,'libelle_adr_principale_ban'),
  annee_construction:year,logements,stationnements:park,
  dpe:typeof dpe==='string'&&/^[A-G]$/i.test(dpe)?dpe.toUpperCase():null,
  usage:housingType,materiau:material,toiture:cover,
  copro_immatriculation:copro
 };
}
async function request(parcelle,code){
 if(!/^[A-Z0-9]{10,18}$/i.test(parcelle))throw Object.assign(Error('Identifiant parcellaire invalide'),{status:400});
 if(!/^(?:\d{5}|2[AB]\d{3})$/i.test(code))throw Object.assign(Error('Code INSEE invalide'),{status:400});
 const url=new URL(URL_BASE);
 url.searchParams.set('parcelle_id','eq.'+parcelle.toUpperCase());
 url.searchParams.set('limit','10');
 const response=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(18000)});
 if(!response.ok)throw Error('BDNB : HTTP '+response.status);
 const rows=await response.json();
 if(!Array.isArray(rows))throw Error('Réponse BDNB invalide');
 const local=rows.filter(x=>!x.code_commune_insee||String(x.code_commune_insee).toUpperCase()===code.toUpperCase());
 const uniq=new Map(local.filter(x=>x.batiment_groupe_id).map(x=>[x.batiment_groupe_id,x]));
 if(!uniq.size)return {statut:'non_trouve',parcelle,source:SOURCE,
  raison:'La BDNB ne référence pas de bâtiment correspondant à cette parcelle.'};
 if(uniq.size!==1)return {statut:'ambigu',parcelle,source:SOURCE,
  raison:uniq.size+' groupes de bâtiments sont associés à cette parcelle. L’immeuble vendu ne peut pas être identifié de manière certaine.'};
 const info=selected([...uniq.values()][0]);
 return {statut:'disponible',parcelle,batiment:info,source:SOURCE,
  avertissement:'Rapprochement par parcelle cadastrale : les informations BDNB décrivent le groupe de bâtiments, pas nécessairement le seul logement vendu.'};
}
async function get(parcelle,code){
 const key=parcelle+'/'+code,record=memory.get(key);
 if(record&&record.until>Date.now())return record.promise;
 const promise=request(parcelle,code);
 memory.set(key,{promise,until:Date.now()+3600000});
 if(memory.size>150)memory.delete(memory.keys().next().value);
 return promise.catch(e=>{memory.delete(key);throw e});
}
module.exports={get,request,selected,SOURCE};
