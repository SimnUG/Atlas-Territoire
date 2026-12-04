'use strict';
/* Atlas Contacts : données partagées, droits appliqués au serveur.
 * Configuration : DATABASE_URL (connexion interne PostgreSQL Render).
 * Aucune donnée personnelle dans les logs.
 */
const {Pool}=require('pg');
const crypto=require('node:crypto');
let pool=null, initialized=null;
function configured(){return Boolean(process.env.DATABASE_URL)}
async function database(){
 if(!configured())throw Object.assign(Error('La base partagée Atlas Contacts n’est pas encore configurée.'),{status:503});
 if(!pool)pool=new Pool({connectionString:process.env.DATABASE_URL,max:4,idleTimeoutMillis:10000,connectionTimeoutMillis:6000});
 if(!initialized){
  initialized=pool.query(`CREATE TABLE IF NOT EXISTS atlas_contacts (
    id UUID PRIMARY KEY,
    nom VARCHAR(160) NOT NULL,
    organisation VARCHAR(160) NOT NULL DEFAULT '',
    commune VARCHAR(100) NOT NULL,
    departement CHAR(2) NOT NULL CHECK(departement IN ('44','85')),
    email VARCHAR(254) NOT NULL DEFAULT '',
    telephone VARCHAR(40) NOT NULL DEFAULT '',
    information TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`).catch(e=>{initialized=null;throw e});
 }
 await initialized;return pool;
}
function validate(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Object.assign(Error('Fiche invalide'),{status:400});
 const fields={nom:160,organisation:160,commune:100,email:254,telephone:40,information:5000};
 const out={};
 for(const [key,max] of Object.entries(fields)){
  if(input[key]!=null&&typeof input[key]!=='string')throw Object.assign(Error('Champ '+key+' invalide'),{status:400});
  out[key]=String(input[key]??'').trim();
  if(out[key].length>max)throw Object.assign(Error('Champ '+key+' trop long'),{status:400});
 }
 out.departement=String(input.departement||'');
 if(!out.nom||!out.commune||!['44','85'].includes(out.departement))throw Object.assign(Error('Nom, commune et département requis'),{status:400});
 if(out.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email))throw Object.assign(Error('Adresse e-mail invalide'),{status:400});
 return out;
}
const selection='id,nom,organisation,commune,departement,email,telephone,information';
async function list(){const db=await database();const r=await db.query('SELECT '+selection+' FROM atlas_contacts ORDER BY commune,nom LIMIT 10000');return r.rows}
async function create(body){const c=validate(body),db=await database(),id=crypto.randomUUID();
 const r=await db.query('INSERT INTO atlas_contacts (id,nom,organisation,commune,departement,email,telephone,information) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING '+selection,[id,c.nom,c.organisation,c.commune,c.departement,c.email,c.telephone,c.information]);return r.rows[0]}
async function update(id,body){if(!/^[a-f0-9-]{36}$/i.test(id))throw Object.assign(Error('Identifiant invalide'),{status:400});
 const c=validate(body),db=await database();
 const r=await db.query('UPDATE atlas_contacts SET nom=$2,organisation=$3,commune=$4,departement=$5,email=$6,telephone=$7,information=$8,updated_at=NOW() WHERE id=$1 RETURNING '+selection,[id,c.nom,c.organisation,c.commune,c.departement,c.email,c.telephone,c.information]);
 if(!r.rowCount)throw Object.assign(Error('Contact introuvable'),{status:404});return r.rows[0]}
async function remove(id){if(!/^[a-f0-9-]{36}$/i.test(id))throw Object.assign(Error('Identifiant invalide'),{status:400});
 const db=await database(),r=await db.query('DELETE FROM atlas_contacts WHERE id=$1',[id]);if(!r.rowCount)throw Object.assign(Error('Contact introuvable'),{status:404})}
async function bodyOf(req){
 const chunks=[];let total=0;for await(const chunk of req){total+=chunk.length;if(total>12000)throw Object.assign(Error('Fiche trop volumineuse'),{status:413});chunks.push(chunk)}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw Object.assign(Error('JSON invalide'),{status:400})}
}
async function handle(req,res,url,send){
 const method=req.method;
 if(!['GET','POST','PUT','DELETE'].includes(method))return send(res,405,{erreur:'Méthode interdite'});
 // Une autorisation Basic valide est obligatoire pour accéder au site.
 if(method!=='GET'){
  if(!['admin','collaborateur'].includes(req.atlasRole))return send(res,403,{erreur:'Droits insuffisants'});
  const origin=req.headers.origin;
  const host=req.headers.host;
  if(origin&&new URL(origin).host!==host)return send(res,403,{erreur:'Origine non autorisée'});
  if(!String(req.headers['content-type']||'').startsWith('application/json')&&method!=='DELETE')
   return send(res,415,{erreur:'Content-Type application/json requis'});
 }
 try{
  const id=url.searchParams.get('id');
  if(method==='GET')return send(res,200,{contacts:await list()});
  if(method==='POST')return send(res,201,{contact:await create(await bodyOf(req))});
  if(method==='PUT')return send(res,200,{contact:await update(id,await bodyOf(req))});
  await remove(id);return send(res,200,{deleted:true});
 }catch(e){return send(res,e.status||503,{erreur:e.status?e.message:'Base contacts indisponible'})}
}
module.exports={handle,configured,validate};
