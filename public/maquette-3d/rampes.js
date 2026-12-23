/* Les rampes qui sortent du bâtiment : le trou à ouvrir dans le sol, la pente et les murs qui la bordent.
 * Repère de la maquette, en mètres. Servi à la 3D comme à la perspective ; aucun lien avec l'écran. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const CL=node?require('clipper-lib'):root.ClipperLib,{add,sub,dot,lg,tour,aire,pied,dans}=node?require('./geometrie'):root.MaquetteGeometrie,K=node?require('./calculs'):root.MaquetteCalculs,S=node?require('./parking'):root.PlanParking;
 const Z=1000,BORD=.2,vers=p=>{const q=p.map(a=>({X:Math.round(a[0]*Z),Y:Math.round(a[1]*Z)}));if(!CL.Clipper.Orientation(q))q.reverse();return q},de=p=>p.map(a=>[a.X/Z,a.Y/Z]);
 const trou=p=>{const q=vers(p);return q.reverse()},nz=CL.PolyFillType.pftNonZero;
 /* Retirer des contours d'une surface [contour, trou, trou…]. Rend les morceaux, avec leurs trous. */
 function percer(ps,trous){
  if(!trous.length)return[ps];const c=new CL.Clipper(),r=new CL.PolyTree();c.AddPaths([vers(ps[0]),...ps.slice(1).map(trou)],CL.PolyType.ptSubject,true);c.AddPaths(trous.map(vers),CL.PolyType.ptClip,true);
  c.Execute(CL.ClipType.ctDifference,r,nz,nz);return CL.JS.PolyTreeToExPolygons(r).map(e=>[de(e.outer),...(e.holes||[]).map(de)]);
 }
 const surface=l=>l.reduce((s,q)=>s+q.reduce((a,c,i)=>a+(i?-1:1)*Math.abs(aire(c)),0),0);
 /* Une forme tient-elle sur le terrain ? Sans terrain dessiné, rien ne l'arrête. */
 const surTerrain=(coins,terrains)=>!terrains.length||surface(percer([coins],terrains))<.05;
 const elargir=(p,d)=>{const o=new CL.ClipperOffset(4,20),r=new CL.Paths();o.AddPath(vers(p),CL.JoinType.jtMiter,CL.EndType.etClosedPolygon);o.Execute(r,d*Z);return r.map(de)};
 /* Un contour avec un point tous les mètres au plus : dans la pente, ce qui le borde suit le sol. */
 const suivre=p=>p.flatMap((a,i)=>{const d=sub(p[(i+1)%p.length],a),n=Math.max(1,Math.ceil(lg(d)));return Array.from({length:n},(_,k)=>add(a,d,k/n))});
 /* Les rampes qui montent jusqu'au sol et se voient dehors : celles du premier sous-sol, et celles d'un rez-de-jardin en parking. Une rampe qui dépasse du terrain n'est pas montrée.
  * z(q) : hauteur de la pente au point q ; dessus(q) : celle du sol ou du parking, 0 en terrain plat. murs : ses côtés ; ouvert quand elle passe sous le bâtiment. bord : muret autour du trou. */
 function dehors(projet){
  const bats=projet.bats(),ter=projet.terrains().map(t=>t.pts),r=[],{plans:P,relief:R}=projet,pente=!!R?.actif(),dessus=q=>pente?R.surface(q):0,fil=pente?suivre:p=>p;
  for(const o of bats){
   const garde=P.active.plans.get(o.id),niveaux=[...(garde?.rdj?.rampes?.length&&R?.rdj(o)?[K.RDJ]:[]),...(K.sousSols(o).length&&garde?.ss?.[0]?.rampes.length?[-1]:[])];if(!niveaux.length)continue;
   const p=P.vue(P.active,o).p,sol0=pente?R.pied(o):0,ici=q=>add(tour(q,p.r.w),p.r.o);
   for(const i of niveaux)for(const e of P.rampes(p,i,o).propres){
    const h=e.H,bas=sol0+P.fond(o,i);
    const c=S.coins(e).map(ici);if(!surTerrain(c,ter))continue;const m=ici(e.p),w=e.rot*Math.PI/180+p.r.w,v=[-Math.sin(w),Math.cos(w)],u=[v[1],-v[0]];
    const z=q=>bas+Math.min(h,(dot(sub(q,m),v)/e.L+.5)*h),l=percer([c],bats.map(b=>b.pts)).filter(q=>surface([q])>.1).map(q=>q[0]);if(!l.length)continue;
    const cotes=bats.flatMap(b=>b.pts.map((a,i)=>[a,b.pts[(i+1)%b.pts.length]])),pres=q=>cotes.some(([a,b])=>{const f=pied(q,a,b);return f.t>-.01&&f.t<1.01&&lg(sub(q,f.p))<.05});
    // Devant le haut de la rampe, rien ne barre le passage.
    const haut=add(m,v,e.L/2),passage=[add(haut,u,-e.l/2),add(haut,u,e.l/2),add(add(haut,u,e.l/2),v,1),add(add(haut,u,-e.l/2),v,1)];
    r.push({id:o.id,h,z,dessus,sol:l,murs:l.map(fil).flatMap(q=>q.map((a,i)=>{const b=q[(i+1)%q.length];return{a,b,za:z(a),zb:z(b),ouvert:pres(add(a,sub(b,a),.5))}})).filter(x=>pente?[[x.a,x.za],[x.b,x.zb]].some(([a,z])=>Math.abs(z-dessus(a))>.02):x.za<-.02||x.zb<-.02),
     bord:l.flatMap(q=>elargir(q,BORD).flatMap(g=>percer([g],[...l,passage,...bats.map(b=>b.pts)]))).filter(q=>surface([q])>.02).map(q=>q.map(fil))});
   }
  }
  return r;
 }
 /* Les places d'un parking extérieur qu'une rampe ne traverse pas : les autres gardent leur compte, mais ni ligne ni voiture ne flotte au-dessus du trou. */
 function horsTrou({cases,lignes=[],...m},trous){
  if(!trous.length)return{...m,cases,lignes};const vide=q=>trous.some(t=>dans(q,t));
  return{...m,cases:cases.filter(c=>surface(percer([c],trous))>Math.abs(aire(c))-.05),lignes:lignes.filter(([a,b])=>![.02,.25,.5,.75,.98].some(k=>vide(add(a,sub(b,a),k))))};
 }
 const api={percer,surTerrain,dehors,horsTrou};
 if(node)module.exports=api;
 else root.MaquetteRampes=api;
})(typeof window==='undefined'?globalThis:window);
