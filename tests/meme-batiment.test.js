'use strict';
/* « Le même bâtiment » ou « Deux cages d'escalier » (road book 9, partie 5) : hauteurs, gestes, plan réuni, aller et retour entre les deux choix. */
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

/* Un plan simple : un escalier à gauche, un logement traversé, une fenêtre et un meuble de chaque côté. */
function dessine(p,o){
  p.plans.brancher();const q=p.plans.active.plans.get(o.id),c=q.contours[0],f=PC.facades(c);
  q.niv.forEach((n,i)=>{if(i>=o.n)return;Object.assign(n,{murs:[{id:'m1',type:'mur',a:[f[0].a[0]+6,f[0].a[1]],b:[f[0].a[0]+6,f[2].a[1]]},{id:'m2',type:'mur',a:[f[0].a[0]+34,f[0].a[1]],b:[f[0].a[0]+34,f[2].a[1]]}],
   ouvertures:[{id:'o1',type:'fenetre',mur:'f0',d:10,l:1.2,cote:1,charn:0},{id:'o2',type:'fenetre',mur:'f0',d:30,l:1.2,cote:1,charn:0},{id:'o3',type:'fenetre',mur:'f2',d:39.7-23.85,l:1.2,cote:1,charn:0}],
   pieces:[{id:'p1',p:[3,6],nom:'Escalier',log:'commun'},{id:'p2',p:[20,6],nom:'Séjour',log:'l1'},{id:'p3',p:[37,6],nom:'Chambre 1',log:'l1'}],meubles:[{id:'x1',type:'escalier',p:[3,6],rot:0},{id:'x2',type:'lit',p:[37,3],rot:0},{id:'x3',type:'table',p:[24,6],rot:0}],balcons:[{id:'b1',mur:'f0',d:12,l:3,p:1.5,log:'l1'}],logements:[{id:'l1',nom:'101'}]})});
  p.plans.enregistrer();return q;
}
const reunir=(p,r)=>{const [x,y]=r.ids.map(p.obj);p.memeBatiment(x,y,true);p.plans.brancher();const u=p.unites()[0];assert.ok(u.parts);return{x:p.obj(r.ids[0]),y:p.obj(r.ids[1]),u,k:V.cle(u)}};
const niv=(p,k,v=p.plans.active)=>copie(v.plans.get(k).niv);

test('Le contour réuni est celui d’avant la coupe, au point près, avec les attiques',()=>{
  for(const [k,l] of Object.entries(COUPES))for(const [a,b] of l)for(const o of [{},{toit:'attique',hauts:2,ret:1.5},{toit:'pente',hauts:1}]){
    const {p,b:o0}=depart(FORMES[k],o),avant=L.niveaux(o0).map((_,i)=>L.contour(o0,i)),r=p.separer(o0,a,b),{u}=reunir(p,r);assert.deepEqual(u.pts,FORMES[k],k+' '+a+' '+b);
    assert.equal(L.niveaux(u).length,avant.length);
    L.niveaux(u).forEach((e,i)=>{assert.equal(e.nom,C.etages(o0)[i].nom);assert.ok(L.pareil(L.contour(u,i),avant[i])||Math.abs(G.surface(L.contour(u,i))-G.surface(avant[i]))<.05,k+' niveau '+i)});
  }
});
test('Le même bâtiment : le plan réuni est celui d’avant la coupe ; passer trois fois d’un choix à l’autre garde les deux versions',()=>{
  for(const toit of ['plat','attique']){
    const {p,b}=depart(FORMES.barre,{toit});dessine(p,b);const avant=niv(p,b.id),r=p.separer(b,[24,0],[29,12]),deux=r.ids.map(i=>niv(p,i)),{x,y,k}=reunir(p,r);
    assert.deepEqual(niv(p,k),avant);
    // Un changement dans chaque version : l'autre ne le voit pas, et chacune le garde.
    p.plans.active.plans.get(k).niv[1].murs.push({id:'commun1',type:'cloison',a:[3,.15],b:[3,5]});p.memeBatiment(p.obj(x.id),p.obj(y.id),false);p.plans.brancher();
    assert.equal(p.unites().length,2);assert.deepEqual(r.ids.map(i=>niv(p,i)),deux);p.plans.active.plans.get(x.id).niv[1].murs.push({id:'seul1',type:'cloison',a:[4,.15],b:[4,5]});
    const A=niv(p,k),B2=r.ids.map(i=>niv(p,i));
    for(let t=0;t<3;t++){p.memeBatiment(p.obj(x.id),p.obj(y.id),true);p.plans.brancher();assert.deepEqual(niv(p,k),A);p.memeBatiment(p.obj(x.id),p.obj(y.id),false);p.plans.brancher();assert.deepEqual(r.ids.map(i=>niv(p,i)),B2)}
    for(let t=0;t<9;t++)p.annuler();p.plans.brancher();assert.deepEqual(p.bats().map(o=>o.id),[b.id]);assert.deepEqual(niv(p,b.id),avant);
  }
});
test('Altitude et hauteurs sont communes : changer l’une change l’autre, dans les deux sens ; niveaux, toit et style restent propres',()=>{
  const {p,b}=depart(FORMES.L),r=p.separer(b,...COUPES.L[1]),{x,y}=reunir(p,r);
  p.etat.sel=y.id;p.regler('h1','3.6');assert.equal(p.obj(x.id).h1,3.6);p.etat.sel=x.id;p.regler('h','3.1');assert.equal(p.obj(y.id).h,3.1);p.sousSols(p.obj(y.id),1);assert.equal(p.obj(x.id).sous,1);
  p.niveaux(p.obj(x.id),2);p.regler('toit','pente');assert.equal(p.obj(y.id).n,3);assert.equal(p.obj(y.id).toit,'plat');
  p.annuler();p.annuler();p.annuler();assert.equal(p.obj(x.id).sous,undefined);assert.equal(p.obj(y.id).sous,undefined);
  p.memeBatiment(p.obj(x.id),p.obj(y.id),false);p.etat.sel=y.id;p.regler('h1','4');assert.equal(p.obj(x.id).h1,3.6);
  assert.equal(p.memeBatiment(p.obj(x.id),p.obj(y.id),true),'Bâtiment A');assert.equal(p.obj(y.id).h1,3.6);assert.equal(p.memeBatiment(p.obj(x.id),p.obj(y.id),true),null);
});
test('Surfaces : un choix ou l’autre, les chiffres du projet sont les mêmes ; le plan réuni a les niveaux de la plus haute',()=>{
  const {p,b}=depart(FORMES.L,{toit:'attique'}),avant=chiffres(p),r=p.separer(b,...COUPES.L[1]),{x,u}=reunir(p,r);proche(chiffres(p),avant);
  p.niveaux(p.obj(x.id),2);const v=p.unites()[0];assert.deepEqual(L.niveaux(v).map(e=>e.nom),['RDC','R+1','R+2','R+3','R+4','Attique']);assert.equal(v.n,5);
  L.niveaux(v).forEach((e,i)=>{const l=v.parts.map(q=>C.etages(q)[i]).filter(Boolean);assert.ok(Math.abs(e.plancher-l.reduce((s,z)=>s+z.plancher,0))<1e-6)});
  assert.ok(G.surface(L.contour(v,3))<G.surface(L.contour(v,2)));assert.ok(Math.abs(G.surface(L.contour(v,4))-aire(p.obj(x.id).pts))<.01);assert.equal(u.nom,'Bâtiment A');
  assert.equal(p.enToutesLettres(p.obj(r.ids[1])),'Bâtiment A, partie 2');
});
test('Déplacer et tourner emmènent tout le bâtiment ; étirer garde le mur commun collé',()=>{
  const {p,b}=depart(FORMES.barre),r=p.separer(b,[24,0],[24,12]),{x,y}=reunir(p,r),s=()=>p.bats().reduce((a,o)=>a+aire(o.pts),0),colle=()=>V.touche(p.obj(x.id).pts,p.obj(y.id).pts),trou=()=>V.commun([p.obj(x.id).pts],[p.obj(y.id).pts],0).length;
  p.bouger(x,a=>G.add(a,[3,4]));p.valider();assert.deepEqual(p.obj(y.id).pts.map(a=>a[1]).sort((a,b)=>a-b),[4,4,16,16]);assert.ok(colle());
  p.etat.sel=y.id;p.regler('ang','30');assert.ok(colle()&&!trou());assert.ok(Math.abs(s()-480)<1e-6);p.regler('ang','0');
  // Pousser le mur commun : ce que l'un perd, l'autre le gagne.
  const X=p.obj(x.id),cote=(o,x0)=>o.pts.findIndex((a,i)=>{const c=o.pts[(i+1)%o.pts.length];return Math.abs(a[0]-x0)<.01&&Math.abs(c[0]-x0)<.01}),mur=27;
  for(const d of [2,-5]){const avant=X.pts,i=cote(p.obj(x.id),mur+(d<0?2:0));assert.ok(i>=0);assert.ok(p.etirer(p.obj(x.id),G.pousser(p.obj(x.id).pts,i)(d)));p.valider();assert.ok(Math.abs(s()-480)<.01,s());assert.ok(colle()&&!trou());assert.equal(p.obj(y.id).pts.length,4);assert.ok(avant)}
  // Écraser l'autre partie est refusé.
  const j=cote(p.obj(x.id),24);assert.equal(p.etirer(p.obj(x.id),G.pousser(p.obj(x.id).pts,j)(18.6)),false);
  // Une autre façade ne concerne que sa partie.
  const Y=JSON.stringify(p.obj(y.id).pts),i=p.obj(x.id).pts.findIndex((a,i,l)=>Math.abs(a[1]-l[(i+1)%l.length][1])<.01);p.etirer(p.obj(x.id),G.pousser(p.obj(x.id).pts,i)(-2));p.valider();assert.equal(JSON.stringify(p.obj(y.id).pts),Y);assert.ok(colle());
});
test('Étirer une aile du L séparé à l’angle : jamais de vide ni de recouvrement',()=>{
  for(const [a,b] of COUPES.L)for(const d of [1.5,-1.5]){
    const {p,b:o}=depart(FORMES.L),r=p.separer(o,a,b),{x,y}=reunir(p,r);
    for(const q of [x,y])q.pts.forEach((_,i)=>{const o=p.obj(q.id),avant=copie(p.bats().map(z=>z.pts)),n=G.propre(G.pousser(o.pts,i)(d));if(!G.valide(n)||!p.etirer(o,n))return;
      const l=p.bats().map(z=>z.pts);assert.ok(l.every(G.valide));assert.ok(V.commun(...l.map(z=>[z]),0).reduce((s,z)=>s+aire(z),0)<.01);assert.ok(V.touche(...l),a+' '+b+' côté '+i);p.bats().forEach((z,k)=>{z.pts=avant[k]})});
  }
});
test('Supprimer une partie laisse l’autre seule, avec sa part du plan ; « Annuler » rend tout ; une copie est indépendante',()=>{
  const {p,b}=depart(FORMES.barre);dessine(p,b);const r=p.separer(b,[24,0],[24,12]),{x,y,k}=reunir(p,r);p.plans.active.plans.get(k).niv[0].murs.push({id:'marque',type:'cloison',a:[3,.15],b:[3,5]},{id:'marque2',type:'cloison',a:[37,.15],b:[37,5]});const avant=niv(p,k),S0=JSON.stringify(p.etat.S);
  p.etat.sel=x.id;p.dupliquer();assert.equal(p.choisi().corps,undefined);assert.equal(p.choisi().souche,undefined);assert.equal(p.unites().length,2);p.annuler();
  p.etat.sel=x.id;p.supprimer();const o=p.obj(y.id);assert.equal(o.corps,undefined);assert.equal(o.nom,'Bâtiment A');p.plans.brancher();const m=p.plans.garde(o).niv[0].murs.map(q=>q.id);assert.ok(m.includes('marque')!==m.includes('marque2'));
  const d=p.plans.donnees().variantes[0].plans;assert.equal(d.length,1);
  p.annuler();p.plans.brancher();assert.equal(JSON.stringify(p.etat.S),S0);assert.deepEqual(niv(p,k),avant);
});
test('Séparer encore : trois parties, un seul bâtiment ou plusieurs, et retour',()=>{
  const {p,b}=depart(FORMES.barre);dessine(p,b);const avant=niv(p,b.id),r=p.separer(b,[24,0],[24,12]);reunir(p,r);const grand=p.obj(r.ids[0]),bord=grand.pts.some(a=>a[0]===0),r2=p.separer(grand,bord?[10,0]:[34,0],bord?[10,12]:[34,12]);
  assert.equal(p.bats().length,3);assert.equal(p.unites().length,2,'la plus grande partie qui touche encore reste dans le bâtiment');
  const [s1,s2]=r2.ids,u0=p.unites().find(u=>u.parts);assert.ok(u0.parts.some(q=>q.id===r.ids[1]));
  p.memeBatiment(p.obj(s1),p.obj(s2),true);p.plans.brancher();const u=p.unites();assert.equal(u.length,1);assert.equal(u[0].parts.length,3);assert.deepEqual(u[0].pts,FORMES.barre);assert.deepEqual(niv(p,V.cle(u[0])),avant);assert.equal(u[0].nom,'Bâtiment A');
  p.annuler();p.annuler();p.annuler();p.annuler();p.plans.brancher();assert.deepEqual(niv(p,b.id),avant);for(let i=0;i<4;i++)p.retablir();p.plans.brancher();assert.deepEqual(niv(p,V.cle(p.unites()[0])),avant);
});
test('Deux plans dessinés chacun de leur côté se réunissent : tout y est, avec un mur sur l’ancienne limite',()=>{
  const {p,b}=depart(FORMES.barre),r=p.separer(b,[20,0],[20,12]);for(const i of r.ids){p.plans.brancher();const n=p.plans.active.plans.get(i).niv[0];n.murs.push({id:'m',type:'cloison',a:[.15,6],b:[19.85,6]});n.logements.push({id:'l',nom:'001'});n.pieces.push({id:'a',p:[5,3],nom:'Séjour',log:'l'},{id:'b',p:[5,9],nom:'Chambre',log:'l'});n.ouvertures.push({id:'o',type:'porte',mur:'m',d:5,l:.9,cote:1,charn:0},{id:'f',type:'fenetre',mur:'f0',d:3,l:1,cote:1,charn:0})}
  const {k,u}=reunir(p,r),n=p.plans.active.plans.get(k).niv[0],c=L.contour(u,0),lu=PC.lire(n,c);
  assert.equal(n.murs.length,3);assert.equal(lu.pieces.length,4);assert.deepEqual(n.logements.map(l=>l.nom).sort(),['001','002']);assert.equal(n.ouvertures.length,4);assert.equal(n.pieces.length,4);assert.ok(Math.abs(PC.difference(lu,c))<.01);
  for(const l of n.logements)assert.equal(PC.logement(l,n,lu).ps.length,2);
});
test('Enregistrer, rouvrir et passer par un fichier garde les deux versions',()=>{
  const {p,b,m}=depart(FORMES.barre,{toit:'attique',sous:1});dessine(p,b);const V2=p.plans.creerVariante(true);assert.ok(V2);const r=p.separer(b,[24,0],[29,12]);reunir(p,r);const avant=[JSON.stringify(p.etat.S.objs),JSON.stringify(p.plans.donnees())];p.plans.enregistrer();
  assert.deepEqual(JSON.parse(avant[1]).variantes[0].plans.map(q=>q.bat).sort(),[...r.ids,r.ids.slice().sort((a,b)=>a-b).join('+')].sort());
  const q=P.creer({stockage:()=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}})});assert.ok(q.reprendre());
  assert.deepEqual([JSON.stringify(q.etat.S.objs),JSON.stringify(q.plans.donnees())],avant);assert.equal(q.etat.planAbime,false);assert.equal(q.unites().length,1);proche(chiffres(q),chiffres(p));
  const f=B.controler(copie(p.complete()));assert.deepEqual(copie(f.S.objs),JSON.parse(avant[0]));assert.deepEqual(copie(f.plans.variantes),JSON.parse(avant[1]).variantes);
});
test('Un parking sous les deux parties : chaque place compte une fois',()=>{
  const {p,b}=depart(FORMES.barre,{sous:1});p.etat.S.objs=p.etat.S.objs.filter(o=>o.kind!=='parking');p.plans.brancher();const q=p.plans.active.plans.get(b.id);q.ss[0].places=Array.from({length:8},(_,i)=>({id:'p'+i,p:[4+i*4.2,3],rot:0,l:2.5,L:5}));L.lireNiv(q,0);p.plans.rdcParking(q,true,[],{});q.niv[0].places=[{id:'r1',p:[4,3],rot:0,l:2.5,L:5},{id:'r2',p:[34,3],rot:0,l:2.5,L:5}];q.niv[0].murs=[];q.niv[0].poteaux=[];p.valider();
  const avant=chiffres(p);assert.equal(avant[3],10);const r=p.separer(b,[24,0],[24,12]);reunir(p,r);proche(chiffres(p),avant);const l=r.ids.map(i=>p.info(p.obj(i)));assert.equal(l.reduce((s,i)=>s+i.ss[0].places,0),8);assert.ok(l.every(i=>i.rdc.places===1));
  assert.ok(Math.abs(l.reduce((s,i)=>s+i.ss[0].couvert,0)-p.info(p.unites()[0]).ss[0].couvert)<1e-6);
});
/* Dans la pente : la maison de référence du road book 8, coupée en deux. */
const X=require('./exemples/relief-exemple');
test('Dans la pente : altitude, RDJ et sous-sols communs, mêmes chiffres, et le mur commun ne compte pas comme façade',()=>{
  const {p}=depart(FORMES.barre);p.ouvrirTerrain(structuredClone(X.terrain));for(const o of X.projet())p.etat.S.objs.push(o);p.poserRelief(X.terrain.id,X.relief);p.etat.sel=p.bats()[0].id;p.valider();p.plans.brancher();
  const o=p.bats()[0],R=p.relief,b0=R.batiment(o),avant=chiffres(p);assert.ok(b0.ajoute);const n=o.pts.length;let i=0;o.pts.forEach((a,k)=>{if(lg(sub(o.pts[(k+1)%n],a))>lg(sub(o.pts[(i+1)%n],o.pts[i])))i=k});
  const a=G.mil(o.pts[i],o.pts[(i+1)%n]),r=p.separer(o,a,V.enFace(o.pts,i,a));assert.ok(r.ids,r.refus);proche(chiffres(p),avant);const {x,y,u}=reunir(p,r);proche(chiffres(p),avant);
  const [bx,by,bu]=[x,y,u].map(R.batiment);for(const b of [bx,by,bu]){assert.equal(b.ajoute,true);assert.ok(Math.abs(b.rdc-b0.rdc)<1e-9);assert.ok(Math.abs(b.dessous.long-b0.dessous.long)<1e-6)}
  assert.deepEqual(p.plans.numeros(p.plans.active.plans.get(V.cle(u)),u),[K_RDJ,0,...Array.from({length:L.niveaux(u).length-1},(_,i)=>i+1)]);
  p.etat.sel=y.id;p.reglerPente('monter',.5);assert.ok(Math.abs(R.batiment(p.obj(x.id)).rdc-b0.rdc-.5)<.02);p.reglerPente('compter',true);assert.equal(p.obj(x.id).rdjCompte,true);p.reglerPente('haut');assert.equal(p.obj(x.id).alt,undefined);assert.equal(R.batiment(p.obj(x.id)).rdc,R.batiment(p.obj(y.id)).rdc);assert.ok(Math.abs(R.batiment(p.obj(x.id)).rdc-b0.auto)<1e-9);
  p.annuler();p.annuler();p.annuler();assert.equal(p.obj(x.id).rdjCompte,undefined);proche(chiffres(p),avant);
  // Le premier logement dessiné au RDJ du plan réuni le fait compter des deux côtés ; « Annuler » le rend.
  const w=p.unites()[0],q=p.plans.active.plans.get(V.cle(w)),photo=p.plans.photo(q);q.rdj.logements.push({id:'l',nom:'J01'});p.plans.noter(q,photo,w);assert.ok(p.bats().every(o=>o.rdjCompte));p.plans.aller(q,'hist','futur',p.unites()[0]);assert.ok(p.bats().every(o=>!o.rdjCompte));
});
const K_RDJ=C.RDJ;
test('« Remplir » pose un seul escalier, dans la partie la plus haute, à la même place à chaque niveau',()=>{
  const GR=require(D+'plan-granulometrie'),{p,b}=depart(FORMES.barre,{n:2}),r=p.separer(b,[18,0],[18,12]);reunir(p,r);
  for(const haut of r.ids){
    p.obj(haut).n=4;p.obj(r.ids.find(i=>i!==haut)).n=2;p.valider();p.plans.brancher();const u=p.unites()[0],c=L.niveaux(u).map((_,i)=>L.contour(u,i)),tour=C.reunis(u).at(-1).l.map(j=>{const w=L.repere(u);return u.parts[j].pts.map(a=>G.tour(G.sub(a,w.o),-w.w))});assert.equal(tour.length,1);
    const demande=[{type:'T2',n:1,m:42},{type:'T3',n:1,m:62}],compose=(i,autres)=>GR.composer({contour:c[i],etage:i,niveau:L.vide(),autres,etages:c.filter((_,k)=>k!==i),demande,haute:tour}),esc=n=>n.meubles.filter(m=>/^escalier/.test(m.type));
    const bas=compose(0,[]);assert.ok(bas.niveau,bas.refus);assert.equal(esc(bas.niveau).length,1);assert.ok(G.dans(esc(bas.niveau)[0].p,tour[0]));
    const dernier=compose(3,[{niveau:bas.niveau,contour:c[0]}]);assert.ok(dernier.niveau,dernier.refus);assert.deepEqual(esc(dernier.niveau).map(m=>m.p),esc(bas.niveau).map(m=>m.p));assert.equal(dernier.avis,'');
  }
});
