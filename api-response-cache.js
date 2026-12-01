'use strict';
/* Cache mémoire borné pour les données territoriales publiques réutilisées.
 * Pas de stockage permanent, aucune donnée privée ni identifiant d'adresse.
 * Ne jamais cacher une réponse en erreur ou incomplète.
 */
const CACHE=new Map();
const LIMIT=240,MAX_BYTES=2500000;
const TTL_MS=6*60*60*1000;
const PATHS=new Set([
 '/api/profil-administratif','/api/population-insee','/api/familles-insee',
 '/api/emploi-insee','/api/salaires-insee','/api/revenus-insee',
 '/api/migrations-insee','/api/migrations-melodi','/api/migrations-detail-insee',
 '/api/logements-insee-complet','/api/logements-detail','/api/etude-complements',
 '/api/parc-social-rpls','/api/loi-sru','/api/zonage-abc',
 '/api/loyers','/api/loyers-epci','/api/prix-dvf-epci'
]);
const VALID=/^(?:\d{5}|2[AB]\d{3})$/i;
function keyOf(url){
 if(!PATHS.has(url.pathname))return null;
 const code=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
 if(!VALID.test(code))return null;
 // La clé tient compte de TOUS les paramètres : millésime, pagination,
 // géographie et éventuel code EPCI ne doivent jamais être confondus.
 const params=[...url.searchParams.entries()].sort(([a,av],[b,bv])=>a.localeCompare(b)||av.localeCompare(bv));
 return url.pathname+'?'+new URLSearchParams(params);
}
function get(key){
 const hit=CACHE.get(key);
 if(!hit)return null;
 if(hit.expires<=Date.now()){CACHE.delete(key);return null}
 CACHE.delete(key);CACHE.set(key,hit);
 return hit;
}
function put(key,status,body,type){
 if(!key||status!==200||!type.startsWith('application/json'))return false;
 const raw=typeof body==='string'?body:JSON.stringify(body);
 if(raw.length>MAX_BYTES)return false;
 let data;
 try{data=typeof body==='string'?JSON.parse(body):body}catch(_){return false}
 if(!data||typeof data!=='object'||data.statut==='indisponible'||data.statut==='invalide'||data.erreur||data.raison&&data.statut!=='disponible')return false;
 // Le profil administratif sans commune ou sans EPCI doit être relu.
 if(key.startsWith('/api/profil-administratif')&&(!data.commune?.code||!data.epci?.code))return false;
 // Certaines réponses peuvent signaler une extraction partielle.
 if(data.exhaustif===false||data.couverture==='partielle')return false;
 CACHE.delete(key);
 CACHE.set(key,{raw,type,expires:Date.now()+TTL_MS});
 while(CACHE.size>LIMIT)CACHE.delete(CACHE.keys().next().value);
 return true;
}
module.exports={keyOf,get,put,LIMIT,TTL_MS};
