#!/usr/bin/env node
'use strict';
/* Import streaming des archives BDNB Open départementales CSV .tar.gz.
 * Exemple :
 *  BDNB_DATABASE_URL=postgres://... node scripts/import-bdnb-departement.js \
 *    --department 44 --archive /data/dep_44_csv.tar.gz
 * Les fichiers bruts ne sont jamais intégrés à GitHub ou servis par HTTP.
 */
const fs=require('node:fs');
const {Readable}=require('node:stream');
const zlib=require('node:zlib');
const {pipeline}=require('node:stream/promises');
const crypto=require('node:crypto');
const tar=require('tar-stream');
const {parse}=require('csv-parse');
const {Pool}=require('pg');
const TABLES=new Set([
 'batiment_groupe','batiment_groupe_complet','rel_batiment_groupe_parcelle',
 'rel_batiment_groupe_rnc','rel_batiment_groupe_proprietaire',
 'proprietaire','batiment_groupe_dpe_representatif_logement',
 'batiment_groupe_risques','batiment_groupe_dpe_logement',
 'batiment_groupe_dpe_tertiaire'
]);
const args=Object.fromEntries(process.argv.slice(2).reduce((a,v,i,ar)=>i%2===0&&v.startsWith('--')?[...a,[v.slice(2),ar[i+1]]]:a,[]));
const dep=args.department,archive=args.archive,url=args.url,official=args.official==='true',millesime=args.millesime||'2026-02.b';
const delimiter=args.delimiter||',';
if(!['44','85'].includes(dep)||!process.env.BDNB_DATABASE_URL||!(archive||url||official)||![';',',','\t'].includes(delimiter)){
 console.error('Usage: BDNB_DATABASE_URL=postgres://... node scripts/import-bdnb-departement.js --department 44|85 --archive fichier.tar.gz [--delimiter ,|;] [--millesime 2026-02.b]');
 process.exit(2);
}
if([!!archive,!!url,official].filter(Boolean).length!==1)throw Error('Choisir --archive OU --url OU --official true');
if(url&&!/^https:\/\//.test(url))throw Error('URL HTTPS nécessaire');
async function officialUrl(dep){
 const page='https://www.bdnb.io/archives_data/bdnb_millesime_2026_02_b/';
 const res=await fetch(page,{signal:AbortSignal.timeout(20000),headers:{Accept:'text/html'}});
 if(!res.ok)throw Error('Catalogue BDNB HTTP '+res.status);
 const html=await res.text();
 const rows=html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)||[];
 const target=rows.find(x=>new RegExp('D[ée]partement\\s*'+dep+'\\b','i').test(x.replace(/<[^>]+>/g,' ')));
 if(!target)throw Error('Département '+dep+' introuvable dans le catalogue officiel');
 const anchors=[...target.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
 const selected=anchors.find(m=>new RegExp('dep_'+dep+'_csv','i').test(m[2].replace(/<[^>]+>/g,' ')));
 if(!selected)throw Error('Lien CSV du département '+dep+' absent');
 const absolute=new URL(selected[1].replace(/&amp;/g,'&'),page);
 if(absolute.protocol!=='https:'||absolute.hostname!=='open-data.s3.fr-par.scw.cloud')
  throw Error('Hôte du téléchargement non autorisé : '+absolute.hostname);
 if(!/\.tar\.gz(?:[?#]|$)/i.test(absolute.toString()))
  throw Error('Le lien officiel ne pointe pas vers une archive tar.gz : '+absolute.pathname);
 return absolute.toString();
}
function pathTable(name){
 const filename=name.split('/').pop().toLowerCase();
 const base=filename.replace(/\.csv(?:\.gz)?$/,'');
 const table=base.split('.').at(-1);
 return TABLES.has(table)?table:null;
}
async function ensure(client){
 await client.query(`CREATE TABLE IF NOT EXISTS atlas_bdnb_imports(
 departement text PRIMARY KEY, millesime text NOT NULL, statut text NOT NULL,
 table_counts jsonb NOT NULL DEFAULT '{}'::jsonb,
 completed_at timestamptz, started_at timestamptz DEFAULT now())`);
 await client.query(`CREATE TABLE IF NOT EXISTS atlas_bdnb_rows(
 departement text NOT NULL,table_name text NOT NULL,
 row_key text NOT NULL,building_id text,code_insee text,
 payload jsonb NOT NULL,PRIMARY KEY(departement,table_name,row_key))`);
 await client.query('CREATE TABLE IF NOT EXISTS atlas_bdnb_rows_staging (LIKE atlas_bdnb_rows INCLUDING ALL)');
 await client.query('CREATE INDEX IF NOT EXISTS atlas_bdnb_rows_commune_idx ON atlas_bdnb_rows (code_insee,table_name,building_id)');
 await client.query('CREATE INDEX IF NOT EXISTS atlas_bdnb_rows_building_idx ON atlas_bdnb_rows (departement,building_id,table_name)');
}
function normalize(row){
 const result={};
 for(const [k,v] of Object.entries(row)){
  if(!k)continue;
  if(v===undefined||v===null||v==='')result[k]=null;
  else if((v[0]==='['&&v.at(-1)===']')||(v[0]==='{'&&v.at(-1)==='}')){
   try{result[k]=JSON.parse(v)}catch(_){result[k]=v}
  }else result[k]=v;
 }
 return result;
}
async function main(){
 const pool=new Pool({connectionString:process.env.BDNB_DATABASE_URL,max:2});
 const client=await pool.connect();const counts={},seen=new Set();let validBuildings=0;
 try{
  await ensure(client);
  const lock=await client.query('SELECT pg_try_advisory_lock(247700, $1::int) AS locked',[Number(dep)]);
  if(!lock.rows[0].locked)throw Error('Import du département '+dep+' déjà en cours');
  // Importer dans une table de transit, sans effacer le millésime actif.
  await client.query('DELETE FROM atlas_bdnb_rows_staging WHERE departement=$1',[dep]);
  const extractor=tar.extract();let failed=null;
  extractor.on('entry',(header,stream,next)=>{
   const table=header.type==='file'?pathTable(header.name):null;
   if(!table||seen.has(table)){stream.resume();stream.on('end',next);return}
   seen.add(table);let pending=[];
   const flush=async()=>{
    if(!pending.length)return;
    const batch=pending;pending=[];
    await client.query(`INSERT INTO atlas_bdnb_rows_staging(departement,table_name,row_key,building_id,code_insee,payload)
      SELECT $1,$2,v->>'row_key',v->>'building_id',v->>'code_insee',v->'payload'
      FROM jsonb_array_elements($3::jsonb) v
      ON CONFLICT(departement,table_name,row_key) DO NOTHING`,[dep,table,JSON.stringify(batch)]);
   };
   (async()=>{
    const parser=parse({columns:true,bom:true,delimiter,skip_empty_lines:true,relax_quotes:true,relax_column_count:true});
    (header.name.toLowerCase().endsWith('.csv.gz')?stream.pipe(zlib.createGunzip()):stream).pipe(parser);
    for await(const raw of parser){
     const payload=normalize(raw);
     const id=String(payload.batiment_groupe_id||'').trim();
     const code=String(payload.code_commune_insee||'').trim();
     if(['batiment_groupe','batiment_groupe_complet'].includes(table)&&id.startsWith('bdnb-bg-')&&code.startsWith(dep))validBuildings++;
     // Relations ne possèdent pas toujours code commune, mais chaque
     // enregistrement de l'archive départementale reste dans son département.
     if(code&&!code.startsWith(dep))continue;
     const row_key=crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
     pending.push({row_key,building_id:id||null,code_insee:code||null,payload});
     if(pending.length>=250)await flush();
     counts[table]=(counts[table]||0)+1;
    }
    await flush();
    console.log(table+': '+counts[table]+' lignes parcourues');
    next();
   })().catch(e=>{failed=e;extractor.destroy(e);stream.destroy(e)});
  });
  const sourceUrl=official?await officialUrl(dep):url;
  const reader=archive?fs.createReadStream(archive):await(async()=>{
   const r=await fetch(sourceUrl,{signal:AbortSignal.timeout(180000)});
   if(!r.ok||!r.body)throw Error('Téléchargement HTTP '+r.status);
   return Readable.fromWeb(r.body);
  })();
  await pipeline(reader,zlib.createGunzip(),extractor);
  if(failed)throw failed;
  if(!((counts.batiment_groupe_complet||0)>0||(counts.batiment_groupe||0)>0))
   throw Error('Archive incomplète : ni batiment_groupe.csv ni batiment_groupe_complet.csv. Import non activé.');
  if(validBuildings===0)throw Error('Archive illisible ou séparateur CSV incorrect : aucun groupe BDNB du département trouvé.');
  // Une transaction atomique active le nouveau millésime en une fois.
  await client.query('BEGIN');
  try{
   await client.query('DELETE FROM atlas_bdnb_rows WHERE departement=$1',[dep]);
   await client.query('INSERT INTO atlas_bdnb_rows SELECT * FROM atlas_bdnb_rows_staging WHERE departement=$1',[dep]);
   await client.query(`INSERT INTO atlas_bdnb_imports(departement,millesime,statut,table_counts,completed_at,started_at)
    VALUES($1,$2,'complete',$3::jsonb,now(),now())
    ON CONFLICT(departement) DO UPDATE SET millesime=EXCLUDED.millesime,
    statut='complete',table_counts=EXCLUDED.table_counts,completed_at=now(),started_at=now()`,[dep,millesime,JSON.stringify(counts)]);
   await client.query('COMMIT');
  }catch(e){await client.query('ROLLBACK');throw e}
  await client.query('DELETE FROM atlas_bdnb_rows_staging WHERE departement=$1',[dep]);
  console.log('Import confirmé '+dep+' '+millesime+' '+JSON.stringify(counts));
 }catch(e){
  console.error('ÉCHEC IMPORT '+dep+': '+e.stack);
  try{await client.query('DELETE FROM atlas_bdnb_rows_staging WHERE departement=$1',[dep])}catch(_){}
  // Un ancien import complet reste exploitable après un échec.
  process.exitCode=1;
 }finally{
  try{await client.query('SELECT pg_advisory_unlock(247700,$1::int)',[Number(dep)])}catch(_){}
  client.release();await pool.end();
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
