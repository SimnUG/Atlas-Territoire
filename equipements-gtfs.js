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
  // La réponse GTFS du PAN utilise [latitude, longitude] dans son champ
  // geometry.coordinates (contrairement à la convention GeoJSON habituelle).
  const a=Number(coords?.[0]),b=Number(coords?.[1]);
  const reversed=Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-lat)<.4&&Math.abs(b-lon)<.4;
  const x=Number(p.lon??p.longitude??p.stop_lon??(reversed?b:a));
  const y=Number(p.lat??p.latitude??p.stop_lat??(reversed?a:b));
  if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x-lon)>.30||Math.abs(y-lat)>.22)continue;
  const name=String(p.name||p.stop_name||p.nom||'Arrêt').slice(0,150);
  const routes=Array.isArray(p.routes)?p.routes:Array.isArray(p.lines)?p.lines:[];
  let modes=routes.map(r=>String(r.route_type??r.mode??r.type??'')).join('|')+'|'+
   String(p.route_type??p.mode??p.type??'');
  modes=modes.toLowerCase();
  const title=String(p.dataset_title||p.d_title||'').toLowerCase();
  // La classe des arrêts n'est pas systématiquement donnée par ce flux.
  // Une mention spécifique peut justifier une catégorisation, sinon "inconnu".
  const train=/train|rail|ferroviaire|\bsncf\b|\bter\b|\btgv\b|tram/.test(modes+' '+title);
  const bus=/\bbus\b|autocar|coach|car scolaire/.test(modes+' '+title);
  stops.push({name,lon:x,lat:y,train,bus,
   routes:routes.slice(0,10).map(r=>String(r.short_name||r.name||r.route_short_name||'').slice(0,40)).filter(Boolean)});
 }
 return {statut:'disponible',stops,source:SOURCE,avertissement:'Les arrêts consolidés peuvent comporter des doublons ou données périmées, selon le PAN.'};
}
async function load(lon,lat){
 // API nationale expérimentale : son chemin et sa structure peuvent évoluer.
 const base=new URL('https://transport.data.gouv.fr/api/gtfs-stops');
 // Quatre paramètres documentés par le contrôleur GTFSStops du PAN.
 // Zone restreinte pour éviter l'erreur >20 000 arrêts.
 for(const [key,value] of Object.entries({
  south:lat-.055,north:lat+.055,west:lon-.075,east:lon+.075
 }))base.searchParams.set(key,value.toFixed(5));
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
