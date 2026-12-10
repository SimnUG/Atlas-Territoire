'use strict';
/* Pilote cadastral indexé. Ne transforme jamais une annonce sans adresse
 * en adresse certaine. Les résultats décrivent les parcelles du périmètre
 * sélectionné et les assemblages géométriques possibles. */
const {assemblies}=require('./recherche-parcelles-moteur');
const MAX_PARCELS=60000,MAX_STATES=150000;
let pool;
function db(){
 if(!process.env.FONCIER_DATABASE_URL)
  throw Object.assign(Error('Base foncière non configurée : aucun résultat fictif.'),{status:503});
 if(!pool){
  const {Pool}=require('pg');
  pool=new Pool({connectionString:process.env.FONCIER_DATABASE_URL,max:2,connectionTimeoutMillis:5000,statement_timeout:15000});
 }
 return pool;
}
function validate(input){
 const code=String(input.code_insee||'');
 const area=Number(input.surface_m2);
 const mode=input.mode||'surface';
 if(!/^(44|85)\d{3}$/.test(code)||!Number.isFinite(area)||area<20||area>200000||!['surface','voisines'].includes(mode))
  throw Object.assign(Error('Commune 44/85, surface 20–200 000 m² et mode surface/voisines requis.'),{status:422});
 const offset=Math.min(1000,Math.max(0,Number.parseInt(input.offset,10)||0));
 const limit=Math.min(20,Math.max(1,Number.parseInt(input.limit,10)||10));
 return {code,area,mode,limit,offset};
}
function gap(a,b){return Math.abs(a-b)}
async function search(input,client=null){
 const q=validate(input),p=client||db(),start=Date.now();
 const manifest=(await p.query("SELECT millesime,rows_count,complete FROM atlas_foncier.imports WHERE source='cadastre' AND commune=$1",[q.code])).rows[0];
 if(!manifest?.complete)throw Object.assign(Error('Cadastre communal non importé ou incomplet.'),{status:503});
 const tol=Math.max(10,q.area*.1),lo=Math.max(1,q.area-tol),hi=q.area+tol;
 const singles=(await p.query(`SELECT id,contenance_m2 AS surface_m2 FROM atlas_foncier.parcelle
  WHERE commune=$1 AND contenance_m2 BETWEEN $2 AND $3
  ORDER BY abs(contenance_m2-$4),id LIMIT $5`,[q.code,lo,hi,q.area,MAX_PARCELS+1])).rows.map(r=>({...r,surface_m2:Number(r.surface_m2),parcelles:[r.id]}));
 let truncated=singles.length>MAX_PARCELS;
 let candidates=singles.slice(0,MAX_PARCELS);
 if(q.mode==='voisines'){
  const parcels=(await p.query(`SELECT id,contenance_m2 AS surface_m2 FROM atlas_foncier.parcelle
   WHERE commune=$1 AND contenance_m2<= $2 ORDER BY id LIMIT $3`,[q.code,hi,MAX_PARCELS+1])).rows.map(r=>({...r,surface_m2:Number(r.surface_m2)}));
  if(parcels.length>MAX_PARCELS)throw Object.assign(Error('Commune trop volumineuse pour le pilote, choisir un périmètre plus petit.'),{status:422});
  const edges=(await p.query(`SELECT v.a,v.b,v.limite_m FROM atlas_foncier.voisine v
   JOIN atlas_foncier.parcelle p ON p.id=v.a JOIN atlas_foncier.parcelle r ON r.id=v.b
   WHERE p.commune=$1 AND r.commune=$1 AND p.contenance_m2+r.contenance_m2<=$2`,[q.code,hi])).rows;
  const result=assemblies(parcels,edges,q.area,{maxStates:MAX_STATES});
  candidates=candidates.concat(result.candidates);truncated=truncated||result.truncated;
 }
 candidates.sort((a,b)=>gap(a.surface_m2,q.area)-gap(b.surface_m2,q.area)||
  a.parcelles.length-b.parcelles.length||a.id.localeCompare(b.id));
 const page=candidates.slice(q.offset,q.offset+q.limit);
 const ids=[...new Set(page.flatMap(c=>c.parcelles))];
 const shapes=ids.length?(await p.query(`SELECT id,contenance_m2,ST_AsGeoJSON(ST_Transform(geom,4326),7)::json AS geometry
  FROM atlas_foncier.parcelle WHERE id=ANY($1::text[])`,[ids])).rows:[];
 const lookup=new Map(shapes.map(s=>[s.id,{id:s.id,surface_m2:Number(s.contenance_m2),geometry:s.geometry}]));
 const total=candidates.length;
 return {statut:'disponible',code_insee:q.code,mode:q.mode,surface_recherchee:q.area,
  millesime:manifest.millesime,cadastre_importe:Number(manifest.rows_count),
  candidats:page.map((c,i)=>({...c,rang:q.offset+i+1,ecart_m2:gap(c.surface_m2,q.area),
   composants:c.parcelles.map(id=>lookup.get(id)).filter(Boolean),
   correspondance_cadastrale:true,propriete_commune_confirmee:false})),
  total,offset_suivant:q.offset+page.length<total?q.offset+page.length:null,
  exhaustif:!truncated,duree_ms:Date.now()-start,
  sources:[{nom:'Cadastre Etalab / DGFiP',url:'https://cadastre.data.gouv.fr/datasets/cadastre-etalab'}],
  avertissement:'Présélection cadastrale dans la commune. La surface et la contiguïté ne prouvent ni une correspondance avec une annonce ni une unité de propriété. Les diagnostics et le bâti ne sont pas encore reliés dans ce pilote.'};
}
async function close(){if(pool){await pool.end();pool=null}}
module.exports={search,validate,close};
