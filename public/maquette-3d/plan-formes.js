/* Composer un niveau dans n'importe quelle forme de bâtiment : des paliers, des bandes jusqu'aux façades, et des murs
 * qui glissent le long de chaque bande jusqu'à la surface demandée, mesurée dans le plan. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {add,sub,dot,cro,lg,uni,mil,aire,dans,tour}=node?require('./geometrie'):root.MaquetteGeometrie,C=node?require('./plan-calculs'):root.PlanCalculs,K=node?require('./plan-circulation'):root.PlanCirculation;
 const Lo=node?require('./plan-logements'):root.PlanLogements,{poser}=node?require('./plan-pose'):root.PlanPose,CT=(node?require('clipper-lib'):root.ClipperLib).ClipType;
 const {PALIER}=K,ECART=3,HORS=C.HORS_SHAB;

 /* ---------- mesures types : ce que coûte un logement dans une bande de profondeur donnée ---------- */
 const memoire=new Map();
 const plate=(d,W)=>K.bande(K.repere([0,0],[1,0],[0,1]),[{a:0,b:W,ba:0,bb:0,da:d,db:d,fac:true,sol:true}],[0,W]);
 /* SHAB prévue d'un logement : à quelques dixièmes près, avant la mesure dans le plan. */
 function prevoir(m){
  const {q,L,bal,s,o}=m,W=q.W;
  return q.S(0,W)-.09*(q.D(0,1)+q.D(W,-1))-.09*W-.15*q.pans(0,W).reduce((t,p)=>t+p.l,0)-.07*L-(bal?bal.perte:0)+(o.bout?PALIER*(s-.15):0);
 }
 /* Pour k chambres et une profondeur d : plus petite SHAB possible, et surface de bande prise pour a m² (c0+c1·a). */
 function cout(k,d,dedans,bout=false){
  d=Math.round(d*10)/10;const c=k+'|'+d+dedans+bout;if(memoire.has(c))return memoire.get(c);
  const B=plate(d,40),f=W=>Lo.modele(B,0,W,{m:1,k,dedans,bout,souple:true});let W=3.6,m=null;while(W<24&&!(m=f(W)))W+=.1;
  let r=null;if(m){const a0=prevoir(m),n=f(W+3)||m,a1=prevoir(n),c1=n===m?1.06:3*d/(a1-a0);r={mini:a0,W,c0:W*d-c1*a0,c1,s:n.s}}
  memoire.set(c,r);return r;
 }
 /* Un logement trop petit pour une bande profonde : on recule son mur côté palier. Rend la profondeur à garder. */
 function profondeur(k,d,a,dedans){
  const c='p'+k+'|'+Math.round(d*10)+'|'+Math.round(a*2)+dedans;if(memoire.has(c))return memoire.get(c);
  let r=null;for(let e=d;e>=Math.max(6,d-3);e-=.1){const x=cout(k,e,dedans);if(x&&x.mini<=a-.2){r=e;break}}
  memoire.set(c,r);return r;
 }

 /* ---------- lieux : paliers, escalier et bandes ---------- */
 const ANGLES=Array.from({length:16},(_,i)=>i);
 function lieux(I,gardes,plus,etages=[]){
  const noyau=K.noyauDe(gardes),faces=gardes.map(g=>g.face),r=[];
  for(const l0 of K.reseaux(I,noyau,gardes,plus)){
   const {neuf,seul}=l0,l=K.raccorder(l0.map(s=>({...s})),noyau,I,gardes)?.map(s=>({...s}));if(!l)continue;
   const pal=unir(l,I,faces,noyau);if(!pal)continue;
   const faire=(n,angles)=>{
    const rn=n&&[[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>n.R.vers(n.u+a*n.f.l,b*n.f.p)),obst=n?[...faces,rn]:faces;
    const bandes=K.bandes(pal,I,obst,angles);if(!bandes.length)return null;
    const portes=n?[n.R.vers(n.u+n.f.l*.27,-.4),n.R.vers(n.u+n.f.l*.77,-.4)]:noyau.portes.map(p=>add(p.p,p.n,.4));
    const bouts=K.bouts(l,portes).map(e=>{
     const s=l[e.i],P=v=>K.coin(s,e.cote>0?s.b:s.a,v);let voisines=[];
     bandes.forEach((B,j)=>{if(Math.abs(cro(B.U,s.U))>.01)return;const w=[B.de(P(0)),B.de(P(PALIER))].sort((a,b)=>Math.abs(a[1])-Math.abs(b[1]));if(Math.abs(w[0][1])>.05||w[1][1]>0)return;
      const haut=dot(B.U,s.U)*e.cote>0;if(haut?B.u1>=w[0][0]-.3&&w[0][0]>B.porte[0]+2:B.u0<=w[0][0]+.3&&w[0][0]<B.porte[1]-2)voisines.push({j,haut,u:w[0][0]})});
     return{...e,voisines};
    }).filter(e=>e.voisines.length);
    const lieu={l,pal,n,rn,obst,bandes,bouts,noyau,cap:bandes.reduce((s,B)=>s+B.surface(B.u0,B.u1),0)},faits=new Map();
    // Le même lieu, l'escalier neuf glissé de x mètres le long du palier.
    if(n?.la&&n.perte)lieu.glisser=x=>{const u=Math.round((n.u+x)*100)/100;if(!faits.has(u)){const m=n.la(u),y=m&&m.hors<=n.hors?faire(m,angles):null;faits.set(u,y&&{...y,glisser:null})}return faits.get(u)};
    return lieu;
   };
   for(const n of noyau?[null]:neuf?[neuf]:K.placesNoyau(l,I,gardes,pal,etages).slice(0,3))for(const angles of seul&&pal[0].length===4?ANGLES:[null]){const x=faire(n,angles);if(x)r.push(x)}
  }
  return r.sort((a,b)=>b.cap-a.cap);
 }
 /* Sans les décrochés de quelques centimètres, là où deux paliers se croisent de biais. */
 function lisser(p){
  p=p.slice();
  for(let g=0;g<40&&p.length>3;g++){
   const n=p.length,i=p.findIndex((a,k)=>lg(sub(p[(k+1)%n],a))<.25);if(i<0)break;
   const a=p[(i-1+n)%n],b=p[i],c=p[(i+1)%n],d=p[(i+2)%n],u=uni(sub(b,a)),v=uni(sub(d,c)),k=cro(u,v);let q=mil(b,c);
   if(Math.abs(k)>.1){const x=add(b,u,cro(sub(c,b),v)/k);if(lg(sub(x,q))<.5)q=x}
   p.splice(i,1,q);p.splice((i+1)%n===0?0:i+1,1);
  }
  return p.filter((b,i,l)=>{const a=l[(i-1+l.length)%l.length],c=l[(i+1)%l.length];return Math.abs(cro(uni(sub(b,a)),sub(c,b)))>.02});
 }
 /* Paliers réunis, limités à ceux que l'escalier dessert. */
 function unir(l,I,faces,noyau){
  const p=K.reunir(l,I,faces).map(lisser).filter(q=>q.length>2),plus=p.filter(q=>aire(q)>.5);if(plus.length<2)return plus.length?p:null;
  const porte=noyau?.portes[0],bon=porte&&plus.find(q=>dans(add(porte.p,porte.n,.4),q))||plus.sort((a,b)=>aire(b)-aire(a))[0];
  return[bon,...p.filter(q=>aire(q)<0&&dans(C.interieur(q.slice().reverse()),bon))];
 }

 /* ---------- répartition des logements entre les bandes ---------- */
 /* Toutes les surfaces d'une typologie se rapprochent le plus possible de la moyenne, le total restant exact. */
 function ranger(items,cases,dedans,budget,tient,garder=3){
  // vrais : là où l'estimation dit non, ce qu'un essai de découpe a montré possible.
  const vrais=new Map(),nb=cases.length,co=(k,j)=>cout(k,cases[j].d,dedans),pris=(k,j,a)=>{const c=co(k,j);if(a>=c.mini||vrais.get(k+'|'+j)<=a+1e-6)return c.c0+c.c1*a;const d=cases[j].d,e=profondeur(k,d,a,dedans);if(e===null)return 1e6;const z=cout(k,e,dedans);return(z.c0+z.c1*a)*d/e},reste=cases.map(c=>c.cap),choix=[],bons=[];let essais=0;
  const bas=(it,j)=>{
   const c=co(it.k,j);if(!c)return 1e9;const b=Math.max(it.m-ECART,Math.min(c.mini,profondeur(it.k,cases[j].d,it.m,dedans)===null?1e9:it.m));if(b<=it.m||!tient.reel||c.mini>it.m*1.15)return b;
   const v=it.k+'|'+j;if(!vrais.has(v))vrais.set(v,tient(j,[{it,n:1,a:it.m}])?it.m:1e9);return Math.min(b,vrais.get(v));
  };
  function regler(){
   const g=new Map();items.forEach((it,n)=>{const c=it.i+'|'+choix[n];if(!g.has(c))g.set(c,{it,j:choix[n],n:0,a:it.m});g.get(c).n++});
   const l=[...g.values()],vide=cases.map((c,j)=>c.cap-l.filter(x=>x.j===j).reduce((s,x)=>s+x.n*pris(x.it.k,j,x.a),0)),c1=x=>co(x.it.k,x.j).c1;
   for(const x of l){let dette=x.n*Math.max(0,bas(x.it,x.j)-x.a);if(!dette)continue;x.a=bas(x.it,x.j);if(x.a>x.it.m+ECART)return null;vide[x.j]-=dette*c1(x);
    for(const y of l){if(y.it.i!==x.it.i||y===x||dette<1e-9)continue;const t=Math.min(dette,y.n*Math.max(0,y.a-bas(y.it,y.j)));y.a-=t/y.n;vide[y.j]+=t*c1(y);dette-=t}
    if(dette>1e-6)return null}
   for(let tour=0;tour<4;tour++)for(let j=0;j<nb;j++)if(vide[j]<-1e-9)for(const x of l.filter(x=>x.j===j))for(const y of l){
    if(y===x||y.it.i!==x.it.i||vide[j]>=-1e-9)continue;
    const t=Math.min(-vide[j]/c1(x),x.n*(x.a-bas(x.it,j)),y.n*(y.it.m+ECART-y.a),Math.max(0,vide[y.j])/c1(y));
    if(t>1e-9){x.a-=t/x.n;y.a+=t/y.n;vide[j]+=t*c1(x);vide[y.j]-=t*c1(y)}
   }
   if(vide.some(v=>v<-1e-6))return null;return{l,vide,ecart:Math.max(0,...l.map(x=>Math.abs(x.a-x.it.m)))};
  }
  // Les logements déjà placés dans la bande j : s'ils n'y tiennent pas, inutile d'aller plus loin.
  const debutDe=(j,n,a)=>{const g=new Map();for(let i=0;i<=n;i++)if(choix[i]===j){const it=items[i];if(!g.has(it.i))g.set(it.i,{it,n:0,a:a(it)});g.get(it.i).n++}return[...g.values()]};
  (function placer(n){
   if(essais>budget||bons.length>=garder&&bons[garder-1].ecart<1e-6)return;
   if(n===items.length){essais++;const r=regler();if(r&&(bons.length<garder||r.ecart<bons[garder-1].ecart)&&cases.every((_,j)=>{const l=r.l.filter(x=>x.j===j);if(!l.length||tient(j,l))return true;essais+=4;return false})){bons.push({...r,choix:choix.slice()});bons.sort((a,b)=>a.ecart-b.ecart);bons.length=Math.min(bons.length,garder)}return}
   const it=items[n],debut=n&&items[n-1].i===it.i?choix[n-1]:0;
   for(let j=debut;j<nb;j++){const b=bas(it,j);if(b>it.m+ECART){essais+=.01;continue}const w=pris(it.k,j,b);if(w>reste[j]+1e-9){essais+=.02;continue}choix[n]=j;if(!tient(j,debutDe(j,n,it=>it.m))&&!tient(j,debutDe(j,n,it=>bas(it,j)))){essais+=.2;continue}reste[j]-=w;placer(n+1);reste[j]+=w}
  })(0);
  return bons;
 }

 /* ---------- murs qui glissent ---------- */
 const inverse=(B,x,g,sens)=>{ // l'abscisse y telle que la bande vaut g m² entre x et y
  const tout=sens>0?B.surface(x,B.u1):B.surface(B.u0,x);if(tout<g-.02)return null;if(tout<=g)return sens>0?B.u1:B.u0;
  let a=x,b=sens>0?B.u1:B.u0;for(let i=0;i<34;i++){const m=(a+b)/2;if((sens>0?B.surface(x,m):B.surface(m,x))<g)a=m;else b=m}return(a+b)/2;
 };
 /* Une tranche de la surface voulue, à partir de x, vers la droite (sens 1) ou la gauche. */
 function tranche(B,x,sens,c,o){
  const recul=o.recul||0;if(recul&&!B.recule){const f=tranche({...K.reculee(B,recul),u0:B.u0,u1:B.u1,recule:true},x,sens,c,o);return f&&f.p>=B.porte[0]-.03&&f.q<=B.porte[1]+.03?f:null}
  const reculer=()=>{const y=sens>0?Math.min(B.u1,x+4):Math.max(B.u0,x-4),d=B.surface(Math.min(x,y),Math.max(x,y))/Math.max(.1,Math.abs(y-x)),e=o.bout||recul||d<6.5?null:profondeur(o.k,d,c.a,o.dedans);return e!==null&&d-e>.15?tranche(B,x,sens,c,{...o,recul:Math.ceil((d-e)*10+1)/10}):null};
  let g=c.a*1.07+7+(o.bout?-7:0),r=null;
  for(let i=0;i<7;i++){
   const y=inverse(B,x,g,sens);if(y===null){if(i||o.bout){g*=.97;if(i>3)return null;continue}return null}
   const [p,q]=sens>0?[x,y]:[y,x];let n=Lo.modele(B,p,q,o);
   if(!n){if(r||recul)return r?reculer():null;g+=1.2;if(i>4)return reculer();continue}
   r={p,q,modele:n,c,sens};const d=c.a+(c.corr||0)-prevoir(n);if(Math.abs(d)<2e-4)return r;g+=d*1.06;
  }
  return r&&Math.abs(c.a+(c.corr||0)-prevoir(r.modele))<.02?r:recul?null:reculer();
 }
 /* Ranger les logements d'une bande en partant de ses deux bouts : la place libre reste entre les deux. */
 function aligner(B,liste,o,ends={},limites=[B.u0,B.u1]){
  let pas=0;const max=o.pas||260;
  return(function suite(x,y,reste,faits,debut,fin){
   if(!reste.length)return faits;if(pas>max)return null;
   const vus=new Set(),bords=[];
   if(ends.bas&&debut)bords.push([1,true]);else if(ends.haut&&fin)bords.push([-1,true]);else bords.push([1,false],[-1,false]);
   for(const [sens,bout] of bords)for(const c of reste){
    const cle=c.k+'|'+c.a+sens;if(vus.has(cle)||bout&&!(sens>0?ends.bas:ends.haut)(c))continue;vus.add(cle);
    for(const m of bout?[sens]:[-sens,sens]){
     if(pas++>max)return null;
     const t=tranche({...B,u0:x,u1:y},sens>0?x:y,sens,c,{m,k:c.k,dedans:o.dedans,bout,souple:o.souple});if(!t)continue;t.limites=limites;
     const r=suite(sens>0?t.q:x,sens>0?y:t.p,reste.filter(z=>z!==c),[...faits,t],debut&&sens<0,fin&&sens>0);if(r)return r;
    }
   }
   return null;
  })(...limites,liste,[],true,true);
 }
 /* Une bande qui finit en pointe : la même, sans ses bouts trop peu profonds pour y mettre une pièce. */
 function sansPointes(B,ends,mini){
  let [a,b]=[B.u0,B.u1];const p=.25;if(!ends.bas)while(a<b&&B.d(a+.01)<mini)a+=p;if(!ends.haut)while(b>a&&B.d(b-.01)<mini)b-=p;
  return b-a>3.6&&(a>B.u0||b<B.u1)?[a,b]:null;
 }
 /* Les mêmes logements dans le même ordre, avec des surfaces corrigées. */
 function rejouer(B,faits){
  const limites=faits[0]?.limites||[B.u0,B.u1],r=[];let [x,y]=limites;
  for(const f of faits){const t=tranche({...B,u0:x,u1:y},f.sens>0?x:y,f.sens,f.c,f.modele.o);if(!t)return null;t.limites=limites;r.push(t);if(f.sens>0)x=t.q;else y=t.p}
  return r;
 }

 /* ---------- dessin ---------- */
 /* Ajouter un mur seulement là où il n'y en a pas déjà un. */
 function traceur(P,contour){
  const fs=C.facades(contour);
  return(a,b,type='mur')=>{
   const u=uni(sub(b,a)),l=lg(sub(b,a));let libres=[[0,l]];if(l<.04)return;
   for(const m of [...fs,...P.n.murs]){
    if(m.type==='cloison'||Math.abs(cro(C.sens(m),u))>.012)continue;const p=sub(m.a,a),q=sub(m.b,a);if(Math.abs(cro(u,p))>.05&&Math.abs(cro(u,q))>.05||cro(u,p)*cro(u,q)<-1e-3)continue;
    const [s,t]=[dot(p,u),dot(q,u)].sort((x,y)=>x-y);libres=libres.flatMap(([x,y])=>t<=x||s>=y?[[x,y]]:[[x,Math.max(x,s)],[Math.min(y,t),y]]).filter(([x,y])=>y-x>.03);
   }
   for(const [x,y] of libres)P.mur(type,add(a,u,x),add(a,u,y));
  };
 }
 /* Retirer les murs entre deux points. */
 function ouvrirMur(P,a,b){
  const u=uni(sub(b,a)),l=lg(sub(b,a)),suite=[];
  for(const m of P.n.murs){
   const p=sub(m.a,a),q=sub(m.b,a),x=dot(p,u),y=dot(q,u);if(Math.abs(cro(u,p))>.04||Math.abs(cro(u,q))>.04||Math.max(x,y)<.02||Math.min(x,y)>l-.02){suite.push(m);continue}
   const s=Math.min(x,y),t=Math.max(x,y);if(s<-.03)suite.push({...m,id:P.nid('m'),a:add(a,u,s),b:a});if(t>l+.03)suite.push({...m,id:P.nid('m'),a:b,b:add(a,u,t)});
  }
  P.n.murs=suite;
 }
 const boite=(b,f)=>{const m=C.facades(f).find(x=>x.id===b.mur);if(!m)return null;const u=C.sens(m),n=[u[1],-u[0]],p=(d,h)=>add(add(m.a,u,b.d+d),n,h);return[p(-b.l/2,.17),p(b.l/2,.17),p(b.l/2,.15+b.p),p(-b.l/2,.15+b.p)]};
 const commun=(a,b)=>C.surf(C.clip(CT.ctIntersection,[aire(a)<0?a.slice().reverse():a],[aire(b)<0?b.slice().reverse():b]));
 /* Balcon extérieur devant [a,b] : sur le plus long pan de façade, sans toucher le bâtiment ni un autre balcon. */
 /* zones : où le chercher, dans l'ordre : devant le séjour, puis le reste de la façade du logement. */
 function balconDehors(P,contour,zones,S){
  // D'abord un balcon qui touche le séjour (la première zone), même un peu plus petit ; à défaut, plus loin sur la façade.
  const [,sq,sa,sb]=zones[0];
  for(const [part,touche] of [[1,1],[.9,1],[.8,1],[.7,1],[1,0],[.9,0],[.8,0],[.7,0],[.6,1],[.6,0]])for(const [d,q,a,b] of zones)for(const p of q.pans(a,b).filter(p=>p.l>1.6).sort((x,y)=>y.l-x.l))for(const prof of [1.7,1.5,2]){
   const l=S*part/prof;let h=prof,L=l;if(l>p.l-.3){L=p.l-.3;h=S*part/L;if(h>(touche?2.5:2.05))continue}
   const jeu=(p.l-.2-L)/2;for(const e of [0,-.5,.5,-1,1]){
    const k=(p.b-p.a)/p.l,t=(p.a+p.b)/2+e*jeu*k;if(touche&&(q!==sq||Math.min(sb,t+L*k/2)-Math.max(sa,t-L*k/2)<Math.min(.9,(sb-sa)*.6)))continue;
    const v=p.da+(p.db-p.da)*(t-p.a)/(p.b-p.a),n=P.n.balcons.length;
    d.balcon(t,v,Math.round(L*100)/100,Math.round(h*100)/100);const x=P.n.balcons[n];if(!x)continue;
    const z=boite(x,contour);if(z&&commun(z,contour)<.03&&P.n.balcons.slice(0,n).every(y=>commun(z,boite(y,contour))<.03)){if(!touche)P.loin=true;return true}P.n.balcons.pop();
   }
  }
  return P.manque=true,false;
 }
 /* Pièces gardées : murs, nom, meubles et ouvertures. */
 function garder(P,g,trait,contour){
  g.face.forEach((a,i)=>trait(a,g.face[(i+1)%g.face.length]));P.piece(g.c,g.nom,'commun');g.meubles.forEach(m=>P.n.meubles.push({...m,id:P.nid('x')}));
  for(const o of g.ouvertures){const m=P.cible(o.p);if(m&&!P.n.ouvertures.some(z=>z.mur===m.id&&Math.abs(z.d-dot(sub(o.p,m.a),C.sens(m)))<.1))P.n.ouvertures.push({id:P.nid('o'),type:o.type,mur:m.id,l:o.l,charn:o.charn,d:dot(sub(o.p,m.a),C.sens(m)),cote:dot(o.u,C.sens(m))>0?o.cote:-o.cote})}
 }
 /* Escalier et ascenseur neufs, porte sur le palier. */
 function noyauNeuf(P,n,trait){
  const {R,u,f}=n,p=(a,b)=>R.vers(u+a,b),debout=f===K.NOYAU,x=debout?2.6:4.95,y=debout?2.2:f.p;
  [[0,0],[f.l,0],[f.l,f.p],[0,f.p]].forEach((a,i,l)=>trait(p(...a),p(...l[(i+1)%4])));trait(p(x,0),p(x,f.p));if(debout)trait(p(x,y),p(f.l,y));
  P.piece(p(x/2,f.p/2),'Escalier','commun');P.piece(p((x+f.l)/2,y/2),'Ascenseur','commun');if(debout)P.piece(p((x+f.l)/2,(y+f.p)/2),'Gaine technique','commun');
  P.ouvrir('porte',p(debout?x/2:.7,0),.93,p(debout?x/2:.7,1));P.ouvrir('coulissante',p((x+f.l)/2,0),.9);
  P.meuble('escalier',p(x/2,f.p/2),debout?R.V:R.U);P.meuble('ascenseur',p((x+f.l)/2,Math.min(y/2,1.1)),R.V);
 }

 /* ---------- composer ---------- */
 /* Les façons de prolonger des séjours jusqu'au bout des paliers : chaque bout va à l'une des bandes voisines, ou à aucune. */
 function prolongements(lieu,items){
  const grand=c=>c.m>=54,permis=e=>e.voisines.length<2||lieu.compact?()=>true:grand,bouts=lieu.bouts.filter(e=>items.some(permis(e))).slice(0,4);let l=[[]];
  for(const e of bouts){const p=permis(e);l=l.flatMap(x=>[...e.voisines.map(v=>[...x,{e,v,permis:p}]),x])}
  // Une bande ne peut pas prendre deux fois le même bout ; dans une aile, on garde d'abord le palier entier.
  l.sort((a,b)=>lieu.compact?b.length-a.length:!a.length?-1:!b.length?1:b.length-a.length);return l.slice(0,10);
 }
 const fins=(ext,j)=>{const r={};for(const x of ext)if(x.v.j===j)r[x.v.haut?'haut':'bas']=x.permis;return r};
 /* Paliers et bandes possibles dans ce contour ; vide si rien n'y entre. */
 function reperer({contour,gardes=[],plus=4,etages=[]}){
  const I=C.facades(contour).map(f=>f.a);if(I.length<3)return[];const compact=K.compact(I);return lieux(I,gardes,plus,etages).map(l=>({...l,compact}));
 }
 const casesDe=lieu=>lieu.bandes.map(B=>({cap:B.surface(B.u0,B.u1)-.35,d:B.surface(B.u0,B.u1)/(B.u1-B.u0),l:B.u1-B.u0}));
 /* Sans rien dessiner : ces logements ont-ils une chance d'entrer ? */
 const entre=(l,items,dedans)=>ranger(items,casesDe(l),dedans,120,()=>true,1).length>0;
 const enGros=(L,items,dedans)=>L.some(l=>entre(l,items,dedans))||L.some(l=>glissements(l,items,dedans).length>0);
 /* Un escalier neuf coupe une bande en deux : les places qui laissent de chaque côté la longueur d'un ou de plusieurs logements demandés. */
 function glissements(lieu,items,dedans){
  if(!lieu.glisser)return[];const {n}=lieu,total=items.reduce((s,x)=>s+x.m,0);if(lieu.cap<total*1.04)return[];
  let g=null,h=null;for(const B of lieu.bandes){if(dot(B.U,n.R.U)<.999)continue;const w=sub(n.R.vers(n.u,0),B.O),c=dot(w,B.U);if(Math.abs(dot(w,B.V))>.02)continue;if(Math.abs(B.u1-c)<.05)g=B;if(Math.abs(B.u0-c-n.f.l)<.05)h=B}
  const G=g?g.u1-g.u0:0,H=h?h.u1-h.u0:0;if(G+H<4)return[];const d=((g?g.surface(g.u0,g.u1):0)+(h?h.surface(h.u0,h.u1):0))/(G+H);
  const types=new Map();for(const x of items){const t=types.get(x.i);if(t)t.n++;else{const c=cout(x.k,d,dedans);if(c)types.set(x.i,{n:1,w:(c.c0+c.c1*Math.max(x.m,c.mini))/d})}}
  const w=[...types.values()],longueurs=new Set([0]);(function suite(i,x){for(let j=i;j<w.length;j++){let y=x;for(let k=1;k<=w[j].n&&(y+=w[j].w)<=G+H;k++){longueurs.add(y);suite(j+1,y)}}})(0,0);
  const vus=[0],r=[];let essais=0;
  for(const x of [...longueurs].flatMap(x=>{const y=x?x+.4:0;return[y-G,H-y]}).filter(x=>x>-G-.01&&x<H+.01).sort((a,b)=>Math.abs(a)-Math.abs(b))){
   if(r.length>2||essais>9)break;if(vus.some(y=>Math.abs(x-y)<.35))continue;vus.push(x);essais++;const l=lieu.glisser(x);if(l&&entre(l,items,dedans))r.push({...l,compact:lieu.compact});
  }
  return r;
 }
 function composer({contour,etage,gardes,items,dedans,limite=1400,plus=4,ou=null}){
  const depart=Date.now(),I=C.facades(contour).map(f=>f.a),total=items.reduce((s,x)=>s+x.m,0);if(I.length<3)return{cause:'etroit'};
  const L=ou||reperer({contour,gardes,plus});if(!L.length)return{cause:'etroit'};
  // Les essais sont dessinés du plus prometteur au moins bon. Un lieu suivant ne peut pas faire mieux que son rang :
  // dès qu'un essai est meilleur que ce rang, il est dessiné sans attendre.
  // secours : un niveau juste, mais dont un balcon n'est pas devant le séjour. Il sert si rien de mieux n'est trouvé.
  let essais=[],bon=null,secours=null;const RANG=.6;
  const dessinerJusque=x=>{essais.sort((a,b)=>a.x-b.x);while(!bon&&essais.length&&essais[0].x<=x&&Date.now()-depart<limite*(secours?.5:1)){const r=construire(essais.shift());if(r?.loin)secours??=r;else bon=r}};
  // Un lieu où l'estimation ne fait pas entrer les logements laisse d'abord sa place aux mêmes paliers, escalier décalé.
  const suite=L.flatMap((l,i)=>{const g=i<4?glissements(l,items,dedans):[];return entre(l,items,dedans)?[l,...g]:[...g,l]});
  for(const [n,lieu] of suite.entries()){
   dessinerJusque(n*RANG);if(bon)return bon;
   if(secours&&Date.now()-depart>limite*.5)break;
   lieu.vus=new Map();if(lieu.cap<total*1.04)continue;
   for(const [r,ext] of prolongements(lieu,items).entries()){
    const cases=casesDe(lieu);
    for(const x of ext){const it=items.find(x.permis),c=it&&cout(it.k,cases[x.v.j].d,dedans,true);if(c)cases[x.v.j].cap+=PALIER*Math.min(c.s,x.e.place)*.9}
    // Un vrai essai de découpe dit si des logements tiennent dans une bande ; il sert ensuite de point de départ au dessin.
    const cle=(j,l)=>[j,ext.map(x=>x.v.j===j?x.v.haut:'').join(),...l.map(x=>x.it.k+':'+x.n+':'+x.a.toFixed(1)).sort()].join('|');
    const tient=(j,l)=>{
     const c=cle(j,l);if(lieu.vus.has(c))return lieu.vus.get(c);if(Date.now()-depart>limite*.75)return null;
     const B=lieu.bandes[j],ends=fins(ext,j),liste=l.flatMap(x=>Array.from({length:x.n},()=>({it:x.it,i:x.it.i,k:x.it.k,m:x.it.m,a:x.a}))).sort((a,b)=>b.a-a.a);
     let r=aligner(B,liste,{dedans,pas:70},ends)||aligner(B,liste,{dedans,souple:true,pas:110},ends);
     for(const m of [3,5])if(!r){const b=sansPointes(B,ends,m);if(b)r=aligner(B,liste,{dedans,souple:true,pas:60},ends,b)}
     lieu.vus.set(c,r);return r;
    };
    tient.reel=true;
    for(const a of ranger(items,cases,dedans,ext.length>1?160:320,tient))essais.push({lieu,ext,...a,faits:lieu.bandes.map((_,j)=>{const l=a.l.filter(x=>x.j===j);return l.length?tient(j,l):[]}),x:Math.round(a.ecart*20)/20*10+n*RANG+r*.05+(lieu.n?.hors||0)*4});
    if(Date.now()-depart>limite*.6)break;
   }
  }
  dessinerJusque(1e9);
  return bon||secours||{cause:'place',lieux:L};

  function construire(e){
   const {lieu}=e;let faits=e.faits.map(l=>l&&l.map(f=>({...f,c:{...f.c}})));if(faits.some(l=>!l))return null;
   const tous=faits.flat().map(f=>f.c);arrondir(tous);let coupes=lieu.bandes.map(()=>[-1e9,1e9]); // où les autres bandes arrêtent le palier devant chacune
   for(let t=0;t<7;t++){
    // D'abord les bandes qui prennent un bout de palier : elles disent où il s'arrête.
    const l=lieu.l.map(s=>({...s})),portes=lieu.bandes.map((B,j)=>[Math.max(B.porte[0],coupes[j][0]),Math.min(B.porte[1],coupes[j][1])]),bouts=[],n=[],suivantes=lieu.bandes.map(()=>[-1e9,1e9]);let tard=false;
    const ordre=lieu.bandes.map((_,j)=>j).sort((a,b)=>e.ext.some(x=>x.v.j===b)-e.ext.some(x=>x.v.j===a));
    for(const j of ordre){
     const B={...lieu.bandes[j],porte:portes[j]},ext=e.ext.filter(x=>x.v.j===j);
     n[j]=rejouer(B,faits[j])||(t||!faits[j].length?null:aligner(B,faits[j].map(f=>f.c),{dedans,souple:true},fins(e.ext,j)));if(!n[j])return null;
     for(const x of ext){
      const f=n[j].find(z=>z.modele.o.bout&&(z.sens<0)===x.v.haut);if(!f)continue;
      const s=f.modele.coupe??f.modele.s,u=x.v.haut?f.q-s:f.p+s,p=lieu.l[x.e.i],k=dot(sub(B.vers(u,0),p.O),p.U);
      if(x.e.cote>0?k<p.besoin[1]+.2:k>p.besoin[0]-.2)return null;l[x.e.i][x.e.cote>0?'b':'a']=k;bouts.push({B,u,fin:x.v.haut?Math.max(f.q,x.v.u):Math.min(f.p,x.v.u)});
      for(const v of x.e.voisines){const w=lieu.bandes[v.j].de(K.coin(p,k,0))[0];const s=v.haut?1:0,plus=v.haut?Math.min:Math.max;if(v.j!==j){suivantes[v.j][s]=plus(suivantes[v.j][s],w);if(n[v.j]&&Math.abs(coupes[v.j][s]-w)>.05)tard=true}portes[v.j][s]=plus(portes[v.j][s],w)}
     }
    }
    faits=n;coupes=suivantes; // une bande déjà dessinée quand son palier a été raccourci se redessine
    const r=dessiner(lieu,l,faits,bouts);if(!r)return null;
    let pire=0;for(const c of tous){c.s=somme(r.lu,c.log);const d=c.a-c.s;pire=Math.max(pire,Math.abs(d));c.corr=(c.corr||0)+d}
    if(pire>12)return null;
    if(pire<.004&&!tard)return finir(r,tous,e);
   }
   return null;
  }
  function dessiner(lieu,l,faits,bouts){
   const P=poser(contour,etage,'g'),trait=traceur(P,contour),{n}=P;let num=0;
   for(const g of gardes)garder(P,g,trait,contour);if(lieu.n)noyauNeuf(P,lieu.n,trait);
   const pal=unir(l,I,lieu.obst,lieu.noyau);if(!pal)return null;for(const p of pal)p.forEach((a,i)=>trait(a,p[(i+1)%p.length]));
   for(const b of bouts){const a=b.B.vers(b.u,-PALIER),z=b.B.vers(b.fin,-PALIER);if(dans(mil(a,z),I))trait(a,z)}
   lieu.bandes.forEach((B,j)=>{
    const pris=bouts.filter(b=>b.B.O===B.O&&b.B.U===B.U).map(b=>[Math.min(b.u,b.fin),Math.max(b.u,b.fin)]);
    // Devant un logement reculé, le palier s'élargit : son mur se décale.
    const recules=faits[j].filter(f=>f.modele.o.recul).map(f=>{const r=f.modele.o.recul;ouvrirMur(P,B.vers(f.p,0),B.vers(f.q,0));trait(B.vers(f.p,r),B.vers(f.q,r));return[f.p,f.q]});
    for(const s of B.segs){let r=[[s.a,s.b]];for(const [x,y] of [...pris,...recules])r=r.flatMap(([a,b])=>y<=a||x>=b?[[a,b]]:[[a,Math.max(a,x)],[Math.min(b,y),b]]);for(const [a,b] of r)if(b-a>.03)trait(B.vers(a,B.b(a+1e-4)),B.vers(b,B.b(b-1e-4)))}
    B.segs.forEach((s,i)=>{const p=B.segs[i-1];if(p&&Math.abs(p.bb-s.ba)>.04)trait(B.vers(s.a,p.bb),B.vers(s.a,s.ba))});
    for(const u of [B.u0,B.u1]){const e=u===B.u0?1e-3:-1e-3;if(!pris.some(([a,b])=>Math.abs(u-a)<.05||Math.abs(u-b)<.05))trait(B.vers(u,B.b(u+e)),B.vers(u,B.d(u+e)))}
    for(const f of faits[j])for(const u of [f.p,f.q])if(u>B.u0+.02&&u<B.u1-.02){const l=faits[j].filter(x=>Math.abs(x.p-u)<.03||Math.abs(x.q-u)<.03);trait(B.vers(u,l.length>1?Math.min(...l.map(x=>x.modele.o.recul||0)):0),B.vers(u,B.d(u)))}
   });
   lieu.bandes.forEach((B,j)=>{for(const f of faits[j].slice().sort((a,b)=>a.p-b.p)){
    const log=P.nid('l'),q=f.modele.q;f.c.log=log;n.logements.push({id:log,nom:String(etage*100+(++num)).padStart(3,'0')});
    const d=P.repere(q.O,q.U,q.V,log);d.k=f.c.k;d.balconDehors=(z,a,b,S)=>balconDehors(P,contour,[[d,z,a,b],...(b<z.W-1?[[d,z,a,Math.min(z.W,b+2)],[d,z,a,z.W]]:[])],S);f.modele.tracer(d);
   }});
   if(P.manque)return null;
   const lu=C.lire(n,contour);if(lu.perdues.some(p=>p.log!=='commun'))return null;n.pieces=n.pieces.filter(p=>!lu.perdues.includes(p));lu.perdues=[];
   return{P,n,lu,pal,lieu};
  }
 }
 const somme=(lu,log)=>lu.pieces.reduce((s,p)=>s+(p.t&&p.t.log===log&&!HORS.test(p.t.nom)?p.s:0),0);
 /* Surfaces au dixième, total exact par typologie. */
 function arrondir(tous){
  for(const t of new Set(tous.map(x=>x.i))){
   const g=tous.filter(x=>x.i===t);g.forEach(x=>{x.a=Math.round(x.a*10)/10});let d=Math.round(g.length*g[0].m*10)-Math.round(g.reduce((s,x)=>s+x.a*10,0));
   for(let i=0,z=0;d&&z<500;i=(i+1)%g.length,z++){const v=Math.sign(d);if(Math.abs(g[i].a+v*.1-g[i].m)<=ECART+1e-9){g[i].a=Math.round((g[i].a+v*.1)*10)/10;d-=v}}
  }
 }
 /* Nommer ce qui reste, retirer les meubles qui gênent, contrôler. */
 function finir({P,n,lu,pal,lieu},tous,e){
  const fs=lu.murs.filter(m=>m.id[0]==='f'),touche=(p,m)=>p.face.reduce((s,a,i)=>{const b=p.face[(i+1)%p.face.length];return s+(C.surMur(a,m,.05)&&C.surMur(b,m,.05)?lg(sub(b,a)):0)},0);
  let reste=0;
  for(const p of lu.pieces)if(!p.t){
   const c=p.c.slice(),dansPalier=dans(c,pal[0])&&!pal.slice(1).some(h=>dans(c,h));
   if(dansPalier)p.t={id:P.nid('p'),p:c,nom:'Palier',log:'commun'};
   else if(p.s>3&&fs.some(m=>touche(p,m)>1)){p.t={id:P.nid('p'),p:c,nom:'Surface restante',log:null};reste+=p.s}
   else p.t={id:P.nid('p'),p:c,nom:p.s>1.3?'Local commun':'Gaine technique',log:'commun',auto:true};
   n.pieces.push(p.t);
  }
  const paliers=lu.pieces.filter(p=>p.t.nom==='Palier'),bord=(p,q)=>{let bon=null;p.face.forEach((a,i)=>{const b=p.face[(i+1)%p.face.length],m=lu.murs.find(w=>C.surMur(a,w,.05)&&C.surMur(b,w,.05)&&touche(q,w)>.9);if(m&&lg(sub(b,a))>1.1&&(!bon||lg(sub(b,a))>bon.l)){const c=mil(a,b);if(q.face.some((x,k)=>{const y=q.face[(k+1)%q.face.length],u=uni(sub(y,x)),t=dot(sub(c,x),u);return Math.abs(cro(u,sub(c,x)))<.06&&t>.4&&t<lg(sub(y,x))-.4}))bon={l:lg(sub(b,a)),c}}});return bon};
  for(const p of lu.pieces)if(p.t.log===null)for(const q of paliers){const b=bord(p,q);if(b){P.ouvrir('porte',b.c,.83,p.c);break}}
  ranger2(n,lu);
  if(controle(n,lu,tous)||!acces(n,lu))return null;
  return{niveau:n,lu,tous,reste,loin:!!P.loin,ecart:Math.max(...tous.map(c=>Math.abs(c.s-c.m)))};
 }
 /* Retirer les meubles qui dépassent de leur pièce ou se gênent. */
 function ranger2(n,lu){
  const mis=[];n.meubles=n.meubles.filter(m=>{const p=lu.pieces.find(x=>dans(m.p,x.face)),q=C.coins(m,.9);if(!p||!q.every(c=>dans(c,p.face))||mis.some(z=>commun(z,q)>.05))return false;mis.push(q);return true});
 }
 /* L'escalier doit rester accessible depuis le palier, au besoin par le hall. */
 function acces(n,lu){
  const communes=lu.pieces.filter(p=>p.t.log==='commun'),esc=communes.filter(p=>/^escalier/i.test(p.t.nom)),paliers=communes.filter(p=>/^palier/i.test(p.t.nom));if(!esc.length||!paliers.length)return true;
  // De chaque côté d'une porte, la plus petite pièce qui contient ce point : un palier peut entourer l'escalier.
  const piece=q=>lu.pieces.filter(p=>dans(q,p.face)).sort((a,b)=>a.s-b.s)[0];
  const liens=n.ouvertures.filter(o=>o.type!=='fenetre').map(o=>{const m=lu.murs.find(w=>w.id===o.mur);if(!m)return[];const u=C.sens(m),q=add(m.a,u,o.d);return[piece(add(q,[-u[1],u[0]],.3)),piece(add(q,[u[1],-u[0]],.3))]});
  const vus=new Set(paliers),file=[...paliers];
  while(file.length){const p=file.shift();for(const [a,b] of liens){const q=a===p?b:b===p?a:null;if(q&&q.t.log==='commun'&&!vus.has(q)){vus.add(q);file.push(q)}}}
  return esc.every(p=>vus.has(p));
 }
 /* Un logement est bon s'il a une porte sur le palier, un séjour et des chambres éclairés, et un balcon. */
 function controle(n,lu,tous,libre=false){
  const mur=id=>lu.murs.find(m=>m.id===id),bords=p=>o=>{const m=mur(o.mur);if(!m)return false;const q=add(m.a,C.sens(m),o.d);return p.face.some((a,i)=>C.surMur(q,{a,b:p.face[(i+1)%p.face.length]},.06))};
  if(n.ouvertures.some(o=>{const m=mur(o.mur);return m&&(o.d-o.l/2<-.01||o.d+o.l/2>lg(sub(m.b,m.a))+.01)}))return'ouverture hors du mur';
  for(const c of tous){
   const ps=lu.pieces.filter(p=>p.t.log===c.log),ch=ps.filter(p=>/^chambre/i.test(p.t.nom)),sj=ps.filter(p=>/^séjour/i.test(p.t.nom));
   if(sj.length!==1||ch.length!==c.k)return'pièces '+c.i;
   if(Math.abs(c.s-c.m)>ECART+.01)return'écart';
   for(const p of ch)if(p.s<9)return'chambre '+p.s.toFixed(1);
   for(const p of [...ch,...sj])if(!n.ouvertures.filter(o=>/fenetre|coulissante/.test(o.type)).some(bords(p)))return'fenêtre '+p.t.nom;
   if(!libre&&!n.ouvertures.filter(o=>o.type==='porte').some(o=>ps.some(p=>bords(p)(o))&&lu.pieces.some(p=>p.t.log==='commun'&&/^palier/i.test(p.t.nom)&&bords(p)(o))))return'porte';
   if(!n.balcons.some(b=>b.log===c.log)&&!ps.some(p=>p.t.nom==='Balcon'))return'balcon';
   const p=isolee(n,lu,ps);if(p)return'accès '+p.t.nom;
  }
  return null;
 }
 /* Une pièce du logement qu'aucune porte ne relie aux autres. */
 function isolee(n,lu,ps){
  const liens=n.ouvertures.map(o=>{const m=lu.murs.find(x=>x.id===o.mur);if(!m)return[];const u=C.sens(m),q=add(m.a,u,o.d);return[.3,-.3].map(e=>ps.find(p=>dans(add(q,[-u[1],u[0]],e),p.face)&&!ps.some(x=>x!==p&&x.s<p.s&&dans(add(q,[-u[1],u[0]],e),x.face)))).filter(p=>p&&(o.type!=='fenetre'||p.t.nom==='Balcon'||ps.some(x=>x.t.nom==='Balcon')))}).filter(l=>l.length===2);
  const vus=new Set([ps[0]]);for(let k=0;k!==vus.size;){k=vus.size;for(const [a,b] of liens)if(vus.has(a)||vus.has(b)){vus.add(a);vus.add(b)}}
  return ps.find(p=>!vus.has(p));
 }
 const api={composer,reperer,enGros,casesDe,cout,lieux,aligner,controle,acces,somme,arrondir,ranger,ranger2,garder,traceur,balconDehors};
 if(node)module.exports=api;
 else root.PlanFormes=api;
})(typeof window==='undefined'?globalThis:window);
