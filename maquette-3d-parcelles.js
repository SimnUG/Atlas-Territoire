'use strict';
/* Parcelles visibles sur la carte de la maquette 3D (road book 2, étape 1).
 * Source : cadastre Etalab de chaque commune, déjà indexé pour le Radar foncier. */
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const cad=require('./foncier-index'),noms=require('./communes-noms');
const {dans}=require('./public/maquette-3d/geometrie');
const COTE_MAX=1200,MAX=1500; // mètres, puis nombre de parcelles
// Les contours officiels des communes s'écartent du cadastre, jusqu'à 45 m sur les communes mesurées.
const MARGE_COMMUNE=60,METRES=111195;
const erreur=(message,status=422)=>Object.assign(Error(message),{status});
const largeur=lat=>METRES*Math.cos(lat*Math.PI/180);
/* Plus grand côté d'une zone, en mètres. */
const taille=([w,s,e,n])=>Math.max((n-s)*METRES,(e-w)*largeur((s+n)/2));

/* « ouest,sud,est,nord » en degrés, d'une taille raisonnable. */
function lire(texte){
 const b=String(texte||'').split(',').map(x=>x.trim()===''?NaN:Number(x)),[w,s,e,n]=b;
 if(b.length!==4||!b.every(Number.isFinite)||w>=e||s>=n||w<-180||e>180||s<-90||n>90)throw erreur('Zone de carte invalide.');
 // Un demi-mètre de tolérance pour les arrondis de la carte.
 if(taille(b)>COTE_MAX+.5)throw erreur('Zoomer pour voir les parcelles.');
 return b;
}

/* ---------- communes d'une zone ---------- */
let contours=null;
function charger(){
 if(contours)return contours;
 const d=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'data','communes-contours-44-85.json.gz'))).toString('utf8'));
 return contours=Object.entries(d.communes).map(([code,polygones])=>{
  const ps=polygones.map(a=>{const p=[];let x=0,y=0;for(let i=0;i<a.length;i+=2)p.push([(x+=a[i])/1e5,(y+=a[i+1])/1e5]);return p});
  const xs=ps.flatMap(p=>p.map(q=>q[0])),ys=ps.flatMap(p=>p.map(q=>q[1])),borne=(l,f)=>l.reduce((a,b)=>f(a,b));
  return{code,ps,cadre:[borne(xs,Math.min),borne(ys,Math.min),borne(xs,Math.max),borne(ys,Math.max)]};
 });
}
/* Un segment traverse-t-il le rectangle ? (Liang-Barsky) */
function traverse([x0,y0],[x1,y1],[w,s,e,n]){
 let a=0,b=1;const dx=x1-x0,dy=y1-y0;
 for(const [p,q] of [[-dx,x0-w],[dx,e-x0],[-dy,y0-s],[dy,n-y0]]){
  if(p===0){if(q<0)return false;continue}
  const t=q/p;if(p<0)a=Math.max(a,t);else b=Math.min(b,t);
  if(a>b)return false;
 }
 return true;
}
/* Codes INSEE des communes du 44 et du 85 qui touchent la zone. */
function communesDe([w,s,e,n],marge=MARGE_COMMUNE){
 const y=marge/METRES,x=marge/largeur((s+n)/2),z=[w-x,s-y,e+x,n+y];
 return charger().filter(({ps,cadre:c})=>c[0]<=z[2]&&c[2]>=z[0]&&c[1]<=z[3]&&c[3]>=z[1]&&
  ps.some(p=>dans([z[0],z[1]],p)||p.some((a,i)=>traverse(a,p[(i+1)%p.length],z)))).map(c=>c.code).sort();
}

/* ---------- cadastre d'une commune ---------- */
/* Date de publication du cadastre, ou null si la source ne la donne pas. */
function jour(v){const t=Date.parse(v||'');return Number.isFinite(t)?new Date(t).toISOString().slice(0,10):null}
const DELAI=10*60000,echecs=new Map(); // ne pas retenter une mise à jour ratée à chaque déplacement de la carte
/* etat : « a_jour », « ancien » (gardé en secours), « a_charger » (lecture rapide), « indisponible ». */
async function ouvrir(code,{rapide=false,preparer=cad.prepare,local=cad.local}={}){
 const commune=(etat,meta)=>({code,nom:noms.nom(code)||code,date:meta?jour(meta.version):null,etat});
 const garde=local(code);
 if(garde&&(!garde.stale||Date.now()-(echecs.get(code)||0)<DELAI))return{db:garde.db,commune:commune(garde.stale?'ancien':'a_jour',garde.meta)};
 garde?.db.close();
 if(rapide)return{db:null,commune:commune('a_charger')};
 try{
  const {db,meta,stale}=await preparer(code);
  if(stale)echecs.set(code,Date.now());else echecs.delete(code);
  return{db,commune:commune(stale?'ancien':'a_jour',meta)};
 }catch{return{db:null,commune:commune('indisponible')}}
}
const DEDANS='FROM parcelle p JOIN zone z ON z.n=p.rowid WHERE z.w<=? AND z.e>=? AND z.s<=? AND z.h>=?';
/* Parcelles visibles. rapide : seulement les communes déjà lues, les autres sont dites « a_charger ». */
async function zone({emprise,rapide=false},options={}){
 const [w,s,e,n]=emprise,ouvertes=await Promise.all(communesDe(emprise).map(code=>ouvrir(code,{rapide,...options})));
 const bases=ouvertes.map(o=>o.db).filter(Boolean),ou=[e,w,n,s];
 try{
  const nombre=bases.reduce((a,db)=>a+db.prepare('SELECT count(*) n '+DEDANS).get(...ou).n,0);
  if(nombre>MAX)throw erreur('Zoomer pour voir les parcelles.');
  return{communes:ouvertes.map(o=>o.commune),
   parcelles:bases.flatMap(db=>db.prepare('SELECT p.id,p.m,p.geo '+DEDANS).all(...ou)).map(p=>({id:p.id,surface_m2:p.m>0?p.m:null,geometry:JSON.parse(p.geo)})),
   source:'https://cadastre.data.gouv.fr/datasets/cadastre-etalab'};
 }finally{for(const db of bases)db.close()}
}
module.exports={lire,taille,communesDe,jour,ouvrir,zone,DEDANS,COTE_MAX,MAX,MARGE_COMMUNE};
