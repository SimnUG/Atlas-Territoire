'use strict';
/* Séparer un bâtiment (road book 9, partie 4) : la coupe, les surfaces, le mur commun, les plans et l'annulation. */
const test=require('node:test'),assert=require('node:assert/strict');
const D='../public/maquette-3d/',G=require(D+'geometrie'),C=require(D+'calculs'),V=require(D+'separer'),P=require(D+'projet'),L=require(D+'plans'),PC=require(D+'plan-calculs'),B=require(D+'bibliotheque'),F=require(D+'facades'),S=require(D+'styles');
const {aire,sub,lg}=G,copie=x=>JSON.parse(JSON.stringify(x));
const FORMES={barre:[[0,0],[40,0],[40,12],[0,12]],L:[[4,5],[43,5],[43,17],[16,17],[16,40],[4,40]],T:[[0,0],[40,0],[40,12],[26,12],[26,30],[14,30],[14,12],[0,12]],U:[[0,0],[40,0],[40,30],[28,30],[28,12],[12,12],[12,30],[0,30]],libre:[[0,0],[30,-4],[42,10],[25,22],[6,18]]};
/* Une coupe de biais et une coupe d'équerre pour chaque forme. */
const COUPES={barre:[[[10,0],[17,12]],[[21.3,0],[21.3,12]]],L:[[[16,17],[4,5]],[[16,17],[4,17]],[[30,5],[27,17]]],T:[[[14,12],[26,30]],[[14,12],[26,12]],[[8,0],[8,12]]],U:[[[12,12],[0,2]],[[20,0],[20,12]],[[28,12],[40,12]]],libre:[[[15,-2],[12,19.26]],[[30,-4],[25,22]]]};
function depart(pts,o={}){
  const m=new Map(),p=P.creer({stockage:()=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}})});
  const b=p.bats()[0];Object.assign(b,{pts:copie(pts),n:3,toit:'plat',nom:'Bâtiment A',...o});p.etat.S.objs=p.etat.S.objs.filter(x=>x.kind!=='bat'||x===b);p.etat.sel=b.id;p.valider();return{p,b,m};
}
const chiffres=p=>{const b=p.bilan();return[b.plancher,b.habitable,b.emprise,b.places]},proche=(a,b,e=.01)=>a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<e,x+' ≠ '+b[i]));

test('Couper : des morceaux qui se touchent, sans vide ni recouvrement, et les surfaces s’additionnent',()=>{
  for(const [k,l] of Object.entries(COUPES))for(const [a,b] of l){
    const p=FORMES[k],r=V.couper(p,a,b);assert.ok(r.morceaux,k+' '+a+' '+b+' '+r.refus);const [x,y]=r.morceaux;
    assert.ok(Math.abs(aire(x)+aire(y)-aire(p))<.01);assert.equal(V.commun([x],[y],0).length,0);assert.ok(V.touche(x,y));const u=V.reunir([x,y]);assert.equal(u.length,1);assert.equal(u[0].length,p.length);
    assert.ok(x.some(q=>lg(sub(q,p[0]))<1e-6),'le premier morceau garde le premier coin');
  }
});
test('Couper : les trois refus, avec leur phrase',()=>{
  const {barre,U}=FORMES;
  assert.equal(V.couper(barre,[3,0],[30,0]).refus,'Choisir deux façades différentes.');
  assert.equal(V.couper(U,[2,30],[35,30]).refus,'Ce trait ne coupe pas le bâtiment en deux. Choisir deux autres points.');
  assert.equal(V.couper(U,[0,20],[40,22]).refus,'Ce trait ne coupe pas le bâtiment en deux. Choisir deux autres points.');
  assert.equal(V.couper(barre,[.5,0],[.5,12]).refus,'Un des deux morceaux est trop petit.');
});
test('Séparer laisse les chiffres du projet identiques, quel que soit le toit',()=>{
  for(const [k,l] of Object.entries(COUPES))for(const [a,b] of l)for(const o of [{},{toit:'attique',hauts:1},{toit:'attique',hauts:2,ret:1.5},{toit:'attique',hauts:3,ret:1,memeAttique:true},{toit:'pente',hauts:1,pente:45},{toit:'pente',hauts:2,pente:50},{toit:'attique',hauts:1,ratio:.8}]){
    const {p,b:o0}=depart(FORMES[k],o),avant=chiffres(p),noms=C.etages(o0).map(e=>e.nom),r=p.separer(o0,a,b);assert.ok(r.ids,r.refus);proche(chiffres(p),avant);
    const [x,y]=r.ids.map(p.obj);assert.ok(aire(x.pts)>=aire(y.pts));assert.equal(x.nom,'Bâtiment A');assert.equal(y.nom,'Bâtiment B');assert.equal(p.etat.sel,x.id);
    for(const q of [x,y]){for(const c of ['n','h1','h','toit','ret','z0'])assert.equal(q[c],o0[c]);assert.ok(C.hautTout(q)<=C.hautTout(o0)+1e-3)}
    assert.ok(Math.abs(Math.max(C.hautTout(x),C.hautTout(y))-C.hautTout(o0))<1e-3);
    // Les attiques et les combles ne bougent pas : leurs morceaux font la même surface.
    C.hauts(o0).forEach((c,i)=>{const s=[x,y].reduce((s,q)=>s+(C.hauts(q)[i]?G.surface(C.hauts(q)[i]):0),0);assert.ok(Math.abs(s-G.surface(c))<1.01,k+' '+i+' '+s+' '+G.surface(c))});
    assert.ok(noms.length>=C.etages(y).length);
    p.annuler();assert.deepEqual(p.bats().map(q=>q.id),[o0.id]);assert.deepEqual(copie(p.bats()[0]),copie(o0));proche(chiffres(p),avant,1e-9);p.retablir();assert.deepEqual(p.bats().map(q=>q.id).sort(),r.ids.slice().sort());proche(chiffres(p),avant);
  }
});
test('L’exemple du road book : 2 477,5 et 2 304,1 m² avant et après la séparation, emprise 744 m²',()=>{
  for(const [a,b] of COUPES.L){const {p,b:o}=depart(FORMES.L,{toit:'attique'});p.separer(o,a,b);const r=chiffres(p).map(x=>Math.round(x*10)/10);assert.deepEqual(r.slice(0,3),[2477.5,2304.1,744])}
});
test('Chaque partie a ses propres niveaux, son toit et son style : l’autre ne change pas',()=>{
  const {p,b}=depart(FORMES.L,{toit:'pente',hauts:1}),[i,j]=p.separer(b,...COUPES.L[1]).ids,x=p.obj(i),y=p.obj(j),vu=()=>JSON.stringify([copie(y),C.plancher(y),C.hautTout(y)]),avant=vu();
  p.niveaux(x,2);p.hauts(x,1);p.regler('toit','attique');x.style={id:'blanche'};p.valider();p.regler('h','3.1');assert.equal(vu(),avant);
});
test('Un attique n’a pas de retrait contre un mur commun plus haut que lui, et en reprend un au-dessus d’un voisin plus bas',()=>{
  const {p,b}=depart(FORMES.barre,{toit:'attique',ret:2}),r=p.separer(b,[20,0],[20,12]),[x,y]=r.ids.map(p.obj),cadre=o=>{const c=C.hauts(o)[0];return[Math.min(...c.map(a=>a[0])),Math.max(...c.map(a=>a[0]))]},bord=o=>o.pts.some(a=>a[0]===0)?0:1;
  const [g,d]=bord(x)?[y,x]:[x,y];proche(cadre(g),[2,20],.001);d.n=6;p.valider();proche(cadre(g),[2,20],.001);proche(cadre(d),[22,38],.001);d.n=1;p.valider();proche(cadre(g),[2,18],.001);
  d.n=3;d.pts=d.pts.map(a=>[a[0]+5,a[1]]);p.valider();proche(cadre(g),[2,18],.001); // éloigné, il redevient ordinaire
});
/* Murs de façade dessinés le long du mur commun. */
const dessiner=(o,plan=null,style='blanche')=>F.construire(o,plan,PC.lire,S.complet({...o,style:{id:style}}),p=>{const T=[];const q=p.map((a,i)=>[...a,i]);while(q.length>3){const n=q.length;let k=q.findIndex((b,i)=>{const a=q[(i+n-1)%n],c=q[(i+1)%n];return G.cro(sub(b,a),sub(c,b))*Math.sign(aire(p))>1e-9&&!q.some(z=>z!==a&&z!==b&&z!==c&&G.dans(z,[a,b,c]))});if(k<0)k=0;const a=q[(k+n-1)%n],b=q[k],c=q[(k+1)%n];T.push([a[2],b[2],c[2]]);q.splice(k,1)}T.push(q.map(a=>a[2]));return T});
function surMur(r,o,x){ // surfaces dessinées sur le plan x = constante, en m² par matière
  const l=L.repere(o),t={};for(const [k,m] of Object.entries(r.lots))for(let i=0;i<m.p.length;i+=9){const q=[0,3,6].map(j=>{const [a,z,b]=m.p.slice(i+j,i+j+3),w=G.add(G.tour([a,-b],l.w),l.o);return[w[0],w[1],z]});if(q.every(a=>Math.abs(a[0]-x)<.004)){const u=[q[1][1]-q[0][1],q[1][2]-q[0][2]],v=[q[2][1]-q[0][1],q[2][2]-q[0][2]];t[k]=(t[k]||0)+Math.abs(u[0]*v[1]-u[1]*v[0])/2}}return t;
}
test('Le mur commun : rien entre deux parties égales, une vraie façade au-dessus de la plus basse, une façade ordinaire une fois éloignée',()=>{
  for(const toit of ['plat','attique']){
    const {p,b}=depart(FORMES.barre,{toit}),r=p.separer(b,[24,0],[24,12]),[x,y]=r.ids.map(p.obj);
    for(const o of [x,y]){const t=surMur(dessiner(o),o,24);assert.ok(!t.mur&&!t.indicatif,JSON.stringify(t))}
    y.n=2;y.toit='plat';p.valider();const t=surMur(dessiner(x),x,24);assert.ok(Math.abs(t.mur-2.8*12)<.1||toit==='attique',JSON.stringify(t));assert.ok(!surMur(dessiner(y),y,24).mur);
    const seul=dessiner(x).lots.indicatif.p.length;y.pts=y.pts.map(a=>[a[0]+6,a[1]]);p.valider();assert.ok(surMur(dessiner(x),x,24).mur>8.6*12-1);assert.ok(dessiner(x).lots.indicatif.p.length>seul);
  }
});
test('Deux bâtiments dessinés à part et collés gardent leur dessin d’avant',()=>{
  const {p,b}=depart(FORMES.barre),seul=JSON.stringify(dessiner(b));const q={...copie(b),id:999,pts:[[40,0],[60,0],[60,12],[40,12]]};p.etat.S.objs.push(q);p.valider();assert.equal(JSON.stringify(dessiner(b)),seul);
});
test('Le toit en pente reste celui d’avant, sur chaque morceau, dans les huit styles',()=>{
  for(const k of ['barre','L','T','libre'])for(const [a,b] of COUPES[k])for(const s of Object.keys(S.STYLES)){
    const {p,b:o}=depart(FORMES[k],{toit:'pente',pente:35}),toit=(q,r)=>{let t=0;const m=r.lots.toit;for(let i=0;i<m.p.length;i+=9){const [a,b,c]=[0,3,6].map(j=>[m.p[i+j],m.p[i+j+2]]);t+=Math.abs(G.cro(sub(b,a),sub(c,a)))/2}return t},entier=toit(o,dessiner(o,null,s)),r=p.separer(o,a,b);
    const somme=r.ids.map(p.obj).reduce((t,q)=>t+toit(q,dessiner(q,null,s)),0);assert.ok(Math.abs(somme-entier)<entier*.02,k+' '+s+' '+somme+' '+entier);
    for(const i of r.ids)for(const m of Object.values(dessiner(p.obj(i),null,s).lots))assert.ok(m.p.every(Number.isFinite)&&m.n.every(Number.isFinite));
  }
});
test('Aucune distance à 0 m entre deux parties collées ; elle revient quand elles s’éloignent',()=>{
  const {p,b}=depart(FORMES.barre),[x,y]=p.separer(b,[24,0],[24,12]).ids.map(p.obj);assert.equal(C.distances(x,[],p.bats()).length,0);
  y.pts=y.pts.map(a=>[a[0]+(y.pts.some(q=>q[0]>30)?4:-4),a[1]]);p.valider();assert.ok(Math.abs(C.distances(x,[],p.bats())[0].d-4)<1e-6);
});

/* Un plan simple : un escalier à gauche, un logement traversé, une fenêtre et un meuble de chaque côté. */
function dessine(p,o){
  p.plans.brancher();const q=p.plans.active.plans.get(o.id),c=q.contours[0],f=PC.facades(c);
  q.niv.forEach((n,i)=>{if(i>=o.n)return;Object.assign(n,{murs:[{id:'m1',type:'mur',a:[f[0].a[0]+6,f[0].a[1]],b:[f[0].a[0]+6,f[2].a[1]]},{id:'m2',type:'mur',a:[f[0].a[0]+34,f[0].a[1]],b:[f[0].a[0]+34,f[2].a[1]]}],
   ouvertures:[{id:'o1',type:'fenetre',mur:'f0',d:10,l:1.2,cote:1,charn:0},{id:'o2',type:'fenetre',mur:'f0',d:30,l:1.2,cote:1,charn:0},{id:'o3',type:'fenetre',mur:'f2',d:39.7-23.85,l:1.2,cote:1,charn:0}],
   pieces:[{id:'p1',p:[3,6],nom:'Escalier',log:'commun'},{id:'p2',p:[20,6],nom:'Séjour',log:'l1'},{id:'p3',p:[37,6],nom:'Chambre 1',log:'l1'}],meubles:[{id:'x1',type:'escalier',p:[3,6],rot:0},{id:'x2',type:'lit',p:[37,3],rot:0},{id:'x3',type:'table',p:[24,6],rot:0}],balcons:[{id:'b1',mur:'f0',d:12,l:3,p:1.5,log:'l1'}],logements:[{id:'l1',nom:'101'}]})});
  p.plans.enregistrer();return q;
}
test('Les plans sont coupés au trait : rien n’est perdu sans le dire, et « Annuler » rend tout',()=>{
  for(const toit of ['plat','attique']){
    const {p,b}=depart(FORMES.barre,{toit});dessine(p,b);const V2=p.plans.creerVariante(true);p.plans.activer(p.plans.variantes[0]);const avant=JSON.stringify(p.plans.variantes.map(v=>v.plans.get(b.id).niv));
    const r=p.separer(b,[24,0],[24,12]);assert.deepEqual([r.perdus.escaliers,r.perdus.ouvertures,r.perdus.meubles,r.perdus.balcons],[0,3,3,0]);assert.equal(r.perdus.autres,true);
    p.plans.brancher();
    for(const v of p.plans.variantes){
      const [g,d]=r.ids.map(p.obj).sort((x,y)=>x.pts[0][0]-y.pts[0][0]).map(o=>v.plans.get(o.id));
      assert.ok(g.niv[0].meubles.some(m=>m.type==='escalier'));assert.ok(!d.niv[0].meubles.some(m=>m.type==='escalier'));
      assert.equal(g.niv[1].ouvertures.length+d.niv[1].ouvertures.length,2);assert.equal(g.niv[1].balcons.length,1);assert.equal(g.niv[0].murs.length,1);assert.equal(d.niv[0].murs.length,1);
      const [lg1,ld]=[g,d].map(q=>q.niv[0].logements[0]);assert.equal(lg1.nom,'101');assert.equal(ld.nom,'101');assert.ok(lg1.coupe.avant>lg1.coupe.reste&&ld.coupe.reste>0);assert.ok(lg1.coupe.reste+ld.coupe.reste<lg1.coupe.avant);
    }
    assert.equal(p.plans.trouver(V2.id).plans.has(r.ids[1]),true);
    p.annuler();p.plans.brancher();assert.equal(JSON.stringify(p.plans.variantes.map(v=>v.plans.get(b.id).niv)),avant);
    // Un plan changé après l'annulation : « Rétablir » coupe le nouveau.
    p.plans.active.plans.get(b.id).niv[0].murs.push({id:'neuf',type:'cloison',a:[10,.15],b:[10,11.85]});p.retablir();assert.ok(r.ids.some(i=>p.plans.active.plans.get(i).niv[0].murs.some(m=>m.id==='neuf')));
  }
});
test('Un plan coupé s’enregistre, se rouvre et passe par un fichier sans rien perdre',()=>{
  const {p,b,m}=depart(FORMES.barre,{toit:'attique',hauts:2,ret:1.5});dessine(p,b);p.separer(b,[24,0],[29,12]);const avant=[JSON.stringify(p.etat.S.objs),JSON.stringify(p.plans.donnees())];
  const q=P.creer({stockage:()=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}})});assert.ok(q.reprendre());
  assert.deepEqual([JSON.stringify(q.etat.S.objs),JSON.stringify(q.plans.donnees())],avant);assert.equal(q.etat.planAbime,false);proche(chiffres(q),chiffres(p));
  const f=B.controler(copie(p.complete()));assert.deepEqual(copie(f.S.objs),JSON.parse(avant[0]));assert.deepEqual(copie(f.plans.variantes),JSON.parse(avant[1]).variantes);
  const t=p.biblio.bilan(p.biblio.lire(p.etat.fiche.id));proche([t.plancher,t.habitable],chiffres(p));
});
test('Une partie se sépare à son tour, et une copie ne fait plus partie du bâtiment',()=>{
  const {p,b}=depart(FORMES.barre,{toit:'attique',hauts:2,ret:1.5}),avant=chiffres(p),r=p.separer(b,[24,0],[24,12]),x=p.obj(r.ids[0]),s=p.separer(x,[12,0],[12,12]);assert.ok(s.ids);proche(chiffres(p),avant);
  assert.deepEqual(p.bats().map(o=>o.nom).sort(),['Bâtiment A','Bâtiment B','Bâtiment C']);assert.equal(new Set(p.bats().map(o=>o.souche)).size,1);assert.equal(new Set(p.bats().map(o=>o.branche)).size,3);
  p.dupliquer();const c=p.choisi();for(const k of ['souche','branche','enPlus','coupe'])assert.equal(c[k],undefined);
});
test('Plan 2D du mur commun : ni fenêtre, ni porte, ni balcon, à la main comme en remplissant',()=>{
  const Gr=require(D+'plan-granulometrie');
  const cas=[['barre',[20,0],[20,12],[{type:'T2',n:1,m:43},{type:'T3',n:1,m:62}]],['L',[16,17],[4,5],[{type:'T2',n:2,m:45}]],['L',[16,17],[16,5],[{type:'T2',n:2,m:43},{type:'T3',n:1,m:62}]],['barre',[0,6],[40,6],[{type:'T1',n:2,m:30}]]];
  for(const [k,a,b,demande] of cas){
    const {p,b:o}=depart(FORMES[k]),r=p.separer(o,a,b);assert.ok(r.ids,r.refus);
    for(const q of r.ids.map(p.obj)){
      const c=L.contour(q,1),m=L.murees(q,1,c);assert.equal(m.length,1);const f=PC.facades(c).find(f=>f.id===m[0].mur);assert.ok(m[0].t1-m[0].t0>PC.long(f)-.02);
      assert.ok(L.muree(m,{mur:f.id,d:2,l:1.2}));assert.ok(!L.muree(m,{mur:PC.facades(c).find(x=>x.id!==f.id).id,d:2,l:1.2}));
      const x=Gr.composer({contour:c,murs:m.map(x=>[x.a,x.b]),etage:1,niveau:q.plan||L.vide(),autres:[],etages:[],balconDedans:false,demande});
      if(process.env.VOIR)console.log(k,JSON.stringify([a,b]),Math.round(aire(q.pts)),x.niveau?x.niveau.ouvertures.filter(o=>o.type==='fenetre').length+' fenêtres':x.refus);
      if(x.niveau){assert.ok(!x.niveau.ouvertures.some(o=>L.muree(m,o)));assert.ok(!x.niveau.balcons.some(o=>L.muree(m,o)))}
    }
    // Plus bas que son voisin d'un niveau : l'étage au-dessus retrouve une façade ordinaire.
    const [x,y]=r.ids.map(p.obj);y.n=1;p.valider();assert.equal(L.murees(x,1,L.contour(x,1)).length,0);assert.equal(L.murees(x,0,L.contour(x,0)).length,1);
  }
});
