/* Union de vraies parcelles. Le cadastre a de petits écarts, de petits recouvrements et des
 * points d'un seul côté d'une limite : deux parcelles séparées de moins de TOLERANCE se touchent. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const L=node?require('clipper-lib'):root.ClipperLib,{add,sub,lg,uni,aire,dans,mil,pied}=node?require('./geometrie'):root.MaquetteGeometrie;
 const TOLERANCE=.5,LISSAGE=.05,ECHELLE=10000;
 const versEntiers=p=>p.map(a=>({X:Math.round(a[0]*ECHELLE),Y:Math.round(a[1]*ECHELLE)}));
 const versMetres=p=>p.map(a=>[a.X/ECHELLE,a.Y/ECHELLE]);
 const sens=(p,positif)=>aire(p)>0===positif?p:p.slice().reverse();

 function gonfler(chemins,d){
  const o=new L.ClipperOffset(100,1),r=new L.Paths();
  o.AddPaths(chemins,L.JoinType.jtMiter,L.EndType.etClosedPolygon);o.Execute(r,d*ECHELLE);return r;
 }
 /* Retirer les points alignés : aucun ne s'écarte du nouveau contour de plus de LISSAGE. */
 function lisser(p,tol=LISSAGE){
  const ecart=(q,a,b)=>{const f=pied(q,a,b);return lg(sub(q,add(a,sub(b,a),Math.max(0,Math.min(1,f.t)))))};
  const trier=l=>{
   if(l.length<3)return l;
   let m=0,k=0;for(let i=1;i<l.length-1;i++){const d=ecart(l[i],l[0],l.at(-1));if(d>m){m=d;k=i}}
   return m>tol?[...trier(l.slice(0,k+1)).slice(0,-1),...trier(l.slice(k))]:[l[0],l.at(-1)];
  };
  if(p.length<4)return p;
  // Deux points de départ sûrs : le plus éloigné du premier, puis le plus éloigné de celui-là.
  const loin=a=>p.reduce((m,q,i)=>lg(sub(q,a))>lg(sub(p[m],a))?i:m,0);
  const i=loin(p[0]),j=loin(p[i]),tourne=[...p.slice(i),...p.slice(0,i)],k=(j-i+p.length)%p.length;
  return[...trier(tourne.slice(0,k+1)).slice(0,-1),...trier([...tourne.slice(k),tourne[0]]).slice(0,-1)];
 }
 /* Un point sûrement à l'intérieur d'un contour, même en L. */
 function interieur(p){
  for(const e of [.5,.05])for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length],u=uni(sub(b,a)),q=add(mil(a,b),[-u[1],u[0]],e);
   if(dans(q,p))return q;
  }
  return p[0];
 }
 /* polygones : une liste par parcelle, chaque polygone étant [contour, trou, trou…].
  * Rend les morceaux : contour, surface enclavée non choisie et numéros des parcelles. */
 function unir(parcelles,tol=TOLERANCE){
  const chemins=[];
  for(const polys of parcelles)for(const [contour,...trous] of polys){
   chemins.push(versEntiers(sens(contour,true)));for(const t of trous)chemins.push(versEntiers(sens(t,false)));
  }
  if(!chemins.length)return[];
  const reunir=entree=>{
   const c=new L.Clipper(),arbre=new L.PolyTree();
   c.AddPaths(entree,L.PolyType.ptSubject,true);
   c.Execute(L.ClipType.ctUnion,arbre,L.PolyFillType.pftNonZero,L.PolyFillType.pftNonZero);
   return L.JS.PolyTreeToExPolygons(arbre);
  };
  const plats=x=>x.flatMap(e=>[e.outer,...e.holes]);
  const ferme=gonfler(gonfler(plats(reunir(chemins)),tol/2),-tol/2);
  const reperes=parcelles.map(polys=>polys.map(([contour])=>interieur(sens(contour,true))));
  return reunir(ferme).map(e=>{
   const pts=lisser(sens(versMetres(e.outer),true));
   return{pts,enclave:e.holes.reduce((s,h)=>s+Math.abs(aire(versMetres(h))),0),de:reperes.flatMap((r,i)=>r.some(q=>dans(q,pts))?[i]:[])};
  }).filter(m=>m.pts.length>2&&aire(m.pts)>1).sort((a,b)=>(a.de[0]??1e9)-(b.de[0]??1e9));
 }
 /* Surface d'un bâtiment située dans les contours donnés, de 0 (dehors) à 1 (entièrement dedans). */
 function part(polys,contours){
  const c=new L.Clipper(),r=new L.Paths(),surface=x=>x.reduce((s,p)=>s+L.Clipper.Area(p),0);
  const b=polys.flatMap(p=>p.map(versEntiers)),total=surface(b);if(!(total>0)||!contours.length)return 0;
  c.AddPaths(b,L.PolyType.ptSubject,true);c.AddPaths(contours.map(versEntiers),L.PolyType.ptClip,true);
  c.Execute(L.ClipType.ctIntersection,r,L.PolyFillType.pftNonZero,L.PolyFillType.pftNonZero);
  return surface(r)/total;
 }
 const api={unir,part,lisser,interieur,sens,TOLERANCE};
 if(node)module.exports=api;
 else root.MaquetteUnion=api;
})(typeof window==='undefined'?globalThis:window);
