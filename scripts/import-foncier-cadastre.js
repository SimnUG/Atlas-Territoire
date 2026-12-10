#!/usr/bin/env node
'use strict';
// Import d'un GeoJSON cadastral communal officiel préalablement téléchargé.
// L'archive originale est conservée hors dépôt ; aucun téléchargement caché.
// Usage : FONCIER_DATABASE_URL=... node scripts/import-foncier-cadastre.js 85081 2026-10 /chemin/parcelles.json.gz
const fs=require('node:fs'),zlib=require('node:zlib');
const {Pool}=require('pg');
const [code,millesime,filename]=process.argv.slice(2);
async function main(){
 if(!/^(44|85)\d{3}$/.test(code||'')||!/^\d{4}-\d{2}(?:-\d{2})?$/.test(millesime||'')||!filename||!process.env.FONCIER_DATABASE_URL)
  throw Error('Commune 44/85, millésime YYYY-MM, fichier et FONCIER_DATABASE_URL requis.');
 const raw=fs.readFileSync(filename);
 if(raw.length>64*1024*1024)throw Error('Fichier trop volumineux : importer par commune.');
 const json=JSON.parse((filename.endsWith('.gz')?zlib.gunzipSync(raw,{maxOutputLength:128*1024*1024}):raw).toString('utf8'));
 if(json.type!=='FeatureCollection'||!Array.isArray(json.features)||!json.features.length)throw Error('GeoJSON cadastral vide ou invalide');
 const rows=[],ids=new Set();
 for(const f of json.features){
  const p=f.properties||{},id=String(p.id||p.idu||f.id||'');
  if(!/^\d{5}[A-Z0-9]{9}$/.test(id)||!id.startsWith(code))throw Error('Identifiant cadastral incompatible : '+id);
  if(ids.has(id))throw Error('Doublon cadastral : '+id);ids.add(id);
  if(!['Polygon','MultiPolygon'].includes(f.geometry?.type))throw Error('Géométrie non polygonale : '+id);
  const a=Number(p.contenance);
  rows.push({id,contenance_m2:Number.isFinite(a)&&a>0?a:null,geom:f.geometry});
 }
 const pool=new Pool({connectionString:process.env.FONCIER_DATABASE_URL,max:1});
 let client;
 try{
  client=await pool.connect();
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(98124,$1::int)',[Number(code)]);
  await client.query('CREATE TEMP TABLE stage_parcelles (LIKE atlas_foncier.parcelle INCLUDING CONSTRAINTS) ON COMMIT DROP');
  for(let i=0;i<rows.length;i+=200){
   await client.query(`INSERT INTO stage_parcelles(id,commune,contenance_m2,geom,millesime)
    SELECT r.id,$1,r.contenance_m2,
    ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_Transform(ST_SetSRID(ST_GeomFromGeoJSON(r.geom::text),4326),2154)),3)),$2
    FROM jsonb_to_recordset($3::jsonb) AS r(id text,contenance_m2 numeric,geom jsonb)`,[code,millesime,JSON.stringify(rows.slice(i,i+200))]);
  }
  // Conserver les liens bâtiment/parcelle des références inchangées.
  await client.query(`INSERT INTO atlas_foncier.parcelle SELECT * FROM stage_parcelles
   ON CONFLICT(id) DO UPDATE SET contenance_m2=EXCLUDED.contenance_m2,geom=EXCLUDED.geom,millesime=EXCLUDED.millesime`);
  await client.query('DELETE FROM atlas_foncier.parcelle p WHERE commune=$1 AND NOT EXISTS (SELECT 1 FROM stage_parcelles s WHERE s.id=p.id)',[code]);
  const adj=await client.query('SELECT atlas_foncier.recalcul_voisines($1) AS n',[code]);
  await client.query(`INSERT INTO atlas_foncier.imports(source,commune,millesime,rows_count,complete)
   VALUES('cadastre', $1,$2,$3,true) ON CONFLICT(source,commune) DO UPDATE SET
   millesime=EXCLUDED.millesime,rows_count=EXCLUDED.rows_count,complete=true,imported_at=now()`,[code,millesime,rows.length]);
  await client.query('COMMIT');
  console.log(JSON.stringify({commune:code,parcelles:rows.length,voisinages:adj.rows[0].n,millesime}));
 }catch(e){if(client)await client.query('ROLLBACK').catch(()=>{});throw e}
 finally{if(client)client.release();await pool.end()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
