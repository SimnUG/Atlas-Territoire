'use strict';
/* Reconstruit data/communes-contours-44-85.json.gz : contours allégés des communes du 44 et du 85.
 * Ils servent seulement à savoir quels cadastres lire autour d'un point (maquette 3D).
 * Source : limites de communes du cadastre Etalab, comme les parcelles. À relancer quand des communes fusionnent.
 * Usage : node scripts/construire-communes-contours.js
 */
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {lisser}=require('../public/maquette-3d/union');
const TOLERANCE=10,METRES=111195,K=Math.cos(46.9*Math.PI/180); // mètres
(async()=>{
 const communes={};
 for(const dep of ['44','85']){
  const r=await fetch('https://cadastre.data.gouv.fr/data/etalab-cadastre/latest/geojson/departements/'+dep+'/cadastre-'+dep+'-communes.json.gz',{signal:AbortSignal.timeout(60000),headers:{'accept-encoding':'identity'}});
  if(!r.ok)throw Error('Cadastre : HTTP '+r.status);
  for(const {properties:{id:code},geometry:contour} of JSON.parse(zlib.gunzipSync(Buffer.from(await r.arrayBuffer()))).features){
   const polygones=contour.type==='Polygon'?[contour.coordinates]:contour.coordinates;
   // Contours extérieurs seulement : une enclave appartient de toute façon à une autre commune.
   communes[code]=polygones.map(([a])=>lisser(a.slice(0,-1).map(([x,y])=>[x*METRES*K,y*METRES]),TOLERANCE)
    .flatMap(([x,y])=>[Math.round(x/METRES/K*1e5),Math.round(y/METRES*1e5)])).filter(a=>a.length>=6)
    // Chaque point est écrit par rapport au précédent : le fichier est deux fois plus petit.
    .map(a=>a.map((v,i)=>i<2?v:v-a[i-2]));
  }
 }
 const n=Object.keys(communes).length;
 if(n<440||Object.values(communes).some(c=>!c.length))throw Error('Liste de communes incomplète');
 const cible=path.join(__dirname,'..','data','communes-contours-44-85.json.gz');
 fs.writeFileSync(cible,zlib.gzipSync(JSON.stringify({
  source:'Cadastre Etalab, limites de communes, cadastre.data.gouv.fr',date:new Date().toISOString().slice(0,10),tolerance_m:TOLERANCE,
  unite:'longitude, latitude en cent-millièmes de degré, chaque point relatif au précédent',communes}),{level:9}));
 console.log(n+' communes, '+fs.statSync(cible).size+' octets');
})().catch(e=>{console.error(e.message);process.exitCode=1});
