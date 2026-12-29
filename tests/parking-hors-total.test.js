'use strict';
/* Road book 9, étape 2 : un niveau coché en parking compte 0 m² de surface de plancher et 0 m² de surface habitable, partout et sans exception. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {K,C,L,S,exemple,bat,lireExemple}=require('./exemples/parking-outils'),PR=require('../public/maquette-3d/projet'),B=require('../public/maquette-3d/bibliotheque'),X=require('./exemples/relief-exemple');
const pres=(a,b,nom='',t=.05)=>assert.ok(Math.abs(a-b)<=t+1e-9,`${nom} : ${a} au lieu de ${b}`),copie=v=>JSON.parse(JSON.stringify(v));
const memoire=()=>{const m=new Map();return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
const lire=f=>fs.readFileSync('public/maquette-3d/'+f,'utf8');
/* Dans le niveau n : un hall, un escalier, un commerce et un logement, chacun dans sa pièce fermée. */
function meubler(n,contour,[x0,y0]=[0,0]){
 const mur=(id,a,b)=>({id,type:'mur',a:[a[0]+x0,a[1]+y0],b:[b[0]+x0,b[1]+y0]});
 n.murs.push(mur('z1',[2,2],[8,2]),mur('z2',[8,2],[8,10]),mur('z3',[8,10],[2,10]),mur('z4',[2,10],[2,2]),mur('z5',[2,5],[8,5]),mur('z6',[2,7.5],[8,7.5]));n.pieces=[];S.nommer(n,contour);
 const l=C.lire(n,contour).pieces.filter(p=>p.s<20).sort((a,b)=>a.c[1]-b.c[1]);assert.ok(l.length>=3,l.length+' pièces fermées');
 l[0].t.nom='Hall d’entrée';l[0].t.log='commun';l[1].t.nom='Commerce';l[2].t.nom='Séjour';l[2].t.log='zz';n.logements.push({id:'zz',nom:'001'});n.meubles.push({id:'e1',type:'escalier',p:[4+x0,3.5+y0],rot:0});
}

test('Chiffres du road book : le L de 744 m² avec un attique, puis son RDC en parking, avec ou sans hall, escalier, commerce et logement',()=>{
 const {P,A,plan}=exemple(),lu=()=>{const i=P.info(P.active,A);return[K.plancher(A,i),K.habitable(A,.93,i)]};const avant=lu();pres(avant[0],2477.5);pres(avant[1],2304.1);
 P.rdcParking(plan(),true);let t=lu();pres(t[0],1807.9);pres(t[1],1681.4);
 const vide=copie(plan().niv[0]);Object.assign(plan().niv[0],{murs:[],pieces:[],meubles:[],places:[],ouvertures:[],logements:[]});t=lu();pres(t[0],1807.9,'sans rien dedans',1e-6+.05);
 meubler(plan().niv[0],plan().contours[0]);const v=lu();assert.deepEqual(v,t,'exactement le même total');assert.ok(P.info(P.active,A).rdc.ferme>40);
 Object.assign(plan().niv[0],vide);P.rdcParking(plan(),false);assert.deepEqual(lu(),avant,'décocher rend exactement les surfaces d’avant');
});
test('Bilan, niveaux, « Mes maquettes » et SHAB dessinée donnent tous zéro pour ce niveau ; les places restent comptées',()=>{
 const {P,A,totaux,plan}=exemple(),d0=P.total(P.active),t0=totaux();P.rdcParking(plan(),true);const p=plan();
 meubler(p.niv[0],p.contours[0],[29,1]);const r=S.remplir(p.niv[0],p.contours[0],C.lire(p.niv[0],p.contours[0]),[],K.PLACE,[]);p.niv[0].places=r.map((e,i)=>({id:'g'+i,...e}));
 const i=P.info(P.active,A),t=totaux(),e=K.etages(A,.93,i),d=P.total(P.active);
 assert.deepEqual([e[0].nom,e[0].plancher,e[0].habitable],['RDC',0,0]);assert.ok(e[0].parking.places>0&&t.rdc===e[0].parking.places&&t.couvert>400);assert.equal(t.emprise,t0.emprise);
 pres(t.plancher,t0.plancher-744*.9);pres(t.habitable,t0.habitable-744*.9*.93);pres(e.reduce((s,x)=>s+x.plancher,0),K.plancher(A,i),'total des niveaux',1e-6);
 // Le logement dessiné dans le parking n'ajoute ni SHAB, ni logement, ni annexe.
 p.niv[0].logements=[];for(const x of p.niv[0].pieces)if(x.log==='zz')x.log=null;const sans=P.total(P.active);assert.deepEqual([sans.n,sans.s,sans.b,sans.types],[d.n,d.s,d.b,d.types]);assert.ok(d.n<d0.n);assert.equal(d.faits,d0.faits,'le niveau reste compté comme dessiné');
 // « Mes maquettes » lit le dessin enregistré.
 const b=B.creer({stockage:memoire}),f={...lireExemple(),plans:copie(P.donnees())},m=b.bilan({...f,S:{...f.S,ratio:.93}});pres(m.plancher,t.plancher,'Mes maquettes',1e-3);pres(m.habitable,t.habitable,'Mes maquettes',1e-3);assert.equal(m.places,t.places);
});
test('Le rez-de-jardin suit la même règle, compté ou non, et décocher rend tout',()=>{
 for(const compte of [false,true]){
  const p=PR.creer({stockage:()=>memoire()});p.ouvrirTerrain(structuredClone(X.terrain));for(const o of X.projet())p.etat.S.objs.push(o);p.poserRelief(X.terrain.id,X.relief);const o=p.bats()[0];p.etat.sel=o.id;p.valider();p.plans.brancher();
  const sans=p.bilan();if(compte)p.reglerPente('compter',true);const avant=p.bilan(),q=p.plans.active.plans.get(o.id);if(compte)assert.ok(avant.plancher>sans.plancher+500);
  p.plans.rdcParking(q,true,[],{niveau:K.RDJ});const n=q.rdj,c=q.contours[0],x=Math.min(...c.map(a=>a[0])),y=Math.min(...c.map(a=>a[1]));meubler(n,c,[x,y]);
  const t=p.bilan();assert.deepEqual([t.plancher,t.habitable,t.rdjLibre],[sans.plancher,sans.habitable,0]);const l=K.rdj(o,.93,p.info(o));assert.deepEqual([l.plancher,l.habitable],[0,0]);assert.ok(l.parking.ferme>40);assert.equal(p.plans.total(p.plans.active).n,0);
  p.plans.rdcParking(q,false,[],{niveau:K.RDJ});assert.deepEqual(p.bilan(),avant);
 }
});
test('Chaque variante garde son parking : seule celle où il est coché compte moins',()=>{
 const o=bat([[0,0],[30,0],[30,16],[0,16]]),P=L.creer({batiments:()=>[o]});P.brancher();const a=P.active;P.creerVariante(true);P.rdcParking(P.active.plans.get(1),true);const s=30*16*.9;
 pres(K.plancher(o,P.info(P.active,o)),s*2,'',1e-9);pres(K.plancher(o,P.info(a,o)),s*3,'',1e-9);P.activer(a);assert.equal(P.info(P.active,o),null);
});
test('À l’écran : le bandeau du plan 2D montre la surface de plancher, et la fiche dit ce qui est hors total',()=>{
 const p=lire('plan-panneau.js'),k=lire('plan-parking.js');
 assert.match(p,/M\.projet\.bilan\(\)\.plancher/);assert.match(p,/M\.chiffres\('chiffres2',\[\['Plancher',sp\],\['SHAB',/);assert.ok(p.includes('Ce logement ne compte pas : le niveau est en parking.')||p.includes("'Ce logement ne compte pas')+' : le niveau est en parking."));
 assert.ok(k.includes("li('Pièces fermées, hors total',enM2(m.ferme))"));assert.ok(k.includes('Le hall, les escaliers et les locaux peuvent compter dans la surface de plancher officielle. À vérifier au moment du permis.'));
 for(const f of ['calculs.js','plans.js','parking.js','plan-parking.js','panneau.js'])assert.doesNotMatch(lire(f),/rdc\.plancher|rdc\.habitable|parking\.plancher|parking\.habitable/,f);
});
