'use strict';
/* Sélection d'une parcelle cadastrale au clic, puis zonage GPU au même point.
 * Sources : API Carto IGN / Cadastre PCI et API Carto IGN / Géoportail de l'urbanisme.
 * Aucune donnée ni règle d'urbanisme n'est déduite si une source ne répond pas.
 */
const CACHE=new Map(),TTL=6*3600*1000;
const sourceCadastre={nom:'IGN — API Carto, module Cadastre / PCI Express',
 url:'https://apicarto.ign.fr/api/doc/cadastre'};
const sourceGPU={nom:'IGN — API Carto, module GPU (zonage des documents publiés)',
 url:'https://apicarto.ign.fr/api/doc/gpu'};
const valid=(code,lon,lat)=>/^(44|85)[0-9]{3}$/.test(code)&&
 Number.isFinite(lon)&&Number.isFinite(lat)&&lon>=-3.5&&lon<=-.5&&lat>=45.7&&lat<=48.3;
const round=n=>Math.round(Number(n)*1e6)/1e6;
function areaRing(ring){
 if(!Array.isArray(ring)||ring.length<4)return 0;
 const R=6378137,toRad=Math.PI/180;
 let sum=0;
 for(let i=0;i<ring.length-1;i++){
  const a=ring[i],b=ring[i+1];
  if(!Array.isArray(a)||!Array.isArray(b))return 0;
  sum+=(b[0]-a[0])*toRad*(2+Math.sin(a[1]*toRad)+Math.sin(b[1]*toRad));
 }
 return Math.abs(sum*R*R/2);
}
function surface(geometry){
 if(!geometry||!['Polygon','MultiPolygon'].includes(geometry.type))return null;
 const poly=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
 if(!Array.isArray(poly))return null;
 let total=0;
 for(const rings of poly){
  if(!Array.isArray(rings)||!rings.length)continue;
  total+=areaRing(rings[0]);
  for(const hole of rings.slice(1))total-=areaRing(hole);
 }
 return total>1&&total<100000000?Math.round(total):null;
}
function extractParcel(json,code){
 const features=Array.isArray(json?.features)?json.features:[];
 const parcel=features.find(f=>f?.type==='Feature'&&
  ['Polygon','MultiPolygon'].includes(f.geometry?.type)&&
  (!f.properties?.code_insee||f.properties.code_insee===code));
 if(!parcel)return null;
 const p=parcel.properties||{};
 const section=String(p.section||p.code_section||'').slice(0,12);
 const numero=String(p.numero||p.num_parcelle||'').slice(0,12);
 const refs=[p.idu,p.id_parcelle,p.parcelle_id,p.id].filter(Boolean).map(v=>String(v).trim().toUpperCase());
 const id=refs.find(v=>/^[A-Z0-9]{14}$/.test(v)&&v.startsWith(code))||String(p.id||refs[0]||'').slice(0,50);
 return {id,section,numero,geometry:parcel.geometry,surface_graphique_m2:surface(parcel.geometry),
  contenance_officielle_m2:Number.isFinite(Number(p.contenance))&&Number(p.contenance)>0?
   Number(p.contenance):null,
  source:sourceCadastre};
}
function extractZones(json){
 if(!Array.isArray(json?.features))return [];
 const uniq=new Map();
 for(const f of json.features){
  const p=f?.properties;if(!p)continue;
  const label=String(p.libelle||p.LIBELLE||p.libelle_zone||p.zone||p.libelleZone||'').trim().slice(0,100);
  if(!label)continue;
  uniq.set(label,{libelle:label,type: String(p.typezone||p.TYPEZONE||p.type_zone||'').slice(0,60),
   document:String(p.idurba||p.id_document||'').slice(0,100)});
 }
 return [...uniq.values()].slice(0,12);
}
async function request(path,geom){
 const query=new URL('https://apicarto.ign.fr/api/'+path);
 query.searchParams.set('geom',JSON.stringify(geom));
 const res=await fetch(query,{signal:AbortSignal.timeout(14000),headers:{Accept:'application/json'}});
 if(!res.ok)throw Error('API Carto '+path+' HTTP '+res.status);
 const data=await res.json();
 if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Géométrie non conforme');
 return data;
}
async function queryPoint(code,lon,lat){
 if(!valid(code,lon,lat))throw Object.assign(Error('Coordonnées ou code INSEE hors du 44/85'),{status:422});
 const pt={type:'Point',coordinates:[round(lon),round(lat)]};
 const raw=await request('cadastre/parcelle',pt);
 const parcel=extractParcel(raw,code);
 if(!parcel)return {statut:'introuvable',parcelle:null,zonages:[],
  avertissement:'Aucune parcelle cadastrale intersectant ce point : rapprocher la carte ou cliquer dans une parcelle.',
  source:sourceCadastre};
 let zonages=[],gpuErreur=null;
 try{
  const result=await request('gpu/zone-urba',pt);
  zonages=extractZones(result);
 }catch(e){gpuErreur=String(e.message||'GPU inaccessible').slice(0,150)}
 return {statut:'disponible',code_insee:code,parcelle:parcel,zonages,
  gpu:{source:sourceGPU,statut:gpuErreur?'indisponible':'disponible',erreur:gpuErreur},
  avertissement:'Surface graphique approximative, non équivalente à un bornage. Zonages GPU au point cliqué ; vérifier le règlement, les servitudes et la date du PLU avant toute faisabilité.'};
}
async function get(code,lon,lat){
 lon=round(lon);lat=round(lat);
 const key=code+':'+lon+':'+lat;
 const hit=CACHE.get(key);
 if(hit?.expires>Date.now())return hit.promise;
 const promise=queryPoint(code,lon,lat);
 CACHE.set(key,{promise,expires:Date.now()+90000});
 try{const result=await promise;
  if(result.gpu?.statut==='indisponible'||result.statut!=='disponible')CACHE.delete(key);
  else CACHE.set(key,{promise:Promise.resolve(result),expires:Date.now()+TTL});
  while(CACHE.size>80)CACHE.delete(CACHE.keys().next().value);
  return result;
 }catch(error){CACHE.delete(key);throw error}
}
module.exports={get,valid,extractParcel,extractZones,surface,sourceCadastre,sourceGPU};
