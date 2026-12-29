'use strict';
/* Études préparées d'avance (scripts/prepare-etudes.js) : un fichier par commune
 * du 44 et du 85 contient les réponses annuelles déjà calculées par les modules
 * habituels. Une donnée absente du fichier est demandée en direct par server.js.
 */
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const scope=require('./scope-44-85');
const DOSSIER=path.join(__dirname,'data','etudes-44-85');
// L'ordre est celui des onglets. Les codes territoriaux attendus sont vérifiés à la lecture.
const ROUTES={
 '/api/profil-administratif':'administratif',
 '/api/population-insee':'population','/api/familles-insee':'familles','/api/emploi-insee':'emploi',
 '/api/salaires-insee':'salaires','/api/revenus-insee':'revenus',
 '/api/migrations-insee':'migrations','/api/migrations-melodi':'mobilite',
 '/api/elections-persona-insee':'portrait','/api/equipements-bpe':'equipements',
 '/api/loi-sru':'sru','/api/zonage-abc':'zonage'
};
const LUS=new Map();
function etude(code){
 code=String(code||'').trim().toUpperCase();
 if(!scope.supported(code))return null;
 if(LUS.has(code)){const v=LUS.get(code);LUS.delete(code);LUS.set(code,v);return v}
 let v=null;
 try{v=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(DOSSIER,code+'.json.gz'))))}
 catch(e){if(e.code!=='ENOENT')console.warn('[ATLAS] Étude préparée illisible',code,e.message)}
 if(v&&(v.code_insee!==code||!v.reponses))v=null;
 if(v?.reponses.equipements)require('./equipements-bpe-2025').nommer(v.reponses.equipements);
 if(v?.reponses.revenus)v.reponses.revenus=require('./revenus-insee').actualiser(v.reponses.revenus,code);
 LUS.set(code,v);
 while(LUS.size>12)LUS.delete(LUS.keys().next().value);
 return v;
}
// Réponse préparée pour cette demande exacte, sinon null.
function lire(chemin,params){
 const cle=ROUTES[chemin];
 if(!cle)return null;
 const e=etude(params.get('code_insee')),corps=e?.reponses[cle];
 if(!corps)return null;
 const epci=(params.get('code_epci')||'').trim(),dep=(params.get('code_departement')||'').trim();
 if(epci&&epci!==e.code_epci||dep&&dep!==e.code_insee.slice(0,2))return null;
 return corps;
}
// Adresses exactes que les onglets demanderont pour cette commune.
function adresse(chemin,e){
 const q=new URLSearchParams({code_insee:e.code_insee});
 if(/(?:population|familles|emploi|salaires)-insee$/.test(chemin)&&e.code_epci)q.set('code_epci',e.code_epci);
 if(chemin==='/api/salaires-insee')q.set('code_departement',e.code_insee.slice(0,2));
 return chemin+'?'+q;
}
/* Tout ce qui répond sans service extérieur, en un seul envoi.
 * partie 1 : ce que les onglets affichent d'abord ; partie 2 : les gros tableaux.
 * Une réponse qui échoue est laissée de côté : son onglet la demandera lui-même. */
async function pack(code,partie=1){
 code=scope.verify(code);
 const e=etude(code),reponses={},absentes=[];
 const q='?code_insee='+code;
 const ajouter=(url,corps)=>{if(corps&&typeof corps==='object')reponses[url]=corps;else absentes.push(url)};
 const locales=partie===2?[
  ['/api/migrations-detail-insee'+q,()=>require('./migrations-detail-insee').detail(code)],
  ['/api/parc-social-rpls-points'+q,()=>require('./social-rpls-geo').get(code)],
  ['/api/elections-bureaux'+q,()=>require('./elections-bureaux-2026').get(code)]
 ]:[
  ['/api/focus-commune'+q,()=>require('./focus-commune').get(code)],
  ['/api/parc-social-rpls'+q,()=>require('./social-rpls').social(code)],
  ['/api/elections-officielles'+q,()=>require('./elections-officielles-44-85').get(code)],
  ['/api/prix-dvf?vue=statistiques&code_insee='+code,()=>require('./prix-dvf').commune(code,new URLSearchParams({vue:'statistiques',code_insee:code}))],
  ['/api/prix-dvf-epci'+q,()=>require('./prix-dvf').epci(code)],
  ['/api/loyers?historique=1&code_insee='+code,()=>require('./rental-data').rent({code,historique:true})],
  ['/api/loyers-epci?historique=1&code_insee='+code,()=>require('./loyers-epci').compare(code,true)],
  ['/api/loyers-rendement'+q,()=>require('./loyers-rendement').rendement(code)]
 ];
 if(partie!==2&&e){
  for(const [chemin,cle] of Object.entries(ROUTES))if(e.reponses[cle])ajouter(adresse(chemin,e),e.reponses[cle]);
  const nom=e.reponses.administratif;
  if(nom?.epci?.code)locales.push(['/api/logements-insee-complet?'+new URLSearchParams({code_insee:code,code_epci:nom.epci.code}),
   ()=>require('./logements-insee-complet').logement({commune:code,epci:nom.epci.code,nomCommune:nom.commune?.nom||'',nomEpci:nom.epci.nom||''})]);
 }
 await Promise.all(locales.map(async([url,calcul])=>{
  let limite;
  try{
   const attente=new Promise((_,non)=>{limite=setTimeout(()=>non(Error('trop long')),2500);limite.unref?.()});
   ajouter(url,await Promise.race([Promise.resolve().then(calcul),attente]));
  }catch(_){absentes.push(url)}
  finally{clearTimeout(limite)}
 }));
 return {code_insee:code,prepare_le:e?.prepare_le||null,reponses,absentes,...(absentes.length||!e&&partie!==2?{partiel:true}:{})};
}
module.exports={ROUTES,DOSSIER,etude,lire,adresse,pack};
