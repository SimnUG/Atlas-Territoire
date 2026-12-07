'use strict';
/* PARCELLE RADAR
 * Premier moteur de présélection : parcelles dans un secteur restreint,
 * classées par écart de surface à l'annonce. Ne localise pas automatiquement
 * une annonce ni son propriétaire, ne prétend pas disposer des signaux propriétaires.
 * Source : IGN API Carto, module Cadastre / PCI Express.
 */
const {surface,valid:validLocation}=require('./cadastre-parcelle-ign');
const CACHE=new Map(),TTL=20*60*1000;
const SOURCE={nom:'IGN — API Carto / Cadastre, PCI Express',
  url:'https://apicarto.ign.fr/api/doc/cadastre'};
const LIMIT=1000;
function parameters({code_insee,lon,lat,surface_m2,rayon}){
 const code=String(code_insee||'').trim();
 const lng=Number(lon),y=Number(lat),area=Number(surface_m2),radius=Number(rayon);
 if(!validLocation(code,lng,y))throw Object.assign(Error('Commune ou coordonnées hors 44/85'),{status:422});
 if(!Number.isInteger(area)||area<50||area>100000)throw Object.assign(Error('Surface de terrain de 50 à 100 000 m² requise'),{status:422});
 if(![150,250,350].includes(radius))throw Object.assign(Error('Rayon de recherche invalide'),{status:422});
 return {code,lon:lng,lat:y,area,radius};
}
function bbox(p){
 const dy=p.radius/111195;
 const dx=p.radius/(111195*Math.cos(p.lat*Math.PI/180));
 const [west,east,south,north]=[p.lon-dx,p.lon+dx,p.lat-dy,p.lat+dy];
 return {type:'Polygon',coordinates:[[ [west,south],[east,south],[east,north],
  [west,north],[west,south] ]]};
}
function pointDistance(a,b,lat){
 const dx=(a[0]-b[0])*111195*Math.cos(lat*Math.PI/180);
 const dy=(a[1]-b[1])*111195;
 return Math.hypot(dx,dy);
}
function firstPoint(geometry){
 const ring=geometry?.type==='Polygon'?geometry.coordinates?.[0]:
  geometry?.type==='MultiPolygon'?geometry.coordinates?.[0]?.[0]:null;
 if(!Array.isArray(ring)||!ring.length)return null;
 let sum=[0,0],n=0;
 for(const p of ring){if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1]))continue;
  sum[0]+=p[0];sum[1]+=p[1];n++}
 return n?[sum[0]/n,sum[1]/n]:null;
}
function candidateFromFeature(feature,p){
 if(!feature||!['Polygon','MultiPolygon'].includes(feature.geometry?.type))return null;
 const props=feature.properties||{};
 const id=String(props.idu||props.id||props.parcelle_id||'').slice(0,55);
 const rawCode=String(props.code_insee||props.codeInsee||'');
 if(rawCode&&rawCode!==p.code)return null;
 if(!rawCode&&id&&/^\d{5}/.test(id)&&id.slice(0,5)!==p.code)return null;
 const section=String(props.section||props.code_section||'').slice(0,15);
 const numero=String(props.numero||props.number||props.num_parcelle||'').slice(0,15);
 const official=Number(props.contenance);
 const areaOfficial=Number.isFinite(official)&&official>0?Math.round(official):null;
 const graphical=surface(feature.geometry);
 const measured=areaOfficial||graphical;
 if(!measured)return null;
 const centroid=firstPoint(feature.geometry);
 if(!centroid)return null;
 const distance=pointDistance(centroid,[p.lon,p.lat],p.lat);
 if(distance>p.radius+100)return null; // Les grandes parcelles chevauchant le cercle restent éligibles.
 const gap=Math.round(Math.abs(measured-p.area)/p.area*1000)/10;
 return {id:id||[p.code,section,numero].join('-'),
  section,numero,code_insee:p.code,
  contenance_officielle_m2:areaOfficial,surface_graphique_m2:graphical,
  surface_comparee_m2:measured,ecart_surface_pourcent:gap,
  distance_centre_m:Math.round(distance),geometry:feature.geometry};
}
function rank(raw,p){
 if(raw?.type!=='FeatureCollection'||!Array.isArray(raw.features))
  throw Error('Réponse cadastrale IGN non conforme');
 if(raw.features.length>=LIMIT)throw Object.assign(
  Error('Secteur trop dense : rapprocher la localisation ou réduire le rayon pour une recherche fiable.'),{status:422});
 const dedup=new Map();
 for(const f of raw.features){
  const c=candidateFromFeature(f,p);
  if(!c)continue;
  const prev=dedup.get(c.id);
  if(!prev||c.ecart_surface_pourcent<prev.ecart_surface_pourcent)dedup.set(c.id,c);
 }
 const all=[...dedup.values()].sort((a,b)=>a.ecart_surface_pourcent-b.ecart_surface_pourcent||
  a.distance_centre_m-b.distance_centre_m);
 const eligible=all.filter(c=>c.ecart_surface_pourcent<=80);
 const named=eligible.map(c=>{
  const delta=c.ecart_surface_pourcent;
  const quality=delta<=1?'Surface presque exacte':delta<=5?'Surface très proche':delta<=15?'Surface proche':'Écart de surface significatif';
  const score=Math.max(0,Math.round(100-Math.min(delta,80)*1.15-Math.min(c.distance_centre_m/p.radius,1)*7));
  return {...c,indice_surface_et_position:score,
   criteres_verifies:[quality+' ('+c.surface_comparee_m2+' m² contre '+p.area+' m² annoncés)',
    'Distance au point de recherche : '+c.distance_centre_m+' m'],
   criteres_non_verifies:['Bâtiment / surface habitable','DPE et GES','Année de construction',
    'Photographies de l’annonce','Appartenance réelle de la parcelle au bien']};
 });
 return {statut:'disponible',code_insee:p.code,centre:[p.lon,p.lat],rayon_m:p.radius,
  surface_annonce_m2:p.area,
  nombre_parcelles_analysees:dedup.size,
  nombre_parcelles_compatibles:eligible.length,
  candidats:named.slice(0,10),nombre_affiches:Math.min(named.length,10),source:SOURCE,
  methode:'Classement des dix premières parcelles par écart de surface cadastrale puis proximité du centre choisi. L’indice n’est pas une probabilité d’identification.',
  avertissement:'Présélection indicative : une parcelle compatible ne prouve pas qu’elle correspond à l’annonce. Adresse, photos, DPE, bâtiment et propriété ne sont pas encore recoupés. La surface graphique est approximative ; vérifier le cadastre et les documents officiels.'};
}
async function search(input){
 const p=parameters(input),key=[p.code,p.lon.toFixed(5),p.lat.toFixed(5),p.area,p.radius].join(':');
 const cached=CACHE.get(key);
 if(cached?.expires>Date.now())return cached.promise;
 const task=(async()=>{
  const url=new URL('https://apicarto.ign.fr/api/cadastre/parcelle');
  url.searchParams.set('geom',JSON.stringify(bbox(p)));
  const resp=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});
  if(!resp.ok)throw Object.assign(Error('Service cadastral IGN : HTTP '+resp.status),{status:503});
  const declared=Number(resp.headers.get('content-length')||0);
  if(declared>10000000)throw Object.assign(Error('Secteur trop large, réponse cadastrale volumineuse.'),{status:422});
  const raw=await resp.text();
  if(raw.length>10000000)throw Object.assign(Error('Réponse trop volumineuse : réduire le rayon.'),{status:422});
  let json;try{json=JSON.parse(raw)}catch{throw Error('Réponse du cadastre non lisible')}
  return rank(json,p);
 })();
 CACHE.set(key,{promise:task,expires:Date.now()+65000});
 try{const result=await task;
  CACHE.set(key,{promise:Promise.resolve(result),expires:Date.now()+TTL});
  while(CACHE.size>45)CACHE.delete(CACHE.keys().next().value);
  return result;
 }catch(error){CACHE.delete(key);throw error}
}
module.exports={parameters,bbox,candidateFromFeature,rank,search,SOURCE};
