/* Le contour propre d'un seul étage, et comment il suit celui du bâtiment (road book 9). Aucun lien avec l'écran.
 * Un étage modifié garde deux contours, en mètres : base, celui du bâtiment quand il a été modifié, et pts, le sien.
 * Tant que rien n'a changé dans le bâtiment, l'étage est pts. Ensuite, chaque avancée ou recul reste le même par rapport à la façade qui a bougé. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const G=node?require('./geometrie'):root.MaquetteGeometrie,V=node?require('./separer'):root.MaquetteSeparer;
 const {add,sub,dot,cro,lg,uni,tour,aire,valide,pied,morceaux,unContour,surface}=G;
 const MINI=1,ZERO=.002; // surface du plus petit étage, en m² ; écart en dessous duquel deux contours sont les mêmes, en mètres
 const suivant=(p,i)=>p[(i+1)%p.length],sens=(p,i)=>uni(sub(suivant(p,i),p[i])),dehors=u=>[u[1],-u[0]];

 /* Le déplacement sans déformation qui pose le contour a sur le contour b, ou null. Le premier point peut avoir changé. */
 function rigide(a,b){
  const n=a.length;if(n!==b.length||Math.abs(aire(a)-aire(b))>.05+aire(a)*1e-4)return null;
  let i=0;for(let k=1;k<n;k++)if(lg(sub(suivant(a,k),a[k]))>lg(sub(suivant(a,i),a[i]))+1e-6)i=k;
  for(let s=0;s<n;s++){
   const j=(i+s)%n,u=sens(a,i),v=sens(b,j),w=Math.atan2(cro(u,v),dot(u,v)),t=Math.abs(w)<1e-12?q=>add(q,sub(b[j],a[i])):q=>add(tour(sub(q,a[i]),w),b[j]);
   if(a.every((q,k)=>lg(sub(t(q),b[(k+s)%n]))<ZERO))return t;
  }
  return null;
 }
 /* Chaque côté du contour p, et la façade du contour base dont il vient : {k, d : de combien il est devant elle}, ou null.
  * Deux côtés pris à la même façade ne se recouvrent pas : le retour d'un décroché n'est pas une façade reculée. */
 function lignes(p,base){
  const l=p.map(()=>null),pris=base.map(()=>[]),c=[];
  p.forEach((a,j)=>{const b=suivant(p,j),L=lg(sub(b,a));if(L<.01)return;const u=uni(sub(b,a));base.forEach((e,k)=>{
   const f=suivant(base,k),M=lg(sub(f,e)),v=uni(sub(f,e));if(dot(u,v)<.9999)return;const t0=dot(sub(a,e),v),t1=dot(sub(b,e),v),x=Math.min(t1,M)-Math.max(t0,0);if(x<Math.min(.05,L/2,M/2))return;
   c.push({j,k,d:(dot(sub(a,e),dehors(v))+dot(sub(b,e),dehors(v)))/2,t0,t1,x});
  })});
  for(const e of c.sort((a,b)=>Math.abs(Math.abs(a.d)-Math.abs(b.d))<.001?b.x-a.x:Math.abs(a.d)-Math.abs(b.d))){
   if(l[e.j]||pris[e.k].some(([a,b])=>Math.min(b,e.t1)-Math.max(a,e.t0)>.02))continue;
   pris[e.k].push([e.t0,e.t1]);l[e.j]={k:e.k,d:Math.abs(e.d)<ZERO?0:e.d,t0:e.t0,t1:e.t1};
  }
  return l;
 }
 const memes=(a,b)=>a===b||(()=>{const x=morceaux(a),y=morceaux(b);return Math.abs(surface(a)-surface(b))<.02&&V.moins(x,y).concat(V.moins(y,x)).reduce((s,p)=>s+Math.abs(aire(p)),0)<.02})();
 const sain=(p,de)=>valide(p)&&aire(p)>=MINI&&(!de||p.length!==de.length||p.every((a,i)=>{const u=sub(suivant(de,i),de[i]);return lg(u)<.01||dot(u,sub(suivant(p,i),a))>0}));

 /* Le même nombre de coins : chaque façade de l'étage reste à la même distance de la façade du bâtiment dont elle vient. */
 function parFacades(base,pts,neuf){
  const n=base.length;if(n!==neuf.length)return null;const L=lignes(pts,base);
  // Un angle ajouté au milieu d'une façade droite, puis tiré : l'étage ne sait pas encore qu'elle a deux moitiés.
  if(base.some((_,k)=>!L.some(e=>e?.k===k)))return null;
  let s=0,min=Infinity;for(let k=0;k<n;k++){const x=base.reduce((t,a,i)=>t+lg(sub(a,neuf[(i+k)%n])),0);if(x<min-1e-9){min=x;s=k}}
  const de=k=>(k+s)%n,droite=({k,d})=>{const j=de(k),u=sens(neuf,j);return{a:add(neuf[j],dehors(u),d),u}},m=pts.length;
  const proche=q=>base.map((a,k)=>{const f=pied(q,a,suivant(base,k)),t=Math.max(0,Math.min(1,f.t));return[lg(sub(q,add(a,sub(suivant(base,k),a),t))),k]}).sort((a,b)=>a[0]-b[0])[0][1];
  const r=[];for(let i=0;i<m;i++){
   const q=pts[i],x=L[(i-1+m)%m],y=L[i];
   if(x&&y&&x.k!==y.k){const A=droite(x),B=droite(y),z=cro(A.u,B.u);if(Math.abs(z)>.02){r.push(add(A.a,A.u,cro(sub(B.a,A.a),B.u)/z));continue}}
   // Un point qui n'est pas à l'angle de deux façades garde sa place le long de la plus proche.
   const k=(y||x)?.k??proche(q),v=sens(base,k),d=dot(sub(q,base[k]),dehors(v)),f=add(q,dehors(v),-d),D=droite({k,d});r.push(add(D.a,D.u,dot(sub(f,D.a),D.u)));
  }
  return sain(r,pts)?r:null;
 }
 /* Un autre nombre de coins : ce que l'étage a en plus ou en moins suit la façade où il se trouve. */
 function parMorceaux(base,pts,neuf){
  const plus=V.moins([pts],[base]).filter(p=>aire(p)>.005),manque=V.moins([base],[pts]).filter(p=>aire(p)>.005),L=lignes(pts,base),N=lignes(neuf,base);
  const bord=(p,q,envers)=>p.flatMap((a,i)=>q.flatMap((e,k)=>{const b=suivant(p,i),f=suivant(q,k),u=uni(sub(f,e)),v=uni(sub(b,a));if(Math.abs(cro(u,v))>.01||dot(u,v)>0===envers||Math.abs(cro(u,sub(a,e)))>.01)return[];const M=lg(sub(f,e)),x=dot(sub(a,e),u),y=dot(sub(b,e),u),t0=Math.max(0,Math.min(x,y)),t1=Math.min(M,Math.max(x,y));return t1-t0>.05?[{k,t0,t1}]:[]}));
  const amener=(p,dehorsDe)=>{
   // Les façades dont vient ce morceau : celles que l'étage a poussées ou tirées, sinon toutes celles qu'il touche.
   const siens=new Set(bord(p,pts,!dehorsDe).map(e=>L[e.k]).filter(e=>e?.d).map(e=>e.k)),touche=bord(p,base,dehorsDe),l=siens.size?[...siens].map(k=>touche.find(e=>e.k===k)||{k,t0:-Infinity,t1:Infinity}):touche;if(!l.length)return null;
   let v=[0,0];const faits=[];
   for(const {k,t0,t1} of l){
    const d=N.filter(e=>e&&e.k===k&&Math.min(e.t1,t1)-Math.max(e.t0,t0)>.05).map(e=>e.d);if(!d.length||d.some(x=>Math.abs(x-d[0])>.01))return null;
    const w=dehors(sens(base,k)),deja=faits.find(f=>Math.abs(cro(f.w,w))<.02);if(deja){if(Math.abs(d[0]*dot(w,deja.w)-deja.d)>.01)return null;continue}faits.push({w,d:d[0]});v=add(v,w,d[0]);
   }
   return p.map(a=>add(a,v));
  };
  const P=plus.map(p=>amener(p,true)),M=manque.map(p=>amener(p,false));if(P.includes(null)||M.includes(null))return null;
  const r=V.moins(P.length?V.reunir([neuf,...P]):[neuf],M).filter(p=>Math.abs(aire(p))>.01);if(r.length!==1||aire(r[0])<=0)return null;
  const connus=[...neuf,...P.flat(),...M.flat()],c=r[0].map(q=>connus.find(a=>lg(sub(a,q))<.003)?.slice()||q);return sain(c)?V.depuis(V.remettre(c,neuf.filter(a=>V.surContour(c,a).d<.003)),neuf[0]):null;
 }
 /* Le contour pts, qui allait avec base, quand le bâtiment a maintenant le contour neuf. Rend {pts, fixe} ; fixe : la forme a trop changé, l'étage a gardé son contour. */
 function suivreUn(base,pts,neuf){
  if(base.length===neuf.length&&base.every((a,i)=>lg(sub(a,neuf[i]))<1e-9))return{pts};
  const t=rigide(base,neuf);if(t)return{pts:pts.map(t)};
  const r=parFacades(base,pts,neuf)||parMorceaux(base,pts,neuf);return r?{pts:r}:{pts,fixe:true};
 }
 const garde=new Map();
 /* La même chose pour un attique en plusieurs morceaux. */
 function suivre(base,pts,neuf){
  const k=JSON.stringify([base,pts,neuf]);if(garde.has(k))return garde.get(k);
  const b=morceaux(base),p=morceaux(pts),n=morceaux(neuf);let r;
  if(b.length===1&&n.length===1&&p.length===1)r=suivreUn(b[0],p[0],n[0]);
  else if(b.length===n.length&&b.length===p.length){const l=b.map((x,i)=>suivreUn(x,p[i],n[i]));r={pts:unContour(l.map(x=>x.pts)),...(l.some(x=>x.fixe)?{fixe:true}:{})}}
  else r=JSON.stringify(b)===JSON.stringify(n)?{pts}:{pts,fixe:true};
  if(garde.size>400)garde.clear();garde.set(k,r);return r;
 }
 /* Ce qui a bougé dans un étage : {k : la façade du bâtiment, j : celle de l'étage, d : avancée, ou recul si négatif}. */
 const ecarts=(base,pts)=>{const b=morceaux(base),r=[];let n=0,m=0;morceaux(pts).forEach((p,i)=>{const q=b[i]||b[0];for(const [j,e] of lignes(p,q).entries())if(e?.d&&Math.abs(e.d)>.004&&!r.some(x=>x.k===n+e.k&&Math.abs(x.d-e.d)<.004))r.push({k:n+e.k,j:m+j,d:e.d});n+=q.length;m+=p.length});return r.sort((a,b)=>a.k-b.k)};
 /* De combien l'étage c dépasse au plus de celui du dessous, en mètres. */
 function porteAFaux(c,sous){
  const s=morceaux(sous);let m=0;for(const p of V.moins(morceaux(c),s))if(aire(p)>.005)for(const a of p)m=Math.max(m,Math.min(...s.map(q=>V.surContour(q,a).d)));return m;
 }
 /* Les parties du segment ab qui sont dans le contour c : [début, fin] en mètres depuis a. */
 function dansContour(a,b,c){
  const L=lg(sub(b,a)),u=uni(sub(b,a)),ts=[0,L],ps=morceaux(c);if(L<1e-6)return[];
  for(const p of ps)p.forEach((e,i)=>{const v=sub(suivant(p,i),e),k=cro(u,v);if(Math.abs(k)<1e-9)return;const w=sub(e,a),t=cro(w,v)/k,s=cro(w,u)/k;if(t>0&&t<L&&s>=-1e-9&&s<=1+1e-9)ts.push(t)});
  ts.sort((x,y)=>x-y);const r=[];for(let i=0;i<ts.length-1;i++){const [x,y]=[ts[i],ts[i+1]];if(y-x<1e-4||!G.dedans(add(a,u,(x+y)/2),c))continue;if(r.length&&x-r.at(-1)[1]<1e-3)r.at(-1)[1]=y;else r.push([x,y])}
  return r;
 }
 /* Le contour c d'un étage coupé avec son bâtiment : parts, les deux morceaux du bâtiment ; a et b, les bouts du trait. Rend un contour par partie, ou null s'il n'y a rien de ce côté.
  * Ce qui avance hors du bâtiment va à la partie qu'il touche ; de part et d'autre du trait s'il touche les deux. */
 function couper(c,parts,a,b){
  const u=uni(sub(b,a)),v=[-u[1],u[0]],loin=1e4,cote=k=>[add(a,u,-loin),add(a,u,loin),add(add(a,u,loin),v,k*loin),add(add(a,u,-loin),v,k*loin)],demi=[1,-1].map(k=>{const q=cote(k);return aire(q)<0?q.reverse():q});
  const gauche=parts.map(p=>{const s=demi.map(q=>V.commun([p],[q],.001).reduce((t,x)=>t+aire(x),0));return s[0]>=s[1]?0:1}),r=parts.map(p=>V.commun(morceaux(c),[p],.001));
  for(const x of V.moins(morceaux(c),parts).filter(p=>aire(p)>.0005)){
   const t=parts.map(p=>V.touche(x,p));if(t[0]!==t[1]){r[t[0]?0:1].push(x);continue}
   if(gauche[0]===gauche[1])return[null,null];parts.forEach((_,i)=>r[i].push(...V.commun([x],[demi[gauche[i]]],.001)));
  }
  const pres=[...morceaux(c).flat(),...parts.flat(),a,b];
  return r.map((l,i)=>{const m=l.length?V.reunir(l).filter(p=>aire(p)>.02).map(p=>V.depuis(p.map(q=>pres.find(e=>lg(sub(e,q))<.003)?.slice()||q),parts[i][0])):[];return m.length?unContour(m):null});
 }
 /* ---------- s'aligner sur l'étage du dessous ou du dessus ----------
  * voisins : [{i : le niveau, c : son contour}], celui du dessous d'abord. pres(p, q) : ces deux points sont-ils assez proches, dans la maquette ou à l'écran ?
  * Les deux rendent null si rien n'est assez proche, sinon ce qui remplace le geste, le niveau visé et les façades à montrer. */
 const PRESQUE=Math.sin(Math.PI/180),coins=voisins=>voisins.flatMap(v=>morceaux(v.c).flatMap(p=>p.map((a,k)=>({i:v.i,a,b:suivant(p,k)})).filter(e=>lg(sub(e.b,e.a))>.02)));
 /* Le côté k du contour p, poussé de d mètres : seulement devant une façade presque parallèle, tournée du même côté. */
 function alignerCote(p,k,d,voisins,pres){
  const A=p[k],B=suivant(p,k),l=lg(sub(B,A)),u=uni(sub(B,A)),nr=dehors(u),m=add(G.mil(A,B),nr,d);let r=null;
  for(const e of coins(voisins)){
   const w=uni(sub(e.b,e.a));if(dot(w,u)<0||Math.abs(cro(w,u))>=PRESQUE)continue;
   const x=dot(sub(e.a,A),u),y=dot(sub(e.b,A),u);if(Math.min(y,l)-Math.max(x,0)<.02)continue;
   const t=dot(sub(add(e.a,w,dot(sub(m,e.a),w)),m),nr),q=add(m,nr,t);if(pres(m,q)&&(!r||Math.abs(t)<r.t-1e-6))r={t:Math.abs(t),e,w};
  }
  return r&&{p:G.propre(G.pousser(p,k)(0,[r.e.a,r.w])),i:r.e.i,sur:[r.e.a,r.e.b]};
 }
 /* Un coin amené en q : sur un coin, sinon dans le prolongement d'une façade, ou là où deux prolongements se croisent. */
 function alignerCoin(q,voisins,pres){
  const l=coins(voisins),loin=x=>lg(sub(x,q));let r=null;
  for(const e of l)if(pres(q,e.a)&&(!r||loin(e.a)<loin(r.q)-1e-6))r={q:e.a.slice(),i:e.i,sur:[e.a,e.a]};
  if(r)return r;const p=l.map(e=>({e,q:pied(q,e.a,e.b).p})).filter(x=>pres(q,x.q)).sort((x,y)=>Math.abs(loin(x.q)-loin(y.q))<1e-6?0:loin(x.q)-loin(y.q));if(!p.length)return null;
  const {e}=p[0],w=uni(sub(e.b,e.a));let c=p[0].q;
  for(const {e:f} of p.slice(1)){const v=uni(sub(f.b,f.a)),k=cro(w,v);if(Math.abs(k)<.1)continue;const x=add(e.a,w,cro(sub(f.a,e.a),v)/k);if(pres(q,x)){c=x;break}}
  return{q:c,i:e.i,sur:[e.a,e.b]};
 }
 const api={MINI,alignerCote,alignerCoin,suivre,ecarts,lignes,memes,porteAFaux,dansContour,couper};
 if(node)module.exports=api;else root.MaquetteEtages=api;
})(typeof window==='undefined'?globalThis:window);
