/* Du plan 2D aux façades 3D. Aucun lien avec l'écran : rend des triangles rangés par matière, dans le repère du plan.
 * La place et la largeur de chaque ouverture viennent du plan. Seules les hauteurs, absentes du plan, sont des valeurs par défaut. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const G=node?require('./geometrie'):root.MaquetteGeometrie,K=node?require('./calculs'):root.MaquetteCalculs,C=node?require('./plan-calculs'):root.PlanCalculs,L=node?require('./plans'):root.PlanProjet,H=node?require('./toits'):root.MaquetteToits,V=node?require('./separer'):root.MaquetteSeparer,ET=node?require('./etages'):root.MaquetteEtages;
 const {add,sub,dot,cro,lg,uni,aire,dans,dedans,morceaux}=G;
 /* Hauteurs en mètres, depuis le sol du niveau. sous : distance gardée sous le niveau du dessus. */
 const HAUT={linteau:2.2,haute:2.45,porte:2.15,seuil:.04,sous:.3,garde:1.02,dalle:.2,plafond:.25,socle:.5,garage:2.4,grille:.9};
 const RETRAIT=.18; // profondeur du tableau : le châssis est posé en retrait du mur
 const BAIE=1.8; // à partir de cette largeur, une fenêtre du plan est une porte-fenêtre
 const DEHORS=/^(loggia|balcon|terrasse)/i; // une pièce de ce nom, ouverte sur la façade, est un balcon creusé dans le bâtiment
 const BAS=.6; // en dessous, on est au niveau du terrain : une terrasse, sans garde-corps
 const DEBORD=.45; // débord de toit décoratif

 /* ---------- formes de base ---------- */
 /* trianguler : découpe un contour en triangles, rend des triplets de numéros de points. */
 function atelier(trianguler){
  const M={},traits=[],lot=k=>M[k]||(M[k]={p:[],n:[],u:[]});
  const v3=(p,z)=>[p[0],z,-p[1]],oppose=v=>v.map(x=>-x);
  function tri(k,pts,n,uv){const m=lot(k);pts.forEach((q,i)=>{m.p.push(...q);m.n.push(...n);m.u.push(...uv[i])})}
  /* Quatre points dans le sens direct vu de face ; uv en mètres. */
  function quad(k,a,b,c,d,n,uv){tri(k,[a,b,c,a,c,d],n,[uv[0],uv[1],uv[2],uv[0],uv[2],uv[3]])}
  /* Repère d'une façade : départ a, direction u, extérieur n. pt(t,z,d) : à t le long du mur, à la hauteur z, à d vers l'extérieur. */
  const face=(a,b)=>{const u=uni(sub(b,a)),n=[u[1],-u[0]];return{a,u,n,L:lg(sub(b,a)),pt:(t,z,d=0)=>v3(add(add(a,u,t),n,d),z),N:[n[0],0,-n[1]],U:[u[0],0,-u[1]]}};
  function rect(k,f,t0,t1,z0,z1,d=0){if(t1-t0<1e-4||z1-z0<1e-4)return;quad(k,f.pt(t0,z0,d),f.pt(t1,z0,d),f.pt(t1,z1,d),f.pt(t0,z1,d),f.N,[[t0,z0],[t1,z0],[t1,z1],[t0,z1]])}
  /* Boîte posée sur une façade, de la profondeur d0 à d1. */
  function boite(k,f,t0,t1,z0,z1,d0,d1){
   if(t1-t0<1e-4||z1-z0<1e-4)return;const q=f.pt,e=d1-d0;
   rect(k,f,t0,t1,z0,z1,d1);
   quad(k,q(t1,z0,d0),q(t0,z0,d0),q(t0,z1,d0),q(t1,z1,d0),oppose(f.N),[[t1,z0],[t0,z0],[t0,z1],[t1,z1]]);
   quad(k,q(t1,z0,d1),q(t1,z0,d0),q(t1,z1,d0),q(t1,z1,d1),f.U,[[0,z0],[e,z0],[e,z1],[0,z1]]);
   quad(k,q(t0,z0,d0),q(t0,z0,d1),q(t0,z1,d1),q(t0,z1,d0),oppose(f.U),[[0,z0],[e,z0],[e,z1],[0,z1]]);
   quad(k,q(t0,z1,d1),q(t1,z1,d1),q(t1,z1,d0),q(t0,z1,d0),[0,1,0],[[t0,0],[t1,0],[t1,e],[t0,e]]);
   quad(k,q(t0,z0,d0),q(t1,z0,d0),q(t1,z0,d1),q(t0,z0,d1),[0,-1,0],[[t0,0],[t1,0],[t1,e],[t0,e]]);
  }
  /* Contour rempli à la hauteur z, vu du dessus, ou du dessous si haut est faux. */
  function plaque(k,pts,z,haut=true){
   for(const t of trianguler(pts)){let q=t.map(i=>pts[i]);if((aire(q)>0)!==haut)q=q.reverse();tri(k,q.map(a=>v3(a,z)),[0,haut?1:-1,0],q)}
  }
  /* Barre inclinée de largeur w entre deux points d'une façade, centrée à d du mur et épaisse de 2 e. */
  function barre(k,f,t0,y0,t1,y1,w,d,e=.012){
   const l=Math.hypot(t1-t0,y1-y0);if(l<1e-4)return;
   const c=(t1-t0)/l,s=(y1-y0)/l,a=-s*w/2,b=c*w/2,Q=[[t0-a,y0-b],[t1-a,y1-b],[t1+a,y1+b],[t0+a,y0+b]],q=(i,p)=>f.pt(Q[i][0],Q[i][1],p),u=[[0,0],[l,0],[l,w],[0,w]];
   const dir=(x,y)=>[f.U[0]*x,y,f.U[2]*x],haut=dir(-s,c),bout=dir(c,s);
   quad(k,q(0,d+e),q(1,d+e),q(2,d+e),q(3,d+e),f.N,u);quad(k,q(1,d-e),q(0,d-e),q(3,d-e),q(2,d-e),oppose(f.N),u);
   quad(k,q(3,d+e),q(2,d+e),q(2,d-e),q(3,d-e),haut,u);quad(k,q(0,d-e),q(1,d-e),q(1,d+e),q(0,d+e),oppose(haut),u);
   quad(k,q(1,d+e),q(1,d-e),q(2,d-e),q(2,d+e),bout,u);quad(k,q(0,d-e),q(0,d+e),q(3,d+e),q(3,d-e),oppose(bout),u);
  }
  /* Volume droit de contour pts, de z0 à z1. */
  function prisme(k,pts,z0,z1){const p=aire(pts)>0?pts:pts.slice().reverse();p.forEach((a,i)=>{const f=face(a,p[(i+1)%p.length]);rect(k,f,0,f.L,z0,z1)});plaque(k,p,z1);plaque(k,p,z0,false)}
  const trait=(a,z,b,y)=>traits.push(v3(a,z),v3(b,y));
  return{M,traits,quad,tri,v3,face,rect,boite,barre,prisme,plaque,trait,oppose};
 }

 /* ---------- murs et ouvertures ---------- */
 /* Un pan de mur vu de l'extérieur, posé à z et percé de ses ouvertures {t0,t1,z0,z1,fond}. fond : profondeur du tableau.
  * haut : hauteur du mur à la distance t. Il monte droit d'une coupe à l'autre, ce qui dessine aussi un pignon. socle : hauteur du soubassement. */
 function pan(W,k,f,z,haut,trous,{coupes=[],socle=0}={}){
  const bas=z+socle,mur=(a,b,y0,y1)=>{if(y0<bas){W.rect('socle',f,a,b,y0,Math.min(y1,bas));y0=bas}W.rect(k,f,a,b,y0,y1)};
  const cs=[...new Set([0,f.L,...coupes,...trous.flatMap(t=>[t.t0,t.t1])])].sort((a,b)=>a-b);
  for(let i=0;i<cs.length-1;i++){
   const a=cs[i],b=cs[i+1],m=(a+b)/2;if(b-a<1e-4)continue;let y=z;
   for(const t of trous.filter(t=>t.t0<m&&t.t1>m).sort((p,q)=>p.z0-q.z0)){if(t.z0>y)mur(a,b,y,t.z0);y=Math.max(y,t.z1)}
   if(y<bas){W.rect('socle',f,a,b,y,bas);y=bas}
   const A=z+haut(a),B=z+haut(b),p=[[a,y],[b,y],...(B-y>1e-4?[[b,B]]:[]),...(A-y>1e-4?[[a,A]]:[])];
   for(let j=2;j<p.length;j++){const q=[p[0],p[j-1],p[j]];W.tri(k,q.map(([t,y])=>f.pt(t,y)),f.N,q)}
  }
  for(const {type,t0,t1,z0,z1,fond:e} of trous){
   if(!e)continue;const q=f.pt,cote=[[0,z0],[e,z0],[e,z1],[0,z1]],long=[[t0,0],[t1,0],[t1,e],[t0,e]];
   W.quad(k,q(t0,z0,0),q(t0,z0,-e),q(t0,z1,-e),q(t0,z1,0),f.U,cote);
   W.quad(k,q(t1,z0,-e),q(t1,z0,0),q(t1,z1,0),q(t1,z1,-e),W.oppose(f.U),cote);
   W.quad(k,q(t0,z1,-e),q(t1,z1,-e),q(t1,z1,0),q(t0,z1,0),[0,-1,0],long);
   W.quad(type==='ouvert'?'sol':'appui',q(t0,z0,0),q(t1,z0,0),q(t1,z0,-e),q(t0,z0,-e),[0,1,0],long);
  }
 }
 /* La porte, ou le châssis et le vitrage d'une fenêtre, au fond de leur tableau. Rien pour une loggia ouverte. */
 function chassis(W,f,{type,t0,t1,z0,z1,fond}){
  const d=-fond,e=.055,l=t1-t0,c=(a,b,y,x)=>W.boite('cadre',f,a,b,y,x,d,d+.05);if(type==='ouvert')return;
  // Une porte de parking : un panneau à rainures. Une ouverture grillagée : des barreaux de la couleur des garde-corps devant un fond sombre, sans vitre.
  if(type==='parking'){W.boite('porte',f,t0,t1,z0,z1,d-.05,d);const n=Math.max(2,Math.round((z1-z0)/.48));for(let i=1;i<n;i++){const y=z0+(z1-z0)*i/n;c(t0,t1,y-.012,y+.012)}return}
  if(type==='grille'){
   const g=(a,b,y,x)=>W.boite('garde',f,a,b,y,x,d+.05,d+.08),n=Math.max(2,Math.round(l/.13)),m=Math.round(l/1.25);W.rect('creux',f,t0,t1,z0,z1,d);
   g(t0,t1,z0,z0+.04);g(t0,t1,z1-.04,z1);for(let i=1;i<n;i++)g(t0+l*i/n-.011,t0+l*i/n+.011,z0+.04,z1-.04);for(let i=0;i<=m;i++){const x=t0+.02+(l-.04)*i/Math.max(1,m);g(x-.02,x+.02,z0,z1)}return;
  }
  if(type==='porte'){W.boite('porte',f,t0,t1,z0,z1,d-.05,d);c(t0+l*.82,t0+l*.86,z0+.85,z0+1.25);return}
  W.rect('vitre',f,t0,t1,z0,z1,d);
  c(t0,t1,z0,z0+e);c(t0,t1,z1-e,z1);c(t0,t0+e,z0+e,z1-e);c(t1-e,t1,z0+e,z1-e);
  const n=Math.max(1,Math.round(l/.8));for(let i=1;i<n;i++){const m=t0+l*i/n;c(m-.035,m+.035,z0+e,z1-e)}
 }
 /* Bas et haut d'une ouverture, pour un niveau de hauteur H posé à z. balcon : elle donne sur un balcon. */
 function hauteurs(o,z,H,balcon,allege,fen){
  if(o.type==='parking')return[z+HAUT.seuil,z+Math.min(HAUT.garage,H-HAUT.sous)];
  if(o.type==='grille'){const h=Math.min(HAUT.linteau,H-HAUT.sous);return[z+Math.min(HAUT.grille,h-.6),z+h]}
  const h=Math.min(fen==='toute'?Infinity:fen==='haute'?HAUT.haute:HAUT.linteau,H-HAUT.sous),bas=o.type!=='fenetre'||o.l>=BAIE||balcon;
  return[z+(bas?HAUT.seuil:Math.max(HAUT.seuil,Math.min(allege,h-.6))),z+(o.type==='porte'?Math.min(HAUT.porte,h):h)];
 }
 /* Fenêtres d'un niveau sans plan : régulières, à plat et pâles, elles sont seulement indicatives. Rend leur place. degage : vrai si le mur sort assez de terre. */
 function indicatives(W,f,z,H,degage=()=>true){
  const k=Math.floor((f.L-1)/3),l=[];for(let j=0;j<k;j++){const m=f.L/k*(j+.5),t={type:'indicatif',t0:m-.65,t1:m+.65,z0:z+.95,z1:z+Math.min(HAUT.linteau,H-.35)};if(!degage(t.t0,t.t1))continue;W.rect('indicatif',f,t.t0,t.t1,t.z0,t.z1,.012);l.push(t)}
  return l;
 }
 const SORTES={porte:'portes',parking:'garages',grille:'grilles'},noter=(compte,q)=>{compte[SORTES[q.type]||'fenetres']++};
 const place=(o,m)=>add(m.a,C.sens(m),o.d); // le milieu d'une ouverture ou d'un balcon, sur l'axe de son mur
 const devant=(x,m,q)=>x.balcons.some(b=>b.mur===m.id&&Math.abs(b.d-q.d)<(b.l+q.l)/2-.1);

 /* ---------- balcons ---------- */
 /* Garde-corps de t0 à t1 le long d'une façade, posé à z, à d vers l'extérieur. suite : morceau d'une courbe, sans poteaux de bout. */
 function garde(W,f,t0,t1,z,type,d=0,suite=false){
  const h=HAUT.garde,L=t1-t0,b=(a,c,y,x,p=.02,k='garde')=>W.boite(k,f,a,c,z+y,z+x,d-p,d+p),parts=(pas,g)=>{const n=Math.max(1,Math.round(L/pas));for(let i=0;i<n;i++)g(t0+L*i/n,t0+L*(i+1)/n,i)};if(L<(suite?.01:.1))return;
  if(type==='plein'){b(t0,t1,0,h,.05,'plein');return}
  if(type==='bois'){b(t0,t1,-.12,.02,.03);parts(.13,(a,c)=>b(a+.008,c-.008,-.1,h,.018));return}
  b(t0,t1,h-.05,h,.025);if(!suite){b(t0,t0+.04,0,h-.05);b(t1-.04,t1,0,h-.05)}
  const e=suite?0:.04,barreau=(m,y=.1,x=h-.05)=>b(m-.008,m+.008,y,x,.008),nu=(k,y)=>W.rect(k,f,t0+e,t1-e,z+y,z+h-.05,d);
  if(type==='verre'){nu('verre',.08);return}
  if(type==='tole'||type==='grille'){nu(type,.07);b(t0+e,t1-e,.04,.07,.015);if(!suite)parts(1.3,a=>{if(a>t0)b(a-.018,a+.018,.07,h-.05)});return}
  if(type==='lisses'){for(let y=.1;y<h-.12;y+=.13)b(t0+e,t1-e,y,y+.035,.012);return}
  b(t0+e,t1-e,.07,.1,.015); // lisse basse des garde-corps à barreaux
  const x=(a,y,c,v,w)=>W.barre('garde',f,a,z+y,c,z+v,w,d);
  if(type==='croix'){parts(1,(a,c,i)=>{if(i)b(a-.018,a+.018,.1,h-.05);if(i%2===0){x(a,.1,c,h-.05,.028);x(a,h-.05,c,.1,.028)}else{const k=Math.round((c-a)/.12);for(let j=1;j<k;j++)barreau(a+(c-a)*j/k)}});return}
  if(type==='artdeco'){ // des barreaux, et des rectangles emboîtés au centre
   parts(1.15,(a,c,i)=>{const l=c-a,g=l*.26,m=(a+c)/2;if(i)b(a-.018,a+.018,.1,h-.05);for(const q of [a+g*.33,a+g*.66,c-g*.33,c-g*.66])barreau(q);
    for(const [w,y,v] of [[l*.24,.18,.88],[l*.15,.3,.76],[l*.07,.42,.64]]){b(m-w,m-w+.018,y,v,.01);b(m+w-.018,m+w,y,v,.01);b(m-w,m+w,y,y+.018,.01);b(m-w,m+w,v-.018,v,.01)}});return}
  if(type==='frise'){b(t0+e,t1-e,h-.2,h-.18,.012);parts(.22,(a,c)=>{const m=(a+c)/2,l=[[m-.05,h-.115],[m,h-.055],[m+.05,h-.115],[m,h-.175]];l.forEach((p,i)=>x(...p,...l[(i+1)%4],.014))})}
  parts(.11,a=>{if(a>t0)barreau(a,.1,h-(type==='frise'?.2:.05))});
 }
 /* Contour d'un balcon arrondi, de même surface que le rectangle l × p du plan : [le long du mur, vers l'extérieur].
  * Il est donc un peu plus profond, pour compenser ses angles. r : rayon des angles, q : profondeur. */
 const PAS=9,MANQUE=2*(1-PAS/2*Math.sin(Math.PI/2/PAS)); // ce qu'un angle en facettes retire, par rayon au carré, des deux côtés
 function arrondi(l,p){
  let q=p,r=0;for(let i=0;i<60;i++){r=Math.min(l/2,q*.92);q=p+MANQUE*r*r/l}
  const arc=(x,a0,a1)=>Array.from({length:PAS+1},(_,i)=>{const w=a0+(a1-a0)*i/PAS;return[x+r*Math.cos(w),q-r+r*Math.sin(w)]});
  return{r,q,pts:[[0,0],...arc(r,Math.PI,Math.PI/2),...arc(l-r,Math.PI/2,0),[l,0]].filter((a,i,t)=>!i||lg(sub(a,t[i-1]))>1e-6)};
 }
 /* Balcon b posé au niveau z sur la façade f. terrasse : il repose sur un sol existant, il n'a donc ni dalle, ni garde-corps.
  * pied(q) : bas du poteau posé en q ; plafond : haut des claustras. Absents s'il n'y en a pas.
  * creux : de combien le terrain descend sous la terrasse, dans une pente. */
 function balcon(W,f,t,b,z,s,{terrasse,creux=0,pied,plafond}){
  const t0=t-b.l/2,t1=t+b.l/2,e=.06,p=(q,d)=>add(add(f.a,f.u,q),f.n,d),g=(q,r,l)=>garde(W,W.face(q,r),0,l,z+.02,s.garde),rond=s.balcon==='rond'&&arrondi(b.l,b.p);
  // Au ras du terrain, la terrasse passe juste au-dessus d'une pelouse.
  if(terrasse){W.boite('sol',f,t0,t1,(z<BAS?Math.min(0,z):z)-creux,z<BAS&&z>=0?Math.max(z+.05,.15):z+.05,0,b.p);return}
  if(rond){
   const c=rond.pts.map(([q,d])=>p(t0+q,d));W.prisme('deco',c,z-.24,z+.02);
   for(let i=0;i<c.length-1;i++){const m=W.face(c[i],c[i+1]);garde(W,m,0,m.L,z+.02,s.garde,-.05,m.L<.6)}
  }else{
   W.boite('dalle',f,t0,t1,z+.02-HAUT.dalle,z+.02,0,b.p);
   g(p(t0+e,b.p-e),p(t1-e,b.p-e),b.l-2*e);g(p(t0+e,0),p(t0+e,b.p-e),b.p-e);g(p(t1-e,b.p-e),p(t1-e,0),b.p-e);
  }
  if(pied!==undefined&&b.l>.5)for(const k of [0,1]){ // deux poteaux, dans les angles
   const x=rond?rond.r-(rond.r-.16)*Math.SQRT1_2:.16,y=rond?rond.q-rond.r+(rond.r-.16)*Math.SQRT1_2:b.p-.16,c=p(k?t1-x:t0+x,y);
   W.prisme('deco',Array.from({length:10},(_,j)=>[c[0]+.09*Math.cos(j*Math.PI/5),c[1]+.09*Math.sin(j*Math.PI/5)]),pied(c),z+.02-HAUT.dalle);
  }
  if(plafond!==undefined){ // une claustra sur un seul côté
   const l=(rond?rond.q-rond.r+Math.sqrt(Math.max(0,rond.r**2-(rond.r-.1)**2)):b.p)-.12,m=W.face(p(t0+.1,0),p(t0+.1,Math.max(l,.2))),n=Math.max(1,Math.round(m.L/.11));
   for(let j=0;j<n;j++)W.boite('claustra',m,m.L*(j+.25)/n,m.L*(j+.75)/n,z+.02,plafond,-.02,.02);
  }
 }

 /* ---------- décors : ils habillent la façade, sans compter dans aucune surface ---------- */
 /* Autour des ouvertures d'un mur : encadrements, volets, montants, colombages. z : sol du niveau ; haut(t) : hauteur du mur ;
  * limite : hauteur où commencent un bandeau ou une corniche ; pans : dessine les colombages, avec la liste des barres du mur. */
 function decorer(W,f,s,trous,z,haut,limite,pans){
  if(trous.some(t=>t.type==='indicatif'))s={...s,encadre:'non',volets:'non',montants:'non'}; // des fenêtres seulement indicatives restent nues
  const large=s.encadre==='large',e=s.encadre==='non'?0:large?.17:.13,sortie=large?.09:.02,pris=trous.map(t=>({t0:t.t0,t1:t.t1,z0:t.z0,z1:t.z1})),borne=x=>Math.max(0,Math.min(f.L,x));
  const libre=(a,b,y)=>a>.02&&b<f.L-.02&&z+Math.min(haut(a),haut(b))>=y&&!pris.some(t=>t.t0<b-1e-6&&t.t1>a+1e-6),occuper=(k,a,b,y,x,d0,d1)=>{W.boite(k,f,a,b,y,x,d0,d1);pris.push({t0:a,t1:b,z0:y,z1:x})};
  const cadres=[];
  if(e)for(const t of trous){
   if(t.type==='ouvert'&&!large)continue;
   const appui=t.z0-z>.2,a=borne(t.t0-e),b=borne(t.t1+e),y=t.z0-(appui?e:0),x=Math.max(t.z1,Math.min(t.z1+e,z+limite,z+Math.min(haut(a),haut(b))));
   const c=(a,b,y,x,d=sortie)=>W.boite('encadre',f,a,b,y,x,0,d);c(a,t.t0,t.z0,x);c(t.t1,b,t.z0,x);c(t.t0,t.t1,t.z1,x);if(appui)c(a,b,y,t.z0,sortie+.03);
   cadres.push({t0:a,t1:b,z0:y,z1:x});
  }
  pris.push(...cadres);
  if(s.volets==='oui')for(const t of trous){
   const l=(t.t1-t.t0)/2;if(t.type!=='fenetre'||2*l>1.65)continue;
   for(const [a,b] of [[t.t0-e-l-.02,t.t0-e-.02],[t.t1+e+.02,t.t1+e+l+.02]])if(libre(a,b,t.z1)){
    occuper('volet',a,b,t.z0+.01,t.z1,.012,.05);for(const y of [t.z0+.2,t.z1-.28])W.boite('volet',f,a+.03,b-.03,y,y+.09,.05,.075);
   }
  }
  if(s.montants==='oui')for(const t of trous)for(const [a,b] of [[t.t0-e-.34,t.t0-e-.04],[t.t1+e+.04,t.t1+e+.34]])if(libre(a,b,z+haut(0)))occuper('deco',a,b,z,z+haut(0),0,.075);
  if(s.colombages==='oui'&&pans)pans((x0,y0,x1,y1,w,entiere)=>{ // une barre s'arrête devant une ouverture et reprend après ; une écharpe se pose entière ou pas du tout
   const n=Math.max(8,Math.ceil(Math.hypot(x1-x0,y1-y0)/.04)),m=w/2+.03,pt=i=>[x0+(x1-x0)*i/n,y0+(y1-y0)*i/n],bute=([x,y])=>pris.some(t=>x>t.t0-m&&x<t.t1+m&&y>t.z0-m&&y<t.z1+m);
   if(entiere&&Array.from({length:n+1},(_,i)=>i).some(i=>bute(pt(i))))return;
   for(let i=0,de=null;i<=n+1;i++){const ok=i<=n&&!bute(pt(i));if(ok&&de===null)de=i;if(!ok&&de!==null){if((i-1-de)/n*Math.hypot(x1-x0,y1-y0)>=.25)W.barre('colombage',f,...pt(de),...pt(i-1),w,.024,.024);de=null}}
  });
 }
 /* Pans de bois d'un niveau droit : une lisse haute, des poteaux et une écharpe sur trois. */
 const pansDroits=(f,z,H)=>barre=>{
  const n=Math.max(1,Math.round(f.L/1.25)),X=[.08,...Array.from({length:n-1},(_,i)=>f.L*(i+1)/n),f.L-.08];barre(0,z+H-.34,f.L,z+H-.34,.16);
  X.forEach((x,i)=>{barre(x,z,x,z+H-.42,.16);if(i%3===1&&X[i+1])barre(x+.1,z+.06,X[i+1]-.1,z+H-.46,.14,true)});
 };
 /* Pans de bois d'un pignon de hauteur h. */
 const pansPignon=(f,z,h)=>barre=>{
  for(const [x0,y0,x1,y1,entiere] of [[.02,.06,.98,.06],[.03,.05,.5,.96],[.5,.96,.97,.05],[.5,.62,.5,.96],[.26,.06,.26,.46],[.74,.06,.74,.46],[.26,.46,.5,.7,true],[.5,.7,.74,.46,true]])barre(x0*f.L,z+y0*h,x1*f.L,z+y1*h,.17,entiere);
 };
 /* Bandeau autour d'un contour, en saillie de d. rond : les angles sortants sont arrondis. libres(f, z) : les morceaux de façade à garder, ou null pour toute la façade. */
 function bandeau(W,contour,z0,z1,d,rond,libres=()=>null){
  const c=aire(contour)>0?contour:contour.slice().reverse(),F=c.map((a,j)=>W.face(a,c[(j+1)%c.length])),n=F.length;
  const bout=(p,q)=>{const v=cro(p.u,q.u);return v<-1e-6?-d:rond||v<1e-6?0:Math.min(2*d,Math.tan(Math.acos(Math.max(-1,Math.min(1,dot(p.u,q.u))))/2)*d)}; // de combien le bandeau dépasse à l'angle
  const G=F.map(f=>libres(f,z1)||[[0,f.L]]),debut=j=>G[j][0]?.[0]===0,fin=j=>G[j].at(-1)?.[1]===F[j].L;
  F.forEach((f,j)=>{
   const k=(j+1)%n,i=(j-1+n)%n,g=F[k];for(const [a,b] of G[j])W.boite('deco',f,a===0&&fin(i)?-bout(F[i],f):a,b===f.L&&debut(k)?f.L+bout(f,g):b,z0,z1,0,d);
   if(rond&&fin(j)&&debut(k)&&cro(f.u,g.u)>1e-6){const o=c[(j+1)%n],w0=Math.atan2(f.n[1],f.n[0]);let w=Math.atan2(g.n[1],g.n[0])-w0;if(w<0)w+=2*Math.PI;const m=Math.max(3,Math.round(w/.2));
    W.prisme('deco',[o,...Array.from({length:m+1},(_,i)=>add(o,[Math.cos(w0+w*i/m),Math.sin(w0+w*i/m)],d))],z0,z1)}
  });
 }
 /* Corniche à deux ressauts, sous la ligne haute du mur. */
 function corniche(W,c,z,libres){bandeau(W,c,z-HAUT.sous,z-.18,.1,false,libres);bandeau(W,c,z-.18,z+.002,.24,false,libres)}

 /* Les pièces extérieures d'un niveau ouvertes sur la façade, avec leurs ouvertures. murs : tous les murs du niveau. */
 function loggias(x,lu,murs){
  const ouverts=x.ouvertures.filter(q=>q.type==='ouvert'&&murs.get(q.mur)?.id[0]==='f');
  return lu.pieces.filter(p=>p.t&&DEHORS.test(p.t.nom)).map(p=>({p,ouverts:ouverts.filter(q=>{const m=murs.get(q.mur),u=C.sens(m);return dans(add(place(q,m),[-u[1],u[0]],.3),p.face)})})).filter(l=>l.ouverts.length);
 }
 /* Creuser une loggia : sol, plafond et murs du fond, percés de leurs propres ouvertures. k : matière de la façade. */
 function creuser(W,p,x,murs,sol,plafond,z,H,k,s,compte){
  for(const net of p.net){
   if(aire(net)<0)continue;W.plaque('sol',net,sol);W.plaque('plafond',net,plafond,false);
   const r=net.slice().reverse();r.forEach((a,j)=>{
    const f=W.face(a,r[(j+1)%r.length]),trous=[];if(f.L<.01)return;
    for(const q of x.ouvertures){
     const m=murs.get(q.mur);if(!m||Math.abs(cro(C.sens(m),f.u))>.02)continue;
     // L'ouverture est dans le mur juste derrière cette face.
     const w=sub(place(q,m),a),t=dot(w,f.u),facade=m.id[0]==='f'&&q.type!=='ouvert';if(facade||dot(w,f.n)>0||Math.abs(-dot(w,f.n)-C.EPAIS[m.type]/2)>.04||t<0||t>f.L)continue;
     const t0=Math.max(.01,t-q.l/2),t1=Math.min(f.L-.01,t+q.l/2);if(t1-t0<.15)continue;
     if(q.type==='ouvert'){trous.push({type:q.type,t0,t1,z0:sol,z1:plafond,fond:0});continue}
     const [z0,z1]=hauteurs(q,z,H,true,s.allege,s.fen);trous.push({type:q.type,t0,t1,z0:Math.max(z0,sol),z1:Math.min(z1,plafond-.05),fond:.12});noter(compte,q);
    }
    pan(W,s.fond==='non'?k:'fond',f,sol,()=>plafond-sol,trous);for(const t of trous)chassis(W,f,t);
   });
  }
 }

 /* ---------- le bâtiment ---------- */
 /* o : bâtiment 3D ; plan : son plan dans la variante active, ou null ; lire : lecture d'un niveau (pièces et murs) ; s : style complet.
  * relief : null en terrain plat, sinon {sol(q) : hauteur du terrain par rapport au rez-de-chaussée ; rdj : hauteur du rez-de-jardin ajouté dessous, ou 0 ; seuil : hauteur dégagée qui fait un RDJ}.
  * Le rez-de-jardin est le niveau -1 de ce dessin ; son plan est rangé à part, dans plan.rdj.
  * Rend les triangles par matière, les arêtes, et le compte de ce qui a été dessiné. */
 function construire(o,plan,lire,s,trianguler,relief=null){
  const W=atelier(trianguler),n=o.n,enHaut=K.hauts(o).length,attique=o.toit==='attique'?enHaut:0,pente=o.toit==='pente'; // attique : leur nombre
  const propre=K.modifies(o).length>0; // un étage ou un attique a son propre contour
  const rdj=relief?.rdj||0,premier=rdj?-1:0,cont=i=>plan?plan.contours[Math.max(0,i)]:L.contour(o,Math.max(0,i)),bas=i=>o.z0+(i<0?-rdj:i?o.h1+(i-1)*o.h:0),niveau=i=>i<0?plan?.rdj:plan?.niv[i];
  /* Le terrain le long d'une façade, entre t0 et t1 et jusqu'à d devant elle : [plus bas, plus haut]. */
  const terre=(f,t0,t1,d=0)=>{if(!relief)return[0,0];const l=[];for(let k=0;k<=4;k++)for(const e of d?[0,d]:[0])l.push(relief.sol(add(add(f.a,f.u,t0+(t1-t0)*k/4),f.n,e)));return[Math.min(...l),Math.max(...l)]};
  /* Un mur en partie enterré n'a pas de fenêtre indicative : il faut que ce niveau soit dégagé, comme pour un RDJ. */
  const degage=(f,z,H)=>relief?(a,b)=>z+H-terre(f,a,b)[1]>=Math.min(relief.seuil,H)-.055:undefined;
  /* absents : balcons et ouvertures du plan des combles que le toit empêche de dessiner. */
  const compte={fenetres:0,portes:0,garages:0,grilles:0,balcons:0,loggias:0,sansPlan:0,comblesVides:false,absents:{balcons:0,ouvertures:0}};
  /* Matière d'un niveau : le rez-de-chaussée et le dernier niveau peuvent avoir la leur, s'ils ne font pas tout le bâtiment.
   * Sous un toit en pente, le dernier niveau est celui des combles : ses pignons. */
  const dernier=n-1+attique,matiere=i=>s.haut!=='non'&&(i===dernier||i>=n)&&dernier>0&&!pente?'haut':s.rdc!=='non'&&i===0&&dernier>0?'rdc':'mur';
  /* Hauteur libre sous le bandeau ou la corniche qui ferme un niveau. */
  const libreSous=(i,H)=>H-(i>=n-1?s.corniche==='oui'||s.bandeaux==='rond'?HAUT.sous:.1:s.bandeaux==='non'?.02:.22);
  /* Bas des poteaux d'un balcon : le balcon du dessous s'il est à l'aplomb, sinon le sol. */
  const pied=(i,b)=>{
   if(s.poteaux!=='oui'||attique&&i>=n)return undefined;
   // Un étage du dessous qui avance porte les poteaux.
   if(propre){const f=C.facades(cont(i)).find(m=>m.id===b.mur),u=f&&C.sens(f),q=f&&add(add(f.a,u,b.d),[u[1],-u[0]],b.p);if(q)for(let j=i-1;j>=0;j--)if(dedans(q,cont(j)))return()=>bas(j+1)+.02}
   for(let j=i-1;j>=premier&&(relief||bas(j)>=BAS);j--){const x=niveau(j);if(x&&L.dessine(x)&&x.balcons.some(v=>v.mur===b.mur&&Math.abs(v.d-b.d)<.4&&v.l>=b.l-.4&&v.p>=b.p-.2))return()=>bas(j)+.02}
   return relief?q=>relief.sol(q)-.1:()=>i?o.z0:0;
  };
  const cotes=c=>morceaux(c).flatMap(p=>p.map((a,j)=>{const b=p[(j+1)%p.length];return aire(p)<0?W.face(b,a):W.face(a,b)}));
  /* Ce que le plan dit d'un niveau : murs de façade, murs par nom, balcons creusés. */
  const etage=i=>{
   const x=niveau(i);if(!x||!L.dessine(x))return null;
   const c=cont(i),f=C.facades(c),murs=new Map([...f,...x.murs].map(m=>[m.id,m]));
   const creux=x.ouvertures.some(q=>q.type==='ouvert'&&q.mur[0]==='f')&&x.pieces.some(p=>DEHORS.test(p.nom))?loggias(x,lire(x,c),murs):[];
   return{x,murs,creux,creuses:new Set(creux.flatMap(l=>l.ouverts))};
  };
  /* Étendue d'une ouverture ou d'un balcon le long de la façade f ; null si elle n'y est pas. */
  const sur=(q,m,f)=>{const t=dot(sub(place(q,m),f.a),f.u),t0=Math.max(.02,t-q.l/2),t1=Math.min(f.L-.02,t+q.l/2);return t1-t0<(f.coupee?.6*q.l:.15)?null:{t,t0,t1}};
  /* Les autres parties d'un bâtiment séparé, collées à celle-ci. Rien ne se dessine là où elles touchent ses murs. */
  const voisins=K.mitoyens(o,propre?L.local(o):cont(0)).map(v=>({...v,...(v.niv?{niv:v.niv.map(e=>({...e,bas:e.bas+o.z0,haut:e.haut+o.z0}))}:{}),bas:v.bas+o.z0,mur:v.mur+o.z0,hauts:v.hauts.map(h=>({bas:h.bas+o.z0,haut:h.haut+o.z0,c:h.c}))})),communs={};
  const bout=(f,t0,t1)=>t0<=0&&t1>=f.L?f:Object.assign(W.face(add(f.a,f.u,t0),add(f.a,f.u,t1)),{coupee:true}),cachesDe=f=>K.caches(voisins,f.a,add(f.a,f.u,f.L));
  /* Les morceaux d'une façade où le mur s'arrête à l'air libre à la hauteur z. null : partout. */
  const libres=!voisins.length?()=>null:(f,z)=>K.visibles(cachesDe(f),f.L,z-.03,z).filter(b=>b.r.length).map(b=>[b.t0,b.t1]);
  /* Une façade d'un niveau : ses morceaux libres, où tout se dessine ; ailleurs, le mur nu qui dépasse de la partie voisine. */
  function tronçons(k,f,z,H){
   const l=voisins.length?cachesDe(f):[];if(!l.length)return[f];
   const pris=K.bouches(l,f.a,add(f.a,f.u,f.L),z),r=[];let t=0;for(const [a,b] of [...pris,[f.L,f.L]]){if(a-t>.05)r.push(bout(f,t,a));t=b}
   for(const [a,b] of pris)for(const v of K.visibles(l.map(c=>({...c,t0:c.t0-a,t1:c.t1-a})),b-a,z,z+H))for(const [y0,y1] of v.r)W.rect(k,f,a+v.t0,a+v.t1,y0,y1);
   return r;
  }
  for(let i=premier;i<n+attique;i++){
   const e=etage(i),z=bas(i),H=i<0?rdj:i?o.h:o.h1,k=matiere(i),terrain=!relief&&z<BAS,sol=terrain||relief&&!i?Math.max(z+.02,.06):z+.02,plafond=z+H-HAUT.plafond;if(!e)compte.sansPlan++; // le sol passe au-dessus du terrain
   cotes(cont(i)).forEach((entiere,j)=>tronçons(k,entiere,z,H).forEach(f=>{
    const m=e?.murs.get('f'+j),trous=[];
    if(m)for(const q of e.x.ouvertures){
     const p=q.mur===m.id&&sur(q,m,f);if(!p)continue;
     if(e.creuses.has(q)){trous.push({type:'ouvert',...p,z0:sol,z1:plafond,fond:C.EPAIS.facade});if(!terrain&&(!relief||z-terre(f,p.t0,p.t1)[0]>=BAS))garde(W,f,p.t0,p.t1,z+.02,s.garde,-.06);continue}
     const [z0,z1]=hauteurs(q,z,H,devant(e.x,m,q),s.allege,s.fen);
     trous.push({type:q.type==='ouvert'?'fenetre':q.type,...p,z0,z1,fond:RETRAIT});noter(compte,q);
    }
    pan(W,k,f,z,()=>H,trous,{socle:s.socle==='oui'&&i===0?HAUT.socle:0});for(const t of trous)chassis(W,f,t);
    decorer(W,f,s,e?trous:indicatives(W,f,z,H,degage(f,z,H)),z,()=>H,libreSous(i,H),i===dernier&&!pente?pansDroits(f,z,H):null);
    // Sur un attique, la terrasse repose sur le toit du dessous ; au-delà du retrait, c'est un vrai balcon.
    if(m)for(const b of e.x.balcons){
     const p=b.mur===m.id&&sur(b,m,f);if(!p||f.coupee&&(p.t<b.l/2-.2||p.t>f.L-b.l/2+.2))continue;const [g0,g1]=relief?terre(f,p.t-b.l/2,p.t+b.l/2,b.p):[0,0],pose=relief?z-(g0+g1)/2<BAS:terrain;
     balcon(W,f,p.t,b,z,s,{terrasse:pose||(propre&&i>0?[-1,1].every(k=>dedans(add(add(f.a,f.u,p.t+k*(b.l/2-.1)),f.n,b.p-.05),cont(i-1))):i>=n&&!(o.memeAttique&&i>n)&&b.p<=o.ret+.01),creux:relief&&pose?Math.max(0,z-g0)+.05:0,pied:pied(i,b),plafond:s.claustras==='oui'?z+H-.22:undefined});compte.balcons++;
    }
   }));
   if(e)for(const l of e.creux){creuser(W,l.p,e.x,e.murs,sol,plafond,z,H,k,s,compte);compte.loggias++}
  }

  /* ---------- toits ---------- */
  const c=cont(n-1),zt=bas(n-1)+(n>1?o.h:o.h1),tour=!voisins.length?(c,z)=>morceaux(c).forEach(p=>p.forEach((a,j)=>W.trait(a,z,p[(j+1)%p.length],z))):(c,z)=>cotes(c).forEach(f=>ligneDe(f,z));
  /* Les attiques, du plus bas au plus haut : contour, altitude du plancher et du toit, contour d'en dessous. cache : le suivant a le même contour, il n'y a rien à voir entre les deux. */
  const attiques=Array.from({length:attique},(_,k)=>({c:cont(n+k),bas:zt+k*o.h,z:zt+(k+1)*o.h,sous:k?cont(n+k-1):c,pose:!k||!o.memeAttique,cache:!!o.memeAttique&&k<attique-1&&(!propre||ET.memes(cont(n+k),cont(n+k+1))),i:n+k}));
  const bord=(c,z)=>cotes(c).forEach(f=>{for(const [a,b] of libres(f,z)||[[0,f.L]])W.boite('couvertine',f,a?a:-.03,b<f.L?b:f.L+.03,z-.1,z+.003,-.25,.03)}); // au ras de la hauteur du bâtiment
  /* Une ligne de la partie voisine au même endroit ne se trace qu'une fois : elle est rangée à part, au numéro de cette partie. */
  function traitCommun(id,a,z,b,y){(communs[id]||(communs[id]=[])).push(W.v3(a,z),W.v3(b,y))}
  function ligneDe(f,z){
   const l=cachesDe(f),cs=[...new Set([0,f.L,...l.flatMap(c=>[c.t0,c.t1])])].sort((x,y)=>x-y);
   for(let i=0;i<cs.length-1;i++){
    const m=(cs[i]+cs[i+1])/2,a=add(f.a,f.u,cs[i]),b=add(f.a,f.u,cs[i+1]),ici=l.filter(c=>c.t0<m&&c.t1>m&&c.haut>z-.02&&c.bas<z+.02),meme=ici.find(c=>Math.abs(c.haut-z)<.02);if(cs[i+1]-cs[i]<1e-4)continue;
    if(!ici.length||!meme&&(z===zt||attiques.some(a=>a.z===z)))W.trait(a,z,b,z);else if(meme)traitCommun(meme.id,a,z,b,z);
   }
  }
  /* Une arête de z0 à z1 en a : la part que la partie voisine trace aussi est rangée à part. */
  function arete(a,z0,z1){
   let y=z0;for(const v of voisins.filter(v=>v.niv))for(const e of v.niv)if(e.haut>y+.02&&e.bas<=y+.02&&e.c.some(q=>lg(sub(q,a))<.03)){const h=Math.min(e.haut,z1);if(h>y){traitCommun(v.id,a,y,a,h);y=h}}
   for(const v of voisins){if(v.niv)continue;const lui=v.pts.some(q=>lg(sub(q,a))<.03);if(!lui||v.mur<=y+.02)continue;const h=Math.min(v.mur,z1);traitCommun(v.id,a,y,a,h);y=h}
   for(const v of voisins)for(const h of v.hauts)if(h.haut>y+.02&&h.bas<=y+.02&&morceaux(h.c).flat().some(q=>lg(sub(q,a))<.03)){const e=Math.min(h.haut,z1);if(e>y){traitCommun(v.id,a,y,a,e);y=e}}
   if(z1>y+.001)W.trait(a,y,a,z1);
  }
  /* Les morceaux de la façade f, d'un niveau, que le contour q d'un autre niveau laisse libres : alignes, sans mur au même aplomb ; sinon, sans plancher au-dessus. */
  const hors=(f,q,alignes)=>{
   const a=f.a,b=add(f.a,f.u,f.L),l=alignes?morceaux(q).flatMap(p=>V.contre(a,b,p.slice().reverse())).sort((x,y)=>x[0]-y[0]):ET.dansContour(add(a,f.n,-.01),add(b,f.n,-.01),q),r=[];
   let t=0;for(const [x,y] of [...l,[f.L,f.L]]){if(x-t>.02)r.push([t,x]);t=Math.max(t,y)}return r;
  };
  const croiser=(l,m)=>!m?l:l.flatMap(([a,b])=>m.map(([c,d])=>[Math.max(a,c),Math.min(b,d)]).filter(([x,y])=>y-x>.02));
  if(o.z0>.05)W.plaque('dalle',cont(0),o.z0,false);
  /* Un étage en recul : le toit du dessous devient une terrasse. En avancée : son dessous est fermé. */
  if(propre)for(let i=1;i<n;i++){
   const q=cont(i-1),p=cont(i),z=bas(i);if(ET.memes(q,p))continue;if(V.moins(morceaux(p),morceaux(q)).some(m=>aire(m)>.005))W.plaque('dalle',p,z,false);if(!V.moins(morceaux(q),morceaux(p)).some(m=>aire(m)>.005))continue;
   W.plaque('terrasse',q,z);const plein=etage(i);
   for(const f of cotes(q))for(const [a,b] of croiser(hors(f,p),libres(f,z))){W.boite('couvertine',f,a>.01?a:-.03,b<f.L-.01?b:f.L+.03,z-.1,z+.003,-.25,.03);if(plein)garde(W,f,a+.1,b-.1,z,s.garde==='plein'||s.garde==='bois'?'barreaux':s.garde,-.12)}
  }
  if(propre)for(const [k,a] of attiques.entries())for(const p of morceaux(a.c))if(V.moins([p],morceaux(a.sous)).some(m=>aire(m)>.005))W.plaque('dalle',p,a.bas,false);
  if(!pente){W.plaque('terrasse',c,zt);bord(c,zt)}
  if(s.bandeaux!=='non'){
   const rond=s.bandeaux==='rond',d=rond?.5:.07;for(let i=1;i<n;i++)bandeau(W,propre?cont(i-1):c,bas(i)-.22,bas(i)+.03,d,rond,libres);
   if(rond&&!pente)for(const [q,z] of [[c,zt],...attiques.map(a=>[a.c,a.z])])for(const p of morceaux(q))bandeau(W,p,z-HAUT.sous,z+.002,d,true,libres);
  }
  if(s.corniche==='oui'&&!(pente&&s.debord==='oui')){corniche(W,c,zt,libres);for(const a of attiques)if(!a.cache)for(const p of morceaux(a.c))corniche(W,p,a.z,libres)}
  for(const a of attiques){
   if(!a.cache){for(const p of morceaux(a.c))W.plaque('terrasse',p,a.z);bord(a.c,a.z)}
   if(a.pose&&etage(a.i))for(const f of cotes(a.sous))for(const [t0,t1] of libres(f,a.bas)||[[0,f.L]])garde(W,f,t0+.1,t1-.1,a.bas,s.garde==='plein'||s.garde==='bois'?'barreaux':s.garde,-.12); // au bord du toit, un garde-corps léger
  }
  /* Ce que les plans disent des combles : un étage par niveau, avec son contour et l'altitude de son plancher au-dessus des murs. */
  const niveauxCombles=pente?Array.from({length:enHaut},(_,k)=>({e:etage(n+k),c:cont(n+k),y:k*o.h,i:n+k})):[];
  if(pente){if(plan&&enHaut&&!niveauxCombles.some(x=>x.e))compte.comblesVides=true;if(K.moule(o,c))coupee();else if(c.length===4)combles();else versants()}
  /* Le toit en pente, et ce que le plan des combles y met : fenêtres de toit sur les versants, fenêtres et balcons sur les pignons. */
  function combles(){
   /* Le toit avance au-delà des murs : un décor. Le faîtage garde sa hauteur, et le dessus reste dans le plan du toit. */
   const debord=(a,u,w,d,long,N,l,s0,s1)=>{
    const G=DEBORD*.8,R=(t,m)=>{const g=add(add(a,u,t),w,m);return[g[0],zt-m*h/d,-g[1]]},q=[R(-G,DEBORD),R(l+G,DEBORD),R(s1+G,-d),R(s0-G,-d)],bas=q.map(x=>x.map((v,i)=>v-N[i]*.12)),haut=long*(1+DEBORD/d),v=[[-G,0],[l+G,0],[s1+G,haut],[s0-G,haut]],U=[u[0],0,-u[1]];
    W.quad('toit',...q,N,v);W.quad('sousToit',bas[1],bas[0],bas[3],bas[2],W.oppose(N),[v[1],v[0],v[3],v[2]]);
    W.quad('rive',bas[0],bas[1],q[1],q[0],[w[0]*d/long,-h/long,-w[1]*d/long],v);W.quad('rive',bas[1],bas[2],q[2],q[1],U,v);W.quad('rive',bas[3],bas[0],q[0],q[3],W.oppose(U),v);
    for(const [i,j] of [[0,1],[1,2],[2,3],[3,0]])W.traits.push(q[i],q[j]);
   };
   const {p,r0,r1,h}=K.faite({...o,pts:c}),A=(a,z)=>W.v3(a,z),plans=[];
   const mur=(x,a)=>x.e?.murs.get('f'+c.findIndex(b=>lg(sub(b,a))<.02)); // les côtés gardent leur numéro d'un niveau de combles à l'autre
   for(const [a,b,q1,q0] of [[p[0],p[1],r1,r0],[p[2],p[3],r0,r1]]){ // un versant : égout de a à b, faîtage de q0 à q1
    const l=lg(sub(b,a)),u=uni(sub(b,a)),w=[u[1],-u[0]],d=Math.abs(dot(sub(q0,a),w)),long=Math.hypot(d,h),N=[w[0]*h/long,d/long,-w[1]*h/long],s0=dot(sub(q0,a),u),s1=dot(sub(q1,a),u);plans.push({a,w,d});
    if(s.debord==='oui')debord(a,u,w,d,long,N,l,s0,s1);else W.quad('toit',A(a,zt),A(b,zt),A(q1,zt+h),A(q0,zt+h),N,[[0,0],[l,0],[s1,long],[s0,long]]);
    for(const x of niveauxCombles){
     const m=mur(x,a),f=W.face(a,b);if(!m)continue;
     for(const q of x.e.x.ouvertures){
      const t=q.mur===m.id&&!x.e.creuses.has(q)&&sur(q,m,f);if(!t)continue;
      const y1=x.y+Math.min(h-x.y-.3,1.9),y0=Math.min(x.y+1,y1-.6),k=y1/h,t0=Math.max(t.t0,s0*k+.1),t1=Math.min(t.t1,l+(s1-l)*k-.1);
      if(q.type==='porte'||y0<x.y+.2||t1-t0<.3){compte.absents.ouvertures++;continue}
      const pt=(t,y,e)=>{const g=add(add(a,u,t),w,-d*y/h);return[g[0]+N[0]*e,zt+y+N[1]*e,-g[1]+N[2]*e]};
      fenetreDeToit((k,x0,x1,y0,y1,e)=>W.quad(k,pt(x0,y0,e),pt(x1,y0,e),pt(x1,y1,e),pt(x0,y1,e),N,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]),t0,t1,y0,y1);
     }
     compte.absents.balcons+=x.e.x.balcons.filter(b=>b.mur===m.id).length;
    }
   }
   if(s.corniche==='oui'&&s.debord==='oui')frise(h/plans[0].d);
   const kp=s.haut==='non'?'mur':'haut'; // matière des pignons
   const toit=q=>Math.min(...plans.map(({a,w,d})=>-dot(sub(q,a),w)*h/d)); // hauteur sous le toit au-dessus d'un point
   const ouvertes=new Map(); // hauteur du plafond des loggias creusées dans un pignon
   for(const x of niveauxCombles)for(const l of x.e?.creux||[]){
    // Une loggia se creuse dans un pignon si le toit laisse au moins 2 m au-dessus d'elle.
    const lim=Math.min(...l.p.net.flat().map(toit))-x.y-HAUT.plafond,pignon=l.ouverts.every(q=>[p[1],p[3]].some(a=>mur(x,a)?.id===q.mur)),z=zt+x.y;
    if(lim<2||!pignon){compte.absents.balcons++;continue}
    const H=Math.min(lim,2.5);creuser(W,l.p,x.e.x,x.e.murs,z+.02,z+H,z,H+HAUT.plafond,kp,s,compte);compte.loggias++;for(const q of l.ouverts)ouvertes.set(q,H);
   }
   for(const a of [p[1],p[3]]){
    const f=W.face(a,a===p[1]?p[2]:p[0]),pignon=t=>h*(1-Math.abs(2*t/f.L-1)),trous=[],poses=[];
    for(const x of niveauxCombles){
     const m=mur(x,a),z=zt+x.y;if(!m)continue;
     for(const q of x.e.x.ouvertures){
      const t=q.mur===m.id&&sur(q,m,f);if(!t)continue;
      if(x.e.creuses.has(q)){if(ouvertes.has(q)){trous.push({type:'ouvert',...t,z0:z+.02,z1:z+ouvertes.get(q),fond:C.EPAIS.facade});garde(W,f,t.t0,t.t1,z+.02,s.garde,-.06)}continue}
      const libre=Math.min(pignon(t.t0)-x.y,pignon(t.t1)-x.y,x.i<n+enHaut-1?o.h:2.9)-.2,[z0,z1]=hauteurs(q,z,libre+HAUT.sous,devant(x.e.x,m,q),s.allege,s.fen); // 20 cm gardés sous le toit
      if(z1-z0<(q.type==='porte'?1.9:.45)){compte.absents.ouvertures++;continue}
      trous.push({type:q.type==='ouvert'?'fenetre':q.type,...t,z0,z1,fond:RETRAIT});noter(compte,q);
     }
     for(const b of x.e.x.balcons){const t=b.mur===m.id&&sur(b,m,f);if(t)poses.push([t.t,b,z,pied(x.i,b)])}
    }
    pan(W,kp,f,zt,pignon,trous,{coupes:[f.L/2]});for(const t of trous)chassis(W,f,t);decorer(W,f,s,trous,zt,pignon,h,pansPignon(f,zt,h));
    for(const [t,b,z,pied] of poses){balcon(W,f,t,b,z,s,{pied});compte.balcons++}
   }
   if(s.debord!=='oui'){W.trait(r0,zt+h,r1,zt+h);for(const [a,r] of [[p[0],r0],[p[3],r0],[p[1],r1],[p[2],r1]])W.trait(a,zt,r,zt+h)}
   else for(const [a,b] of [[p[1],p[2]],[p[3],p[0]]])W.trait(a,zt,b,zt);
  }
  /* Une grande ouverture devient plusieurs fenêtres de toit côte à côte, sur la même largeur. poser : un rectangle dans le plan du toit, décollé de e. */
  function fenetreDeToit(poser,t0,t1,y0,y1){
   const nb=Math.max(1,Math.ceil((t1-t0)/1.2-.01)),pas=(t1-t0)/nb;poser('cadre',t0-.06,t1+.06,y0-.06,y1+.06,.05);
   for(let i=0;i<nb;i++)poser('vitre',t0+pas*i+(i?.04:0),t0+pas*(i+1)-(i<nb-1?.04:0),y0,y1,.07);compte.fenetres++;
  }
  /* Sous l'avancée d'un toit de cette pente, une corniche plus fine, au-dessus des fenêtres. */
  function frise(tan){
   const y=zt-.12*(tan+Math.hypot(1,tan)),H=n>1?o.h:o.h1,y0=Math.max(y-.2,hauteurs({type:'fenetre',l:1},zt-H,H,false,s.allege,s.fen)[1]+.02);if(y-y0>.06)bandeau(W,c,y0,y,.12,false,libres);
  }
  /* Le toit d'une partie séparée : les versants du toit d'origine, coupés à la partie. Au-dessus du trait de coupe, le mur monte jusqu'au toit. */
  function coupee(){
   const ps=K.pans(o,c),h=K.hautToit(o,c),tan=K.pentu(o),kp=s.haut==='non'?'mur':'haut',cs=cotes(c),chez=(l,q,n)=>l.some(x=>dans(add(q,n,.01),x.pts));
   for(const v of ps){const u=uni(sub(v.b,v.a)),w=[-u[1],u[0]],pt=v.z(add(v.a,w,1)),co=1/Math.hypot(1,pt);Object.assign(v,{u,w,pt,co,N:[-w[0]*pt*co,co,w[1]*pt*co]})}
   const v3=(q,z)=>W.v3(q,zt+z),uv=(v,q)=>[dot(sub(q,v.a),v.u),cro(v.u,sub(q,v.a))/v.co];
   const facette=(k,v,pts,z,haut)=>{for(const t of trianguler(pts)){let q=t.map(i=>pts[i]);if((aire(q)>0)!==haut)q=q.reverse();W.tri(k,q.map(a=>v3(a,z(a))),haut?v.N:W.oppose(v.N),q.map(a=>uv(v,a)))}};
   /* Le profil du toit le long d'une façade : [place, hauteur]. */
   const profil=f=>{const l=[];for(const v of ps)for(const q of v.pts){const r=sub(q,f.a),t=dot(r,f.u);if(Math.abs(cro(f.u,r))<.01&&t>-.01&&t<f.L+.01&&!l.some(x=>Math.abs(x[0]-t)<.01))l.push([t,v.z(q)])}return l.sort((a,b)=>a[0]-b[0])};
   const hautDe=(l,t)=>{if(!l.length)return 0;let i=l.findIndex(x=>x[0]>=t);if(i<=0)return l[i<0?l.length-1:0][1];const [a,b]=[l[i-1],l[i]];return a[1]+(b[1]-a[1])*(t-a[0])/Math.max(1e-9,b[0]-a[0])};
   const bords=cs.map(f=>{const l=profil(f);return{f,l,h:Math.max(0,...l.map(x=>x[1]))}}),large=s.debord==='oui';
   // Le toit avance au-delà des murs, sauf au trait de coupe : un décor.
   const surTrait=K.moule(o,c),libre=f=>surTrait.some((a,i)=>{const b=surTrait[(i+1)%surTrait.length],u=uni(sub(b,a));return Math.abs(cro(u,sub(f.a,a)))<.02&&Math.abs(cro(u,sub(add(f.a,f.u,f.L),a)))<.02}),E=large?V.ecarter(c,i=>libre(cs[i])?DEBORD:0):null;
   const nappes=!large?ps:nappesLarges().flatMap(v=>V.commun([v.pts],[E],0).map(pts=>({...v,pts})));
   function nappesLarges(){
    const t=surTrait,M=t.length===4?null:H.elargi(t,DEBORD),de=(a,b)=>ps.find(v=>lg(sub(v.a,a))<.01&&lg(sub(v.b,b))<.01);
    if(t.length===4)return[...new Set(ps.map(v=>v.a))].map(a=>{const v=ps.find(x=>x.a===a),L=lg(sub(v.b,v.a)),d=K.hautToit({...o,moule:null,pts:t})/v.pt,p=(x,y)=>add(add(v.a,v.u,x),v.w,y);return{...v,pts:[p(-DEBORD*.8,-DEBORD),p(L+DEBORD*.8,-DEBORD),p(L+DEBORD*.8,d),p(-DEBORD*.8,d)]}});
    return[...ps,...(M?t.map((a,i)=>{const j=(i+1)%t.length,v=de(a,t[j]);return v&&{...v,pts:[M[i],M[j],t[j],a]}}).filter(Boolean):[])];
   }
   for(const v of nappes){
    facette('toit',v,v.pts,v.z,true);if(large)facette('sousToit',v,v.pts,q=>v.z(q)-.13,false);
    v.pts.forEach((a,i)=>{
     const b=v.pts[(i+1)%v.pts.length],u=uni(sub(b,a)),n=[u[1],-u[0]],m=add(a,sub(b,a),.5),za=v.z(a),zb=v.z(b);if(lg(sub(b,a))<.02)return;
     if(chez(nappes.filter(x=>lg(sub(x.a,v.a))<.01&&lg(sub(x.b,v.b))<.01),m,n))return;const autre=chez(nappes,m,n),lui=!autre&&voisins.find(x=>chez([x],m,n)&&x.pente&&Math.abs(x.mur+x.pente(add(m,n,.01))-zt-v.z(m))<.05);
     if(lui)traitCommun(lui.id,a,zt+za,b,zt+zb);else if(large||autre||Math.max(za,zb)>.02)W.trait(a,zt+za,b,zt+zb);
     if(large&&!autre&&!lui){W.quad('rive',v3(a,za-.13),v3(b,zb-.13),v3(b,zb),v3(a,za),[n[0],0,-n[1]],[[0,0],[1,0],[1,.13],[0,.13]]);W.trait(a,zt+za-.13,b,zt+zb-.13)}
    });
   }
   if(s.corniche==='oui'&&large)frise(tan);
   // Les murs qui montent sous le toit : les pignons d'origine et le mur de la coupe, là où aucune partie voisine ne les cache.
   for(const {f:F,l,h:H1} of bords){
    if(H1<.05)continue;const j=cs.indexOf(F),cache=cachesDe(F),coupes=[...new Set([0,F.L,...l.map(x=>x[0]),...cache.flatMap(x=>[x.t0,x.t1])])].sort((a,b)=>a-b),r=[];
    for(let i=0;i<coupes.length-1;i++){const a=coupes[i],b=coupes[i+1],m=(a+b)/2,q=add(add(F.a,F.u,m),F.n,.01);if(b-a<.01)continue;
     const plein=cache.some(x=>x.t0<m&&x.t1>m&&(x.haut+(x.v?.pente?x.v.pente(q):0)>=zt+hautDe(l,m)-.05));if(plein)continue;if(r.length&&Math.abs(r.at(-1)[1]-a)<.01)r.at(-1)[1]=b;else r.push([a,b])}
    for(const [a,b] of r){
     const f=bout(F,a,b),haut=t=>hautDe(l,a+t),trous=[],poses=[],nu=K.bouches(cache,F.a,add(F.a,F.u,F.L),zt);
     for(const x of niveauxCombles){
      const m=x.e?.murs.get('f'+j),z=zt+x.y;if(!m)continue;
      for(const q of x.e.x.ouvertures){
       const t=q.mur===m.id&&!x.e.creuses.has(q)&&sur(q,m,f);if(!t||nu.some(([p,w])=>p<a+t.t1&&w>a+t.t0))continue;
       const libre=Math.min(haut(t.t0)-x.y,haut(t.t1)-x.y,x.i<n+enHaut-1?o.h:2.9)-.2,[z0,z1]=hauteurs(q,z,libre+HAUT.sous,devant(x.e.x,m,q),s.allege,s.fen);
       if(z1-z0<(q.type==='porte'?1.9:.45)){compte.absents.ouvertures++;continue}trous.push({type:q.type==='ouvert'?'fenetre':q.type,...t,z0,z1,fond:RETRAIT});noter(compte,q);
      }
      for(const g of x.e.x.balcons){const t=g.mur===m.id&&sur(g,m,f);if(t&&!nu.some(([p,w])=>p<a+t.t+g.l/2&&w>a+t.t-g.l/2))poses.push([t.t,g,z,pied(x.i,g)])}
     }
     pan(W,kp,f,zt,haut,trous,{coupes:l.map(x=>x[0]-a).filter(t=>t>0&&t<b-a)});for(const t of trous)chassis(W,f,t);decorer(W,f,s,trous,zt,haut,h,null);
     for(const [t,g,z,p] of poses){balcon(W,f,t,g,z,s,{pied:p});compte.balcons++}
    }
   }
   // Les fenêtres du plan des combles, posées sur les versants quand elles y tiennent en entier.
   for(const x of niveauxCombles){
    if(!x.e)continue;compte.absents.balcons+=x.e.creux.length;
    cotes(x.c).forEach((f,j)=>{
     const m=x.e.murs.get('f'+j);if(!m||bords.some(b=>b.h>=.05&&Math.abs(cro(b.f.u,sub(f.a,b.f.a)))<.05&&dot(b.f.u,f.u)>.999))return;compte.absents.balcons+=x.e.x.balcons.filter(b=>b.mur===m.id).length;
     for(const q of x.e.x.ouvertures){
      const w=q.mur===m.id&&!x.e.creuses.has(q)&&sur(q,m,f);if(!w)continue;let bon=null;
      if(q.type!=='porte')for(const haut of [1.9,1.7,1.5,1.3])for(const v of ps)if(!bon&&dot(v.u,f.u)>.999&&Math.abs(v.z(f.a)-x.y)<.1){
       const y1=x.y+Math.min(haut,h-x.y-.3),y0=Math.min(x.y+1,y1-.6),de=dot(sub(f.a,v.a),v.u);if(y0<x.y+.2)continue;const p=(t,y)=>add(add(v.a,v.u,t),v.w,y/v.pt);
       for(const e of [0,.1,.2,.3]){const t0=de+w.t0+e,t1=de+w.t1-e;if(t1-t0>=.3&&[[t0,y0],[t1,y0],[t1,y1],[t0,y1]].every(([t,y])=>ps.some(z=>z.a===v.a&&dans(p(t+(t===t0?-.08:.08),y),z.pts)))){bon={v,t0,t1,y0,y1,p};break}}
      }
      if(!bon){compte.absents.ouvertures++;continue}
      const {v,p}=bon,pt=(t,y,e)=>{const g=p(t,y);return[g[0]+v.N[0]*e,zt+y+v.N[1]*e,-g[1]+v.N[2]*e]};
      fenetreDeToit((k,x0,x1,y0,y1,e)=>W.quad(k,pt(x0,y0,e),pt(x1,y0,e),pt(x1,y1,e),pt(x0,y1,e),v.N,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]),bon.t0,bon.t1,bon.y0,bon.y1);
     }
    });
   }
  }
  /* Le toit d'une forme qui n'a pas quatre côtés : un versant par façade, avec ses arêtes et ses noues. Pas de pignon : seules des fenêtres de toit y tiennent. */
  function versants(){
   const t=K.croupes(c),tan=K.pentu(o),h=t.max*tan,co=1/Math.hypot(1,tan),F=c.map((a,i)=>{const u=uni(sub(c[(i+1)%c.length],a)),v=[-u[1],u[0]];return{a,u,v,N:[-v[0]*tan*co,co,v[1]*tan*co]}});
   const v3=(q,d,e=0,N=[0,1,0])=>[q[0]+N[0]*e,zt+d*tan+N[1]*e,-q[1]+N[2]*e],uv=(f,q,d)=>[dot(sub(q,f.a),f.u),d/co];
   for(const b of t.bandes){const f=F[b.i];W.quad('toit',v3(b.a,b.d0),v3(b.b,b.d0),v3(b.c,b.d1),v3(b.d,b.d1),f.N,[uv(f,b.a,b.d0),uv(f,b.b,b.d0),uv(f,b.c,b.d1),uv(f,b.d,b.d1)])}
   for(const a of t.aretes)W.trait(a.p,zt+a.dp*tan,a.q,zt+a.dq*tan);
   const large=s.debord==='oui'&&H.elargi(c,DEBORD);
   if(large)F.forEach((f,i)=>{ // le toit avance au-delà des murs : un décor
    const j=(i+1)%c.length,[a,b,p,q]=[large[i],large[j],c[j],c[i]],e=.14,g=[uv(f,a,-DEBORD),uv(f,b,-DEBORD),uv(f,p,0),uv(f,q,0)],bas=(q,d)=>{const z=v3(q,d);return[z[0],z[1]-e,z[2]]},l=lg(sub(b,a));
    W.quad('toit',v3(a,-DEBORD),v3(b,-DEBORD),v3(p,0),v3(q,0),f.N,g);W.quad('sousToit',bas(b,-DEBORD),bas(a,-DEBORD),bas(q,0),bas(p,0),W.oppose(f.N),[g[1],g[0],g[3],g[2]]);
    W.quad('rive',bas(a,-DEBORD),bas(b,-DEBORD),v3(b,-DEBORD),v3(a,-DEBORD),[-f.v[0],0,f.v[1]],[[0,0],[l,0],[l,e],[0,e]]);
    const z=zt-DEBORD*tan;W.trait(a,z,b,z);W.trait(a,z-e,b,z-e);W.trait(a,z-e,a,z);if(Math.abs(cro(F[(i-1+c.length)%c.length].u,f.u))>1e-4)W.trait(a,z,q,zt);
   });
   if(s.corniche==='oui'&&large)frise(tan);
   for(const x of niveauxCombles){
    if(!x.e)continue;compte.absents.balcons+=x.e.x.balcons.length+x.e.creux.length;
    cotes(x.c).forEach((f,j)=>{
     const m=x.e.murs.get('f'+j);if(!m)return;const D=x.y/tan,pres=(l,ou)=>l.filter(b=>{const g=F[b.i];return dot(g.u,f.u)>.999&&Math.abs(dot(sub(f.a,g.a),g.v)-ou)<.05});
     const ici=pres(H.front(t,D+1e-6),D);
     for(const q of x.e.x.ouvertures){
      const w=q.mur===m.id&&!x.e.creuses.has(q)&&sur(q,m,f);if(!w)continue;let bon=null;
      // La plus haute fenêtre qui tient en entier sur le versant.
      if(q.type!=='porte')for(const haut of [1.9,1.7,1.5,1.3])for(const {i} of ici){
       const y1=x.y+Math.min(haut,h-x.y-.3),y0=Math.min(x.y+1,y1-.6);if(y0<x.y+.2)continue;
       const g=F[i],de=dot(sub(f.a,g.a),g.u);for(const b of H.front(t,y1/tan))if(b.i===i){const bords=[y0,y1].map(y=>H.front(t,y/tan).filter(z=>z.i===i&&dot(sub(z.b,b.a),g.u)>0&&dot(sub(b.b,z.a),g.u)>0)[0]);if(bords.includes(undefined))continue;
        const t0=Math.max(de+w.t0,...bords.map(z=>dot(sub(z.a,g.a),g.u)+.1)),t1=Math.min(de+w.t1,...bords.map(z=>dot(sub(z.b,g.a),g.u)-.1));if(t1-t0>=.3&&(!bon||t1-t0>bon.t1-bon.t0+.05))bon={g,t0,t1,y0,y1}}
      }
      if(!bon){compte.absents.ouvertures++;continue}
      const {g}=bon,pt=(t,y,e)=>v3(add(add(g.a,g.u,t),g.v,y/tan),y/tan,e,g.N);
      fenetreDeToit((k,x0,x1,y0,y1,e)=>W.quad(k,pt(x0,y0,e),pt(x1,y0,e),pt(x1,y1,e),pt(x0,y1,e),g.N,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]),bon.t0,bon.t1,bon.y0,bon.y1);
     }
    });
   }
  }

  /* ---------- arêtes ---------- */
  const couvert=pente&&s.debord==='oui'; // l'avancée du toit cache le haut des murs
  if(!propre){tour(c,o.z0);if(rdj)tour(c,-rdj);if(!couvert)tour(c,zt);for(const a of c)arete(a,o.z0-rdj,couvert?zt-.15:zt)}
  else{ // les niveaux de même contour d'un seul trait ; entre deux contours, pas de ligne là où le mur continue
   const bandes=[];for(let i=0;i<n;i++){const e=bandes.at(-1);if(e&&ET.memes(e.c,cont(i)))e.z1=bas(i)+(i?o.h:o.h1);else bandes.push({c:cont(i),z0:i?bas(i):o.z0-rdj,z1:bas(i)+(i?o.h:o.h1)})}
   const ligne=(c,z,autre)=>{for(const f of cotes(c))for(const [a,b] of autre?hors(f,autre,true):[[0,f.L]])if(voisins.length)ligneDe(bout(f,a,b),z);else W.trait(add(f.a,f.u,a),z,add(f.a,f.u,b),z)};
   bandes.forEach((e,k)=>{ligne(e.c,e.z0,bandes[k-1]?.c);if(!k&&rdj)ligne(e.c,o.z0);const fin=k===bandes.length-1;if(!fin||!couvert)ligne(e.c,e.z1,bandes[k+1]?.c);for(const a of e.c)arete(a,e.z0,fin&&couvert?zt-.15:e.z1)});
  }
  for(const x of attiques){if(!x.cache||s.traits)tour(x.c,x.z);for(const a of morceaux(x.c).flat())arete(a,x.bas,x.z)}
  if(s.traits)for(let i=1;i<n;i++)tour(propre?cont(i-1):c,bas(i));
  return{lots:W.M,traits:W.traits,communs,compte};
 }
 const api={hauteurs,devant,construire,arrondi,HAUT,BAIE,RETRAIT,DEBORD};
 if(node)module.exports=api;else root.MaquetteFacades=api;
})(typeof window==='undefined'?globalThis:window);
