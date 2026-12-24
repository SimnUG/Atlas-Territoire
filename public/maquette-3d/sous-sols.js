/* Les sous-sols dans la scène : le volume enterré, ses murs, ses places et ses rampes. Montrés par la case « Sous-sols » du menu « Afficher ». */
(function(){
 'use strict';
 const M=window.Maquette3D,{$}=M,T=window.THREE,K=window.MaquetteCalculs,C=window.PlanCalculs,L=window.PlanProjet,S=window.PlanParking;
 if(!T)return;
 const {add,tour,aire}=window.MaquetteGeometrie,{bats,plans:P,relief:Z}=M.projet;
 const TEINTES={jour:{dalle:0x6d7585,paroi:0x3f5f9e,mur:0xb9bfca,rampe:0x9aa3b5,trait:0x35415c,ligne:0xffffff},nuit:{dalle:0x565e70,paroi:0x8fa6d8,mur:0x99a2b3,rampe:0x8089a0,trait:0xb9c6e4,ligne:0xf2f4f8}},ROUGE=0xd3322b,PMR=0x2f6fc0;
 /* Profondeur du plus grand sous-sol montré, en mètres. 0 : rien à montrer. */
 M.profondeur=()=>$('c_sous').checked?Math.max(0,...bats().map(o=>K.sousSols(o).length*K.hautSous(o))):0;
 /* Des triangles posés un par un, réunis dans une seule forme par matière. */
 function forme(tri,matiere,id){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(tri,3));g.computeVertexNormals();const m=new T.Mesh(g,matiere);m.userData=id;return m;
 }
 /* Les objets d'un bâtiment. seul : le volume sans son contenu, le temps d'un geste. */
 M.enterrer=(o,choisi,nuit,seul)=>{
  const ss=K.sousSols(o),h=K.hautSous(o),t=TEINTES[nuit?'nuit':'jour'],id={id:o.id},r=[];if(!ss.length)return r;
  const v=(q,z)=>[q[0],z,-q[1]],plein=c=>aire(c)>0?c:c.slice().reverse(),dalles=[],parois=[],murs=[],rampes=[],traits=[],lignes={[t.ligne]:[],[PMR]:[],[ROUGE]:[]};
  const quad=(l,a,b,c,d)=>l.push(...a,...b,...c,...a,...c,...d),plaque=(l,p,z)=>{for(const f of T.ShapeUtils.triangulateShape(p.map(a=>new T.Vector2(a[0],a[1])),[]))for(const i of aire(f.map(j=>p[j]))>0?f:f.slice().reverse())l.push(...v(p[i],z))};
  const boucle=(p,z)=>p.forEach((a,i)=>traits.push(...v(a,z),...v(p[(i+1)%p.length],z)));
  const cotes=(l,p,z0,z1)=>p.forEach((a,i)=>{const b=p[(i+1)%p.length];quad(l,v(a,z0),v(b,z0),v(b,z1),v(a,z1))});
  // Dans la pente, tout descend avec le plancher du niveau bas : celui du rez-de-jardin, ou du rez-de-chaussée.
  const base=Z.actif()?Z.pied(o)-(Z.rdj(o)?.h||0):0,c=plein(o.pts),fond=-ss.length*h;cotes(parois,c,fond,-.02);for(const a of c)traits.push(...v(a,fond),...v(a,0));boucle(c,-.02);
  ss.forEach((_,i)=>{plaque(dalles,c,-(i+1)*h);boucle(c,-(i+1)*h+.02)});
  const p=!seul&&P.vue(P.active,o)?.p;
  if(p?.ss)p.ss.forEach((x,i)=>{
   const z=-(i+1)*h,ici=a=>add(tour(a,p.r.w),p.r.o),lu=P.lire(x,window.PlanProjet.baseDe(p)),haut=h-.25;
   for(const m of lu.murs)if(m.id[0]!=='f'){const b=plein(C.bande(m,lu.murs).map(ici));cotes(murs,b,z,z+haut);plaque(murs,b,z+haut)}
   for(const e of x.poteaux){const b=S.coins(e).map(ici);cotes(murs,b,z,z+haut);plaque(murs,b,z+haut)}
   const g=window.MaquetteSeparer.groupe(o),etat=g?P.etats(P.vue(P.active,g).p,-1-i,g):P.etats(p,-1-i,o);
   for(const e of x.places){const [a,b,d,f]=S.coins(e).map(ici),l=lignes[!etat.get(e.id).ok?ROUGE:e.pmr?PMR:t.ligne];for(const [s,u] of [[f,a],[a,b],[b,d]])l.push(...v(s,z+.05),...v(u,z+.05))}
   for(const e of P.rampes(p,-1-i,o).propres){const [a,b,d,f]=S.coins(e).map(ici),y=z+e.H-.03;quad(rampes,v(a,z+.04),v(b,z+.04),v(d,y),v(f,y));for(const [s,u] of [[a,f],[b,d]])traits.push(...v(s,z+.06),...v(u,y+.02));traits.push(...v(a,z+.06),...v(b,z+.06),...v(d,y+.02),...v(f,y+.02))}
  });
  const mat=(color,plus)=>new T.MeshLambertMaterial({color,side:T.DoubleSide,...plus});
  if(dalles.length)r.push(forme(dalles,mat(t.dalle),id));if(murs.length)r.push(forme(murs,mat(t.mur),id));if(rampes.length)r.push(forme(rampes,mat(t.rampe),id));
  r.push(forme(parois,mat(t.paroi,{transparent:true,opacity:.2,depthWrite:false}),id));
  for(const [k,l] of [[choisi?0xd50a71:t.trait,traits],...Object.entries(lignes).map(([k,l])=>[+k,l])])if(l.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(l,3));const m=new T.LineSegments(g,new T.LineBasicMaterial({color:k}));m.userData=id;r.push(m)}
  for(const m of r)m.position.y=base;return r;
 };
 /* La descente d'une rampe qui sort du bâtiment : la pente, ses murs, l'entrée sous la façade et le muret. */
 M.creuser=(x,nuit)=>{
  const v=(q,z)=>[q[0],z,-q[1]],pente=[],murs=[],noir=[],bord=[],id={id:x.id},plein=c=>aire(c)>0?c:c.slice().reverse(),trier=(p,trous=[])=>T.ShapeUtils.triangulateShape(p.map(a=>new T.Vector2(a[0],a[1])),trous.map(t=>t.map(a=>new T.Vector2(a[0],a[1]))));
  for(const c of x.sol){const p=plein(c);for(const f of trier(p))for(const i of f)pente.push(...v(p[i],x.z(p[i])))}
  for(const {a,b,za,zb,ouvert} of x.murs){const ha=x.dessus(a)+.04,hb=x.dessus(b)+.04;(ouvert?noir:murs).push(...v(a,ha),...v(b,hb),...v(b,zb),...v(a,ha),...v(b,zb),...v(a,za))}
  for(const [c,...t] of x.bord){const p=plein(c),l=[p,...t].flat();for(const f of trier(p,t))for(const i of f)bord.push(...v(l[i],x.dessus(l[i])+.3));for(const g of [p,...t])g.forEach((a,i)=>{const b=g[(i+1)%g.length],ha=x.dessus(a),hb=x.dessus(b);bord.push(...v(a,ha),...v(b,hb),...v(b,hb+.3),...v(a,ha),...v(b,hb+.3),...v(a,ha+.3))})}
  const m=(l,color)=>{const f=forme(l,new T.MeshLambertMaterial({color,side:T.DoubleSide}),id);f.receiveShadow=true;return f};
  return[[pente,nuit?0x5a5e68:0xa3a29c],[murs,nuit?0x7b7f89:0xc9c7c0],[noir,0x17181b],[bord,nuit?0x8a8e98:0xdedcd5]].filter(([l])=>l.length).map(([l,c])=>m(l,c));
 };
})();
