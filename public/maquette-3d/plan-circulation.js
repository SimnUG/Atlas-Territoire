/* Paliers d'un niveau, pour n'importe quelle forme de bâtiment : où passer, où mettre l'escalier,
 * et quelle place il reste entre le palier et chaque façade. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {add,sub,dot,cro,lg,uni,aire,dans,mil,pied}=node?require('./geometrie'):root.MaquetteGeometrie,C=node?require('./plan-calculs'):root.PlanCalculs,L=node?require('clipper-lib'):root.ClipperLib;
 const {ctUnion,ctIntersection,ctDifference}=L.ClipType;
 const PALIER=1.65,FACADE=.15; // largeur du palier entre axes des murs ; demi-épaisseur de la façade
 const DMIN=4.1,DMAX=8.8;      // profondeur d'un logement, du palier à la façade
 const NOYAU={l:4.9,p:4.95},COUCHE={l:7.1,p:2.7}; // escalier et ascenseur : droit au palier, ou le long du palier

 /* ---------- place libre devant une ligne ---------- */
 const repere=(O,U,V)=>({O,U,V,de:p=>{const d=sub(p,O);return[dot(d,U),dot(d,V)]},vers:(u,v)=>add(add(O,U,u),V,v)});
 /* Les murs communs avec une autre partie du bâtiment, en segments [a, b] : ni fenêtre ni porte n'y va. Posés le temps d'un calcul. */
 let aveugles=[];const murer=l=>{aveugles=l};
 /* « Le même bâtiment » (road book 9) : l'escalier neuf doit tenir dans la partie la plus haute. haute : ses contours, ou null. */
 let haute=null;const tenir=l=>{haute=l},permis=l=>!haute||l.every(p=>haute.some(c=>dans(p,c)));
 const ecart=(p,f)=>lg(sub(f.p,p));
 const cachee=(p,jeu=.1)=>aveugles.some(([a,b])=>{const f=pied(p,a,b);return ecart(p,f)<jeu&&f.t>-.01&&f.t<1.01});
 /* Un côté du bâtiment, coupé là où commence et finit un mur commun. */
 const trancher=(a,b)=>{const L=lg(sub(b,a)),t=[0,1];for(const s of aveugles)for(const q of s){const f=pied(q,a,b);if(ecart(q,f)<.05&&f.t*L>.05&&f.t*L<L-.05)t.push(f.t)}t.sort((x,y)=>x-y);return t.slice(1).map((y,i)=>[add(a,sub(b,a),t[i]),add(a,sub(b,a),y)])};
 /* Pour chaque abscisse u de la ligne : le premier intervalle libre [b,d] devant elle. groupes[0] est le bâtiment, les
  * autres sont des obstacles, d'un ou de plusieurs contours. fac : l'intervalle finit sur une façade. sol : il part de la ligne elle-même. */
 function profil(R,groupes,ua,ub){
  const S=[],us=[ua,ub];
  groupes.forEach((x,g)=>{for(const p of Array.isArray(x[0]?.[0])?x:[x])for(let i=0;i<p.length;i++)for(const [pa,pb] of g||!aveugles.length?[[p[i],p[(i+1)%p.length]]]:trancher(p[i],p[(i+1)%p.length])){const a=R.de(pa),b=R.de(pb);S.push([a[0],a[1],b[0],b[1],g,!g&&aveugles.length>0&&cachee(mil(pa,pb))]);if(a[0]>ua&&a[0]<ub)us.push(a[0]);if(a[1]*b[1]<0){const z=a[0]-a[1]*(b[0]-a[0])/(b[1]-a[1]);if(z>ua&&z<ub)us.push(z)}}});
  us.sort((a,b)=>a-b);
  const n=groupes.length,etat=new Uint8Array(n),zv=[],zg=[],zm=[];
  const lire=u=>{
   let nb=0;
   for(let i=0;i<S.length;i++){ // où la verticale u croise chaque contour, de bas en haut
    const s=S[i];if((s[0]>u)===(s[2]>u))continue;const v=s[1]+(s[3]-s[1])*(u-s[0])/(s[2]-s[0]);
    let j=nb++;while(j>0&&zv[j-1]>v){zv[j]=zv[j-1];zg[j]=zg[j-1];zm[j]=zm[j-1];j--}zv[j]=v;zg[j]=s[4];zm[j]=s[5];
   }
   etat.fill(0);let pris=0,b=null,i=0;
   const passer=g=>{etat[g]^=1;if(g)pris+=etat[g]?1:-1};
   while(i<nb&&zv[i]<=2e-3)passer(zg[i++]);
   if(etat[0]&&!pris)b=0;
   for(;i<nb;i++){
    const l=etat[0]&&!pris;passer(zg[i]);const m=etat[0]&&!pris;
    if(l&&!m){let fac=zg[i]===0&&!zm[i];for(let j=0;j<nb&&!fac;j++)fac=zg[j]===0&&!zm[j]&&Math.abs(zv[j]-zv[i])<.003;return{b,d:zv[i],fac}}
    if(!l&&m)b=zv[i];
   }
   return null;
  };
  const r=[];
  for(let i=1;i<us.length;i++){
   const a=us[i-1],b=us[i];if(b-a<.008)continue;const e=Math.min(1e-3,(b-a)/4),x=lire(a+e),y=lire(b-e);
   r.push(!x||!y?{a,b,vide:true}:{a,b,ba:x.b,bb:y.b,da:x.d,db:y.d,fac:x.fac&&y.fac,sol:!x.b&&!y.b});
  }
  return r;
 }
 /* Une bande : des tranches qui se suivent entre une ligne et la façade. porte : partie de la ligne qui touche le palier. */
 function bande(R,segs,porte){
  const u0=segs[0].a,u1=segs.at(-1).b,B={...R,segs,u0,u1,porte};
  const seg=u=>{for(const s of segs)if(u<=s.b)return s;return segs.at(-1)},entre=(s,k,u)=>s[k+'a']+(s[k+'b']-s[k+'a'])*Math.max(0,Math.min(1,(u-s.a)/(s.b-s.a)));
  B.d=u=>entre(seg(u),'d',u);B.b=u=>entre(seg(u),'b',u);
  const parcourir=(x,y,f)=>{let t=0;for(const s of segs){const a=Math.max(x,s.a),b=Math.min(y,s.b);if(b-a>1e-9)t+=f(s,a,b)}return t};
  /* Surface entre la ligne v=r et la façade, de x à y. */
  B.surface=(x,y,r=0)=>parcourir(x,y,(s,a,b)=>(Math.max(0,entre(s,'d',a)-Math.max(r,entre(s,'b',a)))+Math.max(0,entre(s,'d',b)-Math.max(r,entre(s,'b',b))))/2*(b-a));
  B.facade=(x,y)=>parcourir(x,y,(s,a,b)=>Math.hypot(b-a,entre(s,'d',b)-entre(s,'d',a)));
  B.mini=(x,y)=>{let m=99;parcourir(x,y,(s,a,b)=>{m=Math.min(m,entre(s,'d',a),entre(s,'d',b));return 0});return m};
  B.sol=(x,y)=>{let ok=true;parcourir(x,y,(s,a,b)=>{if(!s.sol&&b-a>.02)ok=false;return 0});return ok};
  /* Morceaux de façade droits, de x à y. */
  B.pans=(x,y)=>{const r=[];parcourir(x,y,(s,a,b)=>{const p={a,b,da:entre(s,'d',a),db:entre(s,'d',b)},q=r.at(-1);if(q&&Math.abs(q.b-a)<.01&&Math.abs(q.db-p.da)<.01&&Math.abs((q.db-q.da)/(q.b-q.a)-(p.db-p.da)/(b-a))<.01){q.b=b;q.db=p.db}else r.push(p);return 0});return r};
  return B;
 }
 /* La même bande, commencée r mètres plus loin : le palier s'élargit devant un logement moins profond. */
 const reculee=(B,r)=>bande(repere(B.vers(0,r),B.U,B.V),B.segs.map(s=>({...s,ba:Math.max(0,s.ba-r),bb:Math.max(0,s.bb-r),da:Math.max(0,s.da-r),db:Math.max(0,s.db-r)})),B.porte);

 /* ---------- paliers ---------- */
 const coin=(s,u,v)=>add(add(s.O,s.U,u),s.V,v),rect=(s,a=s.a,b=s.b)=>[coin(s,a,0),coin(s,b,0),coin(s,b,PALIER),coin(s,a,PALIER)];
 const reculer=(V,x)=>[V[0]*x,V[1]*x];
 /* Directions du bâtiment, à 90° près, de la plus présente à la moins présente. */
 function directions(p,noyau){
  const l=[];const noter=(u,n)=>{const w=((Math.atan2(u[1],u[0])%(Math.PI/2))+Math.PI/2)%(Math.PI/2),d=l.find(x=>Math.min(Math.abs(x.w-w),Math.PI/2-Math.abs(x.w-w))<.035);if(d)d.n+=n;else l.push({w,u,n})};
  p.forEach((a,i)=>{const v=sub(p[(i+1)%p.length],a);noter(uni(v),lg(v))});
  if(noyau)noter(noyau.U,30);
  const t=l.reduce((s,x)=>s+x.n,0);return l.sort((a,b)=>b.n-a.n).filter((x,i)=>!i||x.n>t*.1).slice(0,3).map(x=>x.u);
 }
 /* Places possibles d'un palier dans la direction U : au milieu de deux façades, le long d'une façade, ou à bonne distance d'elle. */
 function lignes(I,U,noyau){
  const V=[-U[1],U[0]],bas=[],haut=[],t=[];let n=0;
  I.forEach((a,i)=>{const b=I[(i+1)%I.length],u=uni(sub(b,a)),v=dot(a,V);t.push(v);if(Math.abs(cro(u,U))<.03&&lg(sub(b,a))>2){n+=lg(sub(b,a));(dot(u,U)>0?bas:haut).push((v+dot(b,V))/2)}});
  const r=[];const ajouter=(v,bonus=0)=>{const d=r.find(x=>Math.abs(x.v-v)<.12);if(d)d.bonus=Math.max(d.bonus,bonus);else r.push({v,bonus})};
  if(noyau){const w=noyau.p.map(q=>dot(q,V)),a=Math.min(...w),b=Math.max(...w);for(const q of noyau.portes)if(Math.abs(dot(q.n,V))>.9){const s=dot(q.p,V);ajouter(dot(q.n,V)>0?s:s-PALIER,25)}ajouter(a-PALIER,5);ajouter(b,5)}
  for(const b of bas)for(const h of haut)if(h-b>2*DMIN+PALIER-.05&&h-b<2*DMAX+PALIER)ajouter((b+h-PALIER)/2);
  for(const b of bas){ajouter(b);ajouter(b+7.2)}for(const h of haut){ajouter(h-PALIER);ajouter(h-PALIER-7.2)}
  const p=Math.min(...t),q=Math.max(...t);if(r.length<4||n<.55*I.reduce((s,a,i)=>s+lg(sub(I[(i+1)%I.length],a)),0)){const pas=Math.max(.8,(q-p)/24);for(let v=p+pas;v<q-PALIER;v+=pas)ajouter(v)}
  return{V,l:r};
 }
 /* Morceaux de palier possibles sur une ligne : là où toute sa largeur est libre. */
 function cordes(groupes,U,V,v,ua,ub){
  const O=reculer(V,v),R=repere(add(O,V,.004),U,V),r=[];
  for(const s of profil(R,groupes,ua,ub)){
   if(s.vide||!s.sol||Math.min(s.da,s.db)<PALIER-.02){if(!s.vide&&s.sol&&Math.max(s.da,s.db)>PALIER){const t=(PALIER-.01-s.da)/(s.db-s.da),m=s.a+(s.b-s.a)*t,p=s.da>s.db?{a:s.a,b:m}:{a:m,b:s.b};const q=r.at(-1);if(q&&p.a-q.b<.01)q.b=p.b;else r.push(p)}continue}
   const q=r.at(-1);if(q&&s.a-q.b<.01)q.b=s.b;else r.push({a:s.a,b:s.b});
  }
  return r.filter(x=>x.b-x.a>1.4).map(x=>({O,U,V,a:x.a,b:x.b}));
 }
 /* La partie d'un palier qui longe une façade parallèle : au-delà, un autre palier tourne avec le bâtiment. */
 function longer(s,groupes){
  let a=1e9,b=-1e9;
  for(const [O,V] of [[add(s.O,s.V,PALIER),s.V],[s.O,reculer(s.V,-1)]])for(const x of profil(repere(O,s.U,V),groupes,s.a,s.b))if(!x.vide&&x.fac&&Math.abs(x.db-x.da)<.06*(x.b-x.a)&&x.b-x.a>1.5&&x.da>2.6&&x.da<DMAX+.4){a=Math.min(a,x.a);b=Math.max(b,x.b)}
  return b-a>4&&(a>s.a+1.5||b<s.b-1.5)?{...s,a:Math.max(s.a,a-(a>s.a+1.5?PALIER/2:0)),b:Math.min(s.b,b+(b<s.b-1.5?PALIER/2:0)),court:true}:null;
 }
 /* Surface que ce palier desservirait des deux côtés, sans compter ce qui l'est déjà. */
 function gain(s,groupes){
  let g=-(s.b-s.a)*PALIER*.5;
  for(const [O,V] of [[add(s.O,s.V,PALIER),s.V],[s.O,reculer(s.V,-1)]])for(const x of profil(repere(O,s.U,V),groupes,s.a,s.b)){
   if(x.vide||!x.fac||!x.sol)continue;const d=(x.da+x.db)/2;g+=(x.b-x.a)*(d<2.6||d>DMAX+.4?0:d<DMIN-.02?d*.3:d>DMAX?DMAX*.6:d-.3);
  }
  return g;
 }
 const zones=(s,groupes)=>[[add(s.O,s.V,PALIER),s.V],[s.O,reculer(s.V,-1)]].flatMap(([O,V])=>{const R=repere(O,s.U,V);return profil(R,groupes,s.a,s.b).filter(x=>!x.vide&&x.fac&&x.sol&&Math.min(x.da,x.db)>=2.6&&Math.max(x.da,x.db)<=DMAX+.4).map(x=>[R.vers(x.a,0),R.vers(x.b,0),R.vers(x.b,x.db),R.vers(x.a,x.da)])});
 const milieu=(s,u=(s.a+s.b)/2)=>coin(s,u,PALIER/2);
 const touchent=(s,t)=>C.clip(ctIntersection,[rect(s,s.a-.03,s.b+.03)],[rect(t,t.a-.03,t.b+.03)]).some(p=>Math.abs(aire(p))>.02);
 /* Prolonger un palier jusqu'à l'axe de celui qu'il rejoint. */
 function rejoindre(s,l){
  for(const c of l){
   const k=cro(s.U,c.U);if(Math.abs(k)<.2)continue;const m=milieu(s,0),w=sub(milieu(c,0),m),u=cro(w,c.U)/k,x=cro(w,s.U)/k;
   if(x<c.a-PALIER||x>c.b+PALIER)continue;if(u>s.b&&u-s.b<3.2)s.b=u;else if(u<s.a&&s.a-u<3.2)s.a=u;
  }
 }
 /* Un bâtiment compact tient presque dans un rond ou un carré : plot, pentagone… */
 const compact=I=>{const c=I.reduce((s,p)=>add(s,p,1/I.length),[0,0]);return Math.max(...I.map(p=>lg(sub(p,c))))**2<aire(I)*.72};
 /* Direction dans laquelle le bâtiment est le plus long. */
 function axe(I,c){let a=0,b=0,d=0;I.forEach((p,i)=>{const q=I[(i+1)%I.length],l=lg(sub(q,p)),w=sub(add(p,sub(q,p),.5),c);a+=l*w[0]*w[0];b+=l*w[1]*w[1];d+=l*w[0]*w[1]});const t=Math.atan2(2*d,a-b)/2;return[Math.cos(t),Math.sin(t)]}
 /* Distance moyenne d'un point à la façade, dans une direction. */
 const portee=(I,c,u)=>{const n=[-u[1],u[0]],d=[-3,-1,1,3].map(k=>{const o=add(c,n,k);let m=99;I.forEach((a,i)=>{const e=sub(I[(i+1)%I.length],a),x=cro(u,e);if(Math.abs(x)<1e-9)return;const w=sub(a,o),t=cro(w,e)/x,s=cro(w,u)/x;if(t>0&&s>=0&&s<=1)m=Math.min(m,t)});return m});return d.reduce((s,x)=>s+x,0)/4};
 /* Un palier tout autour de l'escalier : pour les plots et les formes compactes, logements sur tout le tour. */
 function anneaux(I,c,dirs,groupes,noyau){
  const r=[],vus=[];
  for(const u of dirs)for(const U of noyau?[noyau.U]:[u,[-u[1],u[0]]]){
   if(vus.some(x=>Math.abs(dot(x,U))>.999))continue;vus.push(U);const V=[-U[1],U[0]];let b;
   if(noyau){const x=noyau.p.map(p=>dot(p,U)),y=noyau.p.map(p=>dot(p,V));b=[Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)]}
   else{ // dans un bâtiment très large, le palier s'écarte pour que les logements gardent une bonne profondeur
    const cote=(u,l)=>{const m=dot(c,u),a=m-portee(I,c,reculer(u,-1))+8.4+PALIER,z=m+portee(I,c,u)-8.4-PALIER;return z-a>l?[a,z]:[m-l/2,m+l/2]};
    b=[...cote(U,NOYAU.l),...cote(V,NOYAU.p)];
   }
   const P=PALIER,l=[[U,V,b[2]-P,b[0]-P,b[1]+P],[U,V,b[3],b[0]-P,b[1]+P],[V,reculer(U,-1),-b[0],b[2]-P,b[3]+P],[V,reculer(U,-1),-b[1]-P,b[2]-P,b[3]+P]]
    .flatMap(([d,v,t,x,y])=>cordes(groupes,d,v,t,x,y).filter(s=>s.b-s.a>y-x-.1));
   if(l.length<4)continue;const O=add(reculer(U,b[1]),V,b[2]);
   r.push({l,n:noyau?null:{R:repere(O,reculer(U,-1),V),u:0,f:NOYAU}});
  }
  return r;
 }
 /* Un palier par aile : une aile est comprise entre deux façades parallèles qui se font face. */
 function parAiles(I,groupes){
  const n=I.length,E=I.map((a,i)=>{const b=I[(i+1)%n];return{i,a,b,u:uni(sub(b,a)),l:lg(sub(b,a))}}),l=[];
  for(const e of E)for(const f of E){
   if(f.i<=e.i||e.l<4||f.l<4||dot(e.u,f.u)>-.985)continue;
   const U=uni(sub(e.u,f.u)),V=[-U[1],U[0]],R=repere(e.a,U,V),q=[e.a,e.b,f.b,f.a].map(R.de),a=Math.max(Math.min(q[0][0],q[1][0]),Math.min(q[2][0],q[3][0])),b=Math.min(Math.max(q[0][0],q[1][0]),Math.max(q[2][0],q[3][0]));
   const w0=(q[0][1]+q[1][1])/2,w1=(q[2][1]+q[3][1])/2,w=w1-w0;if(b-a<4.5||w<6||w>2*DMAX+PALIER+.3)continue;
   if([.1,.3,.5,.7,.9].some(t=>[.1,.5,.9].some(v=>!dans(R.vers(a+(b-a)*t,w0+w*v),I))))continue;
   l.push({R,U,V,a,b,w0,w1,w,x:(b-a)*w,p:[R.vers(a,w0),R.vers(b,w0),R.vers(b,w1),R.vers(a,w1)]});
  }
  l.sort((a,b)=>b.x-a.x);const ailes=[];
  for(const x of l)if(!ailes.some(y=>C.clip(ctIntersection,[x.p],[y.p]).reduce((s,p)=>s+Math.abs(aire(p)),0)>.35*x.x))ailes.push(x);
  if(ailes.length<2)return[];
  const r=[];
  for(const cote of [0,1]){
   const s=ailes.map(x=>{
    const v=x.w>=2*DMIN+PALIER-.05?(x.w0+x.w1-PALIER)/2:cote?x.w1-PALIER:x.w0,c=(x.a+x.b)/2,O=x.R.vers(0,v),k=cordes(groupes,x.U,x.V,dot(O,x.V),-200,200).map(s=>({...s,m:dot(sub(x.R.vers(c,v),s.O),x.U)})).find(s=>s.m>s.a&&s.m<s.b);
    if(!k)return null;const a=k.m-(x.b-x.a)/2,b=k.m+(x.b-x.a)/2,g=a-k.a<3.5,h=k.b-b<3.5;return{O:k.O,U:k.U,V:k.V,a:g?k.a:a,b:h?k.b:b,min:k.a,max:k.b,libre:[g,h]};
   }).filter(Boolean);
   if(s.length<2)continue;const pris=[s[0]],reste=s.slice(1);
   while(reste.length){ // relier chaque palier au plus proche de ceux qui le sont déjà
    let m=null;for(const x of reste)for(const y of pris){
     const k=cro(x.U,y.U);if(Math.abs(k)<.15)continue;const w=sub(milieu(y,0),milieu(x,0)),i=cro(w,y.U)/k,j=cro(w,x.U)/k;
     if(i<x.min-.5||i>x.max+.5||j<y.min-.5||j>y.max+.5)continue;const d=Math.max(0,x.a-i,i-x.b)+Math.max(0,y.a-j,j-y.b);if(d<14&&(!m||d<m.d))m={x,y,i,j,d};
    }
    if(!m)break;const {x,y,i,j}=m,e=PALIER/2;x.a=Math.max(x.min,Math.min(x.a,i-(i<x.a?e:0)));x.b=Math.min(x.max,Math.max(x.b,i+(i>x.b?e:0)));y.a=Math.max(y.min,Math.min(y.a,j-(j<y.a?e:0)));y.b=Math.min(y.max,Math.max(y.b,j+(j>y.b?e:0)));pris.push(x);reste.splice(reste.indexOf(x),1);
   }
   if(pris.length>1)r.push(pris.map(({O,U,V,a,b})=>({O,U,V,a,b})));
  }
  return r;
 }
 /* Les réseaux de paliers à essayer, le plus prometteur d'abord. */
 function reseaux(I,noyau,gardes,plus=3){
  const U0=directions(I,noyau),obst=gardes.map(g=>g.face),groupes=[I,...obst],r=Math.max(...I.map(p=>lg(p)))+5,tout=[];
  const cx=I.reduce((s,p)=>add(s,p,1/I.length),[0,0]),R=Math.max(...I.map(p=>lg(sub(p,cx))))+2;
  for(const u of U0)for(const U of [u,[-u[1],u[0]]]){const {V,l}=lignes(I,U,noyau),c=dot(cx,U);for(const {v,bonus} of l)tout.push({U,V,v,bonus,ua:c-R,ub:c+R})}
  const chercher=(paliers,pris,contact)=>{
   const l=[],g=[...groupes,...paliers.map(s=>rect(s))];
   // Un palier peut se prolonger ; un second palier trop près du premier gâcherait la place entre les deux.
   const suite=contact?paliers.map(p=>{const v=dot(p.O,p.V),x=dot(milieu(p),p.U);return{U:p.U,V:p.V,v,bonus:6,ua:x-60,ub:x+60,suite:true}}):[];
   const colle=s=>paliers.some(p=>Math.abs(cro(p.U,s.U))<.2&&Math.abs(dot(sub(milieu(s),milieu(p)),p.V))<6&&(x=>Math.min(...x)<p.b-1&&Math.max(...x)>p.a+1)([s.a,s.b].map(u=>dot(sub(milieu(s,u),p.O),p.U))));
   for(const c of [...suite,...tout])for(const s of cordes(g,c.U,c.V,c.v,c.ua,c.ub).flatMap(s=>{const t=longer(s,groupes);return t?[s,t]:[s]})){
    if(s.b-s.a<2.5||contact&&(!paliers.some(p=>touchent(s,p))||!c.suite&&colle(s)))continue;
    const x=gain(s,[...g,...pris])+(noyau&&noyau.portes.some(q=>{const w=sub(add(q.p,q.n,.4),s.O),a=dot(w,s.U),b=dot(w,s.V);return b>0&&b<PALIER&&a>s.a&&a<s.b})?c.bonus:0);if(x>18)l.push({s,x});
   }
   return l.sort((a,b)=>b.x-a.x);
  };
  const premiers=[];for(const {s,x} of chercher([],[],false)){if(premiers.length>=plus)break;if(!premiers.some(p=>Math.abs(cro(p.s.U,s.U))<.05&&Math.abs(dot(sub(p.s.O,s.O),s.V))<1.2&&Math.abs(p.s.a-s.a)<3&&Math.abs(p.s.b-s.b)<3))premiers.push({s,x})}
  const departs=premiers.map(({s})=>({l:[{...s}]})),rond=compact(I);
  if(rond)departs.unshift(...anneaux(I,cx,[...U0.slice(0,2),axe(I,cx)],groupes,noyau).slice(0,3).flatMap(d=>[d,{l:d.l.map(s=>({...s})),n:d.n,seul:true}]));
  else departs.unshift(...parAiles(I,groupes).map(l=>({l})));
  return departs.map(({l,n,seul})=>{
   const pris=l.flatMap(s=>zones(s,groupes));if(n)l.neuf=n;if(seul){l.seul=true;return l}
   for(let i=l.length;i<8;i++){
    const m=chercher(l,pris,true)[0];if(!m||m.x<26)break;const n={...m.s};pris.push(...zones(n,[...groupes,...l.map(q=>rect(q)),...pris]));rejoindre(n,l);l.push(n);
   }
   return l;
  });
 }

 /* ---------- escalier et ascenseur ---------- */
 /* Contour des pièces gardées et leurs portes, avec la direction vers l'extérieur. */
 function noyauDe(gardes){
  const l=gardes.filter(g=>g.coeur);if(!l.length)return null;const p=l.flatMap(g=>g.face),portes=[];
  for(const g of l)for(const o of g.ouvertures){if(!/porte|coulissante|ouvert/.test(o.type))continue;const n=[-o.u[1],o.u[0]],s=dans(add(o.p,n,.3),g.face)?-1:1,q=add(o.p,n,.3*s);if(!l.some(x=>x!==g&&dans(q,x.face)))portes.push({p:o.p,n:[n[0]*s,n[1]*s],g})}
  const e=l.flatMap(g=>g.face.map((a,i)=>sub(g.face[(i+1)%g.face.length],a))).sort((a,b)=>lg(b)-lg(a))[0];
  return{p,portes,U:portes[0]?[portes[0].n[1],-portes[0].n[0]]:uni(e)};
 }
 /* Relier l'escalier gardé aux paliers, en passant autour de lui si besoin. Rend null si c'est impossible. */
 function raccorder(l,noyau,I,gardes){
  if(!noyau||!noyau.portes.length)return l;
  const groupes=[I,...gardes.map(g=>g.face)],devant=(s,q)=>{const w=sub(add(q.p,q.n,.4),s.O),a=dot(w,s.U),b=dot(w,s.V);return b>.05&&b<PALIER-.05&&a>s.a-.05&&a<s.b+.05};
  const porte=noyau.portes.find(q=>/^escalier/i.test(q.g.nom))||noyau.portes[0];if(l.some(s=>devant(s,porte)))return l;
  const U=noyau.U,V=[-U[1],U[0]],x=noyau.p.map(p=>dot(p,U)),y=noyau.p.map(p=>dot(p,V)),cadre=[Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)];
  const tours=[[U,V,cadre[2]-PALIER,cadre[0],cadre[1]],[U,V,cadre[3],cadre[0],cadre[1]],[V,reculer(U,-1),-cadre[0],cadre[2],cadre[3]],[V,reculer(U,-1),-cadre[1]-PALIER,cadre[2],cadre[3]]]
   .flatMap(([u,v,t,a,b])=>cordes(groupes,u,v,t,a-30,b+30).filter(s=>s.a<b-.3&&s.b>a+.3).map(s=>({...s,a:Math.max(s.a,a-PALIER-.02),b:Math.min(s.b,b+PALIER+.02),tour:true})));
  const depart=tours.find(s=>devant(s,porte));if(!depart)return null;
  // De proche en proche depuis la porte de l'escalier : le plus court chemin vers chaque palier.
  const noeuds=[...tours,...l],de=new Map([[depart,null]]),file=[depart];
  while(file.length){const s=file.shift();for(const t of noeuds)if(!de.has(t)&&touchent(s,t)){de.set(t,s);file.push(t)}}
  const garde=new Set([depart]);let relies=0;for(const s of l){if(!de.has(s))continue;relies++;for(let t=s;t;t=de.get(t))garde.add(t)}
  return relies||!l.length?[...garde]:null;
 }
 /* Places possibles d'un escalier neuf : un recoin sans façade s'il y en a un, sinon dans une bande, plutôt au milieu. */
 function placesNoyau(l,I,gardes,K,etages=[]){
  const r=[],groupes=[I,K,...gardes.map(g=>g.face)],c=I.reduce((s,p)=>add(s,p,1/I.length),[0,0]);
  for(const k of K)k.forEach((a,i)=>{
   const b=k[(i+1)%k.length],T=lg(sub(b,a));if(T<4.9)return;const U=uni(sub(b,a)),V=[U[1],-U[0]],R=repere(a,U,V),segs=profil(R,groupes,0,T);
   for(const f of [NOYAU,COUCHE]){
    const la=u=>{ // l'escalier à cette place, ou null s'il n'y tient pas
    if(u<-.001||u>T-f.l+.001||!permis([[.1,.1],[f.l-.1,.1],[f.l-.1,f.p-.1],[.1,f.p-.1]].map(([a,b])=>R.vers(u+a,b))))return null;const s=segs.filter(x=>x.b>u+.02&&x.a<u+f.l-.02);if(!s.length||s.some(x=>x.vide||!x.sol||Math.min(x.da,x.db)<f.p-.05))return null;
    let perte=0,arriere=99;for(const x of s){const w=Math.min(x.b,u+f.l)-Math.max(x.a,u),d=(x.da+x.db)/2;if(x.fac&&d<=DMAX){perte+=w*d;arriere=Math.min(arriere,Math.min(x.da,x.db)-f.p)}else arriere=0}
    if(f===COUCHE&&perte&&s.some(x=>Math.min(x.da,x.db)>=NOYAU.p))return null; // debout quand il y a la place
    const m=R.vers(u+f.l/2,f.p/2),hors=etages.filter(e=>[[.1,.1],[f.l-.1,.1],[f.l-.1,f.p-.1],[.1,f.p-.1],[.7,.1-PALIER],[f.l-.7,.1-PALIER]].some(([a,b])=>!dans(R.vers(u+a,b),e))).length;return{R,u,f,la,perte,hors,arriere:perte?arriere:0,x:perte+hors*60+lg(sub(m,c))*.9+(u>.05&&u<2.8||T-f.l-u>.05&&T-f.l-u<2.8?6:0)};
    };
    // Dans une seule partie du bâtiment, il y a moins de places : chercher plus serré.
    for(let u=0;u<=T-f.l+.001;u+=Math.max(.1,(T-f.l)/(haute?40:14))){const x=la(u);if(x)r.push(x)}
   }
  });
  r.sort((a,b)=>a.x-b.x);const choix=[];for(const x of r){if(choix.length>=4)break;if(!choix.some(y=>lg(sub(y.R.vers(y.u,0),x.R.vers(x.u,0)))<3))choix.push(x)}
  return choix;
 }

 /* ---------- bandes à découper ---------- */
 /* Contour des paliers réunis, sans l'escalier ni les locaux gardés. */
 const reunir=(l,I,obst)=>{const u=C.clip(ctIntersection,C.clip(ctUnion,l.map(s=>rect(s))),[I]);return obst.length?C.clip(ctDifference,u,obst):u};
 /* Toutes les bandes entre les paliers et les façades, la plus grande d'abord ; chaque place ne sert qu'une fois.
  * angles : autour d'un palier carré, à quelle bande va chacun des quatre angles du bâtiment ; null : au plus offrant. */
 function bandes(K,I,obst,angles=null){
  const va=(i,n)=>angles===null?[true,true]:[!(angles>>(i+n-1)%n&1),!!(angles>>i&1)];
  const aretes=K.flatMap((k,g)=>k.map((a,i)=>({a,b:k[(i+1)%k.length],va:g?[true,true]:va(i,k.length)}))).filter(e=>lg(sub(e.b,e.a))>1.15).map(e=>{const U=uni(sub(e.b,e.a));return{R:repere(e.a,U,[U[1],-U[0]]),T:lg(sub(e.b,e.a)),va:e.va}}),pris=[],r=[];
  const lire=({R,T,va})=>{
   const segs=profil(R,[I,K,...obst,...pris],va[0]?-10:0,va[1]?T+10:T).map(s=>({...s,ok:!s.vide&&s.fac&&Math.max(s.da,s.db)<=DMAX+3&&s.da+s.db<=2*DMAX+3&&(s.da+s.db-s.ba-s.bb)/2>1.2})),l=[];let c=null;
   for(const s of segs){
    if(!s.ok||s.a>T&&c&&c.at(-1).b<T-.01||!s.sol&&s.b>.01&&s.a<T-.01){c=null;continue}
    if(c&&Math.abs(c.at(-1).b-s.a)<.02)c.push(s);else l.push(c=[s]);
   }
   return l.map(x=>({x,p:[Math.max(0,x[0].a),Math.min(T,x.at(-1).b)]})).filter(({p})=>p[1]-p[0]>1.15).map(({x,p})=>bande(R,x,p));
  };
  let reste=aretes;
  while(reste.length&&r.length<24){
   let m=null;for(const e of reste)for(const b of lire(e)){const s=b.surface(b.u0,b.u1);if(!m||s>m.s)m={s,b}}
   if(!m||m.s<14)break;r.push(m.b);
   const s=m.b.segs;pris.push([...s.flatMap(x=>[m.b.vers(x.a,x.ba),m.b.vers(x.b,x.bb)]),...s.slice().reverse().flatMap(x=>[m.b.vers(x.b,x.db),m.b.vers(x.a,x.da)])]);
  }
  return r;
 }
 /* Bouts de palier libres : là où il s'arrête contre une façade, après son dernier raccord. */
 function bouts(l,points=[]){
  const r=[];
  l.forEach((s,i)=>{
   const c=[];for(const t of l)if(t!==s)for(const p of C.clip(ctIntersection,[rect(s,s.a-.03,s.b+.03)],[rect(t,t.a-.03,t.b+.03)]))for(const q of p)c.push(dot(sub(q,s.O),s.U));
   for(const q of points){const w=sub(q,s.O),v=dot(w,s.V);if(v>-.1&&v<PALIER+.1)c.push(dot(w,s.U)-.6,dot(w,s.U)+.6)}
   const a=c.length?Math.min(...c):(s.a+s.b)/2,b=c.length?Math.max(...c):(s.a+s.b)/2;s.besoin=[a,b];
   if(a-s.a>2.6)r.push({i,cote:-1,place:a-s.a});if(s.b-b>2.6)r.push({i,cote:1,place:s.b-b});
  });
  return r;
 }

 const api={PALIER,FACADE,DMIN,DMAX,NOYAU,COUCHE,repere,profil,bande,reculee,rect,coin,reseaux,noyauDe,raccorder,placesNoyau,reunir,bandes,bouts,touchent,directions,compact,murer,cachee,tenir,permis};
 if(node)module.exports=api;
 else root.PlanCirculation=api;
})(typeof window==='undefined'?globalThis:window);
