'use strict';
// Source publique ADEME. Chaque DPE reste une observation indépendante.
// Aucun rapprochement par nom, identité d'occupant ou propriétaire.
const BASE='https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines';
const BDNB='https://api.bdnb.io/v1/bdnb/donnees/';
const num=v=>v===null||v===undefined||v===''?null:Number.isFinite(Number(v))?Number(v):null;
const text=v=>typeof v==='string'&&v.trim()?v.trim():null;
const fields=['numero_dpe','code_insee_ban','identifiant_ban','type_batiment','surface_habitable_logement','surface_habitable_immeuble','conso_5_usages_par_m2_ep','emission_ges_5_usages_par_m2','etiquette_dpe','etiquette_ges','date_etablissement_dpe','annee_construction','numero_etage_appartement','score_ban'];
function normalize(r,code){
 if(String(r.code_insee_ban)!==code||!text(r.numero_dpe))return null;
 const ban=text(r.identifiant_ban);
 const type=text(r.type_batiment)?.toLowerCase();
 return {id:r.numero_dpe,ban:ban&&ban.startsWith(code+'_')&&/^[A-Za-z0-9_]+$/.test(ban)?ban:null,
  type_bien:type==='maison'?'maison':type==='appartement'?'appartement':null,
  surface_m2:num(r.surface_habitable_logement)??(type==='maison'?num(r.surface_habitable_immeuble):null),
  energie:num(r.conso_5_usages_par_m2_ep),ges:num(r.emission_ges_5_usages_par_m2),
  classe_dpe:text(r.etiquette_dpe),classe_ges:text(r.etiquette_ges),
  date:text(r.date_etablissement_dpe),annee:num(r.annee_construction),etage:num(r.numero_etage_appartement),
  score_ban:num(r.score_ban),source:'ADEME'};
}
async function json(url,fetcher,timeout=20000){
 const response=await fetcher(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(timeout)});
 if(!response.ok)throw Error(new URL(url).hostname+' HTTP '+response.status);
 return response.json();
}
function queries(code,p){
 if(!/^(44|85)\d{3}$/.test(code))throw Error('Commune hors périmètre');
 const result=[],energy=num(p.energie),ges=num(p.ges),area=num(p.surface_habitable);
 function add(filters){
  const u=new URL(BASE);u.searchParams.set('size','100');
  u.searchParams.set('select',fields.join(','));
  u.searchParams.set('code_insee_ban_eq',code);
  for(const [k,v] of Object.entries(filters))u.searchParams.set(k,String(v));
  result.push(u);
 }
 // Commencer par les combinaisons les plus discriminantes, puis garder
 // des recherches indépendantes pour les valeurs divergentes ou manquantes.
 const energyOk=energy!==null&&energy>=0&&energy<=1600;
 const gesOk=ges!==null&&ges>=0&&ges<=600;
 const areaOk=area!==null&&area>=8&&area<=2500;
 if(energyOk&&gesOk){
  // Les appartements exigent une branche diagnostique dédiée : la même
  // consommation et le même GES peuvent décrire un immeuble entier.
  if(p.type_bien==='appartement'&&areaOk){
   const t=Math.max(1,area*.03),floor=num(p.etage);
   const exact={type_batiment_eq:'appartement',conso_5_usages_par_m2_ep_gte:Math.max(0,energy-2),
    conso_5_usages_par_m2_ep_lte:energy+2,emission_ges_5_usages_par_m2_gte:Math.max(0,ges-1),
    emission_ges_5_usages_par_m2_lte:ges+1,surface_habitable_logement_gte:area-t,surface_habitable_logement_lte:area+t};
   if(floor!==null)add({...exact,numero_etage_appartement_eq:floor});
   add(exact);
  }
  add({conso_5_usages_par_m2_ep_eq:energy,emission_ges_5_usages_par_m2_eq:ges});
  const range={conso_5_usages_par_m2_ep_gte:Math.max(0,energy-2),conso_5_usages_par_m2_ep_lte:energy+2,
   emission_ges_5_usages_par_m2_gte:Math.max(0,ges-1),emission_ges_5_usages_par_m2_lte:ges+1};
  if(areaOk){const t=Math.max(2,area*.03);add({...range,surface_habitable_logement_gte:Math.max(0,area-t),surface_habitable_logement_lte:area+t})}
  add(range);
 }
 if(energyOk){
  const t=Math.max(2,Math.round(energy*.02));
  add({conso_5_usages_par_m2_ep_gte:Math.max(0,energy-t),conso_5_usages_par_m2_ep_lte:energy+t});
 }
 if(gesOk&&!energyOk){
  add({emission_ges_5_usages_par_m2_gte:Math.max(0,ges-1),emission_ges_5_usages_par_m2_lte:ges+1});
 }
 if(areaOk){
  const t=Math.max(3,area*.05);
  add({surface_habitable_logement_gte:Math.max(0,area-t),surface_habitable_logement_lte:area+t});
 }
 return result;
}
async function search(code,profile,{fetcher=fetch,maxPages=5}={}){
 const byId=new Map(),warnings=[];
 const q=queries(code,profile);
 let complete=true,rawCount=0;
 const jobs=await Promise.allSettled(q.map(async url=>{
  const rows=[];let next=url;
  const narrow=url.searchParams.has('emission_ges_5_usages_par_m2_eq')||url.searchParams.has('emission_ges_5_usages_par_m2_gte')&&url.searchParams.has('conso_5_usages_par_m2_ep_gte');
  const limit=narrow?maxPages:Math.min(2,maxPages);
  for(let page=0;page<limit&&next;page++){
   const data=await json(next,fetcher);
   if(!Array.isArray(data.results))throw Error('Réponse ADEME invalide');
   rows.push(...data.results);
   next=data.next?new URL(data.next):null;
   if(next&&(next.protocol!=='https:'||next.hostname!=='data.ademe.fr'))throw Error('Pagination non autorisée');
   if(next&&page===limit-1)complete=false;
  }
  return rows;
 }));
 for(const j of jobs){
  if(j.status==='rejected'){complete=false;warnings.push(String(j.reason.message||j.reason));continue}
  rawCount+=j.value.length;
  for(const r of j.value){const d=normalize(r,code);if(d)byId.set(d.id,d)}
 }
 if(q.length&&!jobs.some(j=>j.status==='fulfilled'))throw Error('ADEME indisponible : '+warnings.join('; '));
 return {diagnostics:[...byId.values()],complete,warnings,rawCount};
}
// Utilise une liaison BAN documentée. Le résultat peut correspondre à
// plusieurs bâtiments : conserver cette ambiguïté et ne pas l'assimiler à
// une preuve de correspondance avec le bien.
async function links(code,diagnostics,{fetcher=fetch,maxAddresses=20}={}){
 const unique=[...new Set(diagnostics.map(d=>d.ban).filter(Boolean))];
 const addresses=unique.slice(0,maxAddresses),warnings=[],out=[];
 for(let i=0;i<addresses.length;i+=3){
  const results=await Promise.allSettled(addresses.slice(i,i+3).map(async ban=>{
   const u=new URL(BDNB+'batiment_groupe_complet/adresse');
   u.searchParams.set('cle_interop_adr','eq.'+ban);
   u.searchParams.set('limit','10');
   // Se limiter aux colonnes documentées, sans noms de personnes.
   u.searchParams.set('select','batiment_groupe_id,code_commune_insee,cle_interop_adr,l_parcelle_id,annee_construction,s_geom_groupe,nb_niveau,nb_log');
   const raw=await json(u,fetcher);
   if(!Array.isArray(raw))throw Error('Réponse BDNB invalide');
   const rows=raw.filter(r=>r.code_commune_insee===code&&r.cle_interop_adr===ban);
   const mapped=[];
   for(const r of rows){
    if(!Array.isArray(r.l_parcelle_id))continue;
    for(const id of r.l_parcelle_id){
     if(typeof id!=='string'||!id.startsWith(code)||!/^[A-Z0-9]{14}$/.test(id))continue;
     mapped.push({id,batiment_id:r.batiment_groupe_id,annee:num(r.annee_construction),emprise_m2:num(r.s_geom_groupe),niveaux:num(r.nb_niveau),logements:num(r.nb_log),
      diagnostics:diagnostics.filter(d=>d.ban===ban),methode_lien:'BAN-BDNB',lien_ambigu:rows.length!==1||r.l_parcelle_id.length!==1});
    }
   }
   return {mapped,complete:raw.length<10};
  }));
  for(const item of results){
   if(item.status==='fulfilled'){out.push(...item.value.mapped);if(!item.value.complete)warnings.push('Réponse BDNB limitée à 10 bâtiments.')}
   else warnings.push(String(item.reason.message||item.reason));
  }
 }
 return {candidats:out,complete:unique.length<=maxAddresses&&!warnings.length,warnings,adresses_traitees:addresses.length,adresses_total:unique.length};
}
module.exports={search,links,queries,normalize};
