'use strict';
// Le dépôt de transport ne reçoit que des relevés chiffrés de quatre compteurs.
// Aucune URL de bien, référence individuelle, donnée vendeur ou clé privée.
const {createPrivateKey,privateDecrypt}=require('node:crypto');
const jour=instant=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(instant);
const fichier='SimnUG/Atlas-Territoire/atlas-veille-chiffree/releves.json';
const formatDate=/^\d{4}-\d{2}-\d{2}$/;
function lireReleves(document,cle,instant){
 const key=createPrivateKey({key:Buffer.from(cle,'base64'),format:'der',type:'pkcs8'});
 const aujourdHui=jour(instant);
 const lignes=[];
 const dates=Object.keys(document.jours||{}).filter(x=>formatDate.test(x)&&x<=aujourdHui).sort().reverse().slice(0,32);
 for(const date of dates){
  try{
   const valeur=JSON.parse(privateDecrypt({key,oaepHash:'sha256'},Buffer.from(document.jours[date],'base64')).toString());
   if(!Array.isArray(valeur)||valeur.length!==5||valeur[0]!==date||
     !valeur.slice(1).every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000)||
     new Date(date).toISOString().slice(0,10)!==date)continue;
   lignes.push({date,maisons44:valeur[1],terrains44:valeur[2],maisons85:valeur[3],terrains85:valeur[4]});
   if(lignes.length===2)break;
  }catch{}
 }
 if(!lignes.length)throw Error('Relevé de veille indisponible');
 return lignes;
}
function creer({cle=process.env.ATLAS_VEILLE_LECTURE,fetcher=fetch,maintenant=Date.now}={}){
 let precedent=null,prochain=0,enCours=null;
 async function actualiser(){
  try{
   const r=await fetcher('https://raw.githubusercontent.com/'+fichier,{redirect:'error',signal:AbortSignal.timeout(4500)});
   if(!r.ok||Number(r.headers.get('content-length'))>40000){await r.body?.cancel();throw Error()}
   const texte=await r.text();
   if(texte.length>40000)throw Error();
   const lignes=lireReleves(JSON.parse(texte),cle,maintenant());
   if(!precedent||lignes[0].date>=precedent[0].date)precedent=lignes;
   prochain=maintenant()+15*60000;
  }catch{prochain=maintenant()+60000}
 }
 return async function releve(){
  if(!cle)return null;
  if(maintenant()>=prochain){
   enCours??=actualiser().finally(()=>{enCours=null});
   await enCours;
  }
  if(!precedent)return null;
  const [dernier,avant]=precedent;
  return {dernier,avant:avant||null,ancien:dernier.date<jour(maintenant()-86400000)};
 };
}
module.exports={creer,lireReleves,releve:creer()};
