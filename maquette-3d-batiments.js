'use strict';
/* Bâtiments voisins de la maquette 3D.
 * Source : BD TOPO de l'IGN, service public de la Géoplateforme. Seule l'emprise du terrain est envoyée.
 * Une hauteur absente reste absente : elle n'est jamais estimée. */
const endpoint='https://data.geopf.fr/wfs/ows',MAX=1000,COTE_MAX=3000; // bâtiments, puis mètres
const erreur=(message,status=422)=>Object.assign(Error(message),{status});
/* « ouest,sud,est,nord » en degrés, dans l'ouest de la France et d'une taille raisonnable. */
function lire(texte){
 const b=String(texte||'').split(',').map(x=>x.trim()===''?NaN:Number(x)),[w,s,e,n]=b;
 if(b.length!==4||!b.every(Number.isFinite)||w>=e||s>=n||w<-3.5||e>-.5||s<45.7||n>48.3)throw erreur('Emprise du terrain invalide.');
 if((n-s)*111195>COTE_MAX||(e-w)*111195*Math.cos(s*Math.PI/180)>COTE_MAX)throw erreur('Terrain trop étendu pour charger les bâtiments voisins.');
 return b;
}
/* La BD TOPO donne l'altitude de chaque point du contour, celle de la gouttière. Le plan est gardé d'un côté, l'altitude de l'autre. */
const aPlat=g=>({type:'MultiPolygon',coordinates:(g.type==='Polygon'?[g.coordinates]:g.coordinates).map(p=>p.map(a=>a.map(([x,y])=>[x,y])))});
const gouttiere=g=>{const z=(g.type==='Polygon'?[g.coordinates]:g.coordinates).flat(2).map(p=>p[2]).filter(v=>Number.isFinite(v)&&v>-500);return z.length?Math.min(...z):null}; // -1000 : altitude inconnue
function extraire(json){
 if(!Array.isArray(json?.features))throw Error('Réponse IGN inattendue');
 return json.features
  .filter(f=>['Polygon','MultiPolygon'].includes(f?.geometry?.type)&&!/projet/i.test(f.properties?.etat_de_l_objet||''))
  .map(f=>{const h=Number(f.properties?.hauteur);return{hauteur:h>0?h:null,toit:gouttiere(f.geometry),geometry:aPlat(f.geometry)}});
}
async function batiments(emprise,{fetcher=fetch}={}){
 const crs='urn:ogc:def:crs:OGC:1.3:CRS84',url=new URL(endpoint);
 url.search=new URLSearchParams({SERVICE:'WFS',VERSION:'2.0.0',REQUEST:'GetFeature',TYPENAMES:'BDTOPO_V3:batiment',COUNT:String(MAX),SRSNAME:crs,OUTPUTFORMAT:'application/json',BBOX:[...emprise,crs].join(',')});
 const r=await fetcher(url,{signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('IGN HTTP '+r.status);
 const json=await r.json();
 return{batiments:extraire(json),limites:json.features.length>=MAX,source:'https://geoservices.ign.fr/bdtopo'};
}
module.exports={lire,extraire,batiments,MAX};
