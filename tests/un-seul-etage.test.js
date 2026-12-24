'use strict';
/* Un seul étage (road book 9, partie 6) : tirer, pousser, suivre le bâtiment, surfaces, plans, séparation, enregistrement. */
const test=require('node:test'),assert=require('node:assert/strict');
const D='../public/maquette-3d/',G=require(D+'geometrie'),C=require(D+'calculs'),V=require(D+'separer'),H=require(D+'etages'),P=require(D+'projet'),L=require(D+'plans'),PC=require(D+'plan-calculs'),B=require(D+'bibliotheque');
const {aire,sub,lg,pousser,surface}=G,copie=x=>JSON.parse(JSON.stringify(x));
const FORMES={barre:[[0,0],[40,0],[40,12],[0,12]],L:[[4,5],[43,5],[43,17],[16,17],[16,40],[4,40]],U:[[0,0],[40,0],[40,30],[28,30],[28,12],[12,12],[12,30],[0,30]],libre:[[0,0],[30,-4],[42,10],[25,22],[6,18]]};
function depart(pts,o={}){
  const m=new Map(),stockage=()=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}}),p=P.creer({stockage});
  const b=p.bats()[0];Object.assign(b,{pts:copie(pts),n:3,toit:'plat',nom:'Bâtiment A',...o});p.etat.S.objs=p.etat.S.objs.filter(x=>x.kind!=='bat'||x===b);p.etat.sel=b.id;p.valider();return{p,b,m,stockage};
}
const chiffres=p=>{const b=p.bilan();return[b.plancher,b.habitable,b.emprise,b.places]},proche=(a,b,e=.01)=>a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<e,a+' ≠ '+b));
const tirer=(p,o,i,k,d,m=0)=>{const c=G.morceaux(p.contourNiveau(o,i))[m],r=p.tirerEtage(o,i,m,pousser(c,k)(d));if(r===null)p.valider();return r};
const contours=(p,o)=>p.modifiables(o).map(i=>copie(p.contourNiveau(o,i)));
const memes=(a,b)=>assert.ok(H.memes(a,b),JSON.stringify([a,b]));

test('Les chiffres du road book, pour un étage bougé de 2 m',()=>{
  for(const [i,d,plancher,habitable,emprise] of [[1,-2,2455.9,2284,744],[1,2,2499.1,2324.2,768],[2,-2,2440.8,2269.9,744],[0,-2,2455.9,2284,744]]){
    const {p,b}=depart(FORMES.L,{toit:'attique'}),avant=chiffres(p);proche(avant.slice(0,3),[2477.5,2304.1,744],.06);
    assert.equal(tirer(p,b,i,1,d),null);proche(chiffres(p),[plancher,habitable,emprise,avant[3]],.06);p.annuler();assert.deepEqual(chiffres(p),avant);
  }
});
test('Un attique tiré seul compte en proportion',()=>{
  const {p,b}=depart(FORMES.barre,{toit:'attique'}),s=C.parts(b)[0],c=p.contourNiveau(b,3),k=c.length===4?1:0,l=lg(sub(c[2],c[1])),d=surface(c)*.1/l;
  assert.equal(tirer(p,b,3,k,d),null);assert.ok(Math.abs(C.parts(p.obj(b.id))[0]/s-1.1)<1e-6);
});
test('Tirer, pousser, puis annuler : les autres niveaux gardent leur contour, leur hauteur et leur plan',()=>{
  for(const [nom,pts] of Object.entries(FORMES))for(const i of [0,1,2])for(const d of [1.5,-1.5]){
    const {p,b}=depart(pts);p.plans.brancher();const q=p.plans.active.plans.get(b.id);
    q.niv.forEach((n,j)=>{const f=PC.facades(q.contours[j])[1];n.ouvertures.push({id:'o'+j,type:'fenetre',mur:f.id,d:3,l:1.2,cote:1,charn:0});n.pieces.push({id:'p'+j,p:[3,3],nom:'Séjour',log:null})});p.plans.enregistrer();
    const avant=contours(p,b),niv=copie(q.niv),hs=[b.h1,b.h,b.n],S=JSON.stringify(p.etat.S),n=p.etat.hist.length;
    assert.equal(tirer(p,b,i,1,d),null,nom);assert.equal(p.etat.hist.length,n+1);
    const r=p.plans.vue(p.plans.active,p.obj(b.id)).p;
    contours(p,b).forEach((c,j)=>{if(j===i){assert.ok(Math.abs(aire(c)-aire(avant[j]))>5);return}assert.deepEqual(c,avant[j],nom);assert.deepEqual(r.niv[j],niv[j],nom+' '+i+' '+j)});assert.deepEqual([b.h1,b.h,b.n],hs);
    p.annuler();assert.equal(JSON.stringify(p.etat.S),S);assert.deepEqual(p.plans.vue(p.plans.active,p.obj(b.id)).p.niv,niv);p.retablir();assert.ok(p.obj(b.id).propres[i]);
  }
});
test('Étirer, tourner et déplacer le bâtiment garde l’écart',()=>{
  for(const [nom,pts] of Object.entries(FORMES))for(const d of [2,-2]){
    const {p,b}=depart(pts,{toit:'attique'});assert.equal(tirer(p,b,1,1,d),null);assert.equal(tirer(p,b,3,0,-.5),null);
    const ecart=()=>{const o=p.obj(b.id);assert.ok(!Object.values(o.propres).some(e=>e.fixe),nom);assert.deepEqual(H.ecarts(o.pts,p.contourNiveau(o,1)).map(e=>[e.k,+e.d.toFixed(3)]),[[1,d]],nom);const a=C.hautsDe(o)[0];assert.deepEqual(H.ecarts(a.auto,a.c).map(e=>+e.d.toFixed(3)),[-.5],nom)};
    ecart();for(let k=0;k<pts.length;k++)for(const x of [1,-1]){const o=p.obj(b.id);assert.ok(p.etirer(o,pousser(o.pts,k)(x)));p.valider();ecart()}
    p.regler('ang','37');ecart();const o=p.obj(b.id);p.bouger(o,a=>[a[0]+12.3,a[1]-7.7]);p.valider();ecart();
  }
});
test('Ajouter ou retirer des coins au bâtiment garde l’écart, ou le contour en le disant',()=>{
  const {p,b}=depart(FORMES.barre);tirer(p,b,1,1,2);p.couperAuMilieu(b,0);let o=p.obj(b.id);assert.ok(!o.propres[1].fixe);proche([aire(p.contourNiveau(o,1))],[42*12]);
  p.couper(o,1,8);const c=copie(o.pts);c[1]=[c[1][0],c[1][1]-3];p.etirer(o,c);p.valider();assert.ok(Math.abs(Math.max(...p.contourNiveau(o,1).map(a=>a[0]))-42)<.01||o.propres[1].fixe);
  const {p:p2,b:b2}=depart(FORMES.barre);tirer(p2,b2,1,1,2);const gros=copie(p2.contourNiveau(b2,1));b2.pts=[[5,1],[20,-6],[36,2],[30,14],[12,15]];p2.valider();if(b2.propres[1].fixe)memes(p2.contourNiveau(b2,1),gros);
});
test('Ajouter et retirer des niveaux, des attiques et des sous-sols : chaque contour reste à son étage',()=>{
  const {p,b}=depart(FORMES.L,{toit:'attique',n:4});tirer(p,b,1,1,2);tirer(p,b,3,1,-2);tirer(p,b,4,0,-.7);
  const c=contours(p,b),voir=()=>contours(p,b).forEach((x,i)=>memes(x,c[i]));
  p.niveaux(b,-1);memes(p.contourNiveau(b,1),c[1]);p.niveaux(b,-2);assert.equal(b.n,1);p.niveaux(b,3);voir();
  p.hauts(b,1);assert.equal(contours(p,b).length,6);contours(p,b).slice(0,5).forEach((x,i)=>memes(x,c[i]));p.hauts(b,-1);voir();p.hauts(b,-1);assert.equal(b.toit,'plat');p.hauts(b,1);voir();
  p.sousSols(b,1);p.sousSols(b,1);voir();p.sousSols(b,-2);voir();
});
test('Un étage ne peut pas se détacher ; revenu au contour commun, il n’est plus à part',()=>{
  const {p,b}=depart(FORMES.barre),S=JSON.stringify(b),loin=p.tirerEtage(b,1,0,FORMES.barre.map(a=>[a[0]+60,a[1]]));
  assert.equal(loin,'Cet étage ne tiendrait sur rien.');assert.equal(JSON.stringify(b),S);assert.equal(p.tirerEtage(b,1,0,[[0,0],[40,0],[0,12],[40,12]]),false);assert.equal(JSON.stringify(b),S);
  tirer(p,b,1,1,2);assert.ok(b.propres[1]);tirer(p,b,1,1,-2);assert.equal(b.propres,undefined);assert.equal(JSON.stringify(b),S);
  tirer(p,b,1,1,2);assert.equal(p.reprendreContour(b,1),null);assert.equal(JSON.stringify(p.obj(b.id)),S);
  tirer(p,b,1,1,2);assert.equal(p.appliquerAussi(b,1,[0,2]),null);assert.deepEqual(Object.keys(b.propres),['0','1','2']);memes(p.contourNiveau(b,2),p.contourNiveau(b,1));
});
test('Sans étage modifié, rien ne change ; avec, l’emprise et les distances suivent l’étage qui avance le plus',()=>{
  const {p,b}=depart(FORMES.barre);assert.equal(C.silhouette(b),b.pts);const e=p.bilan().emprise;tirer(p,b,2,1,-3);proche([p.bilan().emprise],[e]);tirer(p,b,1,1,2);proche([p.bilan().emprise],[e+24]);
  const t=[{id:99,kind:'terrain',pts:[[-10,-10],[60,-10],[60,30],[-10,30]]}],d=C.distances(b,t,[b]);assert.ok(d.some(r=>Math.abs(lg(sub(r.a,r.b))-18)<.01),JSON.stringify(d));
});
test('Séparer un bâtiment dont deux étages et un attique ont leur contour : la somme des surfaces ne change pas',()=>{
  for(const toit of ['plat','attique','pente'])for(const [a,b2] of [[[20,0],[20,12]],[[17,0],[23,12]]]){
    const {p,b}=depart(FORMES.barre,{toit,sous:1});assert.equal(tirer(p,b,1,1,2),null);assert.equal(tirer(p,b,2,0,1.5),null);if(toit==='attique')assert.equal(tirer(p,b,3,3,-1),null);
    const avant=chiffres(p),S=JSON.stringify(p.etat.S),r=p.separer(b,a,b2);assert.equal(r.refus,undefined);proche(chiffres(p),avant,.05);
    const s=r.ids.map(p.obj);assert.ok(Math.abs(s.reduce((t,q)=>t+aire(p.contourNiveau(q,1)),0)-42*12)<.02);
    p.annuler();assert.equal(JSON.stringify(p.etat.S),S);p.retablir();const [x,y]=r.ids.map(p.obj);p.memeBatiment(x,y,true);proche(chiffres(p),avant,.05);
    const u=p.unites()[0];assert.ok(u.parts);assert.ok(Math.abs(surface(L.contour(u,1))-42*12)<.05);
  }
});
test('Un étage d’un seul côté du trait : la coupe est refusée, avec son nom',()=>{
  const {p,b}=depart(FORMES.barre);tirer(p,b,2,1,-25);const S=JSON.stringify(p.etat.S);assert.match(p.separer(b,[20,0],[20,12]).refus,/^R\+2 /);assert.equal(JSON.stringify(p.etat.S),S);
});
test('Le mur commun se calcule étage par étage ; un étage n’entre pas dans l’autre partie',()=>{
  const {p,b}=depart(FORMES.barre),r=p.separer(b,[20,0],[20,12]),[x,y]=r.ids.map(p.obj),g=x.pts.some(a=>a[0]<1)?x:y,d=g===x?y:x,k=g.pts.findIndex((a,i)=>Math.abs(a[0]-20)<.01&&Math.abs(g.pts[(i+1)%4][0]-20)<.01);
  assert.match(p.tirerEtage(g,1,0,pousser(g.pts,k)(1)),/autre partie/);assert.equal(g.propres,undefined);
  const haut=(k+3)%4;assert.equal(tirer(p,g,1,haut,-3),null);
  const vu=i=>L.murees(d,i,L.contour(d,i)).reduce((s,m)=>s+m.t1-m.t0,0);assert.ok(vu(0)-vu(1)>2.8,vu(0)+' '+vu(1));assert.ok(Math.abs(vu(0)-vu(2))<.01);
});
test('Plan de l’étage : ce qui est coupé est signalé, l’escalier aussi',()=>{
  const {p,b}=depart(FORMES.barre);p.plans.brancher();const q=p.plans.active.plans.get(b.id);
  q.niv.forEach(n=>Object.assign(n,{murs:[{id:'m1',type:'mur',a:[34,.15],b:[34,11.85]}],meubles:[{id:'e',type:'escalier',p:[37,6],rot:0}],pieces:[{id:'p1',p:[10,6],nom:'Séjour',log:'l1'},{id:'p2',p:[37,6],nom:'Escalier',log:'commun'}],logements:[{id:'l1',nom:'101'}]}));p.plans.enregistrer();const avant=copie(q.niv);
  assert.equal(tirer(p,b,1,1,-8),null);p.plans.brancher();const z=p.plans.active.plans.get(b.id);assert.deepEqual([z.niv[0],z.niv[2]],[avant[0],avant[2]]);assert.ok(z.niv[1].meubles.some(m=>m.type==='escalier'));
  assert.equal(z.dits.length,1);assert.equal(z.dits[0].i,1);assert.ok(z.dits[0].escalier);assert.equal(z.dits[0].coupes[0].nom,'101');assert.ok(z.niv[1].logements[0].coupe.reste<z.niv[1].logements[0].coupe.avant);
});
test('Le RDC a son contour : les sous-sols gardent celui du bâtiment',()=>{
  const {p,b}=depart(FORMES.barre,{sous:1});p.plans.brancher();tirer(p,b,0,1,-3);p.plans.brancher();const q=p.plans.active.plans.get(b.id);
  assert.ok(Math.abs(surface(L.contourDe(q,-1))-480)<.01);assert.ok(Math.abs(surface(L.contourDe(q,0))-444)<.01);assert.ok(p.plans.active.plans.get(b.id).sol);
});
test('Enregistrer, rouvrir, dupliquer, télécharger et recharger garde les contours ; abîmé, l’étage reprend le contour commun',()=>{
  const {p,b,stockage}=depart(FORMES.L,{toit:'attique',sous:1});tirer(p,b,0,1,-1);tirer(p,b,1,1,2);tirer(p,b,3,0,-.5);p.plans.brancher();p.plans.enregistrer();
  const c=contours(p,b),k=chiffres(p),p2=P.creer({stockage});assert.ok(p2.reprendre());const o=p2.obj(b.id);assert.deepEqual(contours(p2,o),c);assert.deepEqual(chiffres(p2),k);
  p2.etat.sel=o.id;p2.dupliquer();const d=p2.choisi();assert.deepEqual(Object.keys(d.propres),Object.keys(o.propres));proche(contours(p2,d).map(surface),c.map(surface));
  const f=copie(p2.complete()),lu=B.controler(copie(f));assert.deepEqual(lu.S.objs.find(x=>x.id===o.id).propres,o.propres);
  for(const mauvais of [[[0,0],[1,1]],'x',null,[[0,0],[9,9],[9,0],[0,9]]]){
    const g=copie(f);g.S.objs.find(x=>x.id===o.id).propres[1].pts=mauvais;const r=B.controler(g).S.objs.find(x=>x.id===o.id).propres;assert.equal(r[1],undefined);assert.deepEqual(r[0],o.propres[0]);
  }
});
