/* Passer du cadastre (longitude, latitude) au plan de la maquette, en mètres autour du terrain. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {propre,aire}=node?require('./geometrie'):root.MaquetteGeometrie;
 const {sens}=node?require('./union'):root.MaquetteUnion;
 const RAD=Math.PI/180,A=6378137,E2=.00669438002290; // ellipsoïde GRS 80, celui du RGF93

 const polygones=g=>g?.type==='Polygon'?[g.coordinates]:g?.type==='MultiPolygon'?g.coordinates:[];
 /* Milieu du rectangle qui contient les contours : le point (0, 0) de la maquette. */
 function centreDe(geometries){
  const p=geometries.flatMap(g=>polygones(g).flatMap(a=>a[0]));
  const m=i=>{let a=Infinity,b=-Infinity;for(const q of p){a=Math.min(a,q[i]);b=Math.max(b,q[i])}return Math.round((a+b)/2*1e7)/1e7};
  return[m(0),m(1)];
 }
 /* Longueur d'un degré vers l'est et vers le nord, en mètres. */
 function degres(lat0){
  const s=Math.sin(lat0*RAD),w=1-E2*s*s;return[A/Math.sqrt(w)*Math.cos(lat0*RAD)*RAD,A*(1-E2)/w**1.5*RAD];
 }
 /* Mètres vers l'est et vers le nord. Au centimètre près sur plusieurs centaines de mètres. */
 function repere([lon0,lat0]){
  const [est,nord]=degres(lat0);
  return([lon,lat])=>[Math.round((lon-lon0)*est*1000)/1000,Math.round((lat-lat0)*nord*1000)/1000];
 }
 /* L'inverse de repere : du plan de la maquette vers la longitude et la latitude. */
 function enDegres([lon0,lat0]){const [est,nord]=degres(lat0);return([x,y])=>[lon0+x/est,lat0+y/nord]}
 /* Contour GeoJSON : dernier point répété retiré, contour extérieur dans le sens direct, trous à l'inverse. */
 const enMetres=(g,plan)=>polygones(g).map(anneaux=>anneaux.map((a,i)=>sens(propre(a.slice(0,-1).map(plan)),i===0)).filter(a=>a.length>2&&Math.abs(aire(a))>.5)).filter(p=>p.length);
 /* « 85081000AB0012 » → « AB 12 », précédé du préfixe d'une ancienne commune s'il y en a un. */
 const reference=id=>(id.slice(5,8)==='000'?'':id.slice(5,8)+' ')+id.slice(8,10).replace(/^0/,'')+' '+Number(id.slice(10));

 const cle=(code,ids)=>code+':'+[...ids].sort().join(',');
 /* Réponse de /api/maquette-3d/terrain → terrain utilisable par le projet.
  * centre : le point (0, 0) d'une maquette déjà dessinée, à garder pour que rien ne se décale. */
 function preparer(d,centre=centreDe(d.parcelles.map(p=>p.geometry))){
  const plan=repere(centre);
  const parcelle=p=>({nom:reference(p.id),id:p.id,contenance:p.surface_m2>0?p.surface_m2:null,ps:enMetres(p.geometry,plan)});
  const choisies=d.parcelles.slice().sort((a,b)=>a.id<b.id?-1:1).map(parcelle).filter(p=>p.ps.length),voisines=d.voisines.map(parcelle).filter(p=>p.ps.length);
  return{id:cle(d.code_insee,d.parcelles.map(p=>p.id)),code:d.code_insee,commune:d.commune,centre,emprise:d.emprise,cadastre:d.cadastre,manquantes:(d.manquantes||[]).map(reference),limitees:!!d.voisines_limitees,absentes:(d.communes||[]).filter(c=>c.etat==='indisponible').map(c=>c.nom),choisies:choisies.length,parcelles:[...choisies,...voisines],voisins:[]};
 }
 /* Réponse de /api/maquette-3d/batiments → volumes voisins. h vaut null si la BD TOPO n'a pas de hauteur ; toit : l'altitude de la gouttière, si elle est connue. */
 function voisins(d,centre){
  const plan=repere(centre);
  return d.batiments.map(b=>({h:b.hauteur,...(Number.isFinite(b.toit)?{toit:b.toit}:{}),ps:enMetres(b.geometry,plan)})).filter(b=>b.ps.length);
 }
 const api={voisins,centreDe,repere,enDegres,enMetres,reference,cle,preparer};
 if(node)module.exports=api;
 else root.MaquetteTerrain=api;
})(typeof window==='undefined'?globalThis:window);
