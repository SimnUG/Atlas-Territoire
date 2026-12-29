'use strict';
const zlib=require('node:zlib');
/* Cache LRU, borné par les octets réels : statistiques publiques uniquement.
 * Pas de données d'adresse, parcelle ou diagnostic individuel en mémoire
 * inter-recherches. Le cache ne modifie aucun résultat officiel.
 */
const CACHE=new Map();
// Render Free dispose de 512 Mo RAM ; plafonner strictement les réponses
// sérialisées pour laisser de la mémoire aux traitements DVF/INSEE.
const LIMIT=200,MAX_BYTES=4*1024*1024,MAX_TOTAL_BYTES=24*1024*1024;
const TTL_MS=6*60*60*1000,PARTIAL_TTL_MS=10*60*1000;
const PATHS=new Set([
 '/api/etude-prete','/api/profil-administratif','/api/population-insee','/api/familles-insee',
 '/api/emploi-insee','/api/salaires-insee','/api/revenus-insee',
 '/api/migrations-insee','/api/migrations-melodi','/api/migrations-detail-insee',
 '/api/logements-insee-complet','/api/logements-detail','/api/etude-complements',
 '/api/parc-social-rpls','/api/parc-social-rpls-points','/api/loi-sru',
 '/api/zonage-abc','/api/loyers','/api/loyers-epci','/api/loyers-rendement',
 '/api/prix-dvf','/api/prix-dvf-epci','/api/batiments-bdnb',
 '/api/permis-sitadel','/api/elections-officielles',
 '/api/elections-bureaux','/api/elections-persona-insee'
]);
const scope=require('./scope-44-85');
const {hasFigures}=require('./insee-etat');
const INSEE=/^\/api\/(?:population|familles|emploi|salaires|revenus)-insee\?/;
let size=0;
function keyOf(url){
 const programme=url.pathname==='/api/indicateurs'&&url.searchParams.get('vue')==='programmation';
 if(!programme&&!PATHS.has(url.pathname))return null;
 const code=(url.searchParams.get('code_insee')||'').trim().toUpperCase();
 if(!scope.supported(code))return null;
 // Préserver tous les paramètres de millésime et de géographie.
 // Ne PAS partager les endpoints localisés (coordonnées, BAN, adresses).
 if(['adresse','ban_id','lon','lat','longitude','latitude','parcelle','id'].some(x=>url.searchParams.has(x)))return null;
 const params=[...url.searchParams.entries()].sort(([a,av],[b,bv])=>a.localeCompare(b)||av.localeCompare(bv));
 return url.pathname+'?'+new URLSearchParams(params);
}
function get(key){
 const hit=CACHE.get(key);
 if(!hit)return null;
 if(hit.expires<=Date.now()){CACHE.delete(key);size-=hit.bytes;return null}
 CACHE.delete(key);CACHE.set(key,hit);
 return hit;
}
function put(key,status,body,type){
 if(!key||status!==200||!type.startsWith('application/json'))return false;
 const raw=typeof body==='string'?body:JSON.stringify(body);
 const bytes=Buffer.byteLength(raw,'utf8');
 if(bytes>MAX_BYTES)return false;
 let data;
 try{data=typeof body==='string'?JSON.parse(body):body}catch(_){return false}
 if(!data||typeof data!=='object'||['indisponible','invalide','erreur'].includes(data.statut)||data.erreur)return false;
 // Une erreur d’accès à Melodi n’est pas une publication partielle de la
 // source. Il faut pouvoir relancer immédiatement les requêtes manquantes.
 if(INSEE.test(key)&&(data.errors?.length||data.partiel===true||
   (!hasFigures(data)&&data.couverture!=='partielle')))return false;
 if(key.startsWith('/api/profil-administratif')&&(!data.commune?.code||!data.epci?.code))return false;
 // Les résultats explicitement partiels restent signalés comme partiels,
 // mais sont conservés seulement dix minutes pour faciliter leur relance.
 const partial=data.exhaustif===false||data.couverture==='partielle'||data.partiel===true;
 if(CACHE.has(key)){size-=CACHE.get(key).bytes;CACHE.delete(key)}
 CACHE.set(key,{raw,type,bytes,expires:Date.now()+(partial?PARTIAL_TTL_MS:TTL_MS),partial});
 size+=bytes;
 while(CACHE.size>LIMIT||size>MAX_TOTAL_BYTES){
  const first=CACHE.keys().next().value;
  size-=CACHE.get(first).bytes;CACHE.delete(first);
 }
 return true;
}
// Version compressée d'une réponse gardée : calculée une fois, comptée dans la mémoire.
function compressed(hit){
 if(!hit.zip){
  hit.zip=zlib.gzipSync(hit.raw,{level:4});
  if([...CACHE.values()].includes(hit)){hit.bytes+=hit.zip.length;size+=hit.zip.length}
 }
 return hit.zip;
}
function stats(){return {entries:CACHE.size,bytes:size,maxBytes:MAX_TOTAL_BYTES}}
module.exports={keyOf,get,put,compressed,stats,LIMIT,TTL_MS};
