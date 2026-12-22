'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const auth=require('../site-auth');

/* ---------- accès ---------- */
// Réponse factice : on relève seulement le code renvoyé par le contrôle d'accès.
function demander(url,{mdp}={}){
 const headers=mdp?{authorization:'Basic '+Buffer.from('atlas-prive:'+mdp).toString('base64')}:{};
 let code=200;
 const ouvert=auth.allow({url,method:'GET',headers},{writeHead:c=>{code=c},setHeader(){},end(){}});
 return ouvert?200:code;
}
function environnement(t,valeurs){
 for(const [k,v] of Object.entries(valeurs)){
  const avant=process.env[k];process.env[k]=v;
  t.after(()=>{if(avant===undefined)delete process.env[k];else process.env[k]=avant});
 }
}
test('Maquette 3D : mot de passe toujours demandé, même quand Atlas est public',t=>{
 const mdp='secret-de-test-assez-long';
 environnement(t,{ATLAS_PUBLIC_ACCESS:'true',ATLAS_PRIVE_MOT_DE_PASSE:mdp});
 for(const url of ['/maquette-3d.html','/maquette-3d.html?code_insee=85081','/maquette-3d/projet.js','/maquette-3d/style.css','/maquette-3d','/api/maquette-3d/terrain',
  // Écritures détournées de la même adresse.
  '/maquette%2D3d.html','/%6Daquette-3d/projet.js','/./maquette-3d.html','/x/../maquette-3d.html','/x%2F..%2Fmaquette-3d.html','/..%2Fpublic%2Fmaquette-3d.html','/.%2Fmaquette-3d%2Fprojet.js']){
  assert.equal(demander(url),401,url);
  assert.equal(demander(url,{mdp}),200,url+' avec le mot de passe');
  assert.equal(demander(url,{mdp:'mauvais-mot-de-passe'}),401,url+' avec un mauvais mot de passe');
 }
 for(const url of ['/','/etude-graphique.html','/api/parcelle-cadastre?code_insee=85081','/vendor/leaflet/leaflet.js','/%E0%A4%A'])
  assert.equal(demander(url),200,url+' reste public');
});
test('Maquette 3D : code et bibliothèque 3D servis par Atlas, en version 0.128.0',()=>{
 const page=fs.readFileSync('public/maquette-3d.html','utf8');
 const scripts=[...page.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(scripts[0],'/vendor/three/three.min.js');
 for(const s of scripts.slice(1)){assert.match(s,/^\/maquette-3d\/[\w-]+\.js$/);assert.ok(fs.existsSync('public'+s),s)}
 assert.equal(JSON.parse(fs.readFileSync('package.json','utf8')).dependencies.three,'0.128.0');
 assert.equal(require('three/package.json').version,'0.128.0');
});

/* ---------- jeu d'essai du road book ---------- */
const G=require('../public/maquette-3d/geometrie'),C=require('../public/maquette-3d/calculs'),P=require('../public/maquette-3d/projet');
// Valeurs comparées telles qu'elles s'affichent : 2 décimales pour une cote, l'unité pour une surface.
const a2=x=>Math.round(x*100)/100,a0=x=>Math.round(x);
const totaux=p=>{const t=C.totaux(p.etat.S.objs);return{terrain:a0(t.terrain),emprise:a0(t.emprise),partEmprise:a0(t.partEmprise),plancher:a0(t.plancher),vert:a0(t.vert),partVert:a0(t.partVert),places:t.places}};
const cotes=o=>o.pts.map((_,i)=>a2(C.longueur(o,i)));
const lesDistances=(p,o=p.choisi())=>C.distances(o,p.terrains(),p.bats());
const distances=p=>lesDistances(p).map(d=>a2(G.lg(G.sub(d.b,d.a))));
const DEPART={terrain:2052,emprise:744,partEmprise:36,plancher:2696,vert:272,partVert:13,places:11};

test('Jeu d’essai : exemple au départ',()=>{
 const p=P.creer(),o=p.choisi();
 assert.deepEqual(totaux(p),DEPART);
 assert.equal(o.nom,'Bâtiment A');assert.equal(o.n,3);assert.equal(o.toit,'attique');
 assert.equal(a2(C.hautTout(o)),11.4);
 assert.equal(Math.round(C.orientation(o)*10)/10,-5.7);
 assert.deepEqual(cotes(o),[39,12,27,23,12,35]);
 assert.deepEqual(distances(p),[5,7,13,12,9.17,2.93,4]);
 assert.equal(C.deborde(o,p.terrains()),false);
});
test('Jeu d’essai : côté A de 39 à 42 m, puis distance de 5,00 à 3,50 m',()=>{
 const p=P.creer(),o=p.choisi();
 assert.equal(C.fixerLongueur(o,0,42),true);p.valider();
 assert.deepEqual(cotes(o),[42,12,30,23,12,35]);
 assert.equal(totaux(p).emprise,780);assert.equal(totaux(p).plancher,2828);
 assert.equal(distances(p)[1],4);
 const avant=totaux(p);
 assert.equal(C.fixerDistance(o,lesDistances(p)[0],3.5),true);p.valider();
 assert.equal(distances(p)[0],3.5);assert.equal(distances(p)[2],14.5);
 assert.deepEqual(totaux(p),avant);
});
test('Jeu d’essai : un niveau de plus',()=>{
 const p=P.creer();p.niveaux(p.choisi(),1);
 assert.equal(totaux(p).plancher,3440);assert.equal(a2(C.hautTout(p.choisi())),14.2);
});
test('Jeu d’essai : toit plat',()=>{
 const p=P.creer();p.regler('toit','plat');
 assert.equal(totaux(p).plancher,2232);assert.equal(a2(C.hautTout(p.choisi())),8.6);
});
test('Jeu d’essai : retrait d’attique de 3 m, puis de 7 m',()=>{
 const p=P.creer();
 assert.equal(p.regler('ret','3'),true);
 assert.equal(totaux(p).plancher,2568);assert.equal(a2(C.hautTout(p.choisi())),11.4);
 assert.equal(p.regler('ret','7'),true);
 assert.equal(C.attique(p.choisi()),null,'le panneau affiche l’alerte');
 assert.equal(totaux(p).plancher,2232);assert.equal(a2(C.hautTout(p.choisi())),8.6);
});
test('Jeu d’essai : rez-de-chaussée de 3,50 m',()=>{
 const p=P.creer();assert.equal(p.regler('h1','3,50'),true);
 assert.equal(a2(C.hautTout(p.choisi())),11.9);
});
test('Jeu d’essai : hauteur de la base de 3 m',()=>{
 const p=P.creer();p.regler('z0','3');
 assert.equal(totaux(p).emprise,0);assert.equal(totaux(p).plancher,2696);
});
test('Jeu d’essai : ajouter la parcelle AB 104',()=>{
 const p=P.creer(),D=require('../public/maquette-3d/donnees');
 p.basculerParcelle(D.PARC.findIndex(x=>x.nom==='AB 104'));
 const t=totaux(p);assert.equal(t.terrain,2829);assert.equal(t.partEmprise,26);assert.equal(t.partVert,10);
 assert.equal(p.terrains().length,1);
});
test('Jeu d’essai : supprimer le bâtiment, puis annuler',()=>{
 const p=P.creer(),avant=JSON.stringify(p.etat.S);
 p.supprimer();assert.equal(totaux(p).emprise,0);
 p.annuler();assert.equal(JSON.stringify(p.etat.S),avant);assert.deepEqual(totaux(p),DEPART);
 p.retablir();assert.equal(p.bats().length,0);
});
test('Jeu d’essai : projet vide, puis Maison',()=>{
 const p=P.creer();p.vider();p.poser('maison');
 assert.equal(totaux(p).emprise,80);assert.equal(totaux(p).plancher,80);
 assert.equal(a2(C.hautTout(p.choisi())),5.8);
});
test('Jeu d’essai : projet vide, puis En U',()=>{
 const p=P.creer();p.vider();p.poser('u');
 assert.equal(totaux(p).emprise,672);assert.equal(totaux(p).plancher,2016);
 assert.equal(a2(C.hautTout(p.choisi())),8.6);
});
// Stockage du navigateur, imité en mémoire.
const memoire=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))}};
test('Jeu d’essai : recharger la page retrouve le projet en cours',()=>{
 const s=memoire(),p=P.creer({stockage:()=>s});
 C.fixerLongueur(p.choisi(),0,42);p.valider();p.poser('plot');
 const q=P.creer({stockage:()=>s});
 assert.equal(q.reprendre(),true);
 assert.deepEqual(q.etat.S,p.etat.S);assert.deepEqual(totaux(q),totaux(p));
 // Stockage interdit par le navigateur : le projet reste utilisable.
 const r=P.creer({stockage:()=>{throw Error('refusé')}});
 assert.equal(r.reprendre(),false);r.poser('plot');assert.equal(r.bats().length,2);
});

/* ---------- formes, règles et limites du road book ---------- */
test('Formes prêtes à poser : dimensions, emprise, niveaux et toit',()=>{
 for(const [k,emprise,n,toit] of [['barre',360,3,'plat'],['l',504,3,'plat'],['u',672,3,'plat'],['plot',289,3,'plat'],['maison',80,1,'pente']]){
  const p=P.creer();p.poser(k);const o=p.choisi();
  assert.equal(a0(G.aire(o.pts)),emprise,k);assert.equal(o.n,n);assert.equal(o.toit,toit);
  assert.equal(o.nom,'Bâtiment B');assert.ok(Math.abs(C.orientation(o)-C.orientation({pts:p.terrains()[0].pts}))<1e-6,'aligné sur le terrain');
 }
});
test('Déformations : pousser un côté, créer un décroché, refuser une forme croisée',()=>{
 const r=[[0,0],[10,0],[10,6],[0,6]];
 assert.equal(a2(G.aire(G.pousser(r,0)(2))),80,'les voisins s’allongent');
 const coupe=[[0,0],[5,0],[10,0],[10,6],[0,6]],marche=G.propre(G.pousser(coupe,0)(2));
 assert.equal(marche.length,6);assert.equal(a2(G.aire(marche)),70);
 assert.equal(G.valide([[0,0],[10,6],[10,0],[0,6]]),false);
});
test('Limites de saisie : une valeur impossible est refusée et l’ancienne reste',()=>{
 for(const [champ,bon,mauvais] of [['h1','12','12,1'],['h','8','1,9'],['ret','0,2','0,1'],['z0','60','61'],['h1','2 m','abc']]){
  const p=P.creer();assert.equal(p.regler(champ,bon),true,champ+' '+bon);
  const avant=p.choisi()[champ];assert.equal(p.regler(champ,mauvais),false,champ+' '+mauvais);assert.equal(p.choisi()[champ],avant);
 }
 const p=P.creer(),o=p.choisi();
 assert.equal(C.fixerLongueur(o,0,.29),false);assert.equal(C.fixerHauteur(o,90),false);
 assert.equal(C.fixerHauteur(o,14.4),true);assert.equal(a2(o.h),3.8);
 for(let i=0;i<30;i++)p.niveaux(o,1);assert.equal(o.n,20);
 for(let i=0;i<30;i++)p.niveaux(o,-1);assert.equal(o.n,1);
});
test('Stationnement : une ou deux rangées selon la largeur, 25 m² par place sinon',()=>{
 const rect=(L,l)=>({pts:[[0,0],[L,0],[L,l],[0,l]]});
 assert.equal(C.places(rect(25,15)).n,20);assert.equal(C.places(rect(25,14.9)).n,10);
 assert.equal(C.places(rect(25,4.9)).n,0);assert.equal(C.places(rect(5,25)).n,10,'le long du grand côté');
 assert.deepEqual(C.places({pts:[[0,0],[10,0],[14,5],[10,10],[0,10]]}),{n:4,rangs:null});
});
test('Parcelles : morceaux séparés, historique limité à 80 retours',()=>{
 const p=P.creer();p.basculerParcelle(11);
 assert.deepEqual(p.terrains().map(t=>t.nom),['Terrain 1','Terrain 2']);
 for(let i=0;i<100;i++)p.niveaux(p.bats()[0],i%2?1:-1);
 assert.equal(p.etat.hist.length,80);
});
