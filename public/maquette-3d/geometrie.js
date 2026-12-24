/* Géométrie de la maquette 3D : plan en mètres, x vers l'est, y vers le nord. */
(function(root){
 'use strict';
 const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]], dot=(a,b)=>a[0]*b[0]+a[1]*b[1], cro=(a,b)=>a[0]*b[1]-a[1]*b[0];
 const lg=a=>Math.hypot(a[0],a[1]), uni=a=>{const l=lg(a)||1;return[a[0]/l,a[1]/l]}, mil=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
 const tour=(p,a,c=[0,0])=>{const k=Math.cos(a),s=Math.sin(a),d=sub(p,c);return[c[0]+d[0]*k-d[1]*s,c[1]+d[0]*s+d[1]*k]};
 const aire=p=>{let s=0;for(let i=0;i<p.length;i++)s+=cro(p[i],p[(i+1)%p.length]);return s/2};
 const centre=p=>{let a=0,x=0,y=0;for(let i=0;i<p.length;i++){const u=p[i],v=p[(i+1)%p.length],c=cro(u,v);a+=c;x+=(u[0]+v[0])*c;y+=(u[1]+v[1])*c}return Math.abs(a)<1e-6?p[0].slice():[x/3/a,y/3/a]};
 const dans=(q,p)=>{let r=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>q[1])!==(b[1]>q[1])&&q[0]<(b[0]-a[0])*(q[1]-a[1])/(b[1]-a[1])+a[0])r=!r}return r};
 const croise=(a,b,c,d)=>{const r=sub(b,a),s=sub(d,c),k=cro(r,s);if(Math.abs(k)<1e-9)return false;const q=sub(c,a),t=cro(q,s)/k,u=cro(q,r)/k;return t>1e-4&&t<1-1e-4&&u>1e-4&&u<1-1e-4};
 const simple=p=>{const n=p.length;for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;if(croise(p[i],p[(i+1)%n],p[j],p[(j+1)%n]))return false}return true};
 const propre=p=>p.filter((a,i)=>lg(sub(a,p[(i+1)%p.length]))>.02);
 const valide=p=>p.length>2&&aire(p)>1&&simple(p);
 const pied=(q,a,b)=>{const d=sub(b,a),t=dot(sub(q,a),d)/(dot(d,d)||1);return{t,p:add(a,d,t)}};
 const angle=p=>{let m=0,r=0;for(let i=0;i<p.length;i++){const d=sub(p[(i+1)%p.length],p[i]),l=lg(d);if(l>m+.01){m=l;r=Math.atan2(d[1],d[0])}}return r};
 /* Pousser un côté : les côtés voisins gardent leur direction ; s'ils sont alignés, un décroché se crée. */
 function pousser(p,i){
  const n=p.length,A=p[i],B=p[(i+1)%n],u=uni(sub(B,A)),nr=[u[1],-u[0]],v=uni(sub(A,p[(i-1+n)%n])),w=uni(sub(p[(i+2)%n],B));
  const pa=Math.abs(cro(v,u))<.05,pb=Math.abs(cro(w,u))<.05,da=pa?nr:v,db=pb?nr:w;
  return d=>{const a=add(A,da,d/dot(da,nr)),b=add(B,db,d/dot(db,nr)),r=[];
   p.forEach((q,j)=>{if(j===i){if(pa)r.push(A);r.push(a)}else if(j===(i+1)%n){r.push(b);if(pb)r.push(B)}else r.push(q)});return r};
 }
 /* Créer un angle en c sur le côté i. Rend null si la forme est impossible : côtés qui se croisent ou qui
  * se replient l'un sur l'autre, ou côté de moins de 30 cm. */
 const COTE_MIN=.3;
 function creerAngle(p,i,c=mil(p[i],p[(i+1)%p.length])){
  const r=p.slice();r.splice(i+1,0,c);
  const n=r.length,cote=j=>sub(r[(j+1)%n],r[j%n]);
  if(!valide(r)||lg(cote(i))<COTE_MIN-1e-6||lg(cote(i+1))<COTE_MIN-1e-6)return null;
  for(const j of [i-1+n,i,i+1]){const u=uni(cote(j)),v=uni(cote(j+1));if(Math.abs(cro(u,v))<1e-3&&dot(u,v)<0)return null}
  return r;
 }
 /* Où montrer, à l'écran et en pixels, le point « + » et la barrette de chaque côté.
  * q : les coins ; m : les milieux ; obstacles : autres poignées [x, y, rayon].
  * Chaque repère garde un rond de 32 px à lui seul, pour le doigt. Quand la place manque, la barrette
  * glisse le long de son côté, puis disparaît, puis le point : zoomer les fait revenir. */
 const DOIGT=16,COIN=15,ECARTS=[[0,34],[26,24],[-26,24],[44,24],[-44,24],[36,14],[-36,14],[56,14],[-56,14],[84,14],[-84,14]];
 function reperes(q,m,obstacles=[]){
  const n=q.length,pris=q.map(p=>[...p,COIN]),libre=p=>pris.every(x=>lg(sub(x,p))>=x[2]+DOIGT);
  const demi=q.map((a,i)=>Math.min(lg(sub(a,m[i])),lg(sub(q[(i+1)%n],m[i])))),ordre=demi.map((_,i)=>i).sort((a,b)=>demi[b]-demi[a]);
  const points=q.map(()=>null),barres=q.map(()=>null),dedans=aire(q)<0?-1:1;
  for(const i of ordre)if(libre(m[i])){points[i]=m[i];pris.push([...m[i],DOIGT])}
  pris.push(...obstacles);
  const loin=(p,k)=>{const a=q[k],b=q[(k+1)%n],f=pied(p,a,b);return lg(sub(p,add(a,sub(b,a),Math.max(0,Math.min(1,f.t)))))};
  for(const i of ordre){
   if(!points[i]||demi[i]<40)continue;
   const u=uni(sub(q[(i+1)%n],q[i])),v=[-u[1]*dedans,u[0]*dedans];
   for(const [long,large] of ECARTS){
    const p=add(add(m[i],u,long),v,large);
    // À l'intérieur du contour, et plus près de son côté que des autres : on voit lequel elle pousse.
    if(!libre(p)||!dans(p,q)||q.some((_,k)=>k!==i&&loin(p,k)<large-1))continue;
    barres[i]=p;pris.push([...p,DOIGT]);break;
   }
  }
  return{points,barres};
 }
 function fixerCote(p,i,L){
  const n=p.length,A=p[i],B=p[(i+1)%n],d=sub(B,A),u=uni(d),x=L-lg(d),j=(i+1)%n,e=uni(sub(p[(j+1)%n],B)),nr=[e[1],-e[0]];
  if(Math.abs(cro(u,e))<.05){const r=p.slice();r[j]=add(B,u,x);return r}
  return pousser(p,j)(x*dot(u,nr));
 }
 /* k : le retrait, ou une liste, un retrait par côté. null si un côté disparaît : voir toits.js. */
 function retrait(p,k){
  const n=p.length,r=[],de=i=>Array.isArray(k)?k[i]:k;
  for(let i=0;i<n;i++){const j=(i-1+n)%n,a=p[j],b=p[i],c=p[(i+1)%n],u=uni(sub(b,a)),v=uni(sub(c,b)),x=cro(u,v),p1=add(a,[-u[1],u[0]],de(j)),p2=add(b,[-v[1],v[0]],de(i));
   if(Math.abs(x)<.02){if(de(i)!==de(j))return null;r.push(p2)}else r.push(add(p1,u,cro(sub(p2,p1),v)/x))}
  if(!valide(r)||aire(r)>aire(p))return null;
  for(let i=0;i<n;i++)if(dot(sub(r[(i+1)%n],r[i]),sub(p[(i+1)%n],p[i]))<=0)return null;
  return r;
 }
 /* Regrouper : les limites communes à deux parcelles s'annulent. */
 function regrouper(polys){
  const k=a=>Math.round(a[0]*100)+','+Math.round(a[1]*100),m=new Map();
  for(const p of polys)p.forEach((a,i)=>{const b=p[(i+1)%p.length],inv=k(b)+'|'+k(a);if(m.has(inv))m.delete(inv);else m.set(k(a)+'|'+k(b),[a,b])});
  const res=[];
  while(m.size){const [c0,e0]=m.entries().next().value;m.delete(c0);const b=[e0[0]];let fin=e0[1],g=0;
   while(k(fin)!==k(e0[0])&&g++<500){const s=[...m].find(([c])=>c.startsWith(k(fin)+'|'));if(!s)break;m.delete(s[0]);b.push(fin);fin=s[1][1]}
   const net=b.filter((q,i)=>Math.abs(cro(uni(sub(q,b[(i-1+b.length)%b.length])),uni(sub(b[(i+1)%b.length],q))))>.004);
   if(net.length>2&&aire(net)>1)res.push(net)}
  return res;
 }
 /* Le contour d'un niveau est une liste de points. Un attique en plusieurs morceaux est une liste de contours (road book 9). */
 const morceaux=c=>Array.isArray(c[0]?.[0])?c:[c],unContour=l=>l.length===1?l[0]:l,surface=c=>morceaux(c).reduce((s,p)=>s+aire(p),0),dedans=(q,c)=>morceaux(c).some(p=>dans(q,p));
 const arr=(x,k=.5)=>Math.round(x/k)*k;
 /* Le tracé libre (road book 9) : le point se pose où l'on clique, au centimètre. */
 const auCm=p=>p.map(x=>Math.round(x*100)/100);
 /* « Angles droits » : depuis a, le trait vers p devient parallèle ou perpendiculaire à la direction u, au plus près de p. */
 function equerre(p,a,u){
  const d=sub(p,a),v=[-u[1],u[0]],x=dot(d,u),y=dot(d,v);
  return Math.abs(x)>=Math.abs(y)?add(a,u,arr(x,.01)):add(a,v,arr(y,.01));
 }
 const api={morceaux,unContour,surface,dedans,auCm,equerre,add,sub,dot,cro,lg,uni,mil,tour,aire,centre,dans,croise,simple,propre,valide,pied,angle,pousser,COTE_MIN,creerAngle,reperes,fixerCote,retrait,regrouper,arr};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.MaquetteGeometrie=api;
})(typeof window==='undefined'?globalThis:window);
