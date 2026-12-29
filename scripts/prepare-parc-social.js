'use strict';
/* Points de la carte du parc social, préparés d'avance pour le 44 et le 85.
 * Le fichier produit regroupe les logements par position : il ne contient aucun
 * identifiant de logement, de bailleur ou de locataire. */
const fs=require('node:fs');
const zlib=require('node:zlib');
const {lignes,aggregate,FICHIER,MILLESIME}=require('../social-rpls-geo');
(async()=>{
 const communes={};let logements=0,sans=0;
 for(const dep of ['44','85']){
  const parCommune=new Map();
  for(const l of await lignes('DEP_CODE',dep,600000)){
   if(!/^(44|85)\d{3}$/.test(l.DEPCOM)||!l.DEPCOM.startsWith(dep))throw Error('Commune inattendue : '+l.DEPCOM);
   if(!parCommune.has(l.DEPCOM))parCommune.set(l.DEPCOM,[]);
   parCommune.get(l.DEPCOM).push(l);
  }
  for(const [code,rows] of [...parCommune].sort((a,b)=>a[0].localeCompare(b[0]))){
   const a=aggregate(rows);
   communes[code]=[a.nombre_logements,a.non_geolocalises,a.points.map(p=>[p.lat,p.lng,p.nombre,p.annee,p.precision_m])];
   logements+=a.nombre_logements;sans+=a.non_geolocalises;
  }
  console.log(dep,parCommune.size,'communes');
 }
 if(logements<60000||Object.keys(communes).length<250)throw Error('Parc social incomplet : '+logements+' logements, '+Object.keys(communes).length+' communes');
 fs.writeFileSync(FICHIER,zlib.gzipSync(JSON.stringify({version:1,millesime:MILLESIME,prepare_le:new Date().toISOString().slice(0,10),communes}),{level:9}));
 console.log(logements,'logements ·',sans,'sans position ·',Math.round(fs.statSync(FICHIER).size/1024)+' Ko');
 for(const c of ['85191','85194','85146','44109'])console.log(c,communes[c]?.[0],'logements,',communes[c]?.[2].length,'points');
})().catch(e=>{console.error(e);process.exit(1)});
