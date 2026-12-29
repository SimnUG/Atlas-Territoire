/* « Rester dans le terrain » (road book 11) : ce qui tient dans les limites, et jusqu'où un geste peut aller. Aucun lien avec l'écran.
 * Un terrain est une liste de contours. Un objet tient s'il est entier dans l'un d'eux ; toucher la limite est permis. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const G=node?require('./geometrie'):root.MaquetteGeometrie,V=node?require('./separer'):root.MaquetteSeparer;
 const {add,sub,dot,cro,lg,uni,tour,aire,centre,dans,pied}=G,PRES=.001,JEU=.01; // écart permis pendant un geste, puis au contrôle final, en mètres
 const cotes=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]),surCote=(q,a,b)=>add(a,sub(b,a),Math.max(0,Math.min(1,pied(q,a,b).t)));
 const ecart=(q,p)=>{let m=Infinity;for(let i=0,n=p.length;i<n;i++){const a=p[i],b=p[(i+1)%n],x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y,t=l?Math.max(0,Math.min(1,((q[0]-a[0])*x+(q[1]-a[1])*y)/l)):0,d=Math.hypot(a[0]+x*t-q[0],a[1]+y*t-q[1]);if(d<m)m=d}return m};
 const dedansPoint=(q,t,jeu)=>dans(q,t)||ecart(q,t)<=jeu;
 /* Tout le contour p est-il dans t ? Pas seulement ses coins : aussi ses côtés, et les angles rentrants du terrain. p peut n'être qu'un trait. */
 function dedans(p,t,jeu=PRES){
  if(!p.every(a=>dedansPoint(a,t,jeu)))return false;if(p.length<2)return true;
  if(p.length>2&&t.some(a=>dans(a,p)&&ecart(a,p)>jeu))return false;
  const ct=cotes(t);
  for(const [a,b] of p.length>2?cotes(p):[p]){
   const d=sub(b,a),l=[0,1],x0=Math.min(a[0],b[0])-jeu,x1=Math.max(a[0],b[0])+jeu,y0=Math.min(a[1],b[1])-jeu,y1=Math.max(a[1],b[1])+jeu;
   for(const [c,e] of ct){
    if(c[0]<x0&&e[0]<x0||c[0]>x1&&e[0]>x1||c[1]<y0&&e[1]<y0||c[1]>y1&&e[1]>y1)continue;
    const f=sub(e,c),k=cro(d,f);if(Math.abs(k)<1e-12)continue;const w=sub(c,a),s=cro(w,f)/k,u=cro(w,d)/k;if(s>0&&s<1&&u>=-1e-9&&u<=1+1e-9)l.push(s);
   }
   if(l.length>2){l.sort((x,y)=>x-y);for(let i=1;i<l.length;i++)if(l[i]-l[i-1]>1e-9&&!dedansPoint(add(a,d,(l[i]+l[i-1])/2),t,jeu))return false}
  }
  return true;
 }
 /* Tous les contours de l, entiers dans un même morceau de terrain. */
 const tient=(l,terrains,jeu=PRES)=>terrains.some(t=>l.every(p=>dedans(p,t,jeu)));
 /* De combien l'objet dépasse : des m², ou des mètres pour un arbre. */
 const hors=(l,terrains)=>Math.min(...terrains.map(t=>l.reduce((s,p)=>s+(p.length<3?Math.max(0,...p.map(a=>dans(a,t)?0:ecart(a,t))):Math.max(0,Math.abs(aire(p))-V.commun([p],[t],0).reduce((x,q)=>x+aire(q),0))),0)));
 /* Le point du terrain le plus proche de q. */
 function ramener(q,terrains){
  if(terrains.some(t=>dans(q,t)))return q;let m=null;for(const t of terrains)for(const [a,b] of cotes(t)){const p=surCote(q,a,b),d=lg(sub(p,q));if(!m||d<m.d)m={d,p}}return m?m.p:q;
 }
 /* Le point le plus proche de q à au moins h de toute limite, ou null. */
 function enRetrait(q,h,terrains){
  let m=null;
  for(const t of terrains){
   const bon=p=>dans(p,t)&&ecart(p,t)>=h-1e-6,voir=p=>{const d=lg(sub(p,q));if((!m||d<m.d)&&bon(p))m={d,p}};voir(q);
   const s=aire(t)>0?1:-1,l=cotes(t).map(([a,b])=>{const u=uni(sub(b,a)),n=[-u[1]*s*h,u[0]*s*h];return{a:add(a,n),b:add(b,n),u,d:ecart(q,[a,b])}}).sort((x,y)=>x.d-y.d).slice(0,24);
   for(const x of l)voir(surCote(q,x.a,x.b));
   for(const [i,x] of l.entries())for(const y of l.slice(i+1)){const k=cro(x.u,y.u);if(Math.abs(k)>1e-6)voir(add(x.a,x.u,cro(sub(y.a,x.a),y.u)/k))}
  }
  return m&&m.p;
 }
 /* La plus grande part du chemin de a à b qui convient, de 0 à 1. a convient. */
 function avancer(ok,a,b){if(ok(b))return 1;const d=sub(b,a),n=Math.max(12,Math.ceil(Math.log2(Math.max(1,lg(d))/2e-4)));let x=0,y=1;for(let i=0;i<n;i++){const m=(x+y)/2;if(ok(add(a,d,m)))x=m;else y=m}return x}
 /* Aller de `de` vers `vers` : tout droit jusqu'à la limite, puis le long. ok(x) : l'objet y tient ; directions(x) : celles des limites touchées. Rend le point atteint. */
 function glisser(ok,de,vers,directions=()=>[]){
  if(ok(vers))return vers;let p=de;
  for(let n=0;n<4;n++){
   p=add(p,sub(vers,p),avancer(ok,p,vers));const r=sub(vers,p);if(lg(r)<1e-3)break;
   let m=null;for(const u of directions(p)){const l=dot(r,u);if(Math.abs(l)<1e-3||m&&Math.abs(l)<=m.l)continue;const c=add(p,u,l),k=avancer(ok,p,c),g=Math.abs(l)*k;if(g>1e-3&&(!m||g>m.l))m={l:g,p:add(p,u,l*k)}}
   if(!m)break;p=m.p;
  }
  return p;
 }
 /* Les directions le long desquelles un objet posé contre la limite peut glisser. */
 function contacts(l,terrains,pres=.05){
  const r=[],voir=(a,b)=>{const u=uni(sub(b,a));if(lg(sub(b,a))>1e-6&&!r.some(v=>Math.abs(cro(u,v))<1e-5))r.push(u)};
  for(const t of terrains)for(const p of l){for(const [a,b] of cotes(t))if(p.some(q=>lg(sub(surCote(q,a,b),q))<pres))voir(a,b);if(p.length>2)for(const [a,b] of cotes(p))if(t.some(q=>lg(sub(surCote(q,a,b),q))<pres))voir(a,b)}
  return r;
 }
 /* Où poser la forme p : au plus près de c, d'abord telle quelle, puis tournée, puis réduite. angles et echelles : ce qui est essayé, dans l'ordre.
  * Rend {pts, echelle, tourne} ou null. */
 function placer(p,c,terrains,angles=[0],echelles=[1]){
  const o=centre(p),r=p.map(a=>sub(a,o)),points=[c];
  for(const t of terrains){const xs=t.map(a=>a[0]),ys=t.map(a=>a[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),pas=Math.max(.5,Math.max(x1-x0,y1-y0)/24);for(let x=x0+pas/2;x<x1;x+=pas)for(let y=y0+pas/2;y<y1;y+=pas)if(dans([x,y],t))points.push([x,y])}
  const d=q=>lg(sub(q,c));points.sort((a,b)=>d(a)-d(b));
  for(const e of echelles)for(const w of angles){const f=r.map(a=>tour([a[0]*e,a[1]*e],w));for(const q of points){const pts=f.map(a=>add(a,q));if(tient([pts],terrains))return{pts,echelle:e,tourne:w!==angles[0]}}}
  return null;
 }
 /* La plus longue bande du bord a vers b qui tient, sans quitter ce trait. bande(a, b) : son contour ; tranche(a, u) : le trait qui la coupe en travers. Rend [a, b] ou null. */
 function rentrer(a,b,terrains,bande,tranche,jeu=PRES){
  const D=lg(sub(b,a));if(D<1e-6)return null;const u=uni(sub(b,a)),au=x=>add(a,u,x),pas=Math.max(.1,D/80);let m=null;
  for(const t of terrains){
   const coupe=x=>dedans(tranche(au(x),u),t,jeu);let x=0;while(x<D&&!coupe(x))x+=pas;if(x>=D)continue;
   if(x>0){let g=x-pas,d=x;for(let i=0;i<14;i++){const c=(g+d)/2;if(coupe(c))d=c;else g=c}x=d}
   const p=au(x),bon=y=>dedans(bande(p,au(y)),t,jeu);let fin=D;if(!bon(D)){let g=x,d=D;for(let i=0;i<20;i++){const c=(g+d)/2;if(c-x<1e-6||bon(c))g=c;else d=c}fin=g}
   if(fin-x>1e-3&&(!m||fin-x>m.l))m={l:fin-x,a:p,b:au(fin)};
  }
  return m&&[m.a,m.b];
 }
 const api={PRES,JEU,dedans,tient,hors,ramener,enRetrait,avancer,glisser,contacts,placer,rentrer};
 if(node)module.exports=api;else root.MaquetteLimites=api;
})(typeof window==='undefined'?globalThis:window);
