/* Plan 2D : murs -> pièces -> surfaces. Repère du niveau en mètres, x le long du côté A, y vers l'intérieur. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const G=node?require('./geometrie'):root.MaquetteGeometrie,L=node?require('clipper-lib'):root.ClipperLib,{add,sub,dot,cro,lg,uni,mil,tour,aire,pied,retrait,morceaux,dedans:dans}=G; // dans : dans l'un des morceaux d'un contour
 const EPAIS={cloison:.07,mur:.18,facade:.3},ECH=10000,JEU=.03;
 /* Mobilier : largeur et profondeur, en mètres. */
 const MEUBLES={lit:[1.6,2],canape:[2,.9],table:[1.4,1.7],cuisine:[2.4,.62],baignoire:[1.55,.72],douche:[.9,.9],wc:[.4,.66],lavabo:[.6,.46],placard:[1.2,.6],escalier:[2.3,4.7],escalierm:[1.9,2.5],ascenseur:[1.6,1.4]};
 /* Les quatre coins d'un meuble, un peu rentrés : part vaut 1 pour ses bords exacts. */
 const coins=(m,part=1)=>{const [w,h]=MEUBLES[m.type];return[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>add(m.p,tour([a*w/2*part,b*h/2*part],m.rot*Math.PI/180)))};
 const ent=p=>p.map(a=>({X:Math.round(a[0]*ECH),Y:Math.round(a[1]*ECH)})),met=p=>p.map(a=>[a.X/ECH,a.Y/ECH]);
 const surf=ps=>ps.reduce((s,p)=>s+aire(p),0);
 function clip(type,sujets,outils){
  const c=new L.Clipper(),r=new L.Paths();
  c.AddPaths(sujets.map(ent),L.PolyType.ptSubject,true);if(outils&&outils.length)c.AddPaths(outils.map(ent),L.PolyType.ptClip,true);
  c.Execute(type,r,L.PolyFillType.pftNonZero,L.PolyFillType.pftNonZero);return r.map(met);
 }
 /* Murs de façade : l'axe est à 15 cm du contour du bâtiment. Les numéros se suivent d'un morceau à l'autre. */
 const axes=contour=>morceaux(contour).map(m=>retrait(m,EPAIS.facade/2));
 function facades(contour){
  let k=0;return axes(contour).flatMap((p,j)=>{const de=k;k+=morceaux(contour)[j].length;return p?p.map((a,i)=>({id:'f'+(de+i),type:'facade',a,b:p[(i+1)%p.length]})):[]});
 }
 const sens=m=>uni(sub(m.b,m.a)),long=m=>lg(sub(m.b,m.a));
 const surMur=(q,m,jeu=JEU)=>{const f=pied(q,m.a,m.b),l=long(m);return Math.abs(cro(sens(m),sub(q,m.a)))<jeu&&f.t*l>-jeu&&f.t*l<l+jeu};
 /* La bande pleine d'un mur, prolongée aux angles pour ne pas laisser de creux. */
 function bande(m,tous){
  const e=EPAIS[m.type]/2,u=sens(m),n=[-u[1],u[0]],coin=q=>tous.some(x=>x!==m&&(lg(sub(x.a,q))<JEU||lg(sub(x.b,q))<JEU))?e:0;
  const a=add(m.a,u,-coin(m.a)),b=add(m.b,u,coin(m.b));
  return[add(a,n,-e),add(b,n,-e),add(b,n,e),add(a,n,e)];
 }
 /* Contours fermés par les murs. */
 function faces(murs){
  const noeuds=[],noeud=p=>{let i=noeuds.findIndex(q=>lg(sub(q,p))<JEU);if(i<0){i=noeuds.length;noeuds.push(p)}return i};
  const aretes=new Set();
  for(const m of murs){
   const l=long(m);if(l<JEU)continue;
   const ts=[0,l],u=sens(m);
   for(const x of murs){
    if(x===m)continue;
    for(const q of [x.a,x.b])if(surMur(q,m))ts.push(dot(sub(q,m.a),u));
    const v=sub(x.b,x.a),k=cro(u,v);
    if(Math.abs(k)>1e-6){const w=sub(x.a,m.a),t=cro(w,v)/k,s=cro(w,u)/k,lx=lg(v);if(t>-JEU&&t<l+JEU&&s*lx>-JEU&&s*lx<lx+JEU)ts.push(t)}
   }
   const ids=ts.map(t=>Math.max(0,Math.min(l,t))).sort((a,b)=>a-b).map(t=>noeud(add(m.a,u,t)));
   ids.forEach((i,k)=>{const j=ids[k+1];if(k<ids.length-1&&i!==j)aretes.add(Math.min(i,j)+'-'+Math.max(i,j))});
  }
  const vois=noeuds.map(()=>[]);
  for(const c of aretes){const [i,j]=c.split('-').map(Number);vois[i].push(j);vois[j].push(i)}
  vois.forEach((l,i)=>l.sort((a,b)=>{const A=sub(noeuds[a],noeuds[i]),B=sub(noeuds[b],noeuds[i]);return Math.atan2(A[1],A[0])-Math.atan2(B[1],B[0])}));
  const vus=new Set(),res=[];
  vois.forEach((l,i)=>l.forEach(j=>{
   if(vus.has(i+'>'+j))return;
   const tour=[];let a=i,b=j,g=0;
   while(!vus.has(a+'>'+b)&&g++<5000){vus.add(a+'>'+b);tour.push(noeuds[a]);const v=vois[b],k=v.indexOf(a),c=v[(k-1+v.length)%v.length];a=b;b=c}
   if(tour.length>2&&aire(tour)>.05)res.push(tour);
  }));
  return res;
 }
 /* Point le plus dégagé d'une pièce : pour y écrire son nom. */
 function coeur(ps){
  const p=ps.reduce((m,q)=>aire(q)>aire(m)?q:m,ps[0]),bords=ps.flatMap(q=>q.map((a,i)=>[a,q[(i+1)%q.length]]));
  const dist=q=>{let d=1e9;for(const [a,b] of bords){const f=pied(q,a,b);d=Math.min(d,lg(sub(q,add(a,sub(b,a),Math.max(0,Math.min(1,f.t))))))}return d};
  const xs=p.map(a=>a[0]),ys=p.map(a=>a[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),c=[(x0+x1)/2,(y0+y1)/2];
  let m={q:null,s:-1};
  for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){const q=[x0+(x1-x0)*(i+.5)/9,y0+(y1-y0)*(j+.5)/9];if(!ps.every(r=>aire(r)>0?dans(q,r):!dans(q,r)))continue;const s=dist(q)-lg(sub(q,c))*.02;if(s>m.s+1e-6)m={q,s}}
  return{p:m.q||p[0],r:m.s};
 }
 /* Un point sûrement à l'intérieur d'un contour. */
 function interieur(p){
  for(let i=0;i<p.length;i++){const u=uni(sub(p[(i+1)%p.length],p[i])),q=add(mil(p[i],p[(i+1)%p.length]),[-u[1],u[0]],.01);if(dans(q,p))return q}
  return p[0];
 }
 /* Tout ce qui se déduit d'un niveau : pièces, surfaces nettes (de cloison à cloison), murs pleins. */
 function lire(niv,contour){
  const murs=[...facades(contour),...niv.murs],fs=faces(murs).sort((a,b)=>aire(a)-aire(b)),bandes=murs.map(m=>bande(m,murs));
  // Un mur en biais ne dépasse jamais du bâtiment.
  const pleins=clip(L.ClipType.ctIntersection,clip(L.ClipType.ctUnion,bandes),morceaux(contour)),pris=new Set(),pieces=[],int=fs.map(interieur),etroits=[];let vides=0;
  fs.forEach((f,i)=>{
   const dedans=fs.slice(0,i).filter((g,j)=>dans(int[j],f)&&!g.every(q=>f.some(r=>lg(sub(q,r))<JEU)));
   const net=clip(L.ClipType.ctDifference,[f],[...pleins,...dedans]),s=surf(net);
   // Moins de 0,3 m² : ce n'est pas une pièce. Un recoin de quelques centimètres entre deux murs est rempli.
   if(s<.3){if(s>1e-4){if(coeur(net).r<.12)etroits.push(...net);else vides+=s}return}
   const t=niv.pieces.find(x=>!pris.has(x)&&dans(x.p,f)&&!dedans.some(g=>dans(x.p,g)));if(t)pris.add(t);
   const g=coeur(net),xs=net.flat().map(a=>a[0]),ys=net.flat().map(a=>a[1]);
   pieces.push({t,face:f,net,s,c:g.p,r:g.r,l:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)});
  });
  return{murs,pleins:etroits.length?clip(L.ClipType.ctUnion,[...pleins,...etroits]):pleins,vides,pieces,perdues:niv.pieces.filter(x=>!pris.has(x))};
 }
 /* Déplacer un mur de d mètres sur sa droite : les murs qui s'y accrochent suivent. */
 function pousserMur(niv,id,d){
  const m=niv.murs.find(x=>x.id===id),u=sens(m),v=[-u[1]*d,u[0]*d],suivent=[];
  for(const x of niv.murs)if(x!==m&&Math.abs(cro(sens(x),u))>.2)for(const k of ['a','b'])if(surMur(x[k],m))suivent.push([x,k]);
  for(const [x,k] of suivent){if(k==='a')for(const o of niv.ouvertures)if(o.mur===x.id)o.d-=dot(v,sens(x));x[k]=add(x[k],v)}
  m.a=add(m.a,v);m.b=add(m.b,v);
 }
 /* De quoi poser le contour d'avant sur celui d'après : une rotation w puis un décalage d. Un côté poussé, un angle
  * ajouté ou un coin tiré laissent le reste du bâtiment en place : la meilleure position est celle qui garde le plus de
  * longueur de façade. monde(w,d) départage deux positions aussi bonnes : le moindre déplacement sur le terrain. */
 function recaler(avant,apres,monde=()=>0){
  const cotes=p=>p.map((a,i)=>{const b=p[(i+1)%p.length],v=sub(b,a);return{a,b,u:uni(v),l:lg(v)}}),A=cotes(avant),B=cotes(apres),vus=new Set();let bon=null;
  const ang=c=>Math.atan2(c.b[1]-c.a[1],c.b[0]-c.a[0]);
  // Rien n'a tourné : chaque coin sur chaque coin. Sinon, chaque côté d'avant sur chaque côté d'après, calé à un bout ou à l'autre.
  for(const p of avant)for(const q of apres)essayer({w:0,d:sub(q,p)});
  for(const x of A)for(const y of B){const e=ang(y)-ang(x),w=Math.atan2(Math.sin(e),Math.cos(e));if(Math.abs(w)>1e-4)for(const k of ['a','b'])essayer({w,d:sub(y[k],tour(x[k],w))})}
  return bon;
  function essayer(e){
   const c=e.w.toFixed(3)+e.d.map(x=>x.toFixed(2));if(vus.has(c))return;vus.add(c);
   const cw=Math.cos(e.w),sw=Math.sin(e.w),mis=p=>[p[0]*cw-p[1]*sw+e.d[0],p[0]*sw+p[1]*cw+e.d[1]];
   let s=0;for(const x of A){const a=mis(x.a),b=mis(x.b);
    for(const y of B){
     const ax=a[0]-y.a[0],ay=a[1]-y.a[1],bx=b[0]-y.a[0],by=b[1]-y.a[1];
     if(Math.abs(y.u[0]*ay-y.u[1]*ax)>.02||Math.abs(y.u[0]*by-y.u[1]*bx)>.02)continue; // pas sur la même ligne
     const t0=ax*y.u[0]+ay*y.u[1],t1=bx*y.u[0]+by*y.u[1],r=Math.min(t1,y.l)-Math.max(t0,0);if(r>0)s+=r;
    }}
   if(bon&&s<=bon.s-.05)return;
   const m=monde(e.w,e.d)+Math.abs(e.w);if(!bon||s>bon.s+.05||m<bon.m-1e-6)bon={...e,s,m};
  }
 }
 /* Déplacer un plan entier : rotation w autour de l'origine, puis décalage d. */
 function deplacer(niv,w,d){
  const n=JSON.parse(JSON.stringify(niv)),f=p=>add(tour(p,w),d);
  for(const m of n.murs){m.a=f(m.a);m.b=f(m.b)}
  for(const x of [...n.meubles,...(n.places||[]),...(n.rampes||[]),...(n.poteaux||[])]){x.p=f(x.p);x.rot=((x.rot+w*180/Math.PI)%360+360)%360}
  for(const p of n.pieces)p.p=f(p.p);
  return n;
 }
 /* Adapter un plan à un autre contour, dans le même repère : ce qui touchait la façade la suit, ce qui dépasse est coupé.
  * exact : la façade n'a pas bougé, elle a été coupée ; rien n'est donc amené sur une autre façade. */
 function adapter(niv,avant,apres,exact=false){
  const n=JSON.parse(JSON.stringify(niv)),fa=facades(avant),fb=facades(apres),memes=fa.length===fb.length;
  /* La façade d'après qui remplace la façade i, au droit du point q. */
  const suivante=(i,q)=>{
   const u=sens(fa[i]),l=fb.filter(f=>dot(sens(f),u)>.98);
   return l.find(f=>surMur(q,f,.05))||(exact?undefined:memes?fb[i]:l.map(f=>{const p=pied(q,f.a,f.b);return{f,d:lg(sub(p.p,q)),t:p.t}}).filter(x=>x.t>-.01&&x.t<1.01&&x.d<6).sort((a,b)=>a.d-b.d)[0]?.f);
  };
  for(const m of n.murs){const depart=[m.a,m.b],dir=sens(m);for(const k of ['a','b']){
   const q=depart[k==='a'?0:1],i=fa.findIndex(f=>surMur(q,f)&&Math.abs(cro(sens(f),dir))>.2),f=i<0?null:suivante(i,q);if(!f)continue;
   const v=sub(f.b,f.a),z=cro(dir,v);if(Math.abs(z)<1e-6)continue;
   const t=cro(sub(f.a,q),v)/z;if(Math.abs(t)<1e-6||dot(sub(add(q,dir,t),depart[k==='a'?1:0]),dir)*(k==='a'?-1:1)<.05)continue;
   if(k==='a')for(const o of n.ouvertures)if(o.mur===m.id)o.d-=t;
   m[k]=add(q,dir,t);
  }}
  const bord=axes(apres).filter(Boolean),murs=[];
  // Une fenêtre ou un balcon garde sa place réelle, même quand les façades changent de numéro.
  for(const o of [...n.ouvertures,...n.balcons])if(o.mur[0]==='f'){
   const i=+o.mur.slice(1),f=fa[i],q=f&&add(f.a,sens(f),o.d),k=f&&suivante(i,q);
   if(k){o.d=dot(sub(q,k.a),sens(k));o.mur=k.id}else o.mur='f-';
  }
  for(const m of n.murs){
   const l=long(m),u=sens(m),ts=[0,l];if(l<.1)continue;
   for(const f of fb){const v=sub(f.b,f.a),k=cro(u,v);if(Math.abs(k)<1e-6)continue;const w=sub(f.a,m.a),t=cro(w,v)/k,s=cro(w,u)/k;if(t>JEU&&t<l-JEU&&s>=-1e-6&&s<=1+1e-6)ts.push(t)}
   ts.sort((a,b)=>a-b);
   for(let i=0;i<ts.length-1;i++){
    const a=add(m.a,u,ts[i]),b=add(m.a,u,ts[i+1]);if(ts[i+1]-ts[i]<.1||!dans(mil(a,b),bord))continue;
    if(fb.some(f=>surMur(a,f,.3)&&surMur(b,f,.3)&&Math.abs(cro(sens(f),u))<.2))continue; // confondu avec la façade
    const id=murs.some(x=>x.id===m.id)?m.id+'b'+i:m.id;
    for(const o of n.ouvertures)if(o.mur===m.id&&o.d-o.l/2>ts[i]&&o.d+o.l/2<ts[i+1]&&!o.vu){o.mur=id;o.d-=ts[i];o.vu=1}
    murs.push({...m,id,a,b});
   }
  }
  n.murs=murs;
  n.ouvertures=n.ouvertures.filter(o=>{const m=[...fb,...murs].find(x=>x.id===o.mur),ok=o.mur[0]==='f'?!!m&&o.d-o.l/2>.1&&o.d+o.l/2<long(m)-.1:o.vu;delete o.vu;return ok});
  n.balcons=n.balcons.filter(o=>{const m=fb.find(x=>x.id===o.mur);return m&&o.d-o.l/2>=-.2&&o.d+o.l/2<=long(m)+.2});
  n.meubles=n.meubles.filter(x=>coins(x,.9).every(q=>dans(q,bord)));
  // Chaque pièce du nouveau plan reprend le nom et le logement de l'ancienne pièce qu'elle recouvre le plus.
  const vieux=lire(niv,avant).pieces.filter(p=>p.t),pris=new Set();n.pieces=[];
  lire(n,apres).pieces.sort((a,b)=>b.s-a.s).forEach((p,i)=>{
   let m=null;for(const v of vieux){const s=surf(clip(L.ClipType.ctIntersection,p.net,v.net));if(s>p.s*.2&&(!m||s>m.s))m={s,t:v.t}}
   if(!m)return;const bis=pris.has(m.t.id);pris.add(m.t.id);n.pieces.push({...m.t,id:bis?m.t.id+'c'+i:m.t.id,p:p.c.slice()});
  });
  return n;
 }

 /* Contrôle interne : pièces + murs + façade = surface du contour. Rend la différence, en m². */
 const difference=(lu,contour)=>lu.pieces.reduce((s,p)=>s+p.s,0)+surf(lu.pleins)+lu.vides-G.surface(contour);

 /* ---------- logements et surface habitable ---------- */
 /* Hors surface habitable, même à l'intérieur d'un logement (article R156-1 du code de la construction et de l'habitation). */
 const HORS_SHAB=/^(loggia|balcon|terrasse|véranda|gaine|escalier|ascenseur|cave|garage|remise|local)/i;
 /* Un logement d'un niveau : ses pièces, ses annexes, sa SHAB et son type. Sans séjour, le type reste à compléter. */
 function logement(l,niv,lu){
  const ps=lu.pieces.filter(p=>p.t&&p.t.log===l.id).sort((a,b)=>b.s-a.s),bal=niv.balcons.filter(b=>b.log===l.id);
  const dedans=ps.filter(p=>!HORS_SHAB.test(p.t.nom)),hors=ps.filter(p=>HORS_SHAB.test(p.t.nom)),chambres=ps.filter(p=>/^chambre/i.test(p.t.nom)).length;
  return{ps:dedans,hors,bal,s:dedans.reduce((a,p)=>a+p.s,0),b:bal.reduce((a,x)=>a+x.l*x.p,0)+hors.reduce((a,p)=>a+p.s,0),type:ps.some(p=>/^(séjour|studio)/i.test(p.t.nom))?'T'+(chambres+1):'à compléter'};
 }
 const api={EPAIS,JEU,MEUBLES,HORS_SHAB,coins,facades,sens,long,surMur,bande,faces,lire,pousserMur,recaler,deplacer,adapter,surf,clip,interieur,difference,logement};
 if(node)module.exports=api;
 else root.PlanCalculs=api;
})(typeof window==='undefined'?globalThis:window);

