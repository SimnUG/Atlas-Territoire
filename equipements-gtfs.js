'use strict';
/* Points d’arrêt du PAN transport.data.gouv.fr, API GTFS expérimentale.
 * Les tracés de lignes ne sont dessinés que si une géométrie GTFS est fournie.
 * Ne jamais créer de pseudo-lignes à partir de positions d’arrêts.
 */
const CACHE=new Map(),TTL=60*60*1000;
const SOURCE={nom:'Point d’Accès National — arrêts GTFS consolidés (bêta)',
 url:'https://transport.data.gouv.fr/explore/gtfs-stops'};
const round=v=>Math.round(Number(v)*1e4)/1e4;
function normalize(raw,lon,lat){
 const array=Array.isArray(raw)?raw:raw?.data||raw?.results||raw?.stops||
  raw?.features||raw?.items||[];
 if(!Array.isArray(array))return {statut:'indisponible',stops:[],source:SOURCE,
  raison:'Format du service expérimental GTFS non reconnu.'};
 const stops=[];
 for(const item of array.slice(0,1000)){
  const p=item.properties||item,coords=item.geometry?.coordinates;
  const x=Number(p.lon??p.longitude??coords?.[0]),y=Number(p.lat??p.latitude??coords?.[1]);
  if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x-lon)>.30||Math.abs(y-lat)>.22)continue;
  const name=String(p.name||p.stop_name||p.nom||'Arrêt').slice(0,150);
  const routes=Array.isArray(p.routes)?p.routes:Array.isArray(p.lines)?p.lines:[];
  let modes=routes.map(r=>String(r.route_type??r.mode??r.type??'')).join('|')+'|'+
   String(p.route_type??p.mode??p.type??'');
  modes=modes.toLowerCase();
  const train=/train|rail|ter|sncf|tram|^2$/.test(modes),bus=/bus|autocar|coach|^3$/.test(modes);
  stops.push({name,lon:x,lat:y,train,bus,
   routes:routes.slice(0,10).map(r=>String(r.short_name||r.name||r.route_short_name||'').slice(0,40)).filter(Boolean)});
 }
 return {statut:'disponible',stops,source:SOURCE,avertissement:'Les arrêts consolidés peuvent comporter des doublons ou données périmées, selon le PAN.'};
}
async function load(lon,lat){
 // API nationale expérimentale : son chemin et sa structure peuvent évoluer.
 const bbox=[lon-.14,lat-.11,lon+.14,lat+.11].map(x=>x.toFixed(5)).join(',');
 const base=new URL('https://transport.data.gouv.fr/api/gtfs-stops');
 base.searchParams.set('bbox',bbox);
 base.searchParams.set('limit','1000');
 const r=await fetch(base,{signal:AbortSignal.timeout(10500),headers:{Accept:'application/json'}});
 if(!r.ok)throw Error('PAN GTFS HTTP '+r.status);
 const payload=await r.json();
 return normalize(payload,lon,lat);
}
async function get(lon,lat){
 lon=round(lon);lat=round(lat);
 if(!Number.isFinite(lon)||!Number.isFinite(lat)||lon< -3.5||lon>-.7||lat<45.7||lat>48.4)
  throw Object.assign(Error('Coordonnées hors 44/85'),{status:400});
 const key=lon+','+lat,old=CACHE.get(key);
 if(old?.until>Date.now())return old.promise;
 const promise=load(lon,lat);CACHE.set(key,{promise,until:Date.now()+65000});
 try{const data=await promise;CACHE.set(key,{promise:Promise.resolve(data),until:Date.now()+TTL});return data}
 catch(e){CACHE.delete(key);throw e}
}
module.exports={get,normalize,SOURCE};
