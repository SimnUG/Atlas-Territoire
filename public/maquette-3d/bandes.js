/* Les bandes de parking (road book 11) : leur contour, le côté où elles se posent et leur orientation. Aucun lien avec l'écran.
 * Une bande est un parking ordinaire qui sait le long de quel côté ses places se rangent : range, le numéro de ce côté.
 * envers : les places sont serrées vers la fin de ce côté, et non vers son début. Le reste trop court est ainsi toujours du côté de l'arrivée. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const G=node?require('./geometrie'):root.MaquetteGeometrie,V=node?require('./separer'):root.MaquetteSeparer;
 const {add,sub,dot,lg,uni,mil,aire,pied}=G,NOMBRE=[1,50],LOIN=60;
 const gauche=u=>[-u[1],u[0]],cotes=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]),pres=(q,a,b)=>add(a,sub(b,a),Math.max(0,Math.min(1,pied(q,a,b).t))); // le point du côté le plus proche de q

 /* La bande dont le bord va de a à b. sens : 1 à gauche du trait, -1 à droite. */
 function bande(a,b,profond,sens=1){
  const d=lg(sub(b,a));if(d<1e-6)return null;const v=gauche(uni(sub(b,a))).map(x=>x*sens*profond);
  return sens>0?{pts:[a.slice(),b.slice(),add(b,v),add(a,v)],range:0}:{pts:[b.slice(),a.slice(),add(a,v),add(b,v)],range:0,envers:true};
 }
 /* Le côté où il y a le plus de terrain libre : d'abord sous la bande elle-même, puis plus loin. */
 function sensLibre(a,b,profond,terrains,bats=[]){
  if(!terrains.length||lg(sub(b,a))<.05)return 1;
  const libre=(s,p)=>{const r=[bande(a,b,p,s).pts],som=l=>l.reduce((t,x)=>t+aire(x),0);return som(V.commun(r,terrains,0))-(bats.length?som(V.commun(r,bats,0)):0)};
  const [g,d]=[1,-1].map(s=>libre(s,profond));if(Math.abs(g-d)>.05*profond*lg(sub(b,a)))return g>d?1:-1;
  return libre(1,LOIN)>=libre(-1,LOIN)?1:-1;
 }
 /* Une bande de n places centrée en c, parallèle à la limite, à la voie ou à la bande la plus proche, sans s'y coller.
  * Son fond est contre la limite ; devant une voie, c'est son entrée. objets : le terrain, les voies et les parkings. */
 function attachee(c,n,dim,objets,axe=0,retour=false){
  let m={d:Infinity,u:[Math.cos(axe),Math.sin(axe)],v:gauche([Math.cos(axe),Math.sin(axe)])};
  for(const o of objets){
   if(o.kind==='parking'&&o.pts[o.range]){ // le long de ses places, où que soit la souris autour d'elle
    const [a,b]=cotes(o.pts)[o.range],u=uni(sub(b,a)),d=G.dans(c,o.pts)?0:Math.min(...cotes(o.pts).map(([a,b])=>lg(sub(pres(c,a,b),c))));if(d<m.d)m={d,u,v:gauche(u)};continue}
   const voie=o.kind==='voirie'&&o.milieu; // une voie : ses tronçons, pas ses deux bouts
   for(const [a,b] of voie?o.milieu.slice(1).map((b,i)=>[o.milieu[i],b]):cotes(o.pts)){if(lg(sub(b,a))<.5)continue;const p=pres(c,a,b),d=Math.max(0,lg(sub(p,c))-(voie?o.largeur/2:0));if(d>=m.d)continue;const u=uni(sub(b,a)),g=gauche(u),vers=dot(sub(c,p),g)>=0?1:-1;m={d,u,v:g.map(x=>x*vers*(o.kind==='voirie'?-1:1))}}
  }
  const v=m.v.map(x=>retour?-x:x),u=[v[1],-v[0]],l=n*dim.large/2,h=dim.long/2,coin=(x,y)=>add(add(c,u,x),v,y);
  return{pts:[coin(-l,-h),coin(l,-h),coin(l,h),coin(-l,h)],range:0};
 }
 /* Le côté i du contour avant, retrouvé dans le contour apres, qui a gagné ou perdu des coins. */
 function suivreCote(avant,i,apres){
  if(avant.length===apres.length)return i;
  const [a,b]=cotes(avant)[i],u=uni(sub(b,a)),L=lg(sub(b,a));let m={n:-Infinity,j:0};
  cotes(apres).forEach(([c,d],j)=>{const [x,y]=[c,d].map(q=>Math.max(0,Math.min(L,dot(sub(q,a),u)))),e=Math.abs(dot(sub(mil(c,d),a),gauche(u))),n=(y-x)-e*.5;if(n>m.n+1e-6)m={n,j}});
  return m.j;
 }
 const api={NOMBRE,bande,sensLibre,attachee,suivreCote};
 if(node)module.exports=api;else root.MaquetteBandes=api;
})(typeof window==='undefined'?globalThis:window);
