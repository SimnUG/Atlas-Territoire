'use strict';
/* Road book 8, partie 8 : ce que la maquette garde du relief. */
const test=require('node:test');
const assert=require('node:assert/strict');
const B=require('../public/maquette-3d/bibliotheque'),P=require('../public/maquette-3d/projet'),X=require('./exemples/relief-exemple');
const memoire=()=>{const m=new Map();return{m,get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,removeItem:k=>{m.delete(k)},setItem:(k,v)=>{m.set(k,String(v))}}};
const serre=()=>{const R=require('../public/maquette-3d/relief'),{z,...g}=X.relief.grilles[0];return{...X.relief,grilles:[{...g,...R.serrer(z)}]}};
function garni(s=memoire()){
 const p=P.creer({stockage:()=>s});p.ouvrirTerrain(structuredClone(X.terrain));p.etat.S.objs.push(...X.projet());p.etat.nid=200;p.poserRelief(p.etat.S.site,serre());p.montrerRelief(true);
 const par=k=>p.etat.S.objs.find(o=>o.kind===k);Object.assign(par('bat'),{alt:21.3,hj:2.6,rdjCompte:true,sansRdj:true});Object.assign(par('parking'),{alt:19.75,mur:true});par('voirie').mur=true;p.etat.S.rdj={h:2.2,long:12};p.valider();return{s,p,par};
}
test('Rouvrir, copier, dupliquer, télécharger et recharger : aucun champ du relief ne se perd',()=>{
 const {s,p,par}=garni(),attendu=JSON.parse(JSON.stringify(p.etat.S));
 const q=P.creer({stockage:()=>s});q.reprendre();assert.deepEqual(q.etat.S,attendu);assert.equal(q.relief.actif(),true);assert.deepEqual(q.relief.total(),p.relief.total());
 p.etat.sel=par('bat').id;p.dupliquer();const c=p.choisi();assert.deepEqual([c.alt,c.hj,c.rdjCompte,c.sansRdj],[21.3,2.6,true,true]);p.annuler();
 assert.equal(p.variante(),true);assert.deepEqual(JSON.parse(JSON.stringify(p.etat.S)),attendu);assert.equal(p.relief.actif(),true,'la copie garde ses altitudes');
 const f=P.creer({stockage:memoire}),lu=f.biblio.importer(B.exporter([p.complete()]));assert.equal(lu.ajoutees.length,1);assert.deepEqual(B.controler(p.complete()).S.rdj,{h:2.2,long:12});const objs=o=>JSON.parse(JSON.stringify(o)).filter(x=>x.kind!=='terrain').map(({id,...x})=>x);
 assert.deepEqual(objs(lu.ajoutees[0].S.objs),objs(attendu.objs));assert.equal(lu.ajoutees[0].S.relief,true);
});
test('Une valeur abîmée redevient celle de départ, le reste est gardé',()=>{
 const {p}=garni(),f=JSON.parse(JSON.stringify(p.complete()));const par=k=>f.S.objs.find(o=>o.kind===k);
 Object.assign(par('bat'),{alt:900,hj:12,rdjCompte:'oui',sansRdj:1,mur:true});Object.assign(par('parking'),{alt:'19',mur:0});f.S.relief='oui';f.S.rdj={h:9,long:12};
 const r=B.controler(f),b=r.S.objs.find(o=>o.kind==='bat'),k=r.S.objs.find(o=>o.kind==='parking');for(const c of ['alt','hj','rdjCompte','sansRdj','mur'])assert.ok(!(c in b)&&!(c in k),c);assert.ok(!('relief' in r.S));assert.deepEqual(r.S.rdj,{long:12});assert.equal(r.S.objs.length,f.S.objs.length);
});
test('Une ancienne maquette, avec ou sans sous-sol, reste identique après ouverture et enregistrement',()=>{
 for(const sous of [0,2]){
  const s=memoire(),p=P.creer({stockage:()=>s}),A=p.bats()[0];if(sous)A.sous=sous;p.valider();p.regler('h1','3,2');const cle=B.PROJET+p.etat.fiche.id,avant=JSON.parse(s.getItem(cle)).S;assert.ok(!/relief|rdj|"alt"|"mur"/i.test(JSON.stringify(avant)));
  const q=P.creer({stockage:()=>s});q.reprendre();assert.equal(q.relief.actif(),false);q.regler('h1','3,4');q.regler('h1','3,2');assert.deepEqual(JSON.parse(s.getItem(cle)).S,avant);assert.deepEqual(q.bilan(),p.bilan());
  assert.deepEqual(B.controler(q.complete()).S.objs,avant.objs);
 }
});
test('Plus de place : les altitudes sont laissées de côté, les parcelles et la maquette restent',()=>{
 const m=new Map(),max=60000,s={get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,removeItem:k=>{m.delete(k)},setItem(k,v){let n=k.length+v.length;for(const [a,b] of m)if(a!==k)n+=a.length+b.length;if(n>max)throw Error('plein');m.set(k,v)}};
 const p=P.creer({stockage:()=>s});p.ouvrirTerrain(structuredClone(X.terrain));const gros=serre();gros.reste='x'.repeat(max);p.poserRelief(p.etat.S.site,gros);p.montrerRelief(true);assert.equal(p.etat.refus,false);assert.equal(p.relief.actif(),true);
 const q=P.creer({stockage:()=>s});q.reprendre();assert.equal(q.etat.S.relief,true);assert.ok(q.site().parcelles.length>4);assert.ok(!q.site().relief);assert.equal(q.relief.actif(),false,'plat en attendant de les relire');
});
