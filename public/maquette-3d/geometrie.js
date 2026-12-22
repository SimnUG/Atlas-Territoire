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
 function fixerCote(p,i,L){
  const n=p.length,A=p[i],B=p[(i+1)%n],d=sub(B,A),u=uni(d),x=L-lg(d),j=(i+1)%n,e=uni(sub(p[(j+1)%n],B)),nr=[e[1],-e[0]];
  if(Math.abs(cro(u,e))<.05){const r=p.slice();r[j]=add(B,u,x);return r}
  return pousser(p,j)(x*dot(u,nr));
 }
 function retrait(p,k){
  const n=p.length,r=[];
  for(let i=0;i<n;i++){const a=p[(i-1+n)%n],b=p[i],c=p[(i+1)%n],u=uni(sub(b,a)),v=uni(sub(c,b)),x=cro(u,v),p1=add(a,[-u[1],u[0]],k),p2=add(b,[-v[1],v[0]],k);
   if(Math.abs(x)<.02)r.push(p2);else r.push(add(p1,u,cro(sub(p2,p1),v)/x))}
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
 const arr=(x,k=.5)=>Math.round(x/k)*k;
 const api={add,sub,dot,cro,lg,uni,mil,tour,aire,centre,dans,croise,simple,propre,valide,pied,angle,pousser,fixerCote,retrait,regrouper,arr};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.MaquetteGeometrie=api;
})(typeof window==='undefined'?globalThis:window);
