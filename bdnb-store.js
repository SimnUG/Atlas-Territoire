'use strict';
/* PostgreSQL des archives BDNB 44/85. Aucun appel réseau tant que
 * BDNB_DATABASE_URL n'est pas configurée. Le repli API reste indépendant.
 */
const {transform,SOURCE}=require('./batiments-bdnb');
let pool;
const allowed=new Set(['44','85']);
const dept=code=>String(code||'').slice(0,2);
function configured(){return !!process.env.BDNB_DATABASE_URL}
function db(){
 if(!configured())return null;
 if(!pool){
  const {Pool}=require('pg');
  pool=new Pool({connectionString:process.env.BDNB_DATABASE_URL,max:3,
   connectionTimeoutMillis:10000,idleTimeoutMillis:30000,
   ssl:process.env.BDNB_DATABASE_SSL==='require'?{rejectUnauthorized:true}:undefined});
 }
 return pool;
}
async function status(){
 const client=db();if(!client)return {configure:false,departements:[],raison:'BDNB_DATABASE_URL non renseignée'};
 try{
  const result=await client.query('SELECT departement,millesime,statut,table_counts,completed_at FROM atlas_bdnb_imports ORDER BY departement');
  return {configure:true,departements:result.rows};
 }catch(e){return {configure:true,departements:[],erreur:e.message}}
}
async function available(code){
 const dep=dept(code);
 if(!allowed.has(dep)||!configured())return false;
 try{
  const r=await db().query("SELECT 1 FROM atlas_bdnb_imports WHERE departement=$1 AND statut='complete' AND (COALESCE((table_counts->>'batiment_groupe_complet')::int,0)>0 OR COALESCE((table_counts->>'batiment_groupe')::int,0)>0)",[dep]);
  return r.rowCount>0;
 }catch(e){return false}
}
async function baseTable(code){
 const r=await db().query("SELECT CASE WHEN COALESCE((table_counts->>'batiment_groupe_complet')::int,0)>0 THEN 'batiment_groupe_complet' ELSE 'batiment_groupe' END AS selected FROM atlas_bdnb_imports WHERE departement=$1 AND statut='complete'",[dept(code)]);
 return r.rows[0]?.selected||null;
}
async function commune(code){
 if(!await available(code))return null;
 const client=db(),table=await baseTable(code);
 const total=(await client.query("SELECT COUNT(*)::int AS n FROM atlas_bdnb_rows WHERE table_name=$1 AND code_insee=$2",[table,code])).rows[0].n,limit=60000;
 const found=await client.query("SELECT payload FROM atlas_bdnb_rows WHERE table_name=$1 AND code_insee=$2 ORDER BY building_id LIMIT $3",[table,code,limit]);
 const rows=found.rows.map(x=>transform(x.payload)).filter(Boolean);
 return {statut:'disponible',code_insee:code,batiments:rows,
  groupes_lus:rows.length,groupes_total:total,couverture:total>limit?'partielle':'complete',
  exhaustif:total<=limit,source_mode:'import_bdnb_departemental',table_importee:table,
  avertissements:total>limit?['Affichage limité aux 60 000 premiers groupes sur '+total+'.']:[],
  source:SOURCE,methodologie:'BDNB Open téléchargée par département. Bâtiments de la commune issus d’un export complet, sans fenêtre paginée de l’API ; certains attributs figurent dans des tables complémentaires.'};
}
async function fiche(code,id){
 if(!await available(code))return null;
 const p=db();
 const table=await baseTable(code);
 const building=await p.query('SELECT payload FROM atlas_bdnb_rows WHERE table_name=$1 AND code_insee=$2 AND building_id=$3 LIMIT 2',[table,code,id]);
 if(building.rows.length!==1)return {statut:'indisponible',raison:'Groupe de bâtiments non présent dans l’archive locale.'};
 const rel=await p.query("SELECT table_name,payload FROM atlas_bdnb_rows WHERE building_id=$1 AND departement=$2 AND table_name IN ('rel_batiment_groupe_parcelle','rel_batiment_groupe_rnc')",[id,dept(code)]);
 const extra=await p.query("SELECT table_name,payload FROM atlas_bdnb_rows WHERE building_id=$1 AND departement=$2 AND table_name IN ('batiment_groupe_dpe_representatif_logement','batiment_groupe_risques')",[id,dept(code)]);
 const merged={...building.rows[0].payload};
 for(const item of extra.rows)for(const [k,v] of Object.entries(item.payload))if(k!=='batiment_groupe_id'&&v!==null&&v!==undefined)merged[k]=v;
 const {simplify}=require('./batiments-fiche');
 const par=rel.rows.filter(x=>x.table_name==='rel_batiment_groupe_parcelle').map(x=>x.payload);
 const rnc=rel.rows.filter(x=>x.table_name==='rel_batiment_groupe_rnc').map(x=>x.payload);
 return {statut:'disponible',source_mode:'import_bdnb_departemental',batiment:simplify(merged,par,{rnc}),
  fiabilite:{parcelles:'import_departemental',rnic:'import_departemental'}};
}
module.exports={configured,status,available,commune,fiche};
