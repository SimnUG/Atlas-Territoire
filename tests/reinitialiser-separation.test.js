'use strict';
/* « Réinitialiser » une séparation (road book 11, étape 13) : tout de suite, plus tard, après des changements, après deux coupes, dans toutes les variantes. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const D='../public/maquette-3d/',G=require(D+'geometrie'),H=require(D+'etages'),P=require(D+'projet'),PC=require(D+'plan-calculs'),B=require(D+'bibliotheque');
const {aire,add}=G,copie=x=>JSON.parse(JSON.stringify(x));
const FORMES={barre:[[0,0],[40,0],[40,12],[0,12]],L:[[4,5],[43,5],[43,17],[16,17],[16,40],[4,40]],U:[[0,0],[40,0],[40,30],[28,30],[28,12],[12,12],[12,30],[0,30]],libre:[[0,0],[30,-4],[42,10],[25,22],[6,18]]};
const COUPES={barre:[[21.3,0],[21.3,12]],L:[[16,17],[4,17]],U:[[20,0],[20,12]],libre:[[15,-2],[12,19.26]]};
const memoire=()=>{const m=new Map();return()=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}})};
function depart(pts,o={},stockage=memoire()){
 const p=P.creer({stockage}),b=p.bats()[0];Object.assign(b,{pts:copie(pts),n:3,toit:'plat',nom:'Bâtiment A',...o});p.etat.S.objs=p.etat.S.objs.filter(x=>x.kind!=='bat'||x===b);p.etat.sel=b.id;p.valider();return{p,b,stockage};
}
/* Des fenêtres, un escalier et un logement à chaque niveau. */
function dessiner(p,o,murs=true,s='x'){
 p.plans.brancher();const q=p.plans.active.plans.get(o.id);
 q.niv.forEach((n,j)=>{const f=PC.facades(q.contours[j]);n.ouvertures.push({id:s+'o'+j,type:'fenetre',mur:f[0].id,d:3,l:1.2,cote:1,charn:0},{id:s+'v'+j,type:'fenetre',mur:f[1].id,d:2,l:1.2,cote:1,charn:0});n.logements.push({id:s+'l'+j,nom:'A'+j+'01'});n.pieces.push({id:s+'p'+j,p:[3,3],nom:'Séjour',log:s+'l'+j});n.meubles.push({id:s+'m'+j,type:'escalier',p:[6,6],rot:0});if(murs)n.murs.push({id:s+'w'+j,type:'cloison',a:[4.5,.15],b:[4.5,3]})});
 p.plans.enregistrer();return q;
}
const chiffres=p=>{const b=p.bilan();return[b.plancher,b.habitable,b.emprise,b.places].map(x=>+x.toFixed(6))};
const sansCoupes=p=>JSON.stringify({...p.etat.S,coupes:undefined}),plan=(p,v=p.plans.active)=>{const o=p.bats()[0],q=p.plans.vue(v,o).p;return copie([q.niv,q.contours,q.ss||null])};
const defaire=(p,o=p.choisi())=>{const r=p.reinitialiser(o);assert.equal(r.refus,undefined,r.refus);return r};

test('Juste après la coupe : bâtiment, plans et surfaces reviennent à l’identique, dans toutes les variantes',()=>{
 for(const [k,pts] of Object.entries(FORMES))for(const o of [{},{toit:'attique',hauts:2,ret:1.5},{toit:'pente',pente:45},{sous:1,style:{id:'contemporain'}},{ratio:.8,h1:3.4}]){
  const {p,b}=depart(pts,o);dessiner(p,b);p.plans.creerVariante(true);p.plans.active.plans.get(b.id).niv[1].logements[0].nom='Autre';p.plans.enregistrer();
  const S=sansCoupes(p),q=p.plans.variantes.map(v=>plan(p,v)),c=chiffres(p),n=p.etat.hist.length,r=p.separer(b,...COUPES[k]);assert.ok(r.ids,k);assert.equal(p.bats().length,2);
  const x=defaire(p);assert.equal(x.meme,true);assert.equal(sansCoupes(p),S,k);assert.equal(p.etat.S.coupes,undefined);assert.deepEqual(p.plans.variantes.map(v=>plan(p,v)),q);assert.deepEqual(chiffres(p),c);
  assert.equal(p.etat.hist.length,n+2,'une action pour couper, une pour réunir');p.annuler();assert.equal(p.bats().length,2);assert.ok(p.derniereCoupe(p.bats()[0]));p.retablir();assert.equal(sansCoupes(p),S);assert.deepEqual(p.plans.variantes.map(v=>plan(p,v)),q);
 }
});
test('Avec « Le même bâtiment », puis après avoir fermé et rouvert la maquette',()=>{
 for(const [meme,murs] of [[true,true],[false,true],[false,false]]){
  const {p,b,stockage}=depart(FORMES.L,{toit:'attique'});dessiner(p,b,murs);const S=sansCoupes(p),q=plan(p),c=chiffres(p),{ids}=p.separer(b,...COUPES.L);if(meme)p.memeBatiment(p.obj(ids[0]),p.obj(ids[1]),true);
  p.etat.S.objs.find(o=>o.kind==='arbre').h=9;p.valider();
  const r=P.creer({stockage});assert.ok(r.reprendre(p.etat.fiche.id));assert.equal(r.bats().length,2);const x=defaire(r,r.obj(ids[1]));assert.equal(x.meme,true,'rien n’avait changé');
  assert.equal(r.etat.S.objs.find(o=>o.kind==='arbre').h,9,'ce qui a été fait ailleurs reste');assert.equal(sansCoupes(r).replace('"h":9','"h":'+JSON.parse(S).objs.find(o=>o.kind==='arbre').h),S);assert.deepEqual(chiffres(r),c);
  const t=plan(r);t[0].forEach((n,i)=>{for(const k of ['logements','pieces','meubles','ouvertures','murs'])assert.equal(n[k].length,q[0][i][k].length,k);n.ouvertures.forEach((e,j)=>assert.ok(Math.abs(e.d-q[0][i].ouvertures[j].d)<.001))});
 }
});
test('Des parties modifiées : contour réuni, niveaux de celle qui porte le nom d’origine, et ce qui change est dit',()=>{
 const {p,b}=depart(FORMES.barre);dessiner(p,b);const {ids}=p.separer(b,...COUPES.barre),[g,q]=ids.map(p.obj);assert.equal(g.nom,'Bâtiment A');
 g.n=5;q.n=7;p.valider();assert.equal(p.etirer(p.obj(ids[0]),G.pousser(p.obj(ids[0]).pts,p.obj(ids[0]).pts.findIndex((a,i,l)=>a[1]===12&&l[(i+1)%4][1]===12))(2)),true);p.valider();
 const total=p.bats().reduce((s,o)=>s+aire(o.pts),0),r=defaire(p,p.obj(ids[1])),x=p.bats()[0];
 assert.equal(r.meme,false);assert.equal(r.niveaux,5);assert.equal(r.de,'Bâtiment A');assert.deepEqual(r.sans,['les 2 derniers niveaux de Bâtiment B']);assert.equal(x.n,5);assert.equal(x.nom,'Bâtiment A');assert.ok(Math.abs(aire(x.pts)-total)<.01);
 for(const k of ['souche','branche','corps','vp','coupe','enPlus','moule'])assert.equal(x[k],undefined,k);
 const n=p.plans.vue(p.plans.active,x).p.niv[0];assert.equal(n.meubles.filter(m=>m.type==='escalier').length,1);assert.ok(n.logements.length);
 p.annuler();assert.equal(p.bats().length,2);assert.equal(p.obj(ids[1]).n,7);
});
test('Un plan modifié depuis la coupe est gardé, et le plan d’avant attend « Annuler »',()=>{
 const {p,b}=depart(FORMES.barre);dessiner(p,b);const avant=plan(p),{ids}=p.separer(b,...COUPES.barre),q=p.plans.active.plans.get(ids[1]);
 q.niv[0].pieces.push({id:'neuve',p:[5,2],nom:'Bureau',log:null});p.plans.enregistrer();defaire(p);
 const noms=()=>p.plans.vue(p.plans.active,p.bats()[0]).p.niv[0].pieces.map(e=>e.nom);assert.ok(noms().includes('Bureau'));assert.ok(noms().includes('Séjour'));
 p.annuler();p.annuler();assert.equal(p.bats().length,1);assert.deepEqual(plan(p),avant);p.retablir();p.retablir();assert.ok(noms().includes('Bureau'));
});
test('Deux coupes : la dernière se défait d’abord, puis la précédente',()=>{
 const {p,b}=depart(FORMES.barre);dessiner(p,b);const S=sansCoupes(p),q=plan(p),un=p.separer(b,[25,0],[25,12]),milieu=sansCoupes(p),g=p.obj(un.ids[0]),deux=p.separer(g,[12,0],[12,12]);assert.equal(p.bats().length,3);assert.equal(p.etat.S.coupes.length,2);
 defaire(p,p.obj(deux.ids[1]));assert.equal(p.bats().length,2);assert.equal(sansCoupes(p),milieu);defaire(p);assert.equal(sansCoupes(p),S);assert.deepEqual(plan(p),q);
 // Depuis l'autre côté, les deux coupes se défont ensemble.
 p.annuler();p.annuler();assert.equal(p.bats().length,3);defaire(p,p.obj(un.ids[1]));assert.equal(sansCoupes(p),S);assert.deepEqual(plan(p),q);
});
test('Des parties qui ne se touchent plus sont refusées, et rien ne change',()=>{
 const {p,b}=depart(FORMES.barre),{ids}=p.separer(b,...COUPES.barre);p.bouger(p.obj(ids[1]),a=>add(a,[6,0]),undefined,[]);p.valider();const S=JSON.stringify(p.etat.S);
 assert.equal(p.reinitialiser(p.obj(ids[0])).refus,'Ces deux parties ne se touchent plus. Les rapprocher pour les réunir.');assert.equal(JSON.stringify(p.etat.S),S);
 p.etat.sel=ids[1];p.supprimer();assert.equal(p.derniereCoupe(p.obj(ids[0])),null,'l’autre partie n’existe plus');assert.equal(p.etat.S.coupes,undefined);
});
test('Un étage qui avait son contour le garde après la réunion',()=>{
 const {p,b}=depart(FORMES.barre);assert.equal(p.tirerEtage(b,1,0,G.pousser(FORMES.barre,0)(1.5)),null);p.valider();const c=copie(p.contourNiveau(b,1)),{ids}=p.separer(b,...COUPES.barre);p.obj(ids[0]).h=3.1;p.valider();
 const r=defaire(p);assert.equal(r.meme,false);assert.ok(H.memes(p.contourNiveau(p.bats()[0],1),c));assert.ok(H.memes(p.contourNiveau(p.bats()[0],0),FORMES.barre));
});
test('Une séparation faite avant ce bouton se défait aussi',()=>{
 const {p,b}=depart(FORMES.L);dessiner(p,b);const q=plan(p);p.separer(b,...COUPES.L);delete p.etat.S.coupes;p.valider();const r=defaire(p),x=p.bats()[0];assert.equal(r.niveaux,3);assert.ok(H.memes(x.pts,FORMES.L));assert.equal(x.nom,'Bâtiment A');
 plan(p)[0].forEach((n,i)=>assert.deepEqual(n.logements.map(l=>l.nom),q[0][i].logements.map(l=>l.nom)));
});
test('Le fichier garde de quoi réinitialiser ; une trace abîmée est laissée de côté',()=>{
 const {p,b}=depart(FORMES.barre);dessiner(p,b);const S=sansCoupes(p),{ids}=p.separer(b,...COUPES.barre),f=JSON.parse(B.exporter([p.complete()])).maquettes[0],lu=B.controler(copie(f));
 assert.deepEqual(lu.S.coupes,p.etat.S.coupes);const stockage=memoire(),r=P.creer({stockage}),i=r.biblio.importer(B.exporter([f]));assert.equal(i.ajoutees.length,1);assert.ok(r.reprendre(i.ajoutees[0].id));assert.equal(defaire(r,r.obj(ids[0])).meme,true);assert.equal(r.bats()[0].id,b.id);assert.deepEqual(r.bats()[0].pts,JSON.parse(S).objs.find(o=>o.kind==='bat').pts);
 for(const c of [{...f.S.coupes[0],ids:[ids[0],9999]},{...f.S.coupes[0],apres:['<b>','x']},{...f.S.coupes[0],de:{...f.S.coupes[0].de,pts:'non'}},null,7]){const g=copie(f);g.S.coupes=[c];assert.equal(B.controler(g).S.coupes,undefined)}
 assert.equal(B.controler({...copie(f),S:{...copie(f.S),coupes:undefined}}).S.objs.length,f.S.objs.length);
});
test('Le bouton est à côté de « Quitter l’outil »',()=>{
 const page=fs.readFileSync('public/maquette-3d.html','utf8');assert.match(page,/<button id="stop" hidden>Quitter l'outil<\/button><button id="reinit" hidden[^>]*>Réinitialiser<\/button>/);
});
