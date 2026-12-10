'use strict';
// Analyse d'un écart de recette, hors moteur : les références du benchmark
// ne sont jamais utilisées dans les requêtes de recherche d'une annonce.
const target='44109000TX0185',code='44109';
const fetchJson=async u=>{const r=await fetch(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(u.hostname+' HTTP '+r.status);return r.json()};
(async()=>{
 const u=new URL('https://api.bdnb.io/v1/bdnb/donnees/batiment_groupe_complet/parcelle');
 u.searchParams.set('parcelle_id','eq.'+target);
 u.searchParams.set('limit','10');
 u.searchParams.set('select','batiment_groupe_id,code_commune_insee,cle_interop_adr_principale_ban,l_cle_interop_adr,l_parcelle_id,nb_log,nb_log_rnc');
 const rows=await fetchJson(u);
 if(!Array.isArray(rows))throw Error('BDNB non conforme');
 const ids=[...new Set(rows.flatMap(r=>[r.cle_interop_adr_principale_ban,...(Array.isArray(r.l_cle_interop_adr)?r.l_cle_interop_adr:[])]).filter(x=>typeof x==='string'&&x.startsWith(code+'_')))].slice(0,10);
 let records=[],partial=false;
 for(const id of ids){
  const u=new URL('https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines');
  u.searchParams.set('identifiant_ban_eq',id);
  u.searchParams.set('size','100');
  u.searchParams.set('select','numero_dpe,type_batiment,surface_habitable_logement,conso_5_usages_par_m2_ep,emission_ges_5_usages_par_m2,numero_etage_appartement,date_etablissement_dpe');
  const data=await fetchJson(u);if(!Array.isArray(data.results))throw Error('ADEME non conforme');
  records.push(...data.results);partial||=!!data.next;
 }
 const matches=records.filter(r=>Math.abs(Number(r.surface_habitable_logement)-17)<=2);
 // Restitution agrégée, sans adresses, coordonnées ou identifiants de DPE.
 console.log('DIAGNOSTIC_E '+JSON.stringify({groupes:rows.length,cles_ban:ids.length,diagnostics:records.length,
  petits_logements:matches.length,profil_exact:matches.filter(r=>Number(r.conso_5_usages_par_m2_ep)===278&&Number(r.emission_ges_5_usages_par_m2)===10).length,
  profil_proche:matches.filter(r=>Math.abs(Number(r.conso_5_usages_par_m2_ep)-278)<=3&&Math.abs(Number(r.emission_ges_5_usages_par_m2)-10)<=1).length,
  niveau3:matches.filter(r=>Number(r.numero_etage_appartement)===3).length,partial}));
})().catch(e=>{console.error('DIAGNOSTIC_E_ERREUR '+e.message);process.exitCode=1});
