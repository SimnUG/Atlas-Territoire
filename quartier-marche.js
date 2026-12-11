'use strict';
const dvf=require('./prix-dvf');
const sources={iris:'https://www.data.gouv.fr/datasets/contours-iris-r-2',ventes:'https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres',enaf:'https://www.data.gouv.fr/datasets/consommation-despaces-naturels-agricoles-et-forestiers-du-1er-janvier-2011-au-1er-janvier-2025'};
function dansAnneau([x,y],ring){
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
 }
 return inside;
}
function contient(geometry,pt){
 if(!geometry)return false;
 const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.type==='MultiPolygon'?geometry.coordinates:[];
 return polygons.some(rings=>rings.length&&dansAnneau(pt,rings[0])&&!rings.slice(1).some(ring=>dansAnneau(pt,ring)));
}
async function irisAuPoint(code,lon,lat){
 const wfs=new URL('https://data.geopf.fr/wfs/ows');
 wfs.search=new URLSearchParams({service:'WFS',version:'2.0.0',request:'GetFeature',typeNames:'STATISTICALUNITS.IRIS:contours_iris',outputFormat:'application/json',srsName:'urn:ogc:def:crs:OGC:1.3:CRS84',bbox:[lon-.0001,lat-.0001,lon+.0001,lat+.0001,'urn:ogc:def:crs:OGC:1.3:CRS84'].join(','),count:'20'});
 const res=await fetch(wfs,{signal:AbortSignal.timeout(14000)});if(!res.ok)throw Error('IGN indisponible');
 const {features}=await res.json();
 const hits=(features||[]).filter(f=>contient(f.geometry,[lon,lat])).map(f=>{
  const p=f.properties||{},id=String(p.code_iris??p.CODE_IRIS??'');
  return {code:id,nom:p.nom_iris||p.NOM_IRIS||id,geometry:f.geometry};
 }).filter(x=>/^\d{9}$/.test(x.code)&&x.code.startsWith(code));
 return hits.length===1?hits[0]:null;
}
function stats(ventes){
 const out={};
 for(const type of ['maisons','appartements']){
  const rows=ventes.filter(x=>x.type===type),prices=rows.filter(x=>Number.isFinite(x.prix_m2));
  out[type]={count:rows.length,prixCount:prices.length,median:prices.length>=5?dvf.summarize(prices).prix_median:null};
 }
 return out;
}
async function quartier(code,lon,lat){
 const year=2025;
 const [iris,sales]=await Promise.allSettled([irisAuPoint(code,lon,lat),dvf.yearFile(year,code)]);
 const shape=iris.status==='fulfilled'?iris.value:null,ventes=sales.status==='fulfilled'&&sales.value.disponible?sales.value.ventes:null;
 const locs=ventes?.filter(v=>Number.isFinite(v.longitude)&&Number.isFinite(v.latitude));
 return {code_insee:code,annee:year,iris:shape?{code:shape.code,nom:shape.nom}:null,etat_iris:iris.status==='rejected'?'erreur':shape?'disponible':'sans correspondance unique',
  commune:ventes?stats(ventes):null,quartier:shape&&ventes?stats(locs.filter(v=>contient(shape.geometry,[v.longitude,v.latitude]))):null,sansPoint:ventes?ventes.length-locs.length:null,sources};
}
let enafIndex;
function enaf(code){
 if(!enafIndex){
  const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
  enafIndex=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'data/enaf-2011-2025.json.gz'))));
 }
 return {code_insee:code,source:sources.enaf,valeurs:enafIndex[code]||null};
}
module.exports={quartier,irisAuPoint,contient,enaf,stats};
