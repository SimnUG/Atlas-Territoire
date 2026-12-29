'use strict';
/* Road book 7 : enregistrer, rouvrir, télécharger et recharger un projet avec parkings ; dimensions des places ; mêmes chiffres partout. */
const test=require('node:test');
const assert=require('node:assert/strict');
const B=require('../public/maquette-3d/bibliotheque'),P=require('../public/maquette-3d/projet');
const {K,C,S,lireExemple}=require('./exemples/parking-outils');
const memoire=()=>{const m=new Map();return{m,get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,removeItem:k=>{m.delete(k)},setItem:(k,v)=>{m.set(k,String(v))}}};
const id=l=>l.map((e,i)=>({...e,id:'e'+i}));
/* L'exemple ouvert comme un fichier chargé par Simon. */
function ouvrir(){
 const s=memoire(),e=lireExemple(),p=P.creer({stockage:()=>s}),r=p.biblio.importer(B.exporter([{id:'exemple0001',nom:'Exemple',nid:e.nid,S:e.S,plans:e.plans}]));assert.equal(r.ajoutees.length,1);assert.equal(p.reprendre(r.ajoutees[0].id),true);
 return{s,p,A:p.bats()[0]};
}
/* Un parking au rez-de-chaussée et deux sous-sols, remplis. */
function garnir(p,A){
 p.sousSols(A,1);p.sousSols(A,1);p.plans.brancher();const q=p.plans.active.plans.get(A.id);p.plans.rdcParking(q,true,p.acces(A));q.ss[1].rampes.push({id:'r',p:[28,9.5],rot:90,l:3.5,pente:15});
 for(const x of [q.niv[0],...q.ss]){const i=x===q.niv[0]?0:-1-q.ss.indexOf(x);x.places=id(S.remplir(x,q.contours[0],C.lire(x,q.contours[0]),p.plans.rampes(q,i,A),p.dimensions()))}
 q.niv[0].poteaux.push({id:'t',p:[20,2],rot:0,l:.3,L:.3});p.plans.enregistrer();p.valider();return q;
}
test('Enregistrer, rouvrir, télécharger et recharger : parkings, sous-sols et dimensions reviennent à l’identique',()=>{
 const {s,p,A}=ouvrir();assert.equal(p.reglerPlaces('large','2,50'),true);assert.equal(p.reglerPlaces('allee','5,5'),true);const q=garnir(p,A),t=p.bilan();assert.ok(t.rdc>0&&t.sousSol>20&&t.exterieures>0);assert.equal(t.places,t.exterieures+t.rdc+t.sousSol);
 p.regler('hs','3');const attendu=JSON.parse(JSON.stringify([p.plans.donnees(),p.etat.S]));
 const o=P.creer({stockage:()=>s});o.reprendre();assert.deepEqual([o.plans.donnees(),o.etat.S],attendu);assert.deepEqual(o.bilan(),p.bilan());
 const fichier=B.exporter([p.complete()]),s2=memoire(),r=P.creer({stockage:()=>s2}),lu=r.biblio.importer(fichier);assert.equal(lu.ajoutees.length,1);assert.equal(lu.abimees+lu.plans.length,0);r.reprendre(lu.ajoutees[0].id);
 assert.deepEqual([r.plans.donnees(),r.etat.S],attendu);assert.deepEqual(r.bilan(),p.bilan());
 assert.equal(q.ss.length,2);
});
test('Le même nombre de places dans le plan, la fiche, le bilan et « Mes maquettes »',()=>{
 const {p,A}=ouvrir(),q=garnir(p,A),plan=q.niv[0].places.length+q.ss[0].places.length+q.ss[1].places.length,info=p.info(A),t=p.bilan();
 assert.equal(info.rdc.places+info.ss.reduce((s,x)=>s+x.places,0),plan);assert.equal(t.rdc+t.sousSol,plan);const f=p.biblio.lire(p.etat.fiche.id);assert.deepEqual(p.biblio.bilan(f),t);
});
test('Dimensions des places : bornes, retour à la valeur de départ, Annuler, et parkings extérieurs recalculés',()=>{
 const {p}=ouvrir();assert.deepEqual(p.dimensions(),{large:2.75,long:5,allee:5});const avant=p.bilan().places,S0=JSON.stringify(p.etat.S);
 for(const [k,v] of [['large','2,1'],['large','4,1'],['long','4,4'],['long','6,1'],['allee','3,9'],['allee','8,1'],['large','abc']])assert.equal(p.reglerPlaces(k,v),false,k+' '+v);assert.equal(JSON.stringify(p.etat.S),S0);
 assert.equal(p.reglerPlaces('large','2.5'),true);assert.ok(p.bilan().places>avant);assert.equal(p.reglerPlaces('allee','6'),true);assert.deepEqual(p.dimensions(),{large:2.5,long:5,allee:6});
 p.annuler();p.annuler();assert.equal(JSON.stringify(p.etat.S),S0);p.reglerPlaces('large','2,5');p.reglerPlaces('large','2,75');assert.equal(JSON.stringify(p.etat.S),S0,'rien ne reste écrit à la valeur de départ');assert.equal(p.bilan().places,avant);
});
test('Une maquette d’avant s’ouvre avec 2,75 × 5 m et 5 m, ses chiffres et son dessin ne changent pas',()=>{
 const {p}=ouvrir(),e=lireExemple();assert.deepEqual(p.dimensions(),K.PLACE);assert.deepEqual(p.etat.S.objs,e.S.objs);const t=p.bilan(),v=K.totaux(e.S.objs,.93);for(const k in v)assert.equal(t[k],v[k],k);assert.equal(t.rdc+t.sousSol+t.couvert,0);assert.deepEqual(p.plans.donnees().variantes,e.plans.variantes);
});
test('Un parking abîmé est laissé de côté et signalé ; le reste de la maquette est gardé',()=>{
 const {p,A}=ouvrir();garnir(p,A);const f=p.complete(),casser=g=>{const d=JSON.parse(JSON.stringify(f));g(d.plans.variantes[0].plans.find(x=>x.bat===A.id));const s=memoire(),q=P.creer({stockage:()=>s}),r=q.biblio.importer(B.exporter([d]));assert.equal(r.ajoutees.length,1);assert.equal(r.plans.length,1,'c’est signalé');q.reprendre(r.ajoutees[0].id);return q.plans.active.plans.get(A.id)},bon=p.plans.active.plans.get(A.id);
 let q=casser(d=>{d.niv[0].places[0].l='x'});assert.equal(q.niv[0].usage,undefined);assert.equal(q.niv[0].logements.length,8,'les logements reviennent');assert.equal(q.ss[0].places.length,bon.ss[0].places.length);assert.equal(q.niv[1].logements.length,bon.niv[1].logements.length);
 q=casser(d=>{d.niv[0].autre.murs=3});assert.equal(q.niv[0].usage,'parking');assert.equal(q.niv[0].places.length,bon.niv[0].places.length);
 q=casser(d=>{d.ss[0].rampes=[{id:'z',p:[0],rot:0,l:3,pente:15}]});assert.equal(q.ss[0].places.length,0);assert.equal(q.ss[1].places.length,bon.ss[1].places.length);assert.equal(q.niv[0].usage,'parking');
 q=casser(d=>{d.ss[1].places[0].rot=1e9});assert.equal(q.ss[1].places.length,0);assert.equal(q.ss[0].places.length,bon.ss[0].places.length);
 // Des valeurs hors limites sur le bâtiment ou les dimensions reprennent celles de départ.
 const d=JSON.parse(JSON.stringify(f));d.S.places={large:99,long:'a',allee:6};d.S.objs.find(o=>o.id===A.id).sous=9;d.S.objs.find(o=>o.id===A.id).hs=40;const s=memoire(),z=P.creer({stockage:()=>s}),r=z.biblio.importer(B.exporter([d]));z.reprendre(r.ajoutees[0].id);assert.deepEqual(z.dimensions(),{large:2.75,long:5,allee:6});assert.equal(z.bats()[0].sous,undefined);assert.equal(z.bats()[0].hs,undefined);
});
test('Sous-sols en 3D : de 0 à 3, hauteur de 2,20 à 5 m, Annuler et Rétablir',()=>{
 const {p}=ouvrir(),A=()=>p.bats()[0];p.etat.sel=A().id;for(let i=0;i<5;i++)p.sousSols(A(),1);assert.equal(A().sous,3);assert.equal(K.hautSous(A()),2.8);
 p.regler('hs','2,1');assert.equal(K.hautSous(A()),2.8);p.regler('hs','5,1');assert.equal(K.hautSous(A()),2.8);p.regler('hs','2,6');assert.equal(K.hautSous(A()),2.6);
 for(let i=0;i<5;i++)p.sousSols(A(),-1);assert.equal(A().sous,undefined);for(let i=0;i<3;i++)p.annuler();assert.equal(A().sous,3);p.retablir();assert.equal(A().sous,2);
});
