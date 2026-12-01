'use strict';
/* Fiche d'un groupe de bâtiments, sources BDNB Open / DGFiP / RNIC /
 * ADEME / BAN. Les relations ne sont pas des preuves d'une propriété
 * individuelle. Pas d'identification nominative de personnes physiques.
 */
const BASE='https://api.bdnb.io/v1/bdnb/donnees/';
const dvf=require('./prix-dvf');
const cache=new Map();
const source={
 bdnb:'https://bdnb.io/',
 ban:'https://adresse.data.gouv.fr/',
 cadastre:'https://cadastre.data.gouv.fr/',
 rnic:'https://www.data.gouv.fr/datasets/registre-national-dimmatriculation-des-coproprietes',
 personnes_morales:'https://www.data.gouv.fr/datasets/fichiers-des-locaux-et-des-parcelles-des-personnes-morales',
 ademe:'https://observatoire-dpe-audit.ademe.fr/',
 dvf:'https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees',
 georisques:'https://www.georisques.gouv.fr/'
};
const val=(r,...keys)=>{for(const key of keys){const v=r?.[key];if(v!==undefined&&v!==null&&v!=='')return v}return null};
const arr=v=>Array.isArray(v)?v:v===null||v===undefined?[]:[v];
const uniq=a=>[...new Set(a.filter(x=>x!==null&&x!==undefined&&x!==''))];
const num=v=>v===null||v===undefined||v===''?null:Number.isFinite(Number(v))?Number(v):null;
const validCode=s=>/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(String(s));
const validId=s=>/^bdnb-bg-[A-Za-z0-9-]{8,50}$/.test(String(s));
async function list(table,key,value,limit=100){
 const u=new URL(BASE+table);
 u.searchParams.set(key,'eq.'+value);
 u.searchParams.set('limit',String(limit));
 const r=await fetch(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('BDNB '+table+' HTTP '+r.status);
 const rows=await r.json();
 if(!Array.isArray(rows))throw Error('Réponse BDNB invalide : '+table);
 return rows;
}
function estimateUsableArea(r){
 // Estimation illustrative, jamais une surface habitable ou cadastrale.
 // Hypothèse explicite : 90 % de l'emprise par niveau, uniquement si les
 // niveaux et l'emprise sont renseignés par la BDNB.
 const footprint=num(val(r,'surface_emprise_sol','s_geom_groupe'));
 const levels=num(val(r,'nb_niveau'));
 if(!(footprint>0&&levels>=1&&levels<=40&&Number.isInteger(levels)))return null;
 return Math.round(footprint*levels*.9);
}
function simplify(r,parcelles=[],relations={}){
 const adresses=uniq([...arr(r.l_libelle_adr),val(r,'libelle_adr_principale_ban')]).map(String);
 const parcelleIds=uniq([...arr(r.l_parcelle_id),...parcelles.map(p=>p.parcelle_id)]).filter(x=>/^[0-9A-Z]{10,18}$/i.test(String(x)));
 const principal=parcelles.find(p=>p.parcelle_principale===true)?.parcelle_id||null;
 const denoms=arr(r.l_denomination_proprietaire).filter(x=>typeof x==='string'&&x.trim()).map(x=>x.trim());
 const sirens=arr(r.l_siren).filter(x=>/^\d{9}$/.test(String(x))).map(String);
 // Ces deux listes BDNB ne garantissent pas une correspondance index par index.
 // Rapprocher un SIREN à une dénomination uniquement si les deux listes
 // contiennent une seule entité ; sinon les afficher sans appariement.
 const persons=denoms.length===1&&sirens.length===1?
  [{nom:denoms[0],siren:sirens[0]}]:[
   ...denoms.map(nom=>({nom,siren:null})),
   ...sirens.map(siren=>({nom:null,siren}))
  ];
 const copro=uniq([val(r,'numero_immat_principal'),...arr(relations.rnc).map(x=>x.numero_immat)]).map(String);
 const cls=val(r,'classe_bilan_dpe','dpe_representatif_classe_bilan');
 return {
  id:r.batiment_groupe_id,code_insee:r.code_commune_insee,
  adresse_principale:val(r,'libelle_adr_principale_ban'),
  adresses,cles_ban:uniq([...arr(r.l_cle_interop_adr),val(r,'cle_interop_adr_principale_ban')]).map(String),
  parcelle_principale:principal,parcelles:parcelleIds,
  surface_parcelle:null,emprise:num(val(r,'surface_emprise_sol','s_geom_groupe')),
  hauteur:num(val(r,'hauteur_mean')),niveaux:num(val(r,'nb_niveau')),
  surface_utile_estimee:estimateUsableArea(r),
  methode_surface_utile:estimateUsableArea(r)===null?null:'Estimation indicative : emprise au sol BDNB × nombre de niveaux BDNB × 0,90. Non assimilable à une surface Carrez, habitable ou fiscale.',
  annee_construction:num(val(r,'annee_construction')),
  logements:num(val(r,'nb_log','nb_log_rnc')),usage:val(r,'usage_principal_bdnb_open','usage_niveau_1_txt'),
  toiture:val(r,'mat_toit_txt'),murs:val(r,'mat_mur_txt'),stationnements:num(val(r,'nb_lot_garpark_rnc')),
  personnes_morales:persons,proprietaires_personnes_physiques:'Non publiés nominativement dans les sources ouvertes',
  coproprietes:copro,classe_dpe:typeof cls==='string'&&/^[A-G]$/i.test(cls)?cls.toUpperCase():null,
  dpe: {
   numero:val(r,'identifiant_dpe'),date:val(r,'date_reception_dpe'),
   classe:typeof cls==='string'&&/^[A-G]$/i.test(cls)?cls.toUpperCase():null,
   consommation:num(val(r,'conso_5_usages_ep_m2')),
   emission_ges:num(val(r,'emission_ges_5_usages_m2')),
   type:val(r,'type_dpe'),nb_classes:Object.fromEntries('ABCDEFG'.split('').map(l=>[l,num(r['nb_classe_bilan_dpe_'+l.toLowerCase()])]))
  },
  risques:{argile:val(r,'alea_argile'),radon:val(r,'alea_radon'),
   sismique:val(r,'alea_sismique'),inondation:val(r,'alea_debordement'),
   submersion:val(r,'alea_submersion_marine'),ruissellement:val(r,'alea_ruissellement')},
  methodologie:'Les valeurs BDNB décrivent un groupe de bâtiments ; les adresses et parcelles peuvent être multiples. Les champs absents ne sont pas déduits.',
  sources:source
 };
}
async function get(code,id){
 code=String(code||'').trim().toUpperCase();id=String(id||'').trim();
 if(!validCode(code)||!validId(id))throw Object.assign(Error('Identifiant de commune ou bâtiment invalide'),{status:400});
 if(['44','85'].includes(code.slice(0,2))){
  try{
   const imported=await require('./bdnb-store').fiche(code,id);
   if(imported)return imported;
  }catch(e){console.warn('Fiche BDNB locale indisponible, repli API : '+e.message)}
 }
 const key=code+'/'+id,old=cache.get(key);
 if(old&&old.expire>Date.now())return old.promise;
 const promise=(async()=>{
  const results=await Promise.allSettled([
   list('batiment_groupe_complet','batiment_groupe_id',id,2),
   list('rel_batiment_groupe_parcelle','batiment_groupe_id',id,100),
   list('rel_batiment_groupe_rnc','batiment_groupe_id',id,100)
  ]);
  if(results[0].status!=='fulfilled')throw results[0].reason;
  const rows=results[0].value.filter(r=>r.batiment_groupe_id===id&&r.code_commune_insee===code);
  if(rows.length!==1)return {statut:'indisponible',raison:'Groupe BDNB non identifié de façon unique dans cette commune.'};
  const parcelles=results[1].status==='fulfilled'?results[1].value.filter(r=>r.batiment_groupe_id===id):[];
  const rnc=results[2].status==='fulfilled'?results[2].value.filter(r=>r.batiment_groupe_id===id):[];
  return {statut:'disponible',batiment:simplify(rows[0],parcelles,{rnc}),
   fiabilite:{parcelles:results[1].status==='fulfilled'?'disponible':'indisponible',
    rnic:results[2].status==='fulfilled'?'disponible':'indisponible'}};
 })();
 cache.set(key,{promise,expire:Date.now()+60*60000});
 if(cache.size>240)cache.delete(cache.keys().next().value);
 return promise.catch(e=>{cache.delete(key);throw e});
}
async function mutations(code,parcelles){
 if(!validCode(code))throw Object.assign(Error('Code INSEE invalide'),{status:400});
 const ids=new Set(arr(parcelles).filter(x=>/^[0-9A-Z]{10,18}$/i.test(String(x))).map(x=>String(x).toUpperCase()));
 if(!ids.size)return {statut:'disponible',ventes:[],source:source.dvf,raison:'Aucune parcelle liée pour rechercher des mutations.'};
 const files=await Promise.allSettled([2024,2025,2026].map(y=>dvf.yearFile(y,code)));
 const sales=files.filter(f=>f.status==='fulfilled'&&f.value.disponible).flatMap(f=>f.value.ventes)
  .filter(x=>ids.has(String(x.parcelle||'').toUpperCase()))
  .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,100);
 return {statut:'disponible',ventes:sales,source:source.dvf,
  annees:[2024,2025,2026],couverture:files.map((f,i)=>({annee:[2024,2025,2026][i],statut:f.status==='fulfilled'&&f.value.disponible?'disponible':'incomplet'})),
  avertissement:'Mutations de logements individuels identifiables seulement : les mutations multi-biens et VEFA sont exclues. Une vente sur la parcelle ne prouve pas qu’elle concerne ce groupe de bâtiments.'};
}
async function sirene(siren){
 siren=String(siren||'').trim();
 if(!/^\d{9}$/.test(siren))throw Object.assign(Error('SIREN invalide'),{status:400});
 const u=new URL('https://recherche-entreprises.api.gouv.fr/search');
 u.searchParams.set('q',siren);u.searchParams.set('per_page','1');
 const r=await fetch(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Recherche d’entreprises HTTP '+r.status);
 const payload=await r.json();
 const item=(payload.results||[]).find(x=>String(x.siren)===siren);
 return {statut:item?'disponible':'non_trouve',siren,
  entreprise:item?{
   denomination:val(item,'nom_complet','nom_raison_sociale'),
   forme_juridique:val(item,'nature_juridique'),
   activite:val(item,'activite_principale'),
   etat:val(item,'etat_administratif')
  }:null,
  source:'https://recherche-entreprises.api.gouv.fr/',
  avertissement:'La fiche SIRENE identifie une entreprise ; seul le rapprochement BDNB/DGFiP constitue un lien de propriété éventuel au bâtiment.'};
}
module.exports={get,mutations,simplify,estimateUsableArea,sirene,validCode,validId,source};
