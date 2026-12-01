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
  const r=await db().query("SELECT 1 FROM atlas_bdnb_imports WHERE departement=$1 AND statut='complete' AND COALESCE((table_counts->>'batiment_groupe_complet')::int,0)>0",[dep]);
  return r.rowCount>0;
 }catch(e){return false}
}
async function commune(code){
 if(!await available(code))return null;
 const client=db();
 // Une ligne par groupe. Les données de la commune sont intégrales dans la
 // table ; la réponse est limitée à 60 000 pour éviter des JSON massifs.
 const countRes=await client.query("SELECT COUNT(*)::int AS n FROM atlas_bdnb_rows WHERE table_name='batiment_groupe_complet' AND code_insee=$1",[code]);
 const total=countRes.rows[0].n,limit=60000;
 const found=await client.query("SELECT payload FROM atlas_bdnb_rows WHERE table_name='batiment_groupe_complet' AND code_insee=$1 ORDER BY building_id LIMIT $2",[code,limit]);
 const rows=found.rows.map(x=>transform(x.payload)).filter(Boolean);
 return {statut:'disponible',code_insee:code,batiments:rows,
  groupes_lus:rows.length,groupes_total:total,couverture:total>limit?'partielle':'complete',
  exhaustif:total<=limit,source_mode:'import_bdnb_departemental',
  avertissements:total>limit?['Affichage limité aux 60 000 premiers groupes sur '+total+'.']:[],
  source:SOURCE,methodologie:'BDNB Open téléchargée par département. Les groupes sont chargés depuis un export intégral local, non depuis une fenêtre de pagination API.'};
}
async function fiche(code,id){
 if(!await available(code))return null;
 const p=db();
 const building=await p.query("SELECT payload FROM atlas_bdnb_rows WHERE table_name='batiment_groupe_complet' AND code_insee=$1 AND building_id=$2 LIMIT 2",[code,id]);
 if(building.rows.length!==1)return {statut:'indisponible',raison:'Groupe de bâtiments non présent dans l’archive locale.'};
 const rel=await p.query("SELECT table_name,payload FROM atlas_bdnb_rows WHERE building_id=$1 AND departement=$2 AND table_name IN ('rel_batiment_groupe_parcelle','rel_batiment_groupe_rnc')",[id,dept(code)]);
 const {simplify}=require('./batiments-fiche');
 const par=rel.rows.filter(x=>x.table_name==='rel_batiment_groupe_parcelle').map(x=>x.payload);
 const rnc=rel.rows.filter(x=>x.table_name==='rel_batiment_groupe_rnc').map(x=>x.payload);
 return {statut:'disponible',source_mode:'import_bdnb_departemental',batiment:simplify(building.rows[0].payload,par,{rnc}),
  fiabilite:{parcelles:'import_departemental',rnic:'import_departemental'}};
}
module.exports={configured,status,available,commune,fiche};
