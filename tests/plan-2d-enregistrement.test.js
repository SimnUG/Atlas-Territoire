'use strict';
/* Road book Plan 2D, étape 6 : les plans enregistrés avec la maquette, « Mes maquettes » et les fichiers. */
const test=require('node:test');
const assert=require('node:assert/strict');
const B=require('../public/maquette-3d/bibliotheque'),P=require('../public/maquette-3d/projet'),L=require('../public/maquette-3d/plans'),C=require('../public/maquette-3d/plan-calculs'),K=require('../public/maquette-3d/calculs'),R=require('../public/maquette-3d/terrain-reel'),G=require('../public/maquette-3d/plan-granulometrie');
const {niveau}=require('./exemples/plan-exemple');

const memoire=(place=Infinity)=>{
 const m=new Map();
 return{m,get place(){return place},set place(v){place=v},get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,removeItem:k=>{m.delete(k)},
  setItem(k,v){v=String(v);let n=k.length+v.length;for(const [a,b] of m)if(a!==k)n+=a.length+b.length;if(n>place)throw Error('QuotaExceededError');m.set(k,v)}};
};
const horloge=()=>{let t=Date.UTC(2026,11,22,9);return()=>new Date(t+=60000)};
const carre=i=>{const x=-1.4258+i*.0008,y=46.6701;return{type:'Polygon',coordinates:[[[x,y],[x+.0008,y],[x+.0008,y+.0006],[x,y+.0006],[x,y]]]}};
const TERRAIN=()=>R.preparer({code_insee:'85191',commune:'La Roche-sur-Yon',parcelles:[{id:'85191000AM0001',surface_m2:4000,geometry:carre(0)}],voisines:[{id:'85191000AM0002',surface_m2:4000,geometry:carre(1)}],cadastre:{date:'2026-09-01'},sources:{}});
const ouvrir=(s,maintenant=horloge())=>P.creer({stockage:()=>s,maintenant});
const D=s=>s.split(' ').map(x=>{const [n,type,m]=x.split('/');return{type,n:+n,m:+m}});
const pres=(a,b,nom,t=.1)=>assert.ok(Math.abs(a-b)<=t+1e-9,`${nom} : ${a.toFixed(2)} au lieu de ${b}`);
const totaux=p=>p.plans.variantes.map(v=>{const t=p.plans.total(v);return[v.nom,t.n,t.types,t.s.toFixed(1)]});
/* Un terrain, deux bâtiments renommés, une granulométrie différente dans chacun, enregistrées comme à l'écran. */
function projet(s=memoire()){
 const p=ouvrir(s);p.ouvrirTerrain(TERRAIN());
 for(const nom of ['Bâtiment Rivière','Bâtiment Parc']){p.poser('barre');p.regler('nom',nom)}
 p.plans.brancher();
 p.bats().forEach((o,i)=>appliquer(p,o,1,i?'2/T2/44 1/T3/64':'3/T1/30 3/T2/41',i===1));
 return{s,p,id:p.etat.fiche.id};
}
function appliquer(p,o,iv,texte,balcon=false){
 const q=p.plans.active.plans.get(o.id),avant=p.plans.photo(q),demande=D(texte),r=G.composer({contour:q.contours[iv],etage:iv,niveau:q.niv[iv],autres:[],demande,balconDedans:balcon,temps:8});
 assert.ok(r.niveau,r.refus);q.niv[iv]={...r.niveau,gran:{demande,balcon}};assert.ok(p.plans.noter(q,avant));p.plans.enregistrer();
}

test('Deux bâtiments, deux granulométries : tout est retrouvé après fermeture, et la SHAB additionne les deux',()=>{
 const {s,p,id}=projet(),avant=totaux(p),dessin=s.getItem(B.PROJET+id);
 pres(+avant[0][3],213+152,'SHAB de la variante');assert.equal(avant[0][1],9);
 const q=ouvrir(s);assert.equal(q.reprendre(id),true);assert.equal(q.etat.planAbime,false);assert.deepEqual(totaux(q),avant);
 const [a,b]=q.bats();assert.deepEqual([a.nom,b.nom],['Bâtiment Rivière','Bâtiment Parc']);
 assert.deepEqual(q.plans.active.plans.get(a.id).niv[1].gran,{demande:D('3/T1/30 3/T2/41'),balcon:false});assert.deepEqual(q.plans.active.plans.get(b.id).niv[1].gran,{demande:D('2/T2/44 1/T3/64'),balcon:true});
 // Le format du dessin 3D n'a pas changé, et l'historique n'est pas enregistré.
 assert.deepEqual(Object.keys(JSON.parse(dessin)).filter(k=>/plan/i.test(k)),[]);assert.equal(/hist|futur/.test(s.getItem(B.PLANS+id)),false);
 for(const v of q.plans.active.plans.values())assert.deepEqual([v.hist,v.futur],[[],[]]);
});
test('Réglages saisis sans « Appliquer », variantes et noms : enregistrés aussi',()=>{
 const {s,p,id}=projet(),o=p.bats()[0],essai={total:10,demande:D('0/T1/30 5/T2/42 4/T3/60 0/T4/84 0/T5/100'),balcon:true};
 p.plans.active.plans.get(o.id).niv[2].essai=essai;p.plans.enregistrer();
 p.plans.renommer(p.plans.active,'Petits logements');p.plans.creerVariante(true);p.plans.enregistrer();p.plans.creerVariante(false);p.plans.enregistrer();
 const q=ouvrir(s);q.reprendre(id);assert.deepEqual(q.plans.active.plans.get(o.id).niv.every(n=>!L.dessine(n)),true);
 assert.deepEqual(totaux(q),totaux(p));assert.deepEqual(q.plans.variantes.map(v=>v.nom),['Petits logements','Variante A','Variante B']);assert.equal(q.plans.active.nom,'Variante B');
 assert.deepEqual(q.plans.variantes[0].plans.get(o.id).niv[2].essai,essai);
 // De nouveaux numéros ne reprennent jamais ceux qui existent.
 const pris=JSON.stringify(q.plans.donnees());assert.equal(pris.includes('"'+q.plans.id('p')+'"'),false);
});
test('Une maquette d’avant, ou sans aucun plan : elle s’ouvre, et rien ne s’ajoute',()=>{
 const s=memoire(),p=ouvrir(s);p.ouvrirTerrain(TERRAIN());p.poser('barre');const id=p.etat.fiche.id,avant=s.getItem(B.PROJET+id);
 assert.equal(s.getItem(B.PLANS+id),null);
 const q=ouvrir(s);q.reprendre(id);q.plans.brancher();assert.equal(q.plans.enregistrer(),true);
 assert.equal(s.getItem(B.PROJET+id),avant,'ouvrir puis fermer le plan 2D ne change ni le dessin ni sa date');assert.equal(s.getItem(B.PLANS+id),null);
 assert.deepEqual(q.plans.variantes.map(v=>v.nom),['Variante A']);
});
test('En 3D : supprimer un bâtiment, annuler, dupliquer, rouvrir',()=>{
 const {s,p,id}=projet(),avant=totaux(p),[a]=p.bats();
 p.etat.sel=a.id;p.supprimer();assert.equal(JSON.parse(s.getItem(B.PLANS+id)).variantes[0].plans.length,1);
 p.annuler();assert.deepEqual(totaux(p),avant);let q=ouvrir(s);q.reprendre(id);assert.deepEqual(totaux(q),avant,'« Annuler » rend aussi les plans enregistrés');
 q.etat.sel=a.id;q.dupliquer();q.plans.brancher();const c=q.bats().at(-1);assert.ok(q.plans.active.plans.get(c.id).niv.every(n=>!L.dessine(n)));assert.deepEqual(totaux(q),avant);
 // Raccourcir, fermer, rouvrir, rallonger : l'adaptation repart du plan laissé en 2D.
 const o=q.obj(a.id),l=K.longueurs?.(o)?.[0]??Math.hypot(o.pts[1][0]-o.pts[0][0],o.pts[1][1]-o.pts[0][1]);q.etat.sel=a.id;q.regler(0,String(l-6));
 q=ouvrir(s);q.reprendre(id);assert.notDeepEqual(totaux(q)[0][3],avant[0][3]);q.etat.sel=a.id;q.regler(0,String(l));assert.deepEqual(totaux(q),avant);
});
test('« Nouvelle variante » copie aussi les plans ; « Supprimer » les retire',()=>{
 const {s,p,id}=projet(),avant=totaux(p);p.plans.creerVariante(true);p.plans.enregistrer();const deux=totaux(p);
 assert.equal(p.variante(),true);const copie=p.etat.fiche.id;assert.notEqual(copie,id);assert.deepEqual(totaux(p),deux);
 appliquer(p,p.bats()[0],2,'4/T2/41');const q=ouvrir(s);q.reprendre(id);assert.deepEqual(totaux(q),deux,'l’original ne change pas');
 q.reprendre(copie);assert.deepEqual(totaux(q),totaux(p));
 // Depuis la liste, sans ouvrir la maquette.
 const c=q.biblio.variante(q.biblio.lire(id));q.reprendre(c.id);assert.deepEqual(totaux(q),deux);
 q.biblio.supprimer(id);assert.equal(s.getItem(B.PLANS+id),null);assert.ok(s.getItem(B.PLANS+copie)&&s.getItem(B.PLANS+c.id));
 assert.equal(avant.length,1);
});
test('Télécharger puis recharger : mêmes variantes, mêmes SHAB, et deux fois le même fichier n’ajoute rien',()=>{
 const {p}=projet();p.plans.creerVariante(true);p.plans.enregistrer();
 const fichier=B.exporter(p.biblio.toutes().map(p.biblio.complete)),t=memoire(),q=ouvrir(t),r=q.biblio.importer(fichier);
 assert.deepEqual([r.ajoutees.length,r.abimees,r.plans],[1,0,[]]);q.reprendre(r.ajoutees[0].id);assert.deepEqual(totaux(q),totaux(p));
 assert.equal(q.biblio.importer(fichier).deja,1);assert.equal(p.biblio.importer(fichier).deja,1);
 // Le bouton de secours, quand le navigateur n'enregistre plus, rend le même fichier.
 assert.deepEqual(JSON.parse(B.exporter([p.complete()])).maquettes[0].plans,JSON.parse(fichier).maquettes[0].plans);
 // Mêmes bâtiments, autres plans : la maquette du fichier s'ajoute à côté.
 q.plans.renommer(q.plans.active,'Autre');q.plans.enregistrer();const z=q.biblio.importer(fichier);assert.deepEqual([z.ajoutees.length,z.deja],[1,0]);assert.match(B.nom(z.ajoutees[0]),/reprise du fichier$/);
});
test('Un ancien fichier, sans plans, s’ouvre toujours',()=>{
 const {p}=projet(),f=JSON.parse(B.exporter(p.biblio.toutes())),t=memoire(),q=ouvrir(t);assert.equal('plans' in f.maquettes[0],false);
 const r=q.biblio.importer(JSON.stringify(f));assert.equal(r.ajoutees.length,1);q.reprendre(r.ajoutees[0].id);assert.equal(q.bats().length,2);assert.equal(q.plans.commence(),false);assert.equal(q.etat.planAbime,false);
});
test('Un plan abîmé est refusé et signalé ; le bâtiment 3D et les autres plans restent',()=>{
 const {p}=projet(),bon=JSON.parse(B.exporter(p.biblio.toutes().map(p.biblio.complete)));
 const essai=(casser,reste)=>{
  const f=structuredClone(bon),d=f.maquettes[0].plans;casser(d.variantes[0].plans[0],d,f.maquettes[0]);const t=memoire(),q=ouvrir(t),r=q.biblio.importer(JSON.stringify(f));
  assert.equal(r.ajoutees.length,1,String(casser));assert.equal(r.plans.length,1,String(casser));q.reprendre(r.ajoutees[0].id);
  assert.deepEqual(q.bats().map(o=>o.nom),['Bâtiment Rivière','Bâtiment Parc']);assert.equal(q.plans.total(q.plans.active).n,reste,String(casser));assert.equal(q.etat.planAbime,false);
 };
 const n=x=>x.niv[1];
 for(const casser of [x=>{n(x).murs[0].a=['x',2]},x=>{n(x).murs[0].type='<img>'},x=>{n(x).ouvertures[0].l=1e9},x=>{n(x).pieces[0].nom=12},x=>{n(x).pieces[0].log='inconnu'},x=>{n(x).meubles[0].type='constructor'},x=>{n(x).balcons='rien'},x=>{n(x).logements.push(n(x).logements[0])},
  x=>{n(x).gran.demande[0].type='T9'},x=>{n(x).gran.balcon='oui'},x=>{x.contours.pop()},x=>{x.contours[1]=[[0,0],[1,1]]},x=>{x.r=null},x=>{x.n=1.5},x=>{x.reserve={'__x':{}}},x=>{x.niv[0]=null}])essai(casser,3);
 for(const casser of [(x,d)=>{d.format=99},(x,d)=>{d.variantes='rien'},(x,d)=>{d.variantes[0].nom=''},(x,d)=>{d.variantes.push(d.variantes[0])},(x,d,m)=>{m.plans='abîmé'},(x,d,m)=>{m.plans=[1]}])essai(casser,0);
 // Un champ inconnu ne passe pas.
 const f=structuredClone(bon);f.maquettes[0].plans.variantes[0].plans[0].niv[1].murs[0].onclick='alert(1)';const t=memoire(),q=ouvrir(t);q.biblio.importer(JSON.stringify(f));assert.equal([...t.m.values()].join().includes('alert'),false);
});
test('Un plan abîmé dans le navigateur : la maquette s’ouvre et le signale',()=>{
 const {s,id}=projet(),bon=s.getItem(B.PLANS+id);
 for(const [texte,reste] of [['{',0],['null',0],[bon.replace('"T1"','"T7"'),3]]){s.setItem(B.PLANS+id,texte);const q=ouvrir(s);assert.equal(q.reprendre(id),true);assert.equal(q.etat.planAbime,true,texte.slice(0,20));assert.equal(q.bats().length,2);assert.equal(q.plans.total(q.plans.active).n,reste)}
});
test('Navigateur plein : le refus est signalé, rien n’est perdu à l’écran, et la suite s’enregistre de nouveau',()=>{
 const {s,p,id}=projet();const taille=()=>[...s.m].reduce((n,[a,b])=>n+a.length+b.length,0);
 s.place=taille()+200;s.removeItem(B.TERRAIN+id);s.place=taille()+200;
 p.plans.creerVariante(true);assert.equal(p.plans.enregistrer(),false);assert.equal(p.etat.refus,true);assert.equal(p.complete().plans.variantes.length,2);
 // Une copie qui ne tient pas avec ses plans n'est pas laissée à moitié.
 const n=s.m.size;assert.equal(p.biblio.variante(p.biblio.lire(id)),null);assert.equal(s.m.size,n);
 s.place=Infinity;assert.equal(p.plans.enregistrer(),true);assert.equal(p.etat.refus,false);const q=ouvrir(s);q.reprendre(id);assert.deepEqual(totaux(q),totaux(p));
});
test('Deux onglets : les plans suivent, et une maquette supprimée ailleurs revient avec ses plans',()=>{
 const {s,p,id}=projet(),q=ouvrir(s);q.reprendre(id);appliquer(q,q.bats()[0],2,'4/T2/41');
 assert.notDeepEqual(totaux(p),totaux(q));assert.equal(p.synchroniser(),true);assert.deepEqual(totaux(p),totaux(q));
 // Un changement en 3D dans cet onglet n'écrase pas les plans de l'autre.
 p.etat.sel=p.bats()[1].id;p.regler('nom','Tour');assert.equal(q.synchroniser(),true);assert.deepEqual(totaux(q),totaux(p));
 q.biblio.supprimer(id);assert.equal(p.synchroniser(),false);p.regler('nom','Tour 2');const z=ouvrir(s);assert.equal(z.reprendre(id),true);assert.deepEqual(totaux(z),totaux(p));
});
test('Un autre terrain ouvert ensuite commence sans plan, et l’exemple aussi',()=>{
 const {p,id}=projet();p.ouvrirTerrain(TERRAIN());assert.notEqual(p.etat.fiche.id,id);assert.equal(p.plans.commence(),false);p.poser('barre');assert.equal(p.plans.total(p.plans.active).n,0);
 p.reprendre(id);assert.equal(p.plans.total(p.plans.active).n,9);p.exemple();assert.equal(p.plans.commence(),false);
});
