'use strict';
/* Road book 8, étape 5 : parkings plats dans la pente, bord du remblai et voies d'accès, réglés depuis la fiche. */
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../public/maquette-3d/projet'),R=require('../public/maquette-3d/relief'),{centre,dans}=require('../public/maquette-3d/geometrie'),X=require('./exemples/relief-exemple');
const ouvrir=()=>{const p=P.creer({stockage:()=>null});p.ouvrirTerrain(structuredClone(X.terrain));p.etat.S.objs.push(...X.projet());p.etat.nid=200;p.poserRelief(p.etat.S.site,X.relief);p.montrerRelief(true);const de=k=>p.etat.S.objs.find(o=>o.kind===k);p.etat.sel=de('parking').id;p.valider();return{p,de,r:p.relief}};
const pres=(a,b,e)=>assert.ok(Math.abs(a-b)<=e,a+' au lieu de '+b);

test('Raccourcis, − et + 10 cm : l’altitude du parking, avec « Annuler » et « Rétablir »',()=>{
 const {p,de,r}=ouvrir(),k=()=>de('parking'),n=r.niveau(k());pres(r.altParking(k()),19.5,.001);assert.equal(k().alt,undefined);
 assert.equal(p.reglerPente('haut'),true);pres(r.altParking(k()),20.45,.01);let g=r.ouvrage(k());pres(g.remblai,286,2.9);pres(g.talus,51.53,.52);assert.equal(Math.round(g.deblai),0);pres(r.raccord(de('voirie')).pente,22.3,.1);assert.ok(r.raccord(de('voirie')).pente>R.RAIDE);
 assert.equal(p.reglerPente('monter',-.1),true);pres(k().alt,20.35,.001);assert.equal(p.reglerPente('bas'),true);pres(k().alt,n.bas,.001);assert.equal(r.ouvrage(k()).remblai<1,true);
 assert.equal(p.reglerPente('milieu'),true);assert.equal(k().alt,undefined,'il suit de nouveau le terrain');
 p.annuler();pres(k().alt,n.bas,.001);p.annuler();pres(k().alt,20.35,.001);p.retablir();pres(k().alt,n.bas,.001);
 assert.equal(p.reglerPente('alt',19.8),true);assert.equal(k().alt,19.8);assert.equal(p.reglerPente('alt',60),false);assert.equal(p.reglerPente('alt',null),false);assert.equal(k().alt,19.8);
});
test('Le parking suit le terrain tant que Simon n’a pas choisi son altitude, puis il n’en bouge plus',()=>{
 const {p,de,r}=ouvrir(),k=de('parking'),[a,b]=[X.lieu([0,0]),X.lieu([0,3])],glisser=()=>{k.pts=k.pts.map(q=>[q[0]+b[0]-a[0],q[1]+b[1]-a[1]]);p.valider()},z=r.altParking(k);
 glisser();const plus=r.altParking(k);assert.ok(plus<z-.15,'plus bas dans la pente');const c=centre(k.pts);for(const q of [c,...k.pts.map(a=>[a[0]+(c[0]-a[0])*.01,a[1]+(c[1]-a[1])*.01])])assert.equal(r.surface(q),plus-r.REF());
 p.reglerPente('alt',19.4);glisser();assert.equal(r.altParking(k),19.4);
});
test('« Bord du remblai » : un mur à la place du talus, sans autre terre qu’au-dessous du parking',()=>{
 const {p,de,r}=ouvrir(),k=()=>de('parking');p.reglerPente('haut');const talus=r.ouvrage(k());
 assert.equal(p.reglerPente('mur',true),true);assert.equal(k().mur,true);const g=r.ouvrage(k());assert.equal(g.talus,0);assert.equal(g.large,0);pres(g.remblai,talus.remblai-talus.talus,.01);assert.ok(g.murLong>talus.murLong+20);pres(g.murHaut,g.haut,.01);
 const dehors=g.rayons.filter(y=>!y.colle).map(y=>[y.a[0]+y.w[0]*.6,y.a[1]+y.w[1]*.6]).filter(q=>!p.etat.S.objs.some(o=>o.kind!=='terrain'&&o.kind!=='vert'&&dans(q,o.pts)));assert.ok(dehors.length>20);for(const q of dehors)if(r.fini(q)!==null)assert.ok(!r.ouvrage(de('voirie'))||r.ouvrage(de('voirie')).large>0,'seule la voie garde son talus');
 p.annuler();assert.equal(k().mur,undefined);p.retablir();assert.equal(k().mur,true);assert.equal(p.reglerPente('mur',false),true);assert.equal('mur' in k(),false);
 p.etat.sel=p.bats()[0].id;assert.equal(p.reglerPente('mur',true),false,'un bâtiment n’a pas de bord de remblai');assert.equal(p.bats()[0].mur,undefined);
});
test('Une voie sans parking suit le sol ; collée à un parking, elle part de son niveau et rejoint le vrai sol',()=>{
 const {p,de,r}=ouvrir(),v=de('voirie'),g=r.ouvrage(v),x=r.raccord(v),z=v.pts.map(q=>g.z(q));
 assert.equal(Math.max(...z),r.altParking(de('parking')));const bout=v.pts.filter((q,i)=>z[i]===Math.min(...z)).concat([]);assert.ok(bout.length);const m=v.pts.map((q,i)=>[z[i],r.alt(q)]).sort((a,b)=>a[0]-b[0]).slice(0,2);pres((m[0][0]+m[1][0])/2,(m[0][1]+m[1][1])/2,.1);assert.ok(x.L>8);
 p.etat.S.objs=p.etat.S.objs.filter(o=>o.kind!=='parking');p.valider();assert.equal(r.raccord(v),null);assert.equal(r.ouvrage(v),null);assert.equal(r.fini(centre(v.pts)),null);pres(r.auPied(v,v.pts[0]),r.alt(v.pts[0])-r.REF(),1e-9);
});
test('Fiche, bilan et sol fini : un seul calcul, le même au milieu d’un geste',()=>{
 const {p,de,r}=ouvrir();p.reglerPente('haut');const libre=r.total(),fige=r.figer(()=>[r.total(),r.ouvrage(de('parking')).remblai,r.figer(()=>r.actif())]);assert.deepEqual(fige[0],libre);assert.equal(fige[2],true);
 const somme=[p.relief.batiment(p.bats()[0]),r.ouvrage(de('parking')),r.ouvrage(de('voirie'))].reduce((s,o)=>s+o.remblai,0);pres(libre.remblai,somme,1e-6);
 const k=de('parking'),z=r.altParking(k),q=centre(k.pts);assert.equal(r.fini(q),z);k.alt=z+1;assert.equal(r.figer(()=>r.fini(q)),z+1,'rien ne reste de l’image d’avant');
 assert.throws(()=>r.figer(()=>{throw new Error('panne')}));k.alt=z+2;assert.equal(r.fini(q),z+2);
});
test('Un arbre posé sur un talus ou sur un parking est porté par lui',()=>{
 const {p,de,r}=ouvrir();p.reglerPente('haut');const g=r.ouvrage(de('parking')),y=g.rayons.filter(y=>y.d>2).at(0),q=[y.a[0]+y.w[0]*y.d/2,y.a[1]+y.w[1]*y.d/2],arbre=pts=>({id:300,kind:'arbre',pts:[pts],h:7});
 assert.ok(r.pied(arbre(q))>r.alt(q)-r.REF()+.2);pres(r.pied(arbre(q)),y.h-y.d/2/1.5-r.REF(),.05);pres(r.pied(arbre(centre(g.p))),r.altParking(de('parking'))-r.REF(),1e-9);
});
test('« Terrain plat » : altitude et bord sont mis de côté, puis retrouvés',()=>{
 const {p,de,r}=ouvrir();p.reglerPente('alt',20.1);p.reglerPente('mur',true);const s=JSON.stringify(p.etat.S.objs);p.montrerRelief(false);
 assert.equal(r.surface(centre(de('parking').pts)),0);assert.equal(p.reglerPente('haut'),false);assert.equal(JSON.stringify(p.etat.S.objs),s);p.montrerRelief(true);pres(r.altParking(de('parking')),20.1,1e-9);assert.equal(r.ouvrage(de('parking')).talus,0);
});
test('Sans altitudes, ou en « Terrain plat », un parking et une voie se choisissent et se déplacent comme avant',()=>{
 const {p,de,r}=ouvrir();p.montrerRelief(false);for(const k of ['parking','voirie'])assert.equal(r.ouvrage(de(k)),null);
 // Un terrain dont les altitudes ne sont jamais arrivées, comme l'exemple fictif.
 const s=P.creer({stockage:()=>null});s.ouvrirTerrain(structuredClone(X.terrain));s.etat.S.objs.push(...X.projet());s.valider();
 assert.equal(s.relief.sol()??null,null);for(const o of s.etat.S.objs){assert.equal(s.relief.ouvrage(o),null,o.kind);assert.equal(s.relief.pied(o),o.z0||0);assert.equal(s.relief.surface(o.pts[0]),0);assert.equal(s.relief.auPied(o,o.pts[0]),0)}
 assert.equal(s.reglerPente('haut'),false);
});
