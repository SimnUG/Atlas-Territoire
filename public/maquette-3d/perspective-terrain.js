/* Le terrain vu par la perspective : où passe la rue, où l'on peut marcher, d'où regarder.
 * Tout vient du projet tel qu'il est ; rien n'y est écrit. Aucun lien avec l'image. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const CL=node?require('clipper-lib'):root.ClipperLib,{add,sub,dot,lg,uni,dans,aire}=node?require('./geometrie'):root.MaquetteGeometrie,{repere}=node?require('./terrain-reel'):root.MaquetteTerrain;
 const C=node?require('./plan-calculs'):root.PlanCalculs,L=node?require('./plans'):root.PlanProjet,K=node?require('./calculs'):root.MaquetteCalculs,{dehors,percer}=node?require('./rampes'):root.MaquetteRampes,CO=node?require('./couches'):root.MaquetteCouches;

 /* ---------- contours : réunir, élargir, retirer ---------- */
 const Z=1000,vers=p=>p.map(a=>({X:Math.round(a[0]*Z),Y:Math.round(a[1]*Z)})),de=p=>p.map(a=>[a.X/Z,a.Y/Z]);
 const sens=(p,plein=true)=>{const q=vers(p);if(CL.Clipper.Orientation(q)!==plein)q.reverse();return q};
 /* Un polygone [contour, trou, trou…] en chemins : les trous tournent à l'envers. */
 const chemins=ps=>ps.flatMap(([c,...t])=>[sens(c),...t.map(h=>sens(h,false))]);
 const elargir=(l,d,rond)=>{const o=new CL.ClipperOffset(2,20),r=new CL.Paths();if(!l.length)return r;o.AddPaths(l,rond?CL.JoinType.jtRound:CL.JoinType.jtMiter,CL.EndType.etClosedPolygon);o.Execute(r,d*Z);return r};
 const calcul=(a,b,op,sortie)=>{const c=new CL.Clipper(),nz=CL.PolyFillType.pftNonZero;if(a.length)c.AddPaths(a,CL.PolyType.ptSubject,true);if(b.length)c.AddPaths(b,CL.PolyType.ptClip,true);c.Execute(op,sortie,nz,nz);return sortie};
 const commun=(a,b)=>calcul(a,b,CL.ClipType.ctIntersection,new CL.Paths()),reste=(a,b)=>calcul(a,b,CL.ClipType.ctDifference,new CL.Paths());
 const moins=(a,b)=>CL.JS.PolyTreeToExPolygons(calcul(a,b,CL.ClipType.ctDifference,new CL.PolyTree())).map(e=>[de(e.outer),...(e.holes||[]).map(de)]);

 /* Un point est-il dans l'un de ces polygones ? Les côtés sont rangés par bandes : un vrai quartier en compte des milliers. */
 const BANDE=2;
 function ranger(ps){
  const bandes=new Map();
  for(const q of ps)q.forEach((c,k)=>{const l=aire(c)>0===(k===0)?c:c.slice().reverse();l.forEach((a,i)=>{const b=l[(i+1)%l.length];if(a[1]===b[1])return;for(let j=Math.floor(Math.min(a[1],b[1])/BANDE),f=Math.floor(Math.max(a[1],b[1])/BANDE);j<=f;j++){if(!bandes.has(j))bandes.set(j,[]);bandes.get(j).push([a,b])}})});
  return p=>{const l=bandes.get(Math.floor(p[1]/BANDE));let n=0;if(l)for(const [a,b] of l){const bas=a[1]<=p[1];if(bas!==b[1]<=p[1]&&p[0]<a[0]+(p[1]-a[1])/(b[1]-a[1])*(b[0]-a[0]))n+=bas?1:-1}return n!==0};
 }
 const auMur=(p,a,b)=>{const e=sub(b,a),k=Math.max(0,Math.min(1,dot(sub(p,a),e)/(dot(e,e)||1)));return lg(sub(p,add(a,e,k)))};

 /* ---------- ce qui touche les façades : portes, balcons, pied des murs ---------- */
 /* Dans le plan de la maquette, d'après la variante en cours. Le bâtiment sans plan n'a ni porte ni balcon connu.
  * Avec le relief, un bâtiment est posé à sa hauteur, et son rez-de-jardin compte comme le reste. Une porte perchée ou enterrée n'a pas de chemin. */
 const PERCHEE=1.2,ENTERREE=.3; // mètres : porte au-dessus ou au-dessous du sol devant elle, au plus, pour qu'un chemin y mène
 function facades(projet){
  const {plans:P,relief:R}=projet,pente=!!R?.actif(),portes=[],garages=[],pots=[],pieds=[],murs=[];
  for(const o of projet.bats()){
   const garde=P.garde(o),j=pente&&R.rdj(o),plan=garde&&(garde.niv.some(L.dessine)||j&&garde.rdj&&L.dessine(garde.rdj))?P.vue(P.active,o).p:null;
   const pose=pente?R.pied(o)-o.z0:0,rdj=j&&plan?.rdj&&L.dessine(plan.rdj)?plan.rdj:null,niveaux=plan?[...(rdj?[[-1,rdj]]:[]),...plan.niv.entries()]:[],bas=niveaux.filter(([i,n])=>i<=0&&L.dessine(n)).map(e=>e[1]);
   const auSol=(p,n,z)=>{if(!pente)return true;const h=z-R.surface(add(p,n,.5));return h<PERCHEE&&h>-ENTERREE};
   const {o:org,w}=L.repere(o),co=Math.cos(w),si=Math.sin(w),dir=p=>[p[0]*co-p[1]*si,p[0]*si+p[1]*co],la=p=>add(org,dir(p));
   const face=m=>{const u=C.sens(m);return{u,v:[u[1],-u[0]],l:lg(sub(m.b,m.a))}};
   for(const m of C.facades(plan?plan.contours[0]:L.contour(o,0))){
    const {u,v,l}=face(m),communs=L.murees(o,0,plan?plan.contours[0]:L.contour(o,0)).filter(x=>x.mur===m.id);if(communs.some(x=>x.t1-x.t0>l-.5))continue; // contre une autre partie du bâtiment : ni pied de mur, ni arbre
    const n=!plan?0:niveaux.reduce((t,[,x])=>t+x.balcons.filter(b=>b.mur===m.id).length*3+x.ouvertures.filter(b=>b.mur===m.id).length,0);
    murs.push({m:la(add(m.a,u,l/2)),u:dir(u),n:dir(v),l,ouvert:n});
    if(!bas.length)continue;
    const gene=bas.flatMap(x=>x.ouvertures).filter(q=>q.mur===m.id&&q.type!=='fenetre'&&q.type!=='grille');
    for(let d=.7;d<l-.5;d+=.62)if(!communs.some(x=>d>x.t0&&d<x.t1)&&gene.every(q=>Math.abs(q.d-d)>q.l/2+.75)&&bas.every(x=>x.balcons.every(b=>b.mur!==m.id||Math.abs(b.d-d)>b.l/2+.5)))pieds.push(la(add(add(m.a,u,d),v,.75)));
   }
   niveaux.forEach(([i,n])=>{
    if(!L.dessine(n)||o.toit==='pente'&&i>=o.n)return;
    const mures=L.murees(o,i,plan.contours[Math.max(0,i)],j?.h||0),f=new Map(C.facades(plan.contours[Math.max(0,i)]).map(m=>[m.id,m])),z=pose+o.z0+(i<0?-j.h:i?o.h1+(i-1)*o.h:0);
    if(i<=0)for(const q of n.ouvertures)if((q.type==='porte'||q.type==='parking')&&f.has(q.mur)&&!L.muree(mures,q)){const m=f.get(q.mur),{u,v}=face(m),e={p:la(add(add(m.a,u,q.d),v,.15)),n:dir(v),l:q.type==='porte'?1.7:q.l};if(auSol(e.p,e.n,z))(q.type==='porte'?portes:garages).push(e)}
    for(const b of n.balcons)if(f.has(b.mur)&&!L.muree(mures,b)){const m=f.get(b.mur),{u,v}=face(m),e=i%2?1:-1;pots.push({u:dir([u[0]*e,u[1]*e]),n:dir(v),p:la(add(add(m.a,u,b.d+e*(b.l/2-.42)),v,b.p-.28)),z:z+(i>0&&i<=o.n-1?.02:.05)})}
   });
  }
  return{portes,garages,pots,pieds,murs};
 }

 /* ---------- la rue ---------- */
 const BORD=7.5,LARGE=12; // mètres de chaussée autour des parcelles de l'exemple, puis autour de vraies parcelles
 /* Le cadastre ne donne pas les rues, mais ce qui n'est à aucune parcelle est le domaine public.
  * Ce n'est sûr que dans la zone lue en entier : ailleurs, aucune rue n'est supposée. */
 function rue(s,parcelles){
  if(!s.id)return moins(elargir(parcelles,BORD,true),parcelles);
  if(s.perdu||!s.emprise||!s.centre)return[];
  const r=repere(s.centre),[o,su,e,n]=s.emprise,cadre=[sens([[o,su],[e,su],[e,n],[o,n]].map(r))];
  // Cadastre lu en partie : seuls les passages étroits entre deux parcelles connues sont sûrement des rues.
  const partiel=s.limitees||s.absentes?.length,pres=partiel?elargir(elargir(parcelles,BORD),-BORD):elargir(parcelles,LARGE,true);
  return moins(commun(cadre,pres),parcelles);
 }
 const VILLE=.4; // part bâtie des parcelles à partir de laquelle on est en centre-ville

 /* Hauteur du sol en un point, dans la scène : le parking, la voie ou le talus, sinon le vrai sol. 0 partout en terrain plat.
  * vrai(q) : le vrai sol tel qu'il est dessiné. Loin de tout ouvrage, rien d'autre n'est cherché. */
 function porter(projet,vrai){
  const R=projet.relief;if(!R?.actif())return()=>0;vrai??=R.hauteur;const REF=R.REF(),b=projet.etat.S.objs.map(o=>R.ouvrage(o)).filter(Boolean).map(g=>{const x=g.p.map(a=>a[0]),y=g.p.map(a=>a[1]),m=g.large+.5;return[Math.min(...x)-m,Math.min(...y)-m,Math.max(...x)+m,Math.max(...y)+m]});
  return q=>{if(b.some(([x0,y0,x1,y1])=>q[0]>=x0&&q[0]<=x1&&q[1]>=y0&&q[1]<=y1)){const f=R.fini(q);if(f!==null)return f-REF}return vrai(q)};
 }

 /* Tout ce que l'image doit savoir du sol, relu à chaque changement du projet. */
 function creer(projet,vrai){
  const s=projet.site(),ter=projet.terrains().map(t=>t.pts),bats=projet.bats(),{dessines}=projet.voisins(),f=facades(projet),objs=k=>projet.etat.S.objs.filter(o=>o.kind===k).map(o=>o.pts);
  const hauts=dessines.filter(v=>v.h).flatMap(v=>v.ps),projetes=bats.map(o=>[K.silhouette(o)]);
  const occupe=ranger([...projetes,...hauts]),bati=ranger([...projetes,...dessines.flatMap(v=>v.ps)]);
  const murs=[...projetes,...dessines.flatMap(v=>v.ps)].flatMap(q=>q.flatMap(c=>c.map((a,i)=>[a,c[(i+1)%c.length]])));
  const loinDe=p=>murs.reduce((d,[a,b])=>Math.min(d,auMur(p,a,b)),99);
  // un chemin de chaque entrée et de chaque porte de parking jusqu'à la rue, au parking ou à l'accès ; il s'arrête devant un autre bâtiment
  const vues=k=>projet.etat.S.objs.filter(o=>o.kind===k).flatMap(o=>CO.visibles(projet.etat.S)(o.id).pieces); // ce qui se voit de chaque couche
  const dur=[...vues('voirie'),...vues('parking')],surTerrain=ranger(ter.map(t=>[t])),surDur=ranger(dur),chemin=[];
  for(const d of [...f.portes,...f.garages]){
   let k=.6;while(k<26&&surTerrain(add(d.p,d.n,k))&&!surDur(add(d.p,d.n,k))&&!occupe(add(d.p,d.n,k+1)))k+=.25;
   const u=[-d.n[1],d.n[0]],a=add(d.p,d.n,.05),b=add(d.p,d.n,k<26?k+.1:4);chemin.push([add(a,u,-d.l/2),add(b,u,-d.l/2),add(b,u,d.l/2),add(a,u,d.l/2)]);
  }
  const T=ter.map(t=>sens(t)),B=bats.map(o=>sens(K.auSol(o))),CH=chemin.map(c=>sens(c)),D=chemins(dur),pied=elargir(B,.35);
  const parcelles=elargir(elargir([...chemins(s.parcelles.flatMap(p=>p.ps)),...T],.05),-.05);
  const chaussee=rue(s,parcelles),R=chemins(chaussee);
  // pas de trottoir dans une rue de moins de 6 m ; les accès le traversent
  const place=s.id?commun(R,elargir(elargir(R,-2.9),3)):R,passage=elargir(objs('voirie').map(c=>sens(c)),1.9);
  const zones={rue:chaussee,trottoir:moins(commun(elargir(parcelles,1.7),place),[...parcelles,...passage]),
   pelouse:moins(T,[...D,...CH,...pied]),autres:moins(parcelles,T),bordure:moins(pied,[...B,...CH,...D]),verts:moins(chemins(vues('vert')),[...CH,...pied,...D]),
   dur,chemins:chemin.map(p=>[p]),bat:projetes,ter,voirie:vues('voirie'),parking:vues('parking'),rampes:dehors(projet)};
  // une rampe qui sort du bâtiment ouvre un trou dans tout ce qui couvre le sol
  const trous=zones.trous=zones.rampes.flatMap(r=>r.sol);if(trous.length){
   // Les fentes de quelques millimètres le long du terrain sont refermées : elles faisaient déborder le dessin des parcelles voisines au-dessus du trou.
   zones.autres=moins(elargir(elargir(chemins(zones.autres),-.03),.03),[]);
   for(const k of ['rue','trottoir','pelouse','autres','bordure','verts','dur','chemins','voirie','parking'])zones[k]=zones[k].flatMap(q=>percer(q,trous));
  }
  // Dans la pente, un parking et la voie qui le touche ont leur propre niveau : le vrai sol s'arrête à leur bord.
  const relief=projet.relief,creux=zones.creux=relief?.actif()?projet.etat.S.objs.filter(o=>relief.ouvrage(o)).flatMap(o=>CO.visibles(projet.etat.S)(o.id).pieces.map(CO.relier)):[];if(creux.length)for(const k of ['rue','trottoir','pelouse','autres','bordure','verts'])zones[k]=zones[k].flatMap(q=>percer(q,creux));
  const surface=l=>l.reduce((t,q)=>t+q.reduce((a,c,i)=>a+(i?-1:1)*Math.abs(aire(c)),0),0);
  const plein=surface(dessines.flatMap(v=>v.ps)),ville=!!s.id&&plein>VILLE*surface(zones.autres);
  const tous=[...ter,...bats.map(o=>o.pts)].flat(),x=tous.map(a=>a[0]),y=tous.map(a=>a[1]),boite=tous.length?[Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)]:[0,1,0,1];
  const centre=[(boite[0]+boite[1])/2,(boite[2]+boite[3])/2],etendue=Math.hypot(boite[1]-boite[0],boite[3]-boite[2]),limite=etendue+45;

  /* ---------- marcher ---------- */
  const libre=p=>[[0,0],[.45,0],[-.45,0],[0,.45],[0,-.45]].every(e=>!occupe(add(p,e)));
  const proche=p=>lg(sub(p,centre))<limite;
  /* Un pas d'un mètre ou moins, depuis p, vers l'avant (d) et vers la gauche (l). Contre un mur, on glisse le long. */
  function pas(p,cap,d,l){
   const n=[p[0]+Math.cos(cap)*d-Math.sin(cap)*l,p[1]+Math.sin(cap)*d+Math.cos(cap)*l];
   for(const c of [n,[n[0],p[1]],[p[0],n[1]]])if(lg(sub(c,p))>1e-4&&libre(c)&&(proche(c)||lg(sub(c,centre))<lg(sub(p,centre))))return c;
   return p;
  }
  /* Une longue enjambée est coupée en petits pas : aucun mur, même mince, n'est sauté. */
  function avancer(p,cap,d,l=0){const n=Math.max(1,Math.ceil(Math.hypot(d,l)/.3));let q=p;for(let i=0;i<n;i++)q=pas(q,cap,d/n,l/n);return q}

  /* ---------- points de vue proposés ---------- */
  /* Aucun mur entre a et b. */
  const net=(a,b)=>{const d=lg(sub(b,a)),u=uni(sub(b,a));for(let k=.5;k<d-.6;k+=.5)if(!libre(add(a,u,k)))return false;return true};
  function lieux(){
   const surRue=ranger(zones.rue),pub=p=>surRue(p)&&libre(p),l=[],arbres=projet.etat.S.objs.filter(o=>o.kind==='arbre');
   const degage=(p,c)=>net(p,c)&&arbres.every(o=>auMur(o.pts[0],p,c)>o.h*.28+.6);
   const cotes=bats.flatMap(o=>{const p=K.silhouette(o);return p.map((a,i)=>[a,p[(i+1)%p.length]])}),recul=p=>cotes.every(([a,b])=>auMur(p,a,b)>4);
   let coin=null,face=null,entree=null,jardin=null;
   for(const o of bats){const p=K.auSol(o),s=aire(p)<0?-1:1,n=p.length;p.forEach((b,i)=>{
    const a=p[(i+n-1)%n],c=p[(i+1)%n],u1=uni(sub(b,a)),u2=uni(sub(c,b)),n1=[u1[1]*s,-u1[0]*s],n2=[u2[1]*s,-u2[0]*s];
    if((u1[0]*u2[1]-u1[1]*u2[0])*s>.5){
     const di=uni(add(n1,n2));for(let r=17;r>=9;r-=1)for(const w of [0,.35,-.35,.6,-.6]){
      const e=[di[0]*Math.cos(w)-di[1]*Math.sin(w),di[0]*Math.sin(w)+di[1]*Math.cos(w)],p=add(b,e,r),note=Math.min(lg(sub(a,b)),lg(sub(c,b)),18)+r*.4-Math.abs(w)*12;
      if((!coin||note>coin.note)&&pub(p)&&net(p,add(b,e,.7)))coin={note,p,vers:add(b,di,-4)};
     }
    }
    const long=lg(sub(c,b)),m=add(b,u2,long/2);for(let r=24;r>=6;r-=1){const p=add(add(m,n2,r),u2,-Math.min(6,long*.2)),note=long+r;if((!face||note>face.note)&&pub(p)&&net(p,add(m,n2,.7))){face={note,p,vers:m};break}}
   })}
   for(const d of f.portes){const u=[-d.n[1],d.n[0]];for(let r=15;r>=6;r-=1)for(const k of [5,-5,8,-8,2.5,-2.5]){const p=add(add(d.p,d.n,r),u,k),note=r+Math.abs(k)*.3;if((!entree||note>entree.note)&&libre(p)&&proche(p)&&recul(p)&&degage(p,add(d.p,d.n,.8)))entree={note,p,vers:add(d.p,u,-k*.25)}}}
   for(const {m,u,n,l:long,ouvert} of f.murs)for(let r=20;r>=9;r-=1)for(const k of [0,.25,-.25,.45,-.45]){const p=add(add(m,n,r),u,long*k),note=ouvert*2+r+Math.abs(k)*8;if((!jardin||note>jardin.note)&&surTerrain(p)&&!pub(p)&&libre(p)&&recul(p)&&degage(p,add(m,n,.8)))jardin={note,p,vers:m}}
   for(const [nom,x] of [['À l’angle',coin],['Depuis la rue',face],['L’entrée',entree],['Côté jardin',jardin]])if(x)l.push({nom,p:x.p,vers:x.vers});
   return l;
  }
  return{...f,hauteur:porter(projet,vrai),zones,ville,centre,etendue,boite,occupe,bati,loinDe,libre,proche,avancer,net,lieux,
   /* Où est le terrain, pour la course du soleil : longitude et latitude. L'exemple est placé en Loire-Atlantique. */
   lieu:s.id?projet.etat.fiche?.centre||s.centre||null:null};
 }
 const api={creer,ranger,facades};
 if(node)module.exports=api;
 else root.PerspectiveTerrain=api;
})(typeof window==='undefined'?globalThis:window);
