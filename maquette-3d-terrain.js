'use strict';
/* Terrain de la maquette 3D : parcelles choisies et parcelles voisines.
 * Source : cadastre Etalab de la commune, déjà indexé pour le Radar foncier. */
const cad=require('./foncier-index'),zones=require('./maquette-3d-parcelles'),noms=require('./communes-noms');
const MARGE=45,ETENDUE=3000,MAX_CHOISIES=30,MAX_VOISINES=400; // mètres, puis nombres de parcelles
const erreur=(message,status=422)=>Object.assign(Error(message),{status});
/* Références valides : 14 caractères, en Loire-Atlantique ou en Vendée. La commune est donnée par les
 * cinq premiers. Avec code_insee (ancien format), toutes doivent être dans cette commune. */
function lire(code,liste){
 const ids=[...new Set(String(liste||'').split(',').filter(Boolean))];
 if(code&&!/^(44|85)\d{3}$/.test(code))throw erreur('Commune hors Loire-Atlantique et Vendée.');
 if(!ids.length||ids.length>MAX_CHOISIES||!ids.every(id=>/^(44|85)\d{3}[A-Z0-9]{9}$/.test(id)&&(!code||id.startsWith(code))))
  throw erreur('Références de parcelles invalides (1 à '+MAX_CHOISIES+').');
 return ids;
}
/* Rectangle qui contient les parcelles, élargi de la marge. */
function cadre(geometries,marge=MARGE){
 const b=geometries.map(cad.bounds),w=Math.min(...b.map(x=>x[0])),s=Math.min(...b.map(x=>x[1])),e=Math.max(...b.map(x=>x[2])),n=Math.max(...b.map(x=>x[3]));
 const y=marge/111195,x=y/Math.cos((s+n)/2*Math.PI/180);
 return[w-x,s-y,e+x,n+y];
}
/* Parcelles choisies, dans les cadastres ouverts : une Map code INSEE → base. */
function choisir(bases,ids){
 const parcelles=ids.map(id=>cad.shape(bases.get(id.slice(0,5)),id)).filter(Boolean);
 if(!parcelles.length)throw erreur('Aucune de ces parcelles n’est dans le cadastre publié.',404);
 return{parcelles,manquantes:ids.filter(id=>!parcelles.some(p=>p.id===id)),emprise:cadre(parcelles.map(p=>p.geometry)).map(v=>Math.round(v*1e7)/1e7)};
}
/* Parcelles voisines, les plus proches d'une parcelle choisie d'abord. */
function autour(bases,{parcelles,emprise:[w,s,e,n]}){
 const k=Math.cos((s+n)/2*Math.PI/180),pris=new Set(parcelles.map(p=>p.id));
 const milieux=parcelles.map(p=>{const b=cad.bounds(p.geometry);return[(b[0]+b[2])/2,(b[1]+b[3])/2]});
 const liste=bases.flatMap(db=>db.prepare('SELECT p.rowid r,p.id,p.x,p.y '+zones.DEDANS).all(e,w,n,s).filter(p=>!pris.has(p.id))
  .map(p=>({id:p.id,r:p.r,db,d:Math.min(...milieux.map(([x,y])=>Math.hypot((p.x-x)*k,p.y-y)))})));
 liste.sort((a,b)=>a.d-b.d||(a.id<b.id?-1:1));
 return{voisines_limitees:liste.length>MAX_VOISINES,voisines:liste.slice(0,MAX_VOISINES).map(({db,r})=>{
  const p=db.prepare('SELECT id,m,geo FROM parcelle WHERE rowid=?').get(r);return{id:p.id,surface_m2:p.m,geometry:JSON.parse(p.geo)}})};
}
async function terrain({ids},options={}){
 const codes=[...new Set(ids.map(id=>id.slice(0,5)))].sort(),bases=new Map(),communes=[];
 const ouvrir=async code=>{const o=await zones.ouvrir(code,options);if(o.db)bases.set(code,o.db);communes.push(o.commune);return o};
 try{
  await Promise.all(codes.map(ouvrir));
  const panne=communes.filter(c=>c.etat==='indisponible').map(c=>c.nom);
  if(panne.length)throw erreur('Le cadastre de '+panne.join(' et de ')+' ne répond pas.',503);
  const choix=choisir(bases,ids);
  // Une commune voisine en panne n'empêche pas d'ouvrir le terrain : elle est signalée.
  // Parcelles très éloignées : seules les communes du terrain sont lues, pas toutes celles du trajet.
  const etendu=zones.taille(choix.emprise)>ETENDUE;
  if(!etendu)await Promise.all(zones.communesDe(choix.emprise,zones.MARGE_COMMUNE-MARGE).filter(c=>!codes.includes(c)).map(ouvrir));
  communes.sort((a,b)=>a.code<b.code?-1:1);
  const premiere=communes.find(c=>c.code===codes[0]),voisinage=autour([...bases.values()],choix);
  if(etendu)voisinage.voisines_limitees=true;
  return{code_insee:codes[0],commune:codes.map(c=>noms.nom(c)||c).join(' et '),communes,...choix,...voisinage,
   cadastre:{date:premiere.date,ancien:communes.some(c=>codes.includes(c.code)&&c.etat==='ancien'),source:'https://cadastre.data.gouv.fr/datasets/cadastre-etalab'}};
 }finally{for(const db of bases.values())db.close()}
}
module.exports={lire,cadre,choisir,autour,jour:zones.jour,terrain};
