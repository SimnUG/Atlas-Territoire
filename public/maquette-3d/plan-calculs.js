/* Plan 2D : murs -> pièces -> surfaces. Repère du niveau en mètres, x le long du côté A, y vers l'intérieur. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const G=node?require('./geometrie'):root.MaquetteGeometrie,L=node?require('clipper-lib'):root.ClipperLib,{add,sub,dot,cro,lg,uni,mil,tour,aire,dans,pied,retrait}=G;
 const EPAIS={cloison:.07,mur:.18,facade:.3},ECH=10000,JEU=.03;
 /* Mobilier : largeur et profondeur, en mètres. */
 const MEUBLES={lit:[1.6,2],canape:[2,.9],table:[1.4,1.7],cuisine:[2.4,.62],baignoire:[1.55,.72],douche:[.9,.9],wc:[.4,.66],lavabo:[.6,.46],placard:[1.2,.6],escalier:[2.3,4.7],ascenseur:[1.6,1.4]};
 /* Les quatre coins d'un meuble, un peu rentrés : part vaut 1 pour ses bords exacts. */
 const coins=(m,part=1)=>{const [w,h]=MEUBLES[m.type];return[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>add(m.p,tour([a*w/2*part,b*h/2*part],m.rot*Math.PI/180)))};
 const ent=p=>p.map(a=>({X:Math.round(a[0]*ECH),Y:Math.round(a[1]*ECH)})),met=p=>p.map(a=>[a.X/ECH,a.Y/ECH]);
 const surf=ps=>ps.reduce((s,p)=>s+aire(p),0);
 function clip(type,sujets,outils){
  const c=new L.Clipper(),r=new L.Paths();
  c.AddPaths(sujets.map(ent),L.PolyType.ptSubject,true);if(outils&&outils.length)c.AddPaths(outils.map(ent),L.PolyType.ptClip,true);
  c.Execute(type,r,L.PolyFillType.pftNonZero,L.PolyFillType.pftNonZero);return r.map(met);
 }
 /* Murs de façade : l'axe est à 15 cm du contour du bâtiment. */
 function facades(contour){
  const p=retrait(contour,EPAIS.facade/2);
  return p?p.map((a,i)=>({id:'f'+i,type:'facade',a,b:p[(i+1)%p.length]})):[];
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
  const pleins=bandes.length?clip(L.ClipType.ctUnion,bandes):[],pris=new Set(),pieces=[],int=fs.map(interieur);
  fs.forEach((f,i)=>{
   const dedans=fs.slice(0,i).filter((g,j)=>dans(int[j],f)&&!g.every(q=>f.some(r=>lg(sub(q,r))<JEU)));
   const net=clip(L.ClipType.ctDifference,[f],[...pleins,...dedans]),s=surf(net);if(s<.3)return;
   const t=niv.pieces.find(x=>!pris.has(x)&&dans(x.p,f)&&!dedans.some(g=>dans(x.p,g)));if(t)pris.add(t);
   const g=coeur(net),xs=net.flat().map(a=>a[0]),ys=net.flat().map(a=>a[1]);
   pieces.push({t,face:f,net,s,c:g.p,r:g.r,l:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)});
  });
  return{murs,pleins,pieces,perdues:niv.pieces.filter(x=>!pris.has(x))};
 }
 /* Déplacer un mur de d mètres sur sa droite : les murs qui s'y accrochent suivent. */
 function pousserMur(niv,id,d){
  const m=niv.murs.find(x=>x.id===id),u=sens(m),v=[-u[1]*d,u[0]*d],suivent=[];
  for(const x of niv.murs)if(x!==m&&Math.abs(cro(sens(x),u))>.2)for(const k of ['a','b'])if(surMur(x[k],m))suivent.push([x,k]);
  for(const [x,k] of suivent){if(k==='a')for(const o of niv.ouvertures)if(o.mur===x.id)o.d-=dot(v,sens(x));x[k]=add(x[k],v)}
  m.a=add(m.a,v);m.b=add(m.b,v);
 }
 /* Adapter un plan à un autre contour : ce qui touchait la façade la suit, ce qui dépasse est coupé. */
 function adapter(niv,avant,apres,decal=[0,0]){
  const n=JSON.parse(JSON.stringify(niv)),bouge=p=>add(p,decal);
  for(const m of n.murs){m.a=bouge(m.a);m.b=bouge(m.b)}
  for(const x of n.meubles)x.p=bouge(x.p);
  const fa=facades(avant).map(f=>({...f,a:bouge(f.a),b:bouge(f.b)})),fb=facades(apres);
  if(fa.length===fb.length)for(const m of n.murs)for(const k of ['a','b']){
   const i=fa.findIndex(f=>surMur(m[k],f)&&Math.abs(cro(sens(f),sens(m)))>.2);if(i<0)continue;
   const u=sens(m),v=sub(fb[i].b,fb[i].a),q=cro(u,v);if(Math.abs(q)<1e-6)continue;
   const t=cro(sub(fb[i].a,m[k]),v)/q;if(k==='a')for(const o of n.ouvertures)if(o.mur===m.id)o.d-=t;
   m[k]=add(m[k],u,t);
  }
  const bord=fb.map(f=>f.a),murs=[];
  // Une fenêtre ou un balcon garde sa place réelle quand le coin de la façade bouge.
  for(const o of [...n.ouvertures,...n.balcons])if(o.mur[0]==='f'){const i=+o.mur.slice(1),f=fa[i],k=fb[i];if(f&&k)o.d=dot(sub(add(f.a,sens(f),o.d),k.a),sens(k))}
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
  n.ouvertures=n.ouvertures.filter(o=>{const m=[...fb,...murs].find(x=>x.id===o.mur),ok=o.mur[0]==='f'?m&&o.d-o.l/2>.1&&o.d+o.l/2<long(m)-.1:o.vu;delete o.vu;return ok});
  n.balcons=n.balcons.filter(o=>{const m=fb.find(x=>x.id===o.mur);return m&&o.d-o.l/2>=-.2&&o.d+o.l/2<=long(m)+.2});
  n.meubles=n.meubles.filter(x=>coins(x,.9).every(q=>dans(q,bord)));
  // Chaque pièce du nouveau plan reprend le nom et le logement de l'ancienne pièce qu'elle recouvre le plus.
  const vieux=lire(niv,avant).pieces.filter(p=>p.t).map(p=>({t:p.t,net:p.net.map(q=>q.map(bouge))})),pris=new Set();n.pieces=[];
  lire(n,apres).pieces.sort((a,b)=>b.s-a.s).forEach((p,i)=>{
   let m=null;for(const v of vieux){const s=surf(clip(L.ClipType.ctIntersection,p.net,v.net));if(s>p.s*.2&&(!m||s>m.s))m={s,t:v.t}}
   if(!m)return;const bis=pris.has(m.t.id);pris.add(m.t.id);n.pieces.push({...m.t,id:bis?m.t.id+'c'+i:m.t.id,p:p.c.slice()});
  });
  return n;
 }

 /* Contrôle interne : pièces + murs + façade = surface du contour. Rend la différence, en m². */
 const difference=(lu,contour)=>lu.pieces.reduce((s,p)=>s+p.s,0)+surf(lu.pleins)-aire(contour);

 /* ---------- logements et surface habitable ---------- */
 /* Hors surface habitable, même à l'intérieur d'un logement (article R156-1 du code de la construction et de l'habitation). */
 const HORS_SHAB=/^(loggia|balcon|terrasse|véranda|gaine|escalier|ascenseur|cave|garage|remise|local)/i;
 /* Un logement d'un niveau : ses pièces, ses annexes, sa SHAB et son type. Sans séjour, le type reste à compléter. */
 function logement(l,niv,lu){
  const ps=lu.pieces.filter(p=>p.t&&p.t.log===l.id).sort((a,b)=>b.s-a.s),bal=niv.balcons.filter(b=>b.log===l.id);
  const dedans=ps.filter(p=>!HORS_SHAB.test(p.t.nom)),hors=ps.filter(p=>HORS_SHAB.test(p.t.nom)),chambres=ps.filter(p=>/^chambre/i.test(p.t.nom)).length;
  return{ps:dedans,hors,bal,s:dedans.reduce((a,p)=>a+p.s,0),b:bal.reduce((a,x)=>a+x.l*x.p,0)+hors.reduce((a,p)=>a+p.s,0),type:ps.some(p=>/^(séjour|studio)/i.test(p.t.nom))?'T'+(chambres+1):'à compléter'};
 }
 const api={EPAIS,JEU,MEUBLES,HORS_SHAB,coins,facades,sens,long,surMur,bande,faces,lire,pousserMur,adapter,surf,clip,interieur,difference,logement};
 if(node)module.exports=api;
 else root.PlanCalculs=api;
})(typeof window==='undefined'?globalThis:window);

