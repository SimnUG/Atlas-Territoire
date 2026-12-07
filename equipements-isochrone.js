'use strict';
/* Isochrones IGN Géoplateforme, pas de cercles géométriques inventés.
   Service BD TOPO: https://data.geopf.fr/navigation/isochrone */
const CACHE=new Map(),TTL=6*3600000;
const validPoint=(lon,lat)=>Number.isFinite(lon)&&Number.isFinite(lat)&&lon>=-3.5&&lon<=-0.7&&lat>=45.7&&lat<=48.4;
function extractGeometry(value){
 if(value?.type==='FeatureCollection')return extractGeometry(value.features?.[0]);
 if(value?.type==='Feature')return extractGeometry(value.geometry);
 if(value?.geometry)return extractGeometry(value.geometry);
 if(value?.type==='Polygon'||value?.type==='MultiPolygon'){
  if(JSON.stringify(value.coordinates||[]).length>600000)throw Error('Isochrone trop volumineux');
  return {type:value.type,coordinates:value.coordinates};
 }
 return null;
}
async function compute(lon,lat,minutes,mode){
 const query=new URL('https://data.geopf.fr/navigation/isochrone');
 query.searchParams.set('resource','bdtopo-valhalla');
 query.searchParams.set('point',lon+','+lat);
 query.searchParams.set('direction','departure');
 query.searchParams.set('costType','time');
 query.searchParams.set('costValue',String(minutes*60));
 query.searchParams.set('profile',mode==='car'?'car':'pedestrian');
 query.searchParams.set('timeUnit','second');
 query.searchParams.set('geometryFormat','geojson');
 query.searchParams.set('crs','EPSG:4326');
 const response=await fetch(query,{signal:AbortSignal.timeout(18000),headers:{Accept:'application/json'}});
 if(!response.ok)throw Error('Géoplateforme IGN HTTP '+response.status);
 const payload=await response.json();
 const geometry=extractGeometry(payload);
 if(!geometry)throw Error('L’IGN n’a pas retourné de polygone GeoJSON');
 return {statut:'disponible',geometry,minutes,mode,point:[lon,lat],
  source:{nom:'IGN Géoplateforme — BD TOPO, isochrone par le réseau de voies',
   url:'https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/calcul-isochrone-isodistance/'}};
}
async function get({lon,lat,minutes,mode}){
 lon=Number(lon);lat=Number(lat);minutes=Number(minutes);
 if(!validPoint(lon,lat)||![5,10,15,30].includes(minutes)||!['pedestrian','car'].includes(mode))
  throw Object.assign(Error('Coordonnées, mode ou durée invalides'),{status:400});
 const key=[lon.toFixed(5),lat.toFixed(5),minutes,mode].join(':');
 const value=CACHE.get(key);if(value?.expires>Date.now())return value.promise;
 const promise=compute(lon,lat,minutes,mode);CACHE.set(key,{promise,expires:Date.now()+90000});
 try{const data=await promise;CACHE.set(key,{promise:Promise.resolve(data),expires:Date.now()+TTL});return data}
 catch(error){CACHE.delete(key);throw error}
}
module.exports={get,extractGeometry,validPoint};
