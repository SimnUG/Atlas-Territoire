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
test('Maquette 3D : code et bibliothèques servis par Atlas, three.js en version 0.128.0',()=>{
 const page=fs.readFileSync('public/maquette-3d.html','utf8');
 const scripts=[...page.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(scripts[0],'/vendor/three/three.min.js');
 assert.equal(scripts[1],'/vendor/clipper/clipper.js');
 for(const s of scripts.slice(2)){assert.match(s,/^\/maquette-3d\/[\w-]+\.js$/);assert.ok(fs.existsSync('public'+s),s)}
 assert.equal(JSON.parse(fs.readFileSync('package.json','utf8')).dependencies.three,'0.128.0');
 assert.equal(require('three/package.json').version,'0.128.0');
});

/* ---------- jeu d'essai du road book ---------- */
const G=require('../public/maquette-3d/geometrie'),C=require('../public/maquette-3d/calculs'),P=require('../public/maquette-3d/projet'),BIBLIO=require('../public/maquette-3d/bibliotheque');
// Valeurs comparées telles qu'elles s'affichent : 2 décimales pour une cote, l'unité pour une surface.
const a2=x=>Math.round(x*100)/100,a0=x=>Math.round(x);
const totaux=p=>{const t=C.totaux(p.etat.S.objs);return{terrain:a0(t.terrain),emprise:a0(t.emprise),partEmprise:a0(t.partEmprise),plancher:a0(t.plancher),vert:a0(t.vert),partVert:a0(t.partVert),places:t.places}};
const cotes=o=>o.pts.map((_,i)=>a2(C.longueur(o,i)));
const lesDistances=(p,o=p.choisi())=>C.distances(o,p.terrains(),p.bats());
const distances=p=>lesDistances(p).map(d=>a2(G.lg(G.sub(d.b,d.a))));
const DEPART={terrain:2052,emprise:744,partEmprise:36,plancher:2478,vert:272,partVert:13,places:11};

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
 assert.equal(totaux(p).emprise,780);assert.equal(totaux(p).plancher,2597);
 assert.equal(distances(p)[1],4);
 const avant=totaux(p);
 assert.equal(C.fixerDistance(o,lesDistances(p)[0],3.5),true);p.valider();
 assert.equal(distances(p)[0],3.5);assert.equal(distances(p)[2],14.5);
 assert.deepEqual(totaux(p),avant);
});
test('Jeu d’essai : un niveau de plus',()=>{
 const p=P.creer();p.niveaux(p.choisi(),1);
 assert.equal(totaux(p).plancher,3147);assert.equal(a2(C.hautTout(p.choisi())),14.2);
});
test('Jeu d’essai : toit plat',()=>{
 const p=P.creer();p.regler('toit','plat');
 assert.equal(totaux(p).plancher,2009);assert.equal(a2(C.hautTout(p.choisi())),8.6);
});
test('Jeu d’essai : retrait d’attique de 3 m, puis de 7 m',()=>{
 const p=P.creer();
 assert.equal(p.regler('ret','3'),true);
 assert.equal(totaux(p).plancher,2478);assert.equal(a2(C.hautTout(p.choisi())),11.4);
 assert.equal(p.regler('ret','7'),true);
 assert.equal(C.attique(p.choisi()),null,'le panneau affiche l’alerte');
 assert.equal(totaux(p).plancher,2009);assert.equal(a2(C.hautTout(p.choisi())),8.6);
});
test('Jeu d’essai : rez-de-chaussée de 3,50 m',()=>{
 const p=P.creer();assert.equal(p.regler('h1','3,50'),true);
 assert.equal(a2(C.hautTout(p.choisi())),11.9);
});
test('Jeu d’essai : hauteur de la base de 3 m',()=>{
 const p=P.creer();p.regler('z0','3');
 assert.equal(totaux(p).emprise,0);assert.equal(totaux(p).plancher,2478);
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
 assert.equal(totaux(p).emprise,80);assert.equal(totaux(p).plancher,122);
 assert.equal(a2(C.hautTout(p.choisi())),5.8);
});
test('Jeu d’essai : projet vide, puis En U',()=>{
 const p=P.creer();p.vider();p.poser('u');
 assert.equal(totaux(p).emprise,672);assert.equal(totaux(p).plancher,1814);
 assert.equal(a2(C.hautTout(p.choisi())),8.6);
});
// Stockage du navigateur, imité en mémoire.
const memoire=()=>{const m=new Map();return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>{m.set(k,String(v))},removeItem:k=>{m.delete(k)}}};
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

/* ---------- vraies parcelles ---------- */
const {DatabaseSync}=require('node:sqlite');
const index=require('../foncier-index'),serveur=require('../maquette-3d-terrain');
const {unir}=require('../public/maquette-3d/union'),R=require('../public/maquette-3d/terrain-reel');
const rect=(x,y,l,w)=>[[x,y],[x+l,y],[x+l,y+w],[x,y+w]];
const surfaces=m=>m.map(x=>a2(G.aire(x.pts)));
// Inverse de la conversion en mètres, pour fabriquer des parcelles de taille connue.
const ORIGINE=[-1.4,46.7];
const versCarte=(()=>{const f=R.repere(ORIGINE),[x]=f([ORIGINE[0]+.01,ORIGINE[1]]),[,y]=f([ORIGINE[0],ORIGINE[1]+.01]);
 return p=>[ORIGINE[0]+p[0]/x*.01,ORIGINE[1]+p[1]/y*.01]})();
const contour=p=>[...p,p[0]].map(versCarte);
const parcelle=(id,surface_m2,...anneaux)=>({id,surface_m2,geometry:{type:'Polygon',coordinates:anneaux.map(contour)}});
const reponse=(parcelles,voisines=[],plus={})=>({code_insee:'85081',commune:'Commune test',parcelles,voisines,manquantes:[],voisines_limitees:false,cadastre:{date:'2026-10-01',ancien:false},...plus});
const A1='850810000A0001',A2='850810000A0002',A3='850810000A0003',AB='85081000AB0104';

test('Conversion en mètres : longueurs justes et centre commun',()=>{
 // Un degré de latitude et de longitude à 46,7° N, valeurs de l'ellipsoïde GRS 80.
 const f=R.repere(ORIGINE);
 assert.ok(Math.abs(f([ORIGINE[0],ORIGINE[1]+.001])[1]-111.165)<.01);
 assert.ok(Math.abs(f([ORIGINE[0]+.001,ORIGINE[1]])[0]-76.48)<.01);
 const t=R.preparer(reponse([parcelle(A1,600,rect(0,0,20,30))],[parcelle(A2,450,rect(20,0,15,30))]));
 assert.equal(t.choisies,1);assert.equal(a0(G.aire(t.parcelles[0].ps[0][0])),600);
 assert.deepEqual(G.centre(t.parcelles[0].ps[0][0]).map(x=>Math.abs(Math.round(x*10)/10)),[0,0],'le terrain est au centre');
 assert.ok(t.centre.every(Number.isFinite),'le centre est gardé');
 assert.equal(t.parcelles[0].nom,'A 1');assert.equal(R.reference(AB),'AB 104');assert.equal(R.reference('85081123AB0104'),'123 AB 104');
});
test('Regroupement : écart, recouvrement et point d’un seul côté',()=>{
 const g=rect(0,0,20,30);
 assert.deepEqual(surfaces(unir([[[g]],[[rect(20,0,15,30)]]])),[1050]);
 const ecart=unir([[[g]],[[rect(20.3,0,15,30)]]]);
 assert.equal(ecart.length,1);assert.deepEqual(ecart[0].de,[0,1]);assert.equal(a0(G.aire(ecart[0].pts)),1059);
 const recouvre=unir([[[g]],[[rect(19.6,0,15,30)]]]);
 assert.equal(recouvre.length,1);assert.equal(a0(G.aire(recouvre[0].pts)),1038);
 const point=unir([[[g]],[[[20,0],[35,0],[35,30],[20,30],[20.04,17],[19.97,9]]]]);
 assert.equal(point.length,1);assert.equal(point[0].pts.length,4);
 // Au-delà de la tolérance, ou par un chemin, les parcelles restent séparées.
 assert.deepEqual(unir([[[g]],[[rect(21,0,15,30)]]]).map(m=>m.de),[[0],[1]]);
});
test('Regroupement : parcelle enclavée signalée, trou rempli par sa parcelle',()=>{
 const anneau=[rect(0,0,30,30),rect(10,10,5,5)];
 const seul=unir([[anneau]]);assert.equal(a0(seul[0].enclave),25);
 const plein=unir([[anneau],[[rect(10,10,5,5)]]]);assert.equal(plein.length,1);assert.equal(a0(plein[0].enclave),0);
});
test('Regroupement : bande étroite rattachée, contour jamais croisé',()=>{
 // Bande de 156 m² relevée à La Roche-sur-Yon, contre une grande parcelle qui la longe.
 const bande=[[21.485,-61.518],[15.285,-52.992],[14.788,-52.303],[.245,-35.839],[-13.509,-20.054],[-28.266,-3.835],[-42.87,12.94],[-46.965,17.442],[-55.844,27.602],[-66.047,40.041],[-66.782,37.985],[-46.177,14.674],[-21.286,-13.317],[-2.526,-34.227],[12.905,-51.825],[20.13,-59.984]];
 const m=unir([[[bande]],[[[[.245,-35.839],[30.479,16.486],[-12,38],[-46.965,17.442],[-42.87,12.94],[-28.266,-3.835],[-13.509,-20.054]]]]]);
 assert.equal(m.length,1);assert.deepEqual(m[0].de,[0,1]);assert.ok(G.simple(m[0].pts));
 // Une toute petite parcelle (moins d'un mètre carré) ne disparaît pas.
 assert.equal(unir([[[rect(0,0,.9,.9)]]]).length,1);
});
test('Regroupement : 300 découpages au hasard, points bougés de quelques centimètres',()=>{
 let s=7;const hasard=()=>(s=s*16807%2147483647)/2147483647;
 for(let n=0;n<300;n++){
  const L=40+hasard()*60,H=30+hasard()*40,j=.02+hasard()*.13,w=hasard()*3,lots=[],bouge=a=>[a[0]+(hasard()-.5)*2*j,a[1]+(hasard()-.5)*2*j];
  for(let y=0,b=1+Math.floor(hasard()*3),i=0;i<b;i++){
   const y2=i===b-1?H:y+(H-y)*(.3+hasard()*.4);
   for(let x=0,c=1+Math.floor(hasard()*4),k=0;k<c;k++){
    const x2=k===c-1?L:x+(L-x)*(.2+hasard()*.5);
    lots.push([[[[x,y],[(x+x2)/2,y],[x2,y],[x2,y2],[x,y2]].map(bouge).map(a=>G.tour(a,w))]]);x=x2;
   }
   y=y2;
  }
  const m=unir(lots);
  assert.equal(m.length,1,'découpage '+n);assert.equal(m[0].de.length,lots.length);assert.ok(G.valide(m[0].pts));
  assert.ok(Math.abs(G.aire(m[0].pts)-L*H)<.1*2*(L+H),'surface du découpage '+n);
 }
});
test('Vrai terrain : parcelles regroupées, contenance à part, projet retrouvé',()=>{
 const m=memoire(),p=P.creer({stockage:()=>m});
 const t=R.preparer(reponse([parcelle(A1,612,rect(0,0,20,30)),parcelle(A2,450,rect(20,0,15,30))],[parcelle(A3,null,rect(35,0,10,30))]));
 p.ouvrirTerrain(t);
 assert.deepEqual(p.terrains().map(o=>o.nom),['Terrain']);assert.equal(totaux(p).terrain,1050);
 assert.deepEqual(p.contenance(p.terrains()[0]),{total:1062,inconnues:[]});
 p.poser('maison');assert.equal(totaux(p).emprise,80);
 // Contenance absente du cadastre : jamais remplacée par la surface dessinée.
 p.basculerParcelle(2);assert.equal(totaux(p).terrain,1350);
 assert.deepEqual(p.contenance(p.terrains()[0]).inconnues,['A 3']);
 const q=P.creer({stockage:()=>m});assert.equal(q.reprendre(),true);
 assert.equal(q.site().commune,'Commune test');assert.deepEqual(q.site().centre,t.centre);assert.deepEqual(q.etat.S,p.etat.S);
 // Projet vide : le vrai terrain reste en place. Exemple : ouvert à part, la maquette du terrain est gardée.
 q.vider();assert.equal(q.site().id,t.id);q.annuler();
 const id=q.etat.fiche.id;assert.equal(q.exemple(),true);assert.equal(q.site().id,null);assert.deepEqual(totaux(q),DEPART);assert.equal(q.etat.hist.length,0);
 assert.equal(q.reprendre(id),true);assert.equal(q.site().id,t.id);assert.deepEqual(q.etat.S,p.etat.S);
});
// Garder le dessin et oublier les parcelles voisines, comme un navigateur qui manque de place.
const oublier=(m,p)=>m.removeItem(BIBLIO.TERRAIN+p.etat.fiche.id);
test('Vrai terrain : parcelles disparues du navigateur, dites perdues puis remises',()=>{
 const m=memoire(),p=P.creer({stockage:()=>m}),t=R.preparer(reponse([parcelle(A1,600,rect(0,0,20,30))]));
 p.ouvrirTerrain(t);p.poser('maison');oublier(m,p);
 const q=P.creer({stockage:()=>m});assert.equal(q.reprendre(),true);
 assert.equal(q.site().perdu,true);assert.equal(totaux(q).emprise,80);assert.equal(q.contenance(q.terrains()[0]),null);
 q.remettreTerrain(t);assert.equal(q.site().perdu,undefined);assert.deepEqual(q.etat.S,p.etat.S);assert.equal(q.etat.hist.length,0);
 const r=P.creer({stockage:()=>m});r.reprendre();assert.equal(r.site().perdu,undefined);
});
test('Vrai terrain : parcelles remises dans un autre ordre, la bonne reste choisie',()=>{
 const m=memoire(),p=P.creer({stockage:()=>m}),a=parcelle(A1,600,rect(0,0,20,30)),b=parcelle(A2,450,rect(20,0,15,30)),c=parcelle(A3,300,rect(35,0,10,30));
 p.ouvrirTerrain(R.preparer(reponse([a],[b,c])));p.basculerParcelle(1);oublier(m,p);
 const q=P.creer({stockage:()=>m});q.reprendre();q.remettreTerrain(R.preparer(reponse([a],[c,b])));
 assert.deepEqual(q.etat.S.parc.map(i=>q.site().parcelles[i].id),[A1,A2]);
});
test('Vrai terrain : relu plus tard, le dessin ne se décale pas et une parcelle disparue n’a pas de contenance',()=>{
 const m=memoire(),p=P.creer({stockage:()=>m}),a=parcelle(A1,600,rect(0,0,20,30)),b=parcelle(A2,450,rect(20,0,15,30));
 p.ouvrirTerrain(R.preparer(reponse([a,b])));const dessin=JSON.stringify(p.etat.S.objs);oublier(m,p);
 const q=P.creer({stockage:()=>m});q.reprendre();
 // A 2 n'existe plus dans le cadastre : sans le centre d'origine, tout glisserait de 7,50 m.
 q.remettreTerrain(R.preparer(reponse([a]),q.etat.fiche.centre));
 assert.deepEqual(q.site().parcelles[0].ps,p.site().parcelles[0].ps);assert.equal(JSON.stringify(q.etat.S.objs),dessin);
 assert.equal(q.contenance(q.terrains()[0]),null);
});
test('Serveur : références contrôlées, parcelles choisies et voisines proches',()=>{
 for(const [code,liste] of [['75001','750010000A0001'],['85081',''],['85081','A1'],['85081','440010000A0001'],['85081',A1+',x'],['85081',Array.from({length:31},(_,i)=>'850810000A'+String(i).padStart(4,'0')).join(',')]])
  assert.throws(()=>serveur.lire(code,liste),{status:422},code+' '+liste);
 assert.deepEqual(serveur.lire('85081',[A1,A2,A1].join(',')),[A1,A2]);
 const db=new DatabaseSync(':memory:');
 try{
  index.create(db);const ajoute=index.insert(db,'85081');
  for(const [id,x] of [[A1,0],[A2,20],[A3,300]])ajoute({type:'Feature',properties:{id,contenance:600},geometry:{type:'Polygon',coordinates:[contour(rect(x,0,20,30))]}});
  const bases=new Map([['85081',db]]),choix=serveur.choisir(bases,[A1,AB]),r={...choix,...serveur.autour([db],choix)};
  assert.deepEqual(r.parcelles.map(p=>p.id),[A1]);assert.deepEqual(r.manquantes,[AB]);
  assert.deepEqual(r.voisines.map(p=>p.id),[A2]);assert.equal(r.voisines_limitees,false);
  assert.throws(()=>serveur.choisir(bases,[AB]),{status:404});
 }finally{db.close()}
 assert.equal(serveur.jour('2026-10-01'),'2026-10-01');assert.equal(serveur.jour('Thu, 01 Oct 2026 08:00:00 GMT'),'2026-10-01');assert.equal(serveur.jour(''),null);
});
test('Étude graphique : bouton vers la maquette, inactif sans parcelle',()=>{
 const html=fs.readFileSync('public/etude-graphique.html','utf8');
 assert.match(html,/id="openMaquette" type="button" disabled>Ouvrir la maquette 3D/);
 assert.match(html,/\$\('openMaquette'\)\.disabled=!parcels\.size/);
 assert.match(html,/'\/maquette-3d\.html\?'\+new URLSearchParams\(\{code_insee:code,parcelles:ids\.join\(','\)\}\)/);
});

/* ---------- vrais bâtiments voisins ---------- */
const ign=require('../maquette-3d-batiments');
const bati=(hauteur,p,plus={})=>({type:'Feature',properties:{hauteur,etat_de_l_objet:'En service',...plus},geometry:{type:'MultiPolygon',coordinates:[[contour(p).map(a=>[...a,42.5])]]}});
test('Bâtiments : emprise contrôlée avant d’interroger l’IGN',()=>{
 assert.deepEqual(ign.lire('-1.41,46.69,-1.4,46.7'),[-1.41,46.69,-1.4,46.7]);
 for(const x of ['','-1.41,46.69,-1.4','a,b,c,d','-1.41,,-1.4,46.7','-1.4,46.7,-1.41,46.69','2.3,48.8,2.4,48.9','-1.5,46.5,-1.4,46.7'])assert.throws(()=>ign.lire(x),{status:422},x);
});
test('Bâtiments : hauteur de la BD TOPO, absente si elle manque, jamais inventée',async()=>{
 const features=[bati(6.2,rect(40,0,10,8)),bati(null,rect(60,0,10,8),{nombre_d_etages:2}),bati(0,rect(80,0,10,8)),bati(9,rect(99,0,10,8),{etat_de_l_objet:'En projet'}),{type:'Feature',properties:{},geometry:null}];
 let appel;
 const d=await ign.batiments([-1.41,46.69,-1.4,46.7],{fetcher:async u=>{appel=u;return new Response(JSON.stringify({features}))}});
 assert.deepEqual(d.batiments.map(b=>b.hauteur),[6.2,null,null]);assert.equal(d.limites,false);
 assert.equal(appel.hostname,'data.geopf.fr');assert.equal(appel.searchParams.get('TYPENAMES'),'BDTOPO_V3:batiment');
 assert.match(appel.searchParams.get('BBOX'),/^-1\.41,46\.69,-1\.4,46\.7,urn:ogc:def:crs:OGC:1\.3:CRS84$/);
 const v=R.voisins(d,ORIGINE);assert.deepEqual(v.map(x=>x.h),[6.2,null,null]);assert.equal(a0(G.aire(v[0].ps[0][0])),80);
 await assert.rejects(ign.batiments([-1.41,46.69,-1.4,46.7],{fetcher:async()=>new Response('',{status:503})}));
 await assert.rejects(ign.batiments([-1.41,46.69,-1.4,46.7],{fetcher:async()=>new Response('{}')}));
});
test('Bâtiments : ceux du terrain choisi sont retirés, les autres gardés avec le projet',()=>{
 const m=memoire(),p=P.creer({stockage:()=>m}),t=R.preparer(reponse([parcelle(A1,600,rect(0,0,20,30))],[parcelle(A2,450,rect(20,0,15,30))]));
 p.ouvrirTerrain(t);
 // Un bâtiment dans le terrain, un à cheval surtout dehors, un voisin sans hauteur.
 const f=[bati(6,rect(2,2,8,8)),bati(4,rect(17,10,10,8)),bati(null,rect(24,20,6,6))];
 p.poserVoisins(t.id,R.voisins({batiments:ign.extraire({features:f})},t.centre),false);
 assert.deepEqual(p.voisins().dessines.map(v=>v.h),[4,null]);assert.equal(p.voisins().retires,1);assert.equal(p.voisins().cheval,1);
 p.basculerParcelle(1);assert.equal(p.voisins().dessines.length,0);assert.equal(p.voisins().retires,3);
 const q=P.creer({stockage:()=>m});q.reprendre();assert.equal(q.site().voisins.length,3);assert.equal(q.voisins().retires,3);
 // L'exemple garde sa propre règle et ses six voisins fictifs moins ceux du terrain.
 q.exemple();const D=require('../public/maquette-3d/donnees');assert.equal(q.voisins().dessines.length+q.voisins().retires,D.VOISINS.length);
});
