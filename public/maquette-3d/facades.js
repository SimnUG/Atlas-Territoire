/* Du plan 2D aux façades 3D. Aucun lien avec l'écran : rend des triangles rangés par matière, dans le repère du plan.
 * La place et la largeur de chaque ouverture viennent du plan. Seules les hauteurs, absentes du plan, sont des valeurs par défaut. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const G=node?require('./geometrie'):root.MaquetteGeometrie,K=node?require('./calculs'):root.MaquetteCalculs,C=node?require('./plan-calculs'):root.PlanCalculs,L=node?require('./plans'):root.PlanProjet;
 const {add,sub,dot,cro,lg,uni,aire,dans}=G;
 /* Hauteurs en mètres, depuis le sol du niveau. sous : distance gardée sous le niveau du dessus. */
 const HAUT={linteau:2.2,haute:2.45,porte:2.15,seuil:.04,sous:.3,garde:1.02,dalle:.2,plafond:.25},ALLEGES={normale:.95,haute:.45,toute:HAUT.seuil};
 const RETRAIT=.18; // profondeur du tableau : le châssis est posé en retrait du mur
 const BAIE=1.8; // à partir de cette largeur, une fenêtre du plan est une porte-fenêtre
 const DEHORS=/^(loggia|balcon|terrasse)/i; // une pièce de ce nom, ouverte sur la façade, est un balcon creusé dans le bâtiment
 const BAS=.6; // en dessous, on est au niveau du terrain : une terrasse, sans garde-corps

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
  const trait=(a,z,b,y)=>traits.push(v3(a,z),v3(b,y));
  return{M,traits,quad,tri,v3,face,rect,boite,plaque,trait,oppose};
 }

 /* ---------- murs et ouvertures ---------- */
 /* Un pan de mur vu de l'extérieur, posé à z et percé de ses ouvertures {t0,t1,z0,z1,fond}. fond : profondeur du tableau.
  * haut : hauteur du mur à la distance t. Il monte droit d'une coupe à l'autre, ce qui dessine aussi un pignon. */
 function pan(W,k,f,z,haut,trous,coupes=[]){
  const cs=[...new Set([0,f.L,...coupes,...trous.flatMap(t=>[t.t0,t.t1])])].sort((a,b)=>a-b);
  for(let i=0;i<cs.length-1;i++){
   const a=cs[i],b=cs[i+1],m=(a+b)/2;if(b-a<1e-4)continue;let y=z;
   for(const t of trous.filter(t=>t.t0<m&&t.t1>m).sort((p,q)=>p.z0-q.z0)){if(t.z0>y)W.rect(k,f,a,b,y,t.z0);y=Math.max(y,t.z1)}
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
  if(type==='porte'){W.boite('porte',f,t0,t1,z0,z1,d-.05,d);c(t0+l*.82,t0+l*.86,z0+.85,z0+1.25);return}
  W.rect('vitre',f,t0,t1,z0,z1,d);
  c(t0,t1,z0,z0+e);c(t0,t1,z1-e,z1);c(t0,t0+e,z0+e,z1-e);c(t1-e,t1,z0+e,z1-e);
  const n=Math.max(1,Math.round(l/.8));for(let i=1;i<n;i++){const m=t0+l*i/n;c(m-.035,m+.035,z0+e,z1-e)}
 }
 /* Bas et haut d'une ouverture, pour un niveau de hauteur H posé à z. balcon : elle donne sur un balcon. */
 function hauteurs(o,z,H,balcon,allege,fen){
  const h=Math.min(fen==='toute'?Infinity:fen==='haute'?HAUT.haute:HAUT.linteau,H-HAUT.sous),bas=o.type!=='fenetre'||o.l>=BAIE||balcon;
  return[z+(bas?HAUT.seuil:Math.max(HAUT.seuil,Math.min(allege,h-.6))),z+(o.type==='porte'?Math.min(HAUT.porte,h):h)];
 }
 /* Fenêtres d'un niveau sans plan : régulières, à plat et pâles, elles sont seulement indicatives. */
 function indicatives(W,f,z,H){
  const k=Math.floor((f.L-1)/3);for(let j=0;j<k;j++){const m=f.L/k*(j+.5);W.rect('indicatif',f,m-.65,m+.65,z+.95,z+Math.min(HAUT.linteau,H-.35),.012)}
 }
 const place=(o,m)=>add(m.a,C.sens(m),o.d); // le milieu d'une ouverture ou d'un balcon, sur l'axe de son mur
 const devant=(x,m,q)=>x.balcons.some(b=>b.mur===m.id&&Math.abs(b.d-q.d)<(b.l+q.l)/2-.1);

 /* ---------- balcons ---------- */
 /* Garde-corps de t0 à t1 le long d'une façade, posé à z, à d vers l'extérieur. */
 function garde(W,f,t0,t1,z,d=0){
  const h=HAUT.garde,b=(a,c,y,x,p)=>W.boite('garde',f,a,c,z+y,z+x,d-p,d+p);if(t1-t0<.1)return;
  b(t0,t1,h-.05,h,.025);b(t0,t0+.04,0,h-.05,.02);b(t1-.04,t1,0,h-.05,.02);W.rect('verre',f,t0+.04,t1-.04,z+.08,z+h-.05,d);
 }
 /* Balcon b posé au niveau z sur la façade f. terrasse : il repose sur un sol existant, il n'a donc ni dalle, ni garde-corps. */
 function balcon(W,f,t,b,z,terrasse){
  const t0=t-b.l/2,t1=t+b.l/2,e=.06,p=(q,d)=>add(add(f.a,f.u,q),f.n,d),g=(q,r,l)=>garde(W,W.face(q,r),0,l,z+.02);
  // Au ras du terrain, la terrasse passe juste au-dessus d'une pelouse.
  if(terrasse){W.boite('sol',f,t0,t1,z<BAS?0:z,z<BAS?Math.max(z+.05,.15):z+.05,0,b.p);return}
  W.boite('dalle',f,t0,t1,z+.02-HAUT.dalle,z+.02,0,b.p);
  g(p(t0+e,b.p-e),p(t1-e,b.p-e),b.l-2*e);g(p(t0+e,0),p(t0+e,b.p-e),b.p-e);g(p(t1-e,b.p-e),p(t1-e,0),b.p-e);
 }
 /* Les pièces extérieures d'un niveau ouvertes sur la façade, avec leurs ouvertures. murs : tous les murs du niveau. */
 function loggias(x,lu,murs){
  const ouverts=x.ouvertures.filter(q=>q.type==='ouvert'&&murs.get(q.mur)?.id[0]==='f');
  return lu.pieces.filter(p=>p.t&&DEHORS.test(p.t.nom)).map(p=>({p,ouverts:ouverts.filter(q=>{const m=murs.get(q.mur),u=C.sens(m);return dans(add(place(q,m),[-u[1],u[0]],.3),p.face)})})).filter(l=>l.ouverts.length);
 }
 /* Creuser une loggia : sol, plafond et murs du fond, percés de leurs propres ouvertures. */
 function creuser(W,p,x,murs,sol,plafond,z,H,o,compte){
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
     const [z0,z1]=hauteurs(q,z,H,true,o.allege,o.fen);trous.push({type:q.type,t0,t1,z0:Math.max(z0,sol),z1:Math.min(z1,plafond-.05),fond:.12});compte[q.type==='porte'?'portes':'fenetres']++;
    }
    pan(W,'mur',f,sol,()=>plafond-sol,trous);for(const t of trous)chassis(W,f,t);
   });
  }
 }

 /* ---------- le bâtiment ---------- */
 /* o : bâtiment 3D ; plan : son plan dans la variante active, ou null ; lire : lecture d'un niveau (pièces et murs) ; s : style complet.
  * Rend les triangles par matière, les arêtes, et le compte de ce qui a été dessiné. */
 function construire(o,plan,lire,s,trianguler){
  const W=atelier(trianguler),n=o.n,sousToit=K.etages(o).length>n,attique=o.toit==='attique'&&sousToit,pente=o.toit==='pente'&&sousToit,regles={allege:ALLEGES[s.fen],fen:s.fen};
  const cont=i=>plan?plan.contours[i]:L.contour(o,i),bas=i=>o.z0+(i?o.h1+(i-1)*o.h:0);
  /* absents : balcons et ouvertures du plan des combles que le toit empêche de dessiner. */
  const compte={fenetres:0,portes:0,balcons:0,loggias:0,sansPlan:0,comblesVides:false,absents:{balcons:0,ouvertures:0}};
  const cotes=c=>c.map((a,j)=>{const b=c[(j+1)%c.length];return aire(c)<0?W.face(b,a):W.face(a,b)});
  /* Ce que le plan dit d'un niveau : murs de façade, murs par nom, balcons creusés. */
  const etage=i=>{
   const x=plan?.niv[i];if(!x||!L.dessine(x))return null;
   const c=cont(i),f=C.facades(c),murs=new Map([...f,...x.murs].map(m=>[m.id,m]));
   const creux=x.ouvertures.some(q=>q.type==='ouvert'&&q.mur[0]==='f')&&x.pieces.some(p=>DEHORS.test(p.nom))?loggias(x,lire(x,c),murs):[];
   return{x,f,murs,creux,creuses:new Set(creux.flatMap(l=>l.ouverts))};
  };
  /* Étendue d'une ouverture ou d'un balcon le long de la façade f ; null si elle n'y est pas. */
  const sur=(q,m,f)=>{const t=dot(sub(place(q,m),f.a),f.u),t0=Math.max(.02,t-q.l/2),t1=Math.min(f.L-.02,t+q.l/2);return t1-t0<.15?null:{t,t0,t1}};
  for(let i=0;i<n+(attique?1:0);i++){
   const e=etage(i),z=bas(i),H=i?o.h:o.h1,terrain=z<BAS,sol=terrain?Math.max(z+.02,.06):z+.02,plafond=z+H-HAUT.plafond;if(!e)compte.sansPlan++; // le sol passe au-dessus du terrain
   cotes(cont(i)).forEach((f,j)=>{
    const m=e?.f[j],trous=[];
    if(m)for(const q of e.x.ouvertures){
     const p=q.mur===m.id&&sur(q,m,f);if(!p)continue;
     if(e.creuses.has(q)){trous.push({type:'ouvert',...p,z0:sol,z1:plafond,fond:C.EPAIS.facade});if(!terrain)garde(W,f,p.t0,p.t1,z+.02,-.06);continue}
     const [z0,z1]=hauteurs(q,z,H,devant(e.x,m,q),regles.allege,s.fen);
     trous.push({type:q.type==='ouvert'?'fenetre':q.type,...p,z0,z1,fond:RETRAIT});compte[q.type==='porte'?'portes':'fenetres']++;
    }
    pan(W,'mur',f,z,()=>H,trous);for(const t of trous)chassis(W,f,t);if(!e)indicatives(W,f,z,H);
    // Sur un attique, la terrasse repose sur le toit du dessous ; au-delà du retrait, c'est un vrai balcon.
    if(m)for(const b of e.x.balcons){const p=b.mur===m.id&&sur(b,m,f);if(p){balcon(W,f,p.t,b,z,terrain||attique&&i===n&&b.p<=o.ret+.01);compte.balcons++}}
   });
   if(e)for(const l of e.creux){creuser(W,l.p,e.x,e.murs,sol,plafond,z,H,regles,compte);compte.loggias++}
  }

  /* ---------- toits ---------- */
  const c=cont(0),zt=bas(n-1)+(n>1?o.h:o.h1),tour=(c,z)=>c.forEach((a,j)=>W.trait(a,z,c[(j+1)%c.length],z)),haut=attique?cont(n):null;
  const bord=(c,z)=>cotes(c).forEach(f=>W.boite('couvertine',f,-.03,f.L+.03,z-.1,z+.003,-.25,.03)); // au ras de la hauteur du bâtiment
  if(o.z0>.05)W.plaque('dalle',c,o.z0,false);
  if(!pente){W.plaque('terrasse',c,zt);bord(c,zt)}
  if(attique){
   W.plaque('terrasse',haut,zt+o.h);bord(haut,zt+o.h);
   if(etage(n))for(const f of cotes(c))garde(W,f,.1,f.L-.1,zt,-.12);
  }
  if(pente)combles();
  /* Le toit en pente, et ce que le plan des combles y met : fenêtres de toit sur les versants, fenêtres et balcons sur les pignons. */
  function combles(){
   const {p,r0,r1,h}=K.faite({...o,pts:c}),A=(a,z)=>W.v3(a,z),e=etage(n),cn=cont(n);if(!e&&plan)compte.comblesVides=true;
   const mur=a=>e?.f[cn.findIndex(b=>lg(sub(b,a))<.02)],plans=[];
   for(const [a,b,q1,q0] of [[p[0],p[1],r1,r0],[p[2],p[3],r0,r1]]){ // un versant : égout de a à b, faîtage de q0 à q1
    const l=lg(sub(b,a)),u=uni(sub(b,a)),w=[u[1],-u[0]],d=Math.abs(dot(sub(q0,a),w)),long=Math.hypot(d,h),N=[w[0]*h/long,d/long,-w[1]*h/long],s0=dot(sub(q0,a),u),s1=dot(sub(q1,a),u);plans.push({a,w,d});
    W.quad('toit',A(a,zt),A(b,zt),A(q1,zt+h),A(q0,zt+h),N,[[0,0],[l,0],[s1,long],[s0,long]]);
    const m=mur(a),f=W.face(a,b);if(!m)continue;
    for(const q of e.x.ouvertures){
     const t=q.mur===m.id&&!e.creuses.has(q)&&sur(q,m,f);if(!t)continue;
     const y1=Math.min(h-.3,1.9),y0=Math.min(1,y1-.6),k=y1/h,t0=Math.max(t.t0,s0*k+.1),t1=Math.min(t.t1,l+(s1-l)*k-.1);
     if(q.type==='porte'||y0<.2||t1-t0<.3){compte.absents.ouvertures++;continue}
     const pt=(t,y,e)=>{const g=add(add(a,u,t),w,-d*y/h);return[g[0]+N[0]*e,zt+y+N[1]*e,-g[1]+N[2]*e]},poser=(k,x0,x1,y0,y1,e)=>W.quad(k,pt(x0,y0,e),pt(x1,y0,e),pt(x1,y1,e),pt(x0,y1,e),N,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]);
     // Une grande ouverture devient plusieurs fenêtres de toit côte à côte, sur la même largeur.
     const nb=Math.max(1,Math.ceil((t1-t0)/1.2-.01)),pas=(t1-t0)/nb;poser('cadre',t0-.06,t1+.06,y0-.06,y1+.06,.05);
     for(let i=0;i<nb;i++)poser('vitre',t0+pas*i+(i?.04:0),t0+pas*(i+1)-(i<nb-1?.04:0),y0,y1,.07);compte.fenetres++;
    }
    compte.absents.balcons+=e.x.balcons.filter(b=>b.mur===m.id).length;
   }
   const toit=q=>Math.min(...plans.map(({a,w,d})=>-dot(sub(q,a),w)*h/d)); // hauteur sous le toit au-dessus d'un point
   const ouvertes=new Map(); // hauteur du plafond des loggias creusées dans un pignon
   for(const l of e?.creux||[]){
    // Une loggia se creuse dans un pignon si le toit laisse au moins 2 m au-dessus d'elle.
    const lim=Math.min(...l.p.net.flat().map(toit))-HAUT.plafond,pignon=l.ouverts.every(q=>[p[1],p[3]].some(a=>mur(a)?.id===q.mur));
    if(lim<2||!pignon){compte.absents.balcons++;continue}
    const H=Math.min(lim,2.5);creuser(W,l.p,e.x,e.murs,zt+.02,zt+H,zt,H+HAUT.plafond,regles,compte);compte.loggias++;for(const q of l.ouverts)ouvertes.set(q,H);
   }
   for(const a of [p[1],p[3]]){
    const f=W.face(a,a===p[1]?p[2]:p[0]),m=mur(a),pignon=t=>h*(1-Math.abs(2*t/f.L-1)),trous=[];
    if(m)for(const q of e.x.ouvertures){
     const t=q.mur===m.id&&sur(q,m,f);if(!t)continue;
     if(e.creuses.has(q)){if(ouvertes.has(q)){trous.push({type:'ouvert',...t,z0:zt+.02,z1:zt+ouvertes.get(q),fond:C.EPAIS.facade});garde(W,f,t.t0,t.t1,zt+.02,-.06)}continue}
     const libre=Math.min(pignon(t.t0),pignon(t.t1),2.9)-.2,[z0,z1]=hauteurs(q,zt,libre+HAUT.sous,devant(e.x,m,q),regles.allege,s.fen); // 20 cm gardés sous le toit
     if(z1-z0<(q.type==='porte'?1.9:.45)){compte.absents.ouvertures++;continue}
     trous.push({type:q.type==='ouvert'?'fenetre':q.type,...t,z0,z1,fond:RETRAIT});compte[q.type==='porte'?'portes':'fenetres']++;
    }
    pan(W,'mur',f,zt,pignon,trous,[f.L/2]);for(const t of trous)chassis(W,f,t);
    if(m)for(const b of e.x.balcons){const t=b.mur===m.id&&sur(b,m,f);if(t){balcon(W,f,t.t,b,zt,false);compte.balcons++}}
   }
   W.trait(r0,zt+h,r1,zt+h);for(const [a,r] of [[p[0],r0],[p[3],r0],[p[1],r1],[p[2],r1]])W.trait(a,zt,r,zt+h);
  }

  /* ---------- arêtes ---------- */
  tour(c,o.z0);tour(c,zt);for(const a of c)W.trait(a,o.z0,a,zt);
  if(attique){tour(haut,zt+o.h);for(const a of haut)W.trait(a,zt,a,zt+o.h)}
  if(s.traits)for(let i=1;i<n;i++)tour(c,bas(i));
  return{lots:W.M,traits:W.traits,compte};
 }
 const api={construire,HAUT,ALLEGES,BAIE,RETRAIT};
 if(node)module.exports=api;else root.MaquetteFacades=api;
})(typeof window==='undefined'?globalThis:window);
