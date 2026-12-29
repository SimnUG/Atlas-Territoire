'use strict';
/* La voirie en bande (road book 11, étape 15) : contour, virages, largeur, enregistrement et pente le long de la voie. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const D='../public/maquette-3d/',G=require(D+'geometrie'),VO=require(D+'voies'),P=require(D+'projet'),B=require(D+'bibliotheque'),V=require(D+'separer');
const {aire,valide,add,sub,lg,dans,pied}=G,copie=x=>JSON.parse(JSON.stringify(x));
const memoire=()=>{const m=new Map();return()=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size}})};
const voies=p=>p.etat.S.objs.filter(o=>o.kind==='voirie');
function depart(stockage=memoire()){const p=P.creer({stockage});p.etat.S.objs=p.etat.S.objs.filter(o=>o.kind==='terrain');p.etat.sel=null;p.etat.S.horsTerrain=true;p.valider();return{p,stockage}}
function tracer(p,l){p.prendre('tracer','voirie');for(const a of l){const r=p.cliquerVoie(a);if(r)return r}assert.equal(p.finirTrace(),true);return voies(p).at(-1)}
const virage=(w,L=25,l=25)=>{const r=w*Math.PI/180;return[[0,0],[L,0],[L+l*Math.cos(r),l*Math.sin(r)]]};

test('Un tronçon de 20 m fait 100 m² ; deux de 20 et 10 m à angle droit font 150 m²',()=>{
 for(let w=0;w<360;w+=13){const t=a=>G.tour(a,w*Math.PI/180,[3,8]);assert.ok(Math.abs(aire(VO.voie([[0,0],[20,0]].map(t)).pts)-100)<1e-6);for(const y of [10,-10])assert.ok(Math.abs(aire(VO.voie([[0,0],[20,0],[20,y]].map(t)).pts)-150)<1e-6)}
});
test('Virages de 30°, 90° et 150°, à gauche et à droite : contour simple, sans trou, sans pointe ni recouvrement',()=>{
 for(const w of [30,60,90,120,150])for(const s of [1,-1])for(const larg of [3,5,8,12]){
  const m=virage(w*s,50,50),{pts}=VO.voie(m,larg);assert.ok(pts,w+'° '+larg);assert.ok(valide(pts));
  // Chaque tronçon est entier dans la voie, et rien ne dépasse du virage de plus que son coin.
  for(let i=0;i<2;i++){const seul=VO.voie([m[i],m[i+1]],larg).pts;assert.ok(aire(seul)-V.commun([seul],[pts],0).reduce((s,x)=>s+aire(x),0)<.01,'tronçon '+i+' à '+w)}
  for(const a of pts)assert.ok(Math.min(...[0,1].map(i=>{const f=pied(a,m[i],m[i+1]);return lg(sub(a,add(m[i],sub(m[i+1],m[i]),Math.max(0,Math.min(1,f.t)))))}))<=larg/2*1.6,'pointe à '+w+'°');
 }
 for(const s of [1,-1]){assert.equal(VO.voie(virage(150*s,6,6)).refus,'Ce virage est trop serré pour une voie de 5 m.');assert.equal(VO.voie(virage(90*s,20,2)).refus,'Ce virage est trop serré pour une voie de 5 m.')}
 assert.match(VO.voie([[0,0],[30,0],[30,30],[10,30],[10,-20]]).refus,/se recouvre/);
});
test('L’outil : un virage refusé n’est pas posé, Retour arrière enlève un point, un seul tronçon suffit',()=>{
 const {p}=depart();p.prendre('tracer','voirie');assert.equal(p.cliquerVoie([0,0]),null);assert.equal(p.finirTrace(),true);assert.equal(voies(p).length,0,'un point ne fait pas une voie');
 assert.equal(p.cliquerVoie([20,0]),null);assert.match(p.cliquerVoie([20,1.5]),/trop serré/);assert.equal(p.etat.trace.pts.length,2);assert.equal(p.cliquerVoie([20,10]),null);p.etat.trace.pts.pop();assert.equal(p.finirTrace(),true);
 const o=voies(p)[0];assert.equal(p.etat.outil,'choisir');assert.equal(p.choisi(),o);assert.deepEqual(o.milieu,[[0,0],[20,0]]);assert.equal(o.largeur,5);assert.ok(Math.abs(aire(o.pts)-100)<1e-9);p.annuler();assert.equal(voies(p).length,0);p.retablir();assert.equal(voies(p).length,1);
});
test('Changer la largeur garde le milieu ; hors limites ou virage trop serré, l’ancienne reste',()=>{
 const {p}=depart(),o=tracer(p,[[0,0],[20,0],[20,10]]),m=copie(o.milieu);
 for(const l of ['3','7,5','12']){assert.equal(p.regler('largeur',l),true);assert.deepEqual(copie(o.milieu),m);assert.ok(Math.abs(aire(o.pts)-30*parseFloat(l.replace(',','.')))<1e-6)}
 for(const l of ['2,9','12,1','x'])assert.equal(p.regler('largeur',l),false);assert.equal(o.largeur,12);
 const s=tracer(p,virage(150,11,11)),pts=copie(s.pts);assert.match(p.regler('largeur','8'),/^Ce virage est trop serré pour une voie de 8 m\. L’ancienne largeur est conservée\./);assert.deepEqual(copie(s.pts),pts);assert.equal(s.largeur,5);
});
test('Déplacer, tourner et dupliquer gardent le milieu ; modifier un coin garde la forme et retire la largeur',()=>{
 const {p}=depart(),o=tracer(p,[[0,0],[20,0],[20,10]]),bon=o=>{const v=VO.voie(o.milieu,o.largeur).pts;assert.equal(v.length,o.pts.length);v.forEach((a,i)=>assert.ok(lg(sub(a,o.pts[i]))<1e-6))};
 const g=o.pts.map(a=>a.slice());for(const x of [1,2,3])p.bouger(o,a=>add(a,[x,x/2]),g);bon(o);assert.ok(lg(sub(o.milieu[0],[3,1.5]))<1e-9,'pas de cumul pendant le geste');p.regler('ang','30');bon(o);p.dupliquer();bon(p.choisi());assert.notDeepEqual(p.choisi().milieu,o.milieu);
 p.etat.sel=o.id;const pts=G.pousser(o.pts,0)(1);assert.ok(p.etirer(o,pts));assert.equal(o.milieu,undefined);assert.equal(o.largeur,undefined);assert.equal(o.pts,pts);assert.equal(p.regler('largeur','6'),false);
});
test('Enregistrer, télécharger, recharger ; un milieu abîmé est retiré et le contour reste',()=>{
 const {p,stockage}=depart(),o=copie(tracer(p,[[0,0],[20,0],[20,10]])),r=P.creer({stockage});assert.ok(r.reprendre(p.etat.fiche.id));assert.deepEqual(copie(voies(r)[0]),o);
 const f=JSON.parse(B.exporter([p.complete()])).maquettes[0];for(const x of [{largeur:2},{largeur:13},{milieu:[[0,0]]},{milieu:'x'},{milieu:[[0,0],['a',1]]}]){const g=copie(f);Object.assign(g.S.objs.find(o=>o.kind==='voirie'),x);const v=B.controler(g).S.objs.find(o=>o.kind==='voirie');assert.equal(v.milieu,undefined);assert.equal(v.largeur,undefined);assert.deepEqual(v.pts,o.pts)}
});
test('La distance le long de la voie est continue d’un bord à l’autre des virages',()=>{
 for(const w of [40,-90,140]){const m=virage(w),{pts}=VO.voie(m),s=VO.reperer(m,5);assert.ok(Math.abs(VO.longueur(m)-50)<1e-9);let n=0;
  for(let x=-8;x<55;x+=.5)for(let y=-30;y<30;y+=.5){const a=[x,y],b=[x+.05,y+.05];if(!dans(a,pts)||!dans(b,pts))continue;n++;assert.ok(Math.abs(s(a).s-s(b).s)<.75,w+'° en '+a+' : '+s(a).s+' '+s(b).s)}assert.ok(n>200);
  assert.ok(Math.abs(s(VO.au(m,40)).s-40)<1e-6)}
});
test('En pente, la voie qui touche un parking est à son niveau, puis descend le long de ses virages jusqu’au sol',()=>{
 const X=require('./exemples/relief-exemple'),p=P.creer({stockage:()=>null});p.ouvrirTerrain(structuredClone(X.terrain));p.etat.S.objs.push(...X.projet());p.etat.nid=200;p.etat.S.horsTerrain=true;p.poserRelief(p.etat.S.site,X.relief);p.montrerRelief(true);
 const r=p.relief,park=p.etat.S.objs.find(o=>o.kind==='parking'),droite=voies(p)[0],av=r.raccord(droite),c=G.centre(droite.pts),w=G.angle(droite.pts),u=[Math.cos(w),Math.sin(w)],L=Math.max(...droite.pts.map(a=>G.dot(sub(a,c),u))),l=2*Math.max(...droite.pts.map(a=>Math.abs(G.dot(sub(a,c),[-u[1],u[0]]))));
 // La même voie droite, tracée par son milieu, a la même rampe.
 p.etat.S.objs=p.etat.S.objs.filter(o=>o!==droite);const m=[add(c,u,-L),add(c,u,L)],o=tracer(p,m);if(l>=3)p.regler('largeur',String(l));const ap=r.raccord(o);assert.ok(Math.abs(ap.L-av.L)<.3,ap.L+' '+av.L);assert.ok(Math.abs(ap.pente-av.pente)<.6,ap.pente+' '+av.pente);
 // Avec un virage au bout : plus longue, et sans marche d'un bord à l'autre.
 const loin=lg(sub(m[0],G.centre(park.pts)))>lg(sub(m[1],G.centre(park.pts)))?[m[1],m[0]]:m,d=G.uni(sub(loin[1],loin[0])),bout=add(loin[1],[-d[1],d[0]],15);p.etat.S.objs=p.etat.S.objs.filter(x=>x!==o);const v=tracer(p,[...loin,bout]),k=r.raccord(v);
 assert.ok(k.L>ap.L+14.5,k.L+' '+ap.L);assert.ok(Math.abs(k.z(bout)-r.alt(bout))<.02,'le bout rejoint le vrai sol');assert.ok(Math.max(...v.pts.map(k.z))-r.altParking(park)<.001||r.alt(bout)>r.altParking(park));
 const [x0,y0,x1,y1]=[0,1].flatMap(i=>[Math.min,Math.max].map(f=>f(...v.pts.map(a=>a[i])))).map((_,i,l)=>l[[0,2,1,3][i]]),max=k.pente/100*2.2*.36+.02;let n=0;
 for(let x=x0;x<x1;x+=.4)for(let y=y0;y<y1;y+=.4){const a=[x,y],b=[x+.2,y+.2];if(dans(a,v.pts)&&dans(b,v.pts)){n++;assert.ok(Math.abs(k.z(a)-k.z(b))<max*2.5,k.z(a)+' '+k.z(b))}}assert.ok(n>100);
 const g=r.ouvrage(v);assert.ok(g&&Number.isFinite(g.remblai+g.deblai));
});
test('La page charge les voies avant le relief, et l’outil avant les gestes',()=>{
 const page=fs.readFileSync('public/maquette-3d.html','utf8'),t=fs.readFileSync('public/maquette-3d/terrain.html','utf8'),i=f=>page.indexOf('/maquette-3d/'+f+'"');assert.ok(i('voies.js')>0&&i('voies.js')<i('relief.js')&&i('voies.js')<i('projet.js')&&i('voie-outil.js')<i('gestes.js'));assert.ok(t.indexOf('/maquette-3d/voies.js')<t.indexOf('/maquette-3d/relief.js'));
});
