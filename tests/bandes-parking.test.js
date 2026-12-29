'use strict';
/* Les bandes de parking (road book 11, étape 14) : nombre exact, côté, orientation, enregistrement et outil. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const D='../public/maquette-3d/',G=require(D+'geometrie'),C=require(D+'calculs'),P=require(D+'projet'),B=require(D+'bibliotheque'),BA=require(D+'bandes');
const {add,sub,lg,aire,valide,centre,pied,dans}=G,copie=x=>JSON.parse(JSON.stringify(x));
const memoire=()=>{const m=new Map();return()=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}})};
const DIMS=[C.PLACE,{...C.PLACE,large:2.5}],parkings=p=>p.etat.S.objs.filter(o=>o.kind==='parking');
function depart(terrain=[[0,0],[60,0],[60,40],[0,40]],stockage=memoire()){const p=P.creer({stockage});p.etat.S.parc=[];p.etat.S.objs=[{...copie(p.terrains()[0]),pts:terrain,src:'libre'}];delete p.etat.S.objs[0].de;p.etat.sel=null;p.valider();return{p,stockage}}
/* Tirer une bande, comme l'outil. */
function tirer(p,a,b){p.prendre('tracer','parking');assert.equal(p.cliquerBande(a),null);p.etat.trace.cur=b;return p.cliquerBande(b)}

test('1, 2, 3, 5, 10, 25 et 50 places demandées donnent ce nombre exact, dans toutes les directions',()=>{
 for(const dim of DIMS)for(const n of [1,2,3,5,10,25,50])for(let w=0;w<360;w+=7){
  const u=[Math.cos(w*Math.PI/180),Math.sin(w*Math.PI/180)],c=[3.3,-7.1];
  for(const retour of [false,true]){const o={kind:'parking',...BA.attachee(c,n,dim,[],w*Math.PI/180,retour)};assert.ok(aire(o.pts)>0);assert.equal(C.places(o,dim).n,n,n+' à '+w+'°')}
  for(const sens of [1,-1]){const o={kind:'parking',...BA.bande(c,add(c,u,n*dim.large),dim.long,sens)};assert.ok(valide(o.pts));assert.equal(C.places(o,dim).n,n,n+' tirées à '+w+'°')}
 }
});
test('Longueurs de 2,75, 4,90, 5,50 et 22,60 m : 1, 1, 2 et 8 places, serrées contre le départ',()=>{
 for(const [L,n] of [[2.75,1],[4.9,1],[5.5,2],[22.6,8]])for(const sens of [1,-1]){
  const o={kind:'parking',...BA.bande([0,0],[L,0],5,sens)},r=C.places(o);assert.equal(r.n,n,L+' m');
  assert.ok(Math.abs(Math.min(...r.cases.flat().map(a=>a[0])))<1e-9,'le départ est au bord');for(const [f] of r.cases)assert.ok(Math.abs(f[1])<1e-9,'le fond de la place est contre le trait');
 }
});
test('Un parking déjà enregistré garde son calcul et son nombre de places',()=>{
 const S=P.creer().etat.S,avant=S.objs.filter(o=>o.kind==='parking');for(const o of avant){assert.equal(o.range,undefined);assert.equal(B.objet(o).range,undefined)}
 for(const [pts,n] of [[[[0,0],[2.75,0],[2.75,5],[0,5]],0],[[[0,0],[4.9,0],[4.9,5],[0,5]],0],[[[0,0],[5.5,0],[5.5,5],[0,5]],2],[[[0,0],[22.6,0],[22.6,5],[0,5]],8],[[[0,0],[22,0],[22,15],[0,15]],16]])assert.equal(C.places({kind:'parking',pts}).n,n);
});
test('La bande se met du côté du terrain, et « Changer de côté » la retourne pendant le tracé',()=>{
 const {p}=depart();
 for(const [a,b,dedans] of [[[10,0],[32,0],[20,2.5]],[[32,0],[10,0],[20,2.5]],[[10,40],[32,40],[20,37.5]],[[0,10],[0,32],[2.5,20]],[[60,30],[60,8],[57.5,20]]]){assert.equal(tirer(p,a,b),null);const o=parkings(p).at(-1);assert.ok(dans(dedans,o.pts),a+' '+b);assert.equal(p.places(o).n,8)}
 p.prendre('tracer','parking');p.cliquerBande([10,20]);p.etat.trace.cur=[32,20];const g=dans([20,22],p.bande().pts);p.retournerBande();assert.equal(dans([20,22],p.bande().pts),!g);p.etat.trace.cur=[30,21];assert.equal(dans([20,22.8],p.bande().pts),!g,'le choix tient quand la souris bouge');
 p.retournerBande();assert.equal(dans([20,22.8],p.bande().pts),g);
});
test('Le long d’une façade, la bande se pose dehors',()=>{
 const {p}=depart();p.poser('barre');const b=p.bats()[0];b.pts=[[20,15],[45,15],[45,27],[20,27]];p.valider();
 for(const [x,y,ou] of [[[20,15],[45,15],[30,12]],[[45,27],[20,27],[30,30]]]){assert.equal(tirer(p,x,y),null);assert.ok(dans(ou,parkings(p).at(-1).pts))}
});
test('L’outil reste actif après une bande ; annuler la retire en une fois',()=>{
 const {p}=depart(),n=p.etat.hist.length;assert.equal(tirer(p,[10,0],[32,0]),null);assert.equal(p.etat.outil,'tracer');assert.deepEqual(p.etat.trace,{kind:'parking',pts:[],cur:null});assert.equal(p.choisi(),parkings(p)[0]);assert.equal(p.bilan().places,8);assert.equal(p.etat.hist.length,n+1);
 const pts=copie(p.choisi().pts);assert.ok(Math.abs(aire(pts)-110)<1e-9);p.annuler();assert.equal(parkings(p).length,0);p.retablir();assert.deepEqual(parkings(p)[0].pts,pts);
 assert.match(tirer(p,[10,20],[11,20]),/au moins une place/);assert.equal(parkings(p).length,1);
});
test('La largeur suit la « Longueur d’une place » pour les nouvelles bandes seulement',()=>{
 const {p}=depart();tirer(p,[10,0],[32,0]);assert.equal(p.reglerPlaces('long','4,8'),true);tirer(p,[10,40],[32,40]);const [a,b]=parkings(p);assert.ok(Math.abs(aire(a.pts)-110)<1e-6);assert.ok(Math.abs(aire(b.pts)-105.6)<1e-6);assert.equal(p.places(b).n,8);
});
test('« Ajouter la bande » : parallèle à la limite, à la voie ou à la bande la plus proche, sans s’y coller',()=>{
 const {p}=depart([[0,0],[60,10],[55,45],[-5,38]]);const pose=(c,n)=>{p.prendre('tracer','parking');p.attacherBande(n);p.etat.trace.cur=c;assert.equal(p.cliquerBande(c),null);return parkings(p).at(-1)};
 const dir=o=>G.uni(sub(o.pts[1],o.pts[0])),parallele=(u,v)=>assert.ok(Math.abs(G.cro(u,v))<1e-6,u+' '+v);
 let o=pose([30,9],2);parallele(dir(o),G.uni([60,10]));assert.equal(p.places(o).n,2);assert.ok(lg(sub(centre(o.pts),[30,9]))<1e-9,'là où est la souris');const l=o.pts.map(a=>lg(sub(pied(a,[0,0],[60,10]).p,a)));assert.ok(Math.min(...l)>.5,'pas collée');assert.ok(l[0]<l[2],'le fond de la place vers la limite');
 const v={...copie(o),id:p.etat.nid++,kind:'voirie',nom:'Voirie',pts:[[20,18],[40,24],[39,27],[19,21]]};delete v.range;p.etat.S.objs.push(v);p.valider();o=pose([26,26],12);parallele(dir(o),G.uni([20,6]));assert.equal(p.places(o).n,12);assert.ok(lg(sub(pied(centre([o.pts[2],o.pts[3],o.pts[2]]),[19,21],[39,27]).p,centre([o.pts[2],o.pts[3],o.pts[2]])))<lg(sub(pied(o.pts[0],[19,21],[39,27]).p,o.pts[0])),'l’entrée vers la voie');
 const suite=pose(add(centre(o.pts),dir(o),19),1);parallele(dir(suite),dir(o));assert.equal(p.places(suite).n,1);
});
test('Tirer le bout, créer un angle, supprimer un coin, couper : les places restent le long du même côté',()=>{
 const {p}=depart();tirer(p,[10,0],[14.9,0]);const o=parkings(p)[0];assert.equal(p.places(o).n,1);
 const long=x=>p.etirer(o,G.pousser(o.pts,o.pts.findIndex((a,i,l)=>a[0]>14&&l[(i+1)%4][0]>14))(x));assert.ok(long(17.1));assert.equal(p.places(o).n,8);assert.ok(long(-5.5));assert.equal(p.places(o).n,6);
 // Un geste qui ajoute un coin rappelle le même contour de départ à chaque image.
 const g=o.pts,cote=(o,q)=>{const a=o.pts[o.range],b=o.pts[(o.range+1)%o.pts.length];return lg(sub(pied(q,a,b).p,q))};for(const y of [6,7,8])p.etirer(o,G.creerAngle(g,2,[18,y]),g);assert.equal(o.pts.length,5);assert.ok(cote(o,[11,0])<1e-9);assert.equal(p.places(o).n,6);p.valider();
 for(let i=0;i<o.pts.length;i++)if(o.pts[i][1]>5.5){p.supprimerCoin(o,i);break}assert.equal(o.pts.length,4);assert.ok(cote(o,[11,0])<1e-9);
 p.couper(o,o.range,5);assert.ok(cote(o,[11,0])<1e-9);assert.equal(p.places(o).n,6);p.couperAuMilieu(o,(o.range+2)%o.pts.length);assert.ok(cote(o,[11,0])<1e-9);
 p.bouger(o,a=>G.tour(a,1.1,[5,5]));assert.equal(p.places(o).n,6);p.dupliquer();assert.equal(p.choisi().range,o.range);assert.equal(p.places(p.choisi()).n,6);
});
test('Enregistrer, rouvrir, télécharger et recharger garde le côté ; un numéro faux est retiré',()=>{
 const {p,stockage}=depart();tirer(p,[60,30],[60,26]);const o=copie(parkings(p)[0]);assert.equal(p.places(o).n,1);const r=P.creer({stockage});assert.ok(r.reprendre(p.etat.fiche.id));assert.deepEqual(copie(parkings(r)[0]),o);
 const f=JSON.parse(B.exporter([p.complete()])).maquettes[0];assert.equal(B.controler(copie(f)).S.objs.find(o=>o.kind==='parking').range,o.range);
 for(const x of [4,-1,1.5,'0',null]){const g=copie(f);g.S.objs.find(o=>o.kind==='parking').range=x;const l=B.controler(g).S.objs.find(o=>o.kind==='parking');assert.equal(l.range,undefined);assert.equal(l.envers,undefined)}
 const g=copie(f);g.S.objs.find(o=>o.kind==='terrain').range=0;assert.equal(B.controler(g).S.objs.find(o=>o.kind==='terrain').range,undefined);
});
test('La page charge l’outil et montre ses boutons à côté de « Quitter l’outil »',()=>{
 const page=fs.readFileSync('public/maquette-3d.html','utf8'),terrain=fs.readFileSync('public/maquette-3d/terrain.html','utf8');
 for(const h of [page,terrain])assert.ok(h.indexOf('/maquette-3d/bandes.js')>h.indexOf('/maquette-3d/separer.js')&&h.indexOf('/maquette-3d/bandes.js')<h.indexOf('/maquette-3d/projet.js'));
 const aide=page.slice(page.indexOf('<div class="aide">'),page.indexOf('</div>',page.indexOf('<div class="aide">')));for(const t of ['Quitter l\'outil','places','Ajouter la bande','Changer de côté'])assert.ok(aide.includes(t),t);
});
