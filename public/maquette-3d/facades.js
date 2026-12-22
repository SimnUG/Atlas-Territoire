/* Du plan 2D aux façades 3D. Aucun lien avec l'écran : rend des triangles rangés par matière, dans le repère du plan.
 * La place et la largeur de chaque ouverture viennent du plan. Seules les hauteurs, absentes du plan, sont des valeurs par défaut. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const G=node?require('./geometrie'):root.MaquetteGeometrie,K=node?require('./calculs'):root.MaquetteCalculs,C=node?require('./plan-calculs'):root.PlanCalculs,L=node?require('./plans'):root.PlanProjet;
 const {add,sub,dot,lg,uni,aire}=G;
 /* Hauteurs en mètres, depuis le sol du niveau. sous : distance gardée sous le niveau du dessus. */
 const HAUT={linteau:2.2,haute:2.45,porte:2.15,seuil:.04,sous:.3},ALLEGES={normale:.95,haute:.45,toute:HAUT.seuil};
 const RETRAIT=.18; // profondeur du tableau : le châssis est posé en retrait du mur
 const BAIE=1.8; // à partir de cette largeur, une fenêtre du plan est une porte-fenêtre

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
 /* Un pan de mur vu de l'extérieur, de z à z+H, percé de ses ouvertures {t0,t1,z0,z1,fond}. fond : profondeur du tableau. */
 function pan(W,k,f,z,H,trous){
  const cs=[...new Set([0,f.L,...trous.flatMap(t=>[t.t0,t.t1])])].sort((a,b)=>a-b);
  for(let i=0;i<cs.length-1;i++){
   const a=cs[i],b=cs[i+1],m=(a+b)/2;if(b-a<1e-4)continue;let y=z;
   for(const t of trous.filter(t=>t.t0<m&&t.t1>m).sort((p,q)=>p.z0-q.z0)){if(t.z0>y)W.rect(k,f,a,b,y,t.z0);y=Math.max(y,t.z1)}
   if(y<z+H)W.rect(k,f,a,b,y,z+H);
  }
  for(const {t0,t1,z0,z1,fond:e} of trous){
   const q=f.pt,cote=[[0,z0],[e,z0],[e,z1],[0,z1]],long=[[t0,0],[t1,0],[t1,e],[t0,e]];
   W.quad(k,q(t0,z0,0),q(t0,z0,-e),q(t0,z1,-e),q(t0,z1,0),f.U,cote);
   W.quad(k,q(t1,z0,-e),q(t1,z0,0),q(t1,z1,0),q(t1,z1,-e),W.oppose(f.U),cote);
   W.quad(k,q(t0,z1,-e),q(t1,z1,-e),q(t1,z1,0),q(t0,z1,0),[0,-1,0],long);
   W.quad('appui',q(t0,z0,0),q(t1,z0,0),q(t1,z0,-e),q(t0,z0,-e),[0,1,0],long);
  }
 }
 /* La porte, ou le châssis et le vitrage d'une fenêtre, au fond de leur tableau. */
 function chassis(W,f,{type,t0,t1,z0,z1,fond}){
  const d=-fond,e=.055,l=t1-t0,c=(a,b,y,x)=>W.boite('cadre',f,a,b,y,x,d,d+.05);
  if(type==='porte'){W.boite('porte',f,t0,t1,z0,z1,d-.05,d);c(t0+l*.82,t0+l*.86,z0+.85,z0+1.25);return}
  W.rect(type==='ouvert'?'indicatif':'vitre',f,t0,t1,z0,z1,d);if(type==='ouvert')return;
  c(t0,t1,z0,z0+e);c(t0,t1,z1-e,z1);c(t0,t0+e,z0+e,z1-e);c(t1-e,t1,z0+e,z1-e);
  const n=Math.max(1,Math.round(l/.8));for(let i=1;i<n;i++){const m=t0+l*i/n;c(m-.035,m+.035,z0+e,z1-e)}
 }
 /* Bas et haut d'une ouverture, pour un niveau de hauteur H posé à z. balcon : elle donne sur un balcon. */
 function hauteurs(o,z,H,balcon,allege,fen){
  const h=Math.min(fen==='toute'?Infinity:fen==='haute'?HAUT.haute:HAUT.linteau,H-HAUT.sous),bas=o.type!=='fenetre'||o.l>=BAIE||balcon;
  return[z+(bas?HAUT.seuil:Math.min(allege,h-.4)),z+(o.type==='porte'?Math.min(HAUT.porte,h):h)];
 }
 /* Fenêtres d'un niveau sans plan : régulières, à plat et pâles, elles sont seulement indicatives. */
 function indicatives(W,f,z,H){
  const k=Math.floor((f.L-1)/3);for(let j=0;j<k;j++){const m=f.L/k*(j+.5);W.rect('indicatif',f,m-.65,m+.65,z+.95,z+Math.min(HAUT.linteau,H-.35),.012)}
 }
 const place=(o,m)=>add(m.a,C.sens(m),o.d); // le milieu d'une ouverture ou d'un balcon, sur l'axe de son mur

 /* ---------- le bâtiment ---------- */
 /* o : bâtiment 3D ; plan : son plan dans la variante active, ou null ; s : style complet.
  * Rend les triangles par matière, les arêtes, et le compte de ce qui a été dessiné. */
 function construire(o,plan,s,trianguler){
  const W=atelier(trianguler),n=o.n,sousToit=K.etages(o).length>n,attique=o.toit==='attique'&&sousToit,pente=o.toit==='pente'&&sousToit,allege=ALLEGES[s.fen];
  const cont=i=>plan?plan.contours[i]:L.contour(o,i),bas=i=>o.z0+(i?o.h1+(i-1)*o.h:0),compte={fenetres:0,portes:0,sansPlan:0};
  const cotes=c=>c.map((a,j)=>{const b=c[(j+1)%c.length];return aire(c)<0?W.face(b,a):W.face(a,b)});
  for(let i=0;i<n+(attique?1:0);i++){
   const x=plan?.niv[i],ok=!!x&&L.dessine(x),c=cont(i),z=bas(i),H=i?o.h:o.h1,murs=ok?C.facades(c):[];if(!ok)compte.sansPlan++;
   cotes(c).forEach((f,j)=>{
    const m=murs[j],trous=[];
    if(m)for(const q of x.ouvertures){
     if(q.mur!==m.id)continue;
     const t=dot(sub(place(q,m),f.a),f.u),t0=Math.max(.02,t-q.l/2),t1=Math.min(f.L-.02,t+q.l/2);if(t1-t0<.15)continue; // hors de la façade
     const [z0,z1]=hauteurs(q,z,H,x.balcons.some(b=>b.mur===m.id&&Math.abs(b.d-q.d)<(b.l+q.l)/2-.1),allege,s.fen);
     trous.push({type:q.type,t0,t1,z0,z1,fond:RETRAIT});if(q.type!=='ouvert')compte[q.type==='porte'?'portes':'fenetres']++;
    }
    pan(W,'mur',f,z,H,trous);for(const t of trous)chassis(W,f,t);if(!ok)indicatives(W,f,z,H);
   });
  }
  /* ---------- toits ---------- */
  const c=cont(0),zt=bas(n-1)+(n>1?o.h:o.h1),tour=(c,z)=>c.forEach((a,j)=>W.trait(a,z,c[(j+1)%c.length],z)),haut=attique?cont(n):null;
  if(o.z0>.05)W.plaque('appui',c,o.z0,false);
  if(!pente)W.plaque('terrasse',c,zt);
  if(attique)W.plaque('terrasse',haut,zt+o.h);
  if(pente){
   const {p,r0,r1,h}=K.faite({...o,pts:c}),A=(a,z)=>W.v3(a,z);
   for(const [a,b,q1,q0] of [[p[0],p[1],r1,r0],[p[2],p[3],r0,r1]]){ // un versant : égout de a à b, faîtage de q0 à q1
    const u=uni(sub(b,a)),w=[u[1],-u[0]],d=Math.abs(dot(sub(q0,a),w)),long=Math.hypot(d,h),v=[[0,0],[lg(sub(b,a)),0],[dot(sub(q1,a),u),long],[dot(sub(q0,a),u),long]];
    W.quad('toit',A(a,zt),A(b,zt),A(q1,zt+h),A(q0,zt+h),[w[0]*h/long,d/long,-w[1]*h/long],v);
   }
   for(const [a,b,r] of [[p[1],p[2],r1],[p[3],p[0],r0]]){const f=W.face(a,b);W.tri('mur',[A(a,zt),A(b,zt),A(r,zt+h)],f.N,[[0,zt],[f.L,zt],[f.L/2,zt+h]])}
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
