'use strict';
/* Contours officiels des communes du 44/85, cache borné.
 * Source API Découpage administratif geo.api.gouv.fr.
 * Aucune donnée fictive, aucun accès aux départements hors périmètre.
 */
const scope=require('./scope-44-85');
const API='https://geo.api.gouv.fr/communes/';
const CACHE=new Map(),PENDING=new Map();
const TTL=7*24*3600*1000,MAX=110;
function validGeometry(geometry){
 return geometry&&['Polygon','MultiPolygon'].includes(geometry.type)
 &&Array.isArray(geometry.coordinates)&&geometry.coordinates.length>0;
}
function normalize(payload,code){
 const f=payload?.type==='Feature'?payload:
   payload?.type==='FeatureCollection'?payload.features?.find(x=>x.properties?.code===code):null;
 if(!f||!validGeometry(f.geometry))throw Error('Contour communal officiel indisponible');
 const c=String(f.properties?.code||'');
 if(c&&c!==code)throw Error('Le contour retourné ne correspond pas à la commune demandée');
 return {type:'Feature',properties:{code,nom:String(f.properties?.nom||'')},
  geometry:f.geometry};
}
async function get(code){
 code=String(code||'').trim();
 if(!scope.supported(code))throw Object.assign(Error('Commune hors départements 44 et 85'),{status:422});
 const hit=CACHE.get(code);
 if(hit&&hit.expires>Date.now())return hit.data;
 if(PENDING.has(code))return PENDING.get(code);
 const task=(async()=>{
  const url=new URL(API+encodeURIComponent(code));
  url.searchParams.set('format','geojson');
  url.searchParams.set('geometry','contour');
  url.searchParams.set('fields','nom,code,contour');
  const response=await fetch(url,{headers:{Accept:'application/geo+json, application/json'},
   signal:AbortSignal.timeout(14000)});
  if(!response.ok)throw Object.assign(Error('API Géo : HTTP '+response.status),{status:502});
  const data=normalize(await response.json(),code);
  CACHE.set(code,{data,expires:Date.now()+TTL});
  while(CACHE.size>MAX)CACHE.delete(CACHE.keys().next().value);
  return data;
 })();
 PENDING.set(code,task);
 try{return await task}finally{PENDING.delete(code)}
}
module.exports={get,normalize,validGeometry};
