'use strict';
/**
 * ATLAS Territoires — Accès privé par HTTP Basic Auth.
 *
 * Le mot de passe aléatoire fort a été communiqué uniquement au propriétaire.
 * Aucun mot de passe en clair dans GitHub.
 * Le dépôt ne contient que l'empreinte SHA-256 salée d'un secret à haute entropie.
 * L'authentification s'applique à toutes les routes, assets et API.
 */
const crypto=require('node:crypto');
const USER='atlas-lecture-0412';
const SALT='5a5fd343a3f38248d987c2c9a4a260ad';
const PASSWORD_DIGEST='e50ce4402e4087c478ab1d25756df3fd1f9213f0ba799bc1fd856d02de757a24';
function digest(user,password,salt=SALT){
 return crypto.createHash('sha256')
  .update(salt+'\0'+user+'\0'+password,'utf8').digest('hex');
}
function verify(user,password,expected=PASSWORD_DIGEST,salt=SALT,expectedUser=USER){
 if(typeof user!=='string'||typeof password!=='string')return false;
 if(password.length>512||user.length>128)return false;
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
  'X-Frame-Options':'DENY',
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
 res.writeHead(401,{
  ...common,
  'WWW-Authenticate':'Basic realm="ATLAS Territoires - Copie du 4 decembre 2026", charset="UTF-8"',
  'Content-Type':'text/plain; charset=utf-8'
 });
 res.end('Acces prive : identifiant et mot de passe requis.');
 return false;
}
module.exports={allow,verify,digest};
