/* Les formes du haut d'un bâtiment, sur tous les contours (road book 9) : retrait d'un attique, et toit à un versant par façade.
 * Le contour est en mètres, dans le sens direct. Aucun lien avec l'écran. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const L=node?require('clipper-lib'):root.ClipperLib,G=node?require('./geometrie'):root.MaquetteGeometrie,U=node?require('./union'):root.MaquetteUnion;
 const {add,sub,dot,cro,lg,uni,aire,valide,retrait}=G,ECH=10000;
 const ent=p=>p.map(a=>({X:Math.round(a[0]*ECH),Y:Math.round(a[1]*ECH)})),met=p=>p.map(a=>[a.X/ECH,a.Y/ECH]);

 /* ---------- retrait ---------- */
 const MINI=10,MUR=.15,POINTE=4; // surface d'un morceau gardé, en m² ; axe d'un mur de façade ; longueur d'une pointe, en retraits
 /* Un côté trop court pour porter un mur disparaît : ses voisins se prolongent jusqu'à se rejoindre. */
 function rogner(p){
  for(let g=p.length;g>0&&p.length>3&&!retrait(p,MUR);g--){
   const n=p.length;let k=0;p.forEach((a,i)=>{if(lg(sub(p[(i+1)%n],a))<lg(sub(p[(k+1)%n],p[k])))k=i});
   const a=p[(k-1+n)%n],b=p[k],c=p[(k+1)%n],d=p[(k+2)%n],l=lg(sub(c,b));if(l>1)break;
   const u=sub(b,a),v=sub(d,c),x=cro(u,v),t=Math.abs(x)>1e-6?cro(sub(c,a),v)/x:null,q=t===null?null:add(a,u,t),m=q&&lg(sub(q,b))<1?q:add(b,sub(c,b),.5);
   const r=p.filter((_,i)=>i!==(k+1)%n).map(z=>z===b?m:z);if(!valide(r))break;p=r;
  }
  return p;
 }
 /* Le même contour, en partant de son point le plus proche de q. */
 const depuis=(b,q)=>{const i=b.reduce((m,a,j)=>lg(sub(a,q))<lg(sub(b[m],q))-1e-6?j:m,0);return[...b.slice(i),...b.slice(0,i)]};
 /* Vrai si un contour ne se replie pas sur lui-même : aucun coin n'est posé sur un autre côté. */
 const franc=p=>{const n=p.length;return p.every((q,k)=>p.every((a,j)=>{if(j===k||(j+1)%n===k)return true;const v=sub(p[(j+1)%n],a),l=lg(v)||1,t=dot(sub(q,a),v)/l;return t<-1e-6||t>l+1e-6||Math.abs(cro(v,sub(q,a)))/l>1e-6}))};
 /* Le contour p en retrait de k mètres ; k peut être une liste, un retrait par côté. Rend les morceaux qui restent, du plus grand au plus petit ; aucun si rien ne tient.
  * Quand aucun côté ne disparaît, c'est le retrait simple, au millimètre. Sinon, tout ce qui est à moins de k d'une façade est retiré. */
 function retraits(p,k){
  const r=retrait(p,k);if(r&&franc(r))return[r];
  const n=p.length,de=i=>Array.isArray(k)?k[i]:k,q=p.map((a,i)=>{const u=uni(sub(p[(i+1)%n],a));return{a,b:p[(i+1)%n],u,v:[-u[1],u[0]],k:de(i)}}),bandes=[];
  q.forEach((f,i)=>{
   if(!(f.k>0))return;bandes.push([f.a,f.b,add(f.b,f.v,f.k),add(f.a,f.v,f.k)]);
   // Dans un angle rentrant, les deux bandes se rejoignent en pointe.
   const g=q[(i+1)%n];if(cro(f.u,g.u)<-1e-6&&g.k>0){const A=add(f.b,f.v,f.k),B=add(f.b,g.v,g.k),t=cro(sub(B,A),g.u)/cro(f.u,g.u),c=add(A,f.u,t);bandes.push(lg(sub(c,f.b))<POINTE*Math.max(f.k,g.k)?[f.b,B,c,A]:[f.b,B,A])}
  });
  const c=new L.Clipper(),x=new L.Paths();
  c.AddPath(ent(p),L.PolyType.ptSubject,true);c.AddPaths(bandes.map(b=>ent(aire(b)>0?b:b.slice().reverse())),L.PolyType.ptClip,true);
  c.Execute(L.ClipType.ctDifference,x,L.PolyFillType.pftNonZero,L.PolyFillType.pftNonZero);
  return x.map(met).filter(b=>aire(b)>=MINI).map(b=>rogner(U.lisser(b,.003))).filter(b=>valide(b)&&aire(b)>=MINI).sort((a,b)=>aire(b)-aire(a)).map(b=>depuis(b,p[0]));
 }

 /* ---------- toit à un versant par façade ---------- */
 const EPS=1e-6;
 /* Tous les versants ont la même pente : à la distance d des façades, le toit est à la hauteur d × pente. Le contour rétrécit
  * donc peu à peu, comme une vague ; chaque façade y balaie son versant. Rend :
  * bandes : les versants par tranches {i : numéro de la façade, a, b : ses bouts à la distance d0, c, d : les mêmes à la distance d1, d0, d1} ;
  * aretes : arêtes, noues et faîtages {p, q, dp, dq} ; max : distance du point le plus haut. */
 function balayer(p){
  const n=p.length,F=p.map((a,i)=>{const u=uni(sub(p[(i+1)%n],a));return{u,v:[-u[1],u[0]]}}),bandes=[],aretes=[];let max=0;
  const file=[{d:0,V:p.map((a,i)=>({p:a.slice(),i}))}]; // chaque point porte le numéro du côté qui en part
  const arete=(a,b,dp,dq)=>{if(lg(sub(a,b))>1e-4||Math.abs(dp-dq)>1e-4)aretes.push({p:a,q:b,dp,dq})};
  /* Vitesse d'un point, entre le côté i et le côté j. */
  const vitesse=(i,j)=>{const a=F[i].v,b=F[j].v,k=1+dot(a,b);return k<1e-9?null:[(a[0]+b[0])/k,(a[1]+b[1])/k]};
  /* Refermer une vague : côtés de longueur nulle, points repliés, points posés sur un autre côté. Rend les vagues qui restent. */
  function nettoyer(V,d){
   const reste=[],pile=[V];
   while(pile.length){
    let W=pile.pop(),change=true;
    while(change&&W.length>2){
     change=false;const m=W.length;
     for(let k=0;k<m&&!change;k++){ // un côté disparu
      const b=W[(k+1)%m];if(lg(sub(b.p,W[k].p))<EPS*20){W=W.filter((_,x)=>x!==k);change=true}
     }
     for(let k=0;k<m&&!change;k++){ // un point replié : les deux côtés se touchent, c'est un faîtage
      const a=W[(k-1+m)%m],o=W[k],c=W[(k+1)%m];if(dot(F[a.i].u,F[o.i].u)>-1+1e-7)continue;
      const x=lg(sub(o.p,a.p)),y=lg(sub(c.p,o.p));
      if(x<=y){arete(a.p,o.p,d,d);W=W.map(z=>z===o?{p:a.p,i:o.i}:z).filter(z=>z!==a)}else{arete(c.p,o.p,d,d);W=W.filter(z=>z!==o)}change=true;
     }
     boucle:for(let k=0;k<m&&!change;k++)for(let j=0;j<m;j++){ // un point posé sur un autre côté : la vague se coupe en deux
      if(j===k||(j+1)%m===k)continue;const q=W[k].p,a=W[j],b=W[(j+1)%m],l=lg(sub(b.p,a.p)),t=dot(sub(q,a.p),F[a.i].u);
      if(t<-EPS*20||t>l+EPS*20||Math.abs(dot(sub(q,a.p),F[a.i].v))>EPS*20)continue;
      if((j-k+m)%m===0)continue;const un=[],deux=[];
      for(let x=k;;x=(x+1)%m){un.push(W[x]);if(x===j)break}
      deux.push({p:q.slice(),i:a.i});for(let x=(j+1)%m;x!==k;x=(x+1)%m)deux.push(W[x]);
      if(un.length<2||deux.length<2)continue;
      pile.push(deux);W=un;change=true;break boucle;
     }
    }
    if(W.length===2)arete(W[0].p,W[1].p,d,d);
    else if(W.length>2&&Math.abs(aire(W.map(z=>z.p)))>1e-7)reste.push({d,V:W});
   }
   return reste;
  }
  for(let g=0;file.length&&g<40*n+200;g++){
   const {d,V}=file.pop(),m=V.length,v=V.map((z,k)=>vitesse(V[(k-1+m)%m].i,z.i));if(v.includes(null)){file.push(...nettoyer(V,d));continue}
   let dt=1e9;
   for(let k=0;k<m;k++){const u=F[V[k].i].u,l=dot(sub(V[(k+1)%m].p,V[k].p),u),r=dot(sub(v[(k+1)%m],v[k]),u);if(r<-1e-12)dt=Math.min(dt,Math.max(0,l/-r))}
   for(let k=0;k<m;k++){
    const av=V[(k-1+m)%m];if(cro(F[av.i].u,F[V[k].i].u)>-1e-9)continue; // seul un angle rentrant peut couper la vague
    for(let j=0;j<m;j++){
     if(j===k||(j+1)%m===k)continue;const a=V[j],b=(j+1)%m,f=F[a.i],s=dot(sub(V[k].p,a.p),f.v),r=dot(v[k],f.v)-1;if(r>-1e-12||s<-1e-6)continue;
     const t=Math.max(0,s/-r);if(t>=dt)continue;
     const q=add(V[k].p,v[k],t),x=dot(sub(q,add(a.p,v[j],t)),f.u),y=dot(sub(add(V[b].p,v[b],t),q),f.u);if(x>-1e-6&&y>-1e-6)dt=t;
    }
   }
   if(dt>1e8)break;const N=V.map((z,k)=>({p:add(z.p,v[k],dt),i:z.i})),e=d+dt;
   if(dt>1e-9)V.forEach((z,k)=>{
    const w=(k+1)%m;bandes.push({i:z.i,a:z.p,b:V[w].p,c:N[w].p,d:N[k].p,d0:d,d1:e});
    if(Math.abs(cro(F[V[(k-1+m)%m].i].u,F[z.i].u))>1e-4)arete(z.p,N[k].p,d,e);
   });
   max=Math.max(max,e);file.push(...nettoyer(N,e));
  }
  return{bandes,aretes,max};
 }
 const plat=b=>[b.a,b.b,b.c,b.d],couvert=t=>t.bandes.reduce((s,b)=>s+aire(plat(b)),0);
 /* Le toit d'un contour. Un contour aux côtés trop bien alignés peut tromper le balayage : il est alors refait avec des points déplacés de moins d'un millimètre. */
 function croupes(p){
  const S=aire(p);let bon=null;
  for(let k=0;k<6;k++){
   const q=k?p.map((a,i)=>[a[0]+Math.sin(i*7.3+k)*1e-4*k,a[1]+Math.cos(i*5.1+k)*1e-4*k]):p,t=balayer(q),e=Math.abs(couvert(t)-S)/S+(t.bandes.some(b=>aire(plat(b))<-1e-6)?1:0);
   if(!bon||e<bon.e)bon={...t,e};if(e<1e-4)break;
  }
  return bon;
 }
 /* Les façades de la vague à la distance d : {i, a, b}. */
 const front=(t,d)=>t.bandes.filter(b=>b.d0<=d&&d<b.d1).map(b=>{const k=(d-b.d0)/(b.d1-b.d0);return{i:b.i,a:add(b.a,sub(b.d,b.a),k),b:add(b.b,sub(b.c,b.b),k)}});
 /* Le contour élargi de k, pour un débord de toit. null si deux bords se croisent. */
 function elargi(p,k){
  const n=p.length,r=p.map((b,i)=>{const u=uni(sub(b,p[(i-1+n)%n])),v=uni(sub(p[(i+1)%n],b)),a=[u[1],-u[0]],c=[v[1],-v[0]],s=1+dot(a,c);return s<.05?null:add(b,[(a[0]+c[0])/s,(a[1]+c[1])/s],k)});
  if(r.includes(null)||!valide(r)||p.some((a,i)=>dot(sub(r[(i+1)%n],r[i]),sub(p[(i+1)%n],a))<=0))return null;return r;
 }
 const api={retraits,croupes,front,elargi,couvert,MINI};
 if(node)module.exports=api;else root.MaquetteToits=api;
})(typeof window==='undefined'?globalThis:window);
