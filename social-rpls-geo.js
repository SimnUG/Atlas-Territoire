'use strict';
// Georeferenced positions from public SDES RPLS records, grouped by coordinate.
// This endpoint never exports dwelling IDs, tenants, landlords or individual occupancy.
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const scope=require('./scope-44-85');
const FICHIER=path.join(__dirname,'data','parc-social-points-44-85.json.gz');
const CSV='https://data.statistiques.developpement-durable.gouv.fr/dido/api/v1/datafiles/f3c2f2cb-8fb1-40fd-8733-964247744c9a/csv';
const MILLESIME='2025-01';
const CACHE=new Map();
const n=x=>{if(x===null||x===undefined||x==='')return null;const v=Number(x);return Number.isFinite(v)?v:null};
const round=(v,p=6)=>+v.toFixed(p);
const RAD=Math.PI/180;
function lambert93(x,y){
 // Lambert conformal conic 2SP EPSG:2154 (GRS80) => WGS84.
 const a=6378137,e=0.08181919104281579,phi1=44*RAD,phi2=49*RAD,phi0=46.5*RAD,lon0=3*RAD;
 const m=p=>Math.cos(p)/Math.sqrt(1-e*e*Math.sin(p)**2);
 const t=p=>Math.tan(Math.PI/4-p/2)/Math.pow((1-e*Math.sin(p))/(1+e*Math.sin(p)),e/2);
 const n=Math.log(m(phi1)/m(phi2))/Math.log(t(phi1)/t(phi2));
 const F=m(phi1)/(n*t(phi1)**n),rho0=a*F*t(phi0)**n;
 const east=x-700000,north=rho0-(y-6600000);
 const rho=Math.hypot(east,north), theta=Math.atan2(east,north);
 const tt=Math.pow(rho/(a*F),1/n);
 let phi=Math.PI/2-2*Math.atan(tt);
 for(let j=0;j<12;j++)phi=Math.PI/2-2*Math.atan(tt*Math.pow((1-e*Math.sin(phi))/(1+e*Math.sin(phi)),e/2));
 return {lat:round(phi/RAD),lng:round((lon0+theta/n)/RAD)};
}
/* Une seule demande, au format CSV : tout un département pour la préparation, une commune
 * en secours. Seules les colonnes de position sont demandées. */
async function lignes(colonne,valeur,delai=60000){
 const u=new URL(CSV);
 for(const [k,v] of Object.entries({millesime:MILLESIME,[colonne]:'eq:'+valeur,columns:'DEPCOM,X,Y,EPSG,CONSTRUCT,DISTANCE_PRECISION',
  withColumnName:'true',withColumnDescription:'false',withColumnUnit:'false'}))u.searchParams.set(k,v);
 const r=await fetch(u,{headers:{Accept:'text/csv'},signal:AbortSignal.timeout(delai)});
 if(!r.ok)throw Error('SDES HTTP '+r.status);
 const brut=(await r.text()).replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean),net=l=>l.split(';').map(c=>c.trim().replace(/^"|"$/g,''));
 const entete=net(brut.shift()||'');
 for(const c of ['DEPCOM','X','Y','EPSG'])if(!entete.includes(c))throw Error('RPLS : colonne '+c+' absente');
 const rows=brut.map(l=>{const c=net(l);return Object.fromEntries(entete.map((h,i)=>[h,c[i]??'']))});
 if(colonne==='DEPCOM'&&rows.some(x=>x.DEPCOM!==valeur))throw Error('RPLS : réponse non filtrée sur la commune');
 return rows;
}
const TEXTES={source:'SDES — RPLS détaillé au logement 2025 (DiDo)',millesime:MILLESIME,
 avertissement:'Coordonnées publiques indicatives, issues du RPLS. Certaines positions peuvent désigner une voie plutôt qu’un bâtiment précis.'};
function aggregate(rows){
 const grouped=new Map();
 let missing=0;
 for(const r of rows){
  if(String(r.EPSG||'')!=='2154'){missing++;continue}
  const x=n(r.X),y=n(r.Y);
  if(x===null||y===null){missing++;continue}
  const key=round(x,2)+','+round(y,2);
  let g=grouped.get(key);
  if(!g){g={x,y,nombre:0,years:[],precision:[]};grouped.set(key,g)}
  g.nombre++;
  const year=n(r.CONSTRUCT);if(year!==null&&year>=1850&&year<=2025)g.years.push(year);
  const precision=n(r.DISTANCE_PRECISION);if(precision!==null&&precision>=0)g.precision.push(precision);
 }
 const points=[];
 for(const g of grouped.values()){
  const coord=lambert93(g.x,g.y);
  if(!Number.isFinite(coord.lat)||!Number.isFinite(coord.lng))continue;
  points.push({...coord,nombre:g.nombre,
    annee:g.years.length?Math.round(g.years.reduce((s,x)=>s+x,0)/g.years.length):null,
    precision_m:g.precision.length?Math.round(Math.max(...g.precision)):null});
 }
 points.sort((a,b)=>a.lat-b.lat||a.lng-b.lng);
 return {statut:'disponible',nombre_points:points.length, nombre_logements:rows.length,
  non_geolocalises:missing,points,...TEXTES};
}
let prepare;
function preparees(){
 if(prepare===undefined){
  try{prepare=JSON.parse(zlib.gunzipSync(fs.readFileSync(FICHIER)))}catch(_){prepare=null}
  if(prepare?.version!==1)prepare=null;
 }
 return prepare;
}
const absent=()=>({statut:'absent',nombre_logements:0,nombre_points:0,non_geolocalises:0,points:[],...TEXTES});
async function raw(code){
 const fichier=scope.supported(code)?preparees():null;
 if(fichier){
  const c=fichier.communes[code];
  if(!c)return absent();
  return {statut:'disponible',nombre_points:c[2].length,nombre_logements:c[0],non_geolocalises:c[1],
   points:c[2].map(([lat,lng,nombre,annee,precision_m])=>({lat,lng,nombre,annee,precision_m})),...TEXTES,prepare_le:fichier.prepare_le};
 }
 // Secours : le fichier préparé manque, la commune est demandée en direct.
 const rows=await lignes('DEPCOM',code);
 return rows.length?aggregate(rows):absent();
}
async function get(code){
 if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(code||''))throw Error('Code INSEE invalide');
 const known=CACHE.get(code);
 if(known&&known.expires>Date.now())return known.promise;
 const promise=raw(code);
 CACHE.set(code,{promise,expires:Date.now()+6*3600_000});
 if(CACHE.size>45)CACHE.delete(CACHE.keys().next().value);
 try{return await promise}catch(e){CACHE.delete(code);throw e}
}
module.exports={get,lambert93,aggregate,lignes,FICHIER,MILLESIME};
