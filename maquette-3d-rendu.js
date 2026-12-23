'use strict';
/**
 * Maquette 3D — « Rendre réaliste » : une vue en perspective part chez Gemini et revient en photographie.
 *
 * - Le navigateur n'envoie que l'image, son format et sa taille. Le texte de la demande est ajouté ici : la clé
 *   ne peut pas servir à autre chose. Il se modifie dans maquette-3d-rendu-demande.txt, et nulle part ailleurs.
 * - La clé se lit dans GEMINI_API_KEY (Render → Environment). Elle ne sort jamais : ni réponse, ni journal.
 * - Un clic, une demande. Rien n'est relancé tout seul : une demande sans réponse a peut-être été facturée.
 * - Aucune limite d'images et aucun plafond de dépense : c'est le choix de Simon.
 *
 * Appel : API « Interactions » de Google (v1), relue le 23 décembre 2026. Le modèle accepte les quatre formats de
 * la perspective (16:9, 3:2, 1:1, 4:5) : l'image part telle quelle, sans bord ajouté.
 */
const fs=require('node:fs');
const path=require('node:path');
const ADRESSE='https://generativelanguage.googleapis.com/v1/interactions';
const MODELE='gemini-nano-banana-3';
const FORMATS=['16:9','3:2','1:1','4:5'];
const TAILLES=['2K','4K']; // « Écran » et « Impression »
const POIDS_MAX=10*1024*1024;
const DELAI=180000;
const DEMANDE=path.join(__dirname,'maquette-3d-rendu-demande.txt');

/* Les seuls messages que voit Simon. Le statut 503 est gardé par l'hébergeur ; 502 et 504 seraient remplacés par sa page à lui. */
const ECHECS={
 cle:'Le rendu réaliste n’est pas encore activé : il manque la clé Gemini dans Render.',
 refus:'Gemini a refusé la demande. Vérifie ta clé et ton crédit sur ton compte Google.',
 attente:'Gemini ne répond pas. Réessaie dans quelques minutes.',
 vide:'Gemini n’a pas rendu d’image. Réessaie, ou change légèrement de vue.'
};
const echec=(cas,detail)=>Object.assign(Error(ECHECS[cas]),{status:503,cas,detail});
const erreur=(status,message)=>Object.assign(Error(message),{status});

/* Le vrai type d'une image, lu dans ses premiers octets. null si ce n'est ni du JPEG ni du PNG. */
function type(b){
 if(b.length>3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return'image/jpeg';
 return b.length>8&&b.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))?'image/png':null;
}
/* Une demande partie d'un autre site : le navigateur y joindrait tout seul le mot de passe déjà saisi. */
function autreSite(req){
 const {origin,host}=req.headers,site=req.headers['sec-fetch-site'];
 if(site&&site!=='same-origin')return true;
 if(!origin)return false;
 try{return new URL(origin).host!==host}catch{return true}
}
/* Lire l'image envoyée. Une image trop lourde est lue sans être gardée : sinon le refus n'arriverait pas au navigateur. */
async function recevoir(req,max=POIDS_MAX){
 const annonce=Number(req.headers['content-length']);
 let total=0,l=[];
 if(annonce>4*max)throw erreur(413,'Image trop lourde : 10 Mo au plus.');
 for await(const part of req){total+=part.length;if(total>4*max)break;if(total>max)l=[];else l.push(part)}
 if(total>max)throw erreur(413,'Image trop lourde : 10 Mo au plus.');
 return Buffer.concat(l);
}

/* La dernière image rendue. Les étapes de réflexion du modèle sont laissées de côté. */
function imageRendue(r){
 const l=(Array.isArray(r?.steps)?r.steps:[]).filter(e=>e?.type==='model_output').flatMap(e=>Array.isArray(e.content)?e.content:[]).filter(c=>c?.type==='image'&&typeof c.data==='string');
 if(!l.length)return null;
 const octets=Buffer.from(l.at(-1).data,'base64'),t=type(octets);
 return t&&{type:t,octets};
}

/* appeler, delai et journal se remplacent dans les tests : aucun test ne doit joindre le vrai service. */
function creer({cle=()=>process.env.GEMINI_API_KEY,appeler=(...a)=>fetch(...a),delai=DELAI,journal=t=>console.error(t)}={}){
 async function demander(image,{format,taille}){
  const secret=String(cle()||'').trim();
  if(!secret)throw echec('cle');
  const input=[{type:'text',text:fs.readFileSync(DEMANDE,'utf8').trim()},{type:'image',mime_type:type(image),data:image.toString('base64')}];
  let reponse,corps=null;
  try{
   // store:false : Google ne garde pas l'image du projet, alors qu'il la garderait 55 jours sans cela.
   reponse=await appeler(ADRESSE,{method:'POST',redirect:'error',signal:AbortSignal.timeout(delai),headers:{'Content-Type':'application/json',Accept:'application/json','x-goog-api-key':secret},
    body:JSON.stringify({model:MODELE,store:false,input,response_format:{type:'image',aspect_ratio:format,image_size:taille}})});
   corps=await reponse.json().catch(e=>{if(e?.name!=='SyntaxError')throw e;return null});
  }catch(e){throw echec('attente',e?.name==='TimeoutError'?'aucune réponse à temps':'connexion coupée')}
  // Le détail se limite au numéro et au code de Google : son message peut citer la clé.
  const code=[corps?.error?.status,corps?.error?.code].find(c=>typeof c==='string'&&/^[A-Za-z_]{2,40}$/.test(c)&&!c.includes(secret)),detail=['réponse '+reponse.status,code].filter(Boolean).join(' ');
  if(reponse.status>=500||reponse.status===408)throw echec('attente',detail);
  if(!reponse.ok)throw echec('refus',detail);
  const rendue=imageRendue(corps);
  if(rendue)return rendue;
  throw echec('vide',detail);
 }
 /* La route POST /api/maquette-3d/rendu-realiste. L'accès à la Maquette 3D est déjà vérifié par site-auth.js. */
 async function repondre(req,res,url){
  const dire=(status,corps)=>{if(res.destroyed||res.headersSent)return;res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store'});res.end(JSON.stringify(corps))};
  try{
   if(autreSite(req))throw erreur(403,'Origine non autorisée');
   const annonce=/^(image\/(?:jpeg|png))(?:;|$)/i.exec(String(req.headers['content-type']||''))?.[1].toLowerCase();
   if(!annonce)throw erreur(415,'Une image JPEG ou PNG est attendue.');
   const format=url.searchParams.get('format'),taille=url.searchParams.get('taille');
   if(!FORMATS.includes(format)||!TAILLES.includes(taille))throw erreur(422,'Format ou taille inconnus.');
   const image=await recevoir(req);
   if(type(image)!==annonce)throw erreur(415,'Une image JPEG ou PNG est attendue.');
   const r=await demander(image,{format,taille});
   if(res.destroyed)return;
   res.writeHead(200,{'Content-Type':r.type,'Content-Length':r.octets.length,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
   res.end(r.octets);
  }catch(e){
   if(e?.cas&&e.cas!=='cle')journal('Rendu réaliste : '+e.cas+(e.detail?', '+e.detail:''));
   dire(e?.status||503,{erreur:e?.status?e.message:ECHECS.attente,...(e?.cas?{cas:e.cas}:{})});
   if(!req.complete)req.resume();
  }
 }
 return{demander,repondre};
}
module.exports={creer,...creer(),ADRESSE,MODELE,FORMATS,TAILLES,POIDS_MAX,DELAI,DEMANDE,ECHECS,type,autreSite,imageRendue};
