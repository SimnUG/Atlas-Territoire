'use strict';
/* Terrain de la maquette 3D : parcelles choisies et parcelles voisines.
 * Source : cadastre Etalab de la commune, déjà indexé pour le Radar foncier. */
const cad=require('./foncier-index');
const MARGE=45,MAX_CHOISIES=30,MAX_VOISINES=400; // mètres autour du terrain, puis nombres de parcelles
const erreur=(message,status=422)=>Object.assign(Error(message),{status});
/* Références valides : 14 caractères, toutes dans la commune demandée. */
function lire(code,liste){
 const ids=[...new Set(String(liste||'').split(',').filter(Boolean))];
 if(!/^(44|85)\d{3}$/.test(code))throw erreur('Commune hors Loire-Atlantique et Vendée.');
 if(!ids.length||ids.length>MAX_CHOISIES||!ids.every(id=>/^[A-Z0-9]{14}$/.test(id)&&id.startsWith(code)))
  throw erreur('Références de parcelles invalides (1 à '+MAX_CHOISIES+').');
 return ids;
}
/* Rectangle qui contient les parcelles, élargi de la marge. */
function cadre(geometries,marge=MARGE){
 const b=geometries.map(cad.bounds),w=Math.min(...b.map(x=>x[0])),s=Math.min(...b.map(x=>x[1])),e=Math.max(...b.map(x=>x[2])),n=Math.max(...b.map(x=>x[3]));
 const y=marge/111195,x=y/Math.cos((s+n)/2*Math.PI/180);
 return[w-x,s-y,e+x,n+y];
}
function extraire(db,ids){
 const trouvees=ids.map(id=>cad.shape(db,id)).filter(Boolean);
 const manquantes=ids.filter(id=>!trouvees.some(p=>p.id===id));
 if(!trouvees.length)throw erreur('Aucune de ces parcelles n’est dans le cadastre publié.',404);
 const [w,s,e,n]=cadre(trouvees.map(p=>p.geometry)),cx=(w+e)/2,cy=(s+n)/2,k=Math.cos(cy*Math.PI/180);
 const voisines=db.prepare('SELECT p.id,p.m,p.geo,p.x,p.y FROM parcelle p JOIN zone z ON z.n=p.rowid WHERE z.w<=? AND z.e>=? AND z.s<=? AND z.h>=?').all(e,w,n,s)
  .filter(p=>!ids.includes(p.id))
  .sort((a,b)=>Math.hypot((a.x-cx)*k,a.y-cy)-Math.hypot((b.x-cx)*k,b.y-cy)||a.id.localeCompare(b.id));
 return{parcelles:trouvees,manquantes,emprise:[w,s,e,n].map(v=>Math.round(v*1e7)/1e7),voisines:voisines.slice(0,MAX_VOISINES).map(p=>({id:p.id,surface_m2:p.m,geometry:JSON.parse(p.geo)})),voisines_limitees:voisines.length>MAX_VOISINES};
}
/* Date de publication du cadastre, ou null si la source ne la donne pas. */
function jour(v){const t=Date.parse(v||'');return Number.isFinite(t)?new Date(t).toISOString().slice(0,10):null}
async function terrain({code,ids}){
 const {db,meta,stale}=await cad.prepare(code);
 try{
  return{code_insee:code,commune:require('./communes-noms').nom(code),...extraire(db,ids),
   cadastre:{date:jour(meta.version),ancien:stale,source:'https://cadastre.data.gouv.fr/datasets/cadastre-etalab'}};
 }finally{db.close()}
}
module.exports={lire,cadre,extraire,jour,terrain};
