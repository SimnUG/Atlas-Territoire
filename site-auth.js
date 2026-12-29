'use strict';
/**
 * ATLAS Territoires — Accès privé par HTTP Basic Auth.
 *
 * Aucun mot de passe ni empreinte de mot de passe dans GitHub. Le secret est lu
 * dans la variable d'environnement ATLAS_PRIVE_MOT_DE_PASSE (Render → Environment),
 * 16 caractères au minimum. Sans elle, l'accès privé reste fermé.
 * Accès privé par défaut. Seul le service configuré avec ATLAS_PUBLIC_ACCESS=true
 * ouvre ses pages et ses outils. Les données partagées du Radar et la maquette 3D
 * restent privées.
 */
const crypto=require('node:crypto');
const nodePath=require('node:path');
const LONGUEUR_MIN=16;
// Sel propre à chaque démarrage : seules des empreintes éphémères sont comparées.
const SALT=crypto.randomBytes(16).toString('hex');
const utilisateur=()=>process.env.ATLAS_PRIVE_IDENTIFIANT||'atlas-prive';
const secret=()=>process.env.ATLAS_PRIVE_MOT_DE_PASSE||'';
const configured=()=>secret().length>=LONGUEUR_MIN;
/* La maquette 3D demande toujours le mot de passe, même si le site est public.
 * On compare le fichier que server.js ouvrirait, pas l'adresse tapée : une écriture
 * détournée (« maquette%2D3d.html », « /..%2Fpublic%2Fmaquette-3d.html ») n'y échappe pas. */
const PUBLIC=nodePath.join(__dirname,'public'),MAQUETTE=nodePath.join(PUBLIC,'maquette-3d');
/* Copie à partager : un second service, distinct du site de Simon, ouvre aussi la maquette 3D.
 * Le site d'origine ne porte pas ce réglage : sa maquette reste protégée. */
const copieOuverte=()=>process.env.ATLAS_COPIE_OUVERTE==='true';
function reserve(chemin){
 if(chemin.startsWith('/api/maquette-3d/'))return true;
 let file;
 try{file=nodePath.resolve(PUBLIC,'.'+decodeURIComponent(chemin))}catch{return false}
 return file===MAQUETTE+'.html'||file===MAQUETTE||file.startsWith(MAQUETTE+nodePath.sep);
}
function digest(user,password,salt=SALT){
 return crypto.createHash('sha256')
  .update(salt+'\0'+user+'\0'+password,'utf8').digest('hex');
}
function verify(user,password,expected,salt=SALT,expectedUser=utilisateur()){
 if(typeof user!=='string'||typeof password!=='string')return false;
 if(password.length>512||user.length>128)return false;
 if(expected===undefined){
  if(!configured())return false;
  expected=digest(expectedUser,secret(),salt);
 }
 const candidate=Buffer.from(digest(user,password,salt),'hex');
 const known=Buffer.from(expected,'hex');
 return known.length===candidate.length
  &&crypto.timingSafeEqual(candidate,known)
  &&user===expectedUser;
}
function allow(req,res){
 const common={
  'Cache-Control':'private, no-store, max-age=0',
  'Pragma':'no-cache',
  'X-Robots-Tag':'noindex, nofollow, noarchive',
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'SAMEORIGIN',
  'Referrer-Policy':'no-referrer',
  'Vary':'Authorization'
 };
 for(const [key,val] of Object.entries(common))res.setHeader(key,val);
 const raw=req.headers?.authorization;
 let authenticated=false;
 if(typeof raw==='string' && raw.length<=2048
  &&/^Basic [A-Za-z0-9+/]+={0,2}$/.test(raw)){
  try{
   const decoded=Buffer.from(raw.slice(6),'base64').toString('utf8');
   const colon=decoded.indexOf(':');
   if(colon>0){
    authenticated=verify(decoded.slice(0,colon),decoded.slice(colon+1));
   }
  }catch(_){ authenticated=false }
 }
 if(authenticated)return true;
 if(process.env.ATLAS_PUBLIC_ACCESS==='true' && req.url){
  // Même analyse du chemin que dans server.js, y compris les paramètres de requête.
  let path;
  try{path=new URL(req.url,'http://localhost').pathname}
  catch{res.writeHead(400);res.end();return false}
  if(path==='/api/recherche-fonciere/retours'||path==='/api/foncier-veille'){
   // Pas de défi Basic en arrière-plan sur la page publique.
   res.writeHead(403,{'Content-Type':'application/json; charset=utf-8'});
   res.end(JSON.stringify({erreur:'Accès réservé à l’équipe Atlas.'}));
   return false;
  }
  if(path!=='/prive'&&(!reserve(path)||copieOuverte()))return true;
 }
 res.writeHead(401,{
  ...common,
  'WWW-Authenticate':'Basic realm="ATLAS Territoires prive", charset="UTF-8"',
  'Content-Type':'text/plain; charset=utf-8'
 });
 res.end(configured()?'Acces prive : identifiant et mot de passe requis.':
  'Acces prive ferme : la variable ATLAS_PRIVE_MOT_DE_PASSE n\'est pas configuree.');
 return false;
}
module.exports={allow,verify,digest,configured,reserve};
