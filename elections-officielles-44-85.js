'use strict';
/** Municipal elections: verified Ministry of Interior 2026 by commune/BV,
 * preserve historical 2008–2020 where already available. No invented votes.
 */
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const national=require('./elections-2026-live');
const DATA=path.join(__dirname,'public','data');
let cached;let attempted=false;
const valid=/^(?:[0-9]{5}|2[AB][0-9]{3})$/i;
function index(){
 if(attempted)return cached;
 attempted=true;
 try{
  const raw=zlib.gunzipSync(fs.readFileSync(path.join(DATA,'elections-2026-44-85.json.gz'))).toString('utf8');
  const d=JSON.parse(raw);
  if(d.schema!=='ATLAS-MUNICIPALES-2026-v1'||!d.communes)throw Error('Répertoire municipal 2026 invalide');
  cached=d.communes;
 }catch(_){cached=null}
 return cached;
}
// Liste en tête du dernier tour de 2026 dans chaque commune du 44 et du 85, avec la nuance publiée.
let nuances;
function nuancesDepartement(){
 return nuances??=Object.fromEntries(Object.entries(index()||{}).flatMap(([code,c])=>{
  const dernier=(c.scrutins||[]).filter(r=>r.annee===2026&&r.candidats?.length).sort((a,b)=>b.tour-a.tour)[0];
  if(!dernier)return [];
  const tete=dernier.candidats.reduce((a,b)=>b.voix>a.voix?b:a);
  return [[code,{liste:tete.liste||tete.nom,nuance:tete.nuance||''}]];
 }));
}
async function get(code){
 if(!valid.test(code||''))throw Error('Code INSEE invalide');
 const target=path.join(DATA,'elections-'+code+'.json');
 let legacy=null;
 try{legacy=JSON.parse(fs.readFileSync(target,'utf8'))}catch(_){}
 const record=index()?.[code];
 const prior=Array.isArray(legacy?.scrutins)?legacy.scrutins:[];
 const records=Array.isArray(record?.scrutins)?record.scrutins:[];
 const key=r=>r.annee+'-'+r.tour;
 const rounds=new Map();
 for(const x of [...records,...prior])rounds.set(key(x),x); // historical local first-priority for established datasets
 const scrutins=[...rounds.values()].sort((a,b)=>b.annee-a.annee||a.tour-b.tour);
 // Source locale nationale vérifiée et déjà indexée : réponse immédiate
 // au premier chargement. Le téléchargement des CSV nationaux complets
 // est réservé aux communes sans millésime 2026 dans l'index.
 if(scrutins.some(r=>r.annee===2026&&Array.isArray(r.candidats)&&r.candidats.length)){
  const sources=scrutins.filter(r=>r.source).map(r=>({annee:r.annee,tour:r.tour,url:r.source}));
  return {statut:'disponible',code_insee:code,commune:legacy?.commune||'',
   scrutins,sources,nuances_departement_2026:nuancesDepartement(),
   avertissement:'Résultats municipaux issus de l’index ministériel 2026 déjà vérifié. Les tours absents du fichier officiel ne sont pas inventés.'};
 }
 const sourceArr=new Map();
 for(const x of scrutins){
  if(x.source)sourceArr.set(key(x),{annee:x.annee,tour:x.tour,url:x.source});
 }
 let fallback=null;
 // Si la base locale ne comprend pas les municipales 2026, aller chercher
 // les fichiers nationaux publiés par le ministère de l'Intérieur.
 // Le fichier local peut ne contenir que le premier tour, même pour Nantes.
 // Rechercher les deux tours au ministère, puis garder la version la plus
 // détaillée si un bureau de vote est déjà présent dans le cache local.
 try{fallback=await national.get(code)}
 catch(e){fallback={statut:'indisponible',raison:'Récupération du ministère de l’Intérieur impossible : '+e.message,scrutins:[]}}
 for(const x of fallback?.scrutins||[]){
  const previous=rounds.get(key(x));
  if(!previous||!(Array.isArray(previous.bureaux)&&previous.bureaux.length))
   rounds.set(key(x),x);
 }
 const combined=[...rounds.values()].sort((a,b)=>b.annee-a.annee||a.tour-b.tour);
 for(const x of fallback?.sources||[])sourceArr.set(x.annee+'-'+x.tour,x);
 return combined.length?{
  statut:'disponible',code_insee:code,commune:legacy?.commune||'',
  scrutins:combined,sources:[...sourceArr.values()],nuances_departement_2026:nuancesDepartement(),
  avertissement:'Résultats officiels communaux du ministère de l’Intérieur. Les millésimes non documentés restent absents. Le détail des bureaux n’est affiché que si une source contrôlée le fournit.'
 }:{
  statut:'indisponible',code_insee:code,scrutins:[],
  raison:fallback?.raison||'Résultats municipaux non répertoriés pour cette commune dans les fichiers actuels.',
  sources:fallback?.sources||[]
 };
}
module.exports={get,index,nuancesDepartement};
