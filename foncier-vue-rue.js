'use strict';
// Projeter la cible sur les chaussées IGN pour orienter Street View vers le bâti.
const endpoint='https://data.geopf.fr/wfs/ows';
const cache=new Map();
const metres=111195;
const text=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
function inScope(lat,lon){
 return Number.isFinite(lat)&&Number.isFinite(lon)&&lat>45&&lat<49&&lon>-4&&lon<1;
}
function closestOnLine(target,points){
 const scaleX=metres*Math.cos(target.lat*Math.PI/180);
 let best=null;
 for(let i=1;i<points.length;i++){
  const [a,b]=points.slice(i-1,i+1);
  if(!a||!b||![a[0],a[1],b[0],b[1]].every(Number.isFinite))continue;
  const ax=(a[0]-target.lon)*scaleX,ay=(a[1]-target.lat)*metres;
  const dx=(b[0]-a[0])*scaleX,dy=(b[1]-a[1])*metres;
  const length=dx*dx+dy*dy;
  if(!length)continue;
  const k=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/length));
  const x=ax+k*dx,y=ay+k*dy,distance=Math.hypot(x,y);
  if(!best||distance<best.distance)best={lng:target.lon+x/scaleX,lat:target.lat+y/metres,distance};
 }
 return best;
}
function candidates(features,lat,lon){
 const result=[];
 for(const feature of features){
  const p=feature.properties||{},g=feature.geometry;
  if(!g||!['LineString','MultiLineString'].includes(g.type))continue;
  if(/escalier|sentier|cyclable|autoroute|bretelle/.test(text(p.nature)))continue;
  if(/^(true|oui|1)$/.test(text(p.fictif))||/^(true|oui|1)$/.test(text(p.prive)))continue;
  if(/interdit|en projet|en construction/.test(text(p.acces_vehicule_leger)+' '+text(p.etat_de_l_objet)))continue;
  if(Number(p.position_par_rapport_au_sol)>0||Number(p.position_par_rapport_au_sol)<0)continue;
  const names=[p.nom_collaboratif_gauche,p.nom_collaboratif_droite,p.cpx_toponyme_route_nommee,p.nom_voie_ban_gauche,p.nom_voie_ban_droite,p.alias_gauche,p.alias_droit].flat().filter(x=>typeof x==='string'&&x.trim());
  const name=[...new Set(names)].slice(0,5);
  for(const line of g.type==='LineString'?[g.coordinates]:g.coordinates){
   const point=closestOnLine({lat,lon},line);
   if(point&&point.distance<=95)result.push({...point,names:name});
  }
 }
 return result.sort((a,b)=>a.distance-b.distance).slice(0,24);
}
async function load(lat,lon){
 const dy=100/metres,dx=dy/Math.cos(lat*Math.PI/180),crs='urn:ogc:def:crs:OGC:1.3:CRS84';
 const url=new URL(endpoint);
 url.search=new URLSearchParams({SERVICE:'WFS',VERSION:'2.0.0',REQUEST:'GetFeature',TYPENAMES:'BDTOPO_V3:troncon_de_route',COUNT:'160',SRSNAME:crs,OUTPUTFORMAT:'application/json',BBOX:[lon-dx,lat-dy,lon+dx,lat+dy,crs].join(',')});
 const response=await fetch(url,{signal:AbortSignal.timeout(6800)});
 if(!response.ok)throw Error('IGN indisponible');
 const data=await response.json();
 if(!Array.isArray(data.features))throw Error('Géométrie indisponible');
 return {voies:candidates(data.features,lat,lon)};
}
async function addresses(lat,lon){
 const url=new URL('https://data.geopf.fr/geocodage/reverse');
 url.search=new URLSearchParams({lat,lon,index:'address',type:'housenumber',limit:12});
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(2100)});
  if(!response.ok)return [];
  const data=await response.json();
  return (data.features||[]).filter(f=>f.properties?.type==='housenumber'&&f.geometry?.type==='Point').map(f=>({
   id:f.properties.id,label:f.properties.label,street:f.properties.street,position:f.geometry.coordinates
  }));
 }catch{return []}
}
async function roads(lat,lon,withAddresses=false){
 if(!inScope(lat,lon))throw Object.assign(Error('Coordonnées hors du périmètre du Radar.'),{status:422});
 const key=[lat.toFixed(5),lon.toFixed(5),withAddresses].join(','),existing=cache.get(key);
 if(existing?.expires>Date.now())return existing.promise;
 const promise=Promise.all([load(lat,lon).catch(()=>({voies:[],indisponible:true})),withAddresses?addresses(lat,lon):[]])
  .then(([streets,adresses])=>{if(streets.indisponible)cache.delete(key);return {...streets,adresses}});
 if(cache.size>=400)cache.delete(cache.keys().next().value);
 cache.set(key,{promise,expires:Date.now()+3600000});
 return promise;
}
module.exports={roads,candidates,closestOnLine};
