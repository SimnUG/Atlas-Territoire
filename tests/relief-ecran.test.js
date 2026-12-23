'use strict';
/* Road book 8, étape 2 : le relief à l'écran. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs');
const {creer:creerProjet}=require('../public/maquette-3d/projet'),R=require('../public/maquette-3d/relief'),{relief,terrain,projet}=require('./exemples/relief-exemple');
const lire=f=>fs.readFileSync('public/maquette-3d/'+f,'utf8'),page=fs.readFileSync('public/maquette-3d.html','utf8');
const memoire=()=>{const m=new Map();return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
const ouvrir=()=>{const s=memoire(),p=creerProjet({stockage:()=>s});p.ouvrirTerrain(structuredClone(terrain));return p};
const garnir=p=>{for(const o of projet())p.etat.S.objs.push(o);p.valider();return p};

test('La page : deux cases de plus, cochées, et les fichiers du relief à leur place',()=>{
 for(const [i,t] of [['c_alt','Altitudes du terrain'],['c_courbes','Courbes de niveau']])assert.ok(page.includes(`<label><input type="checkbox" id="${i}" checked>${t}</label>`),i);
 const l=[...page.matchAll(/<script src="\/maquette-3d\/([\w-]+)\.js"/g)].map(m=>m[1]),avant=(a,b)=>assert.ok(l.indexOf(a)>=0&&l.indexOf(a)<l.indexOf(b),a+' avant '+b);
 avant('relief','projet');avant('scene','relief-scene');avant('relief-scene','cotes');avant('panneau','relief-panneau');avant('relief-panneau','relief-coupe');avant('relief-coupe','page');
 const v=fs.readFileSync('scripts/check-syntax.js','utf8');for(const f of ['relief-scene','relief-panneau','relief-coupe'])assert.ok(v.includes(`public/maquette-3d/${f}.js`),f);
 assert.ok(page.includes('/maquette-3d/relief.css'));
});
test('Les messages sont ceux du road book, mot pour mot',()=>{
 const p=lire('relief-panneau.js');
 for(const t of ['Altitudes indisponibles ici : le terrain reste plat.','Le relief n’a pas pu être chargé. La maquette reste utilisable en terrain plat.','Altitudes de l’IGN, en mètres au-dessus du niveau de la mer. Le projet garde la surface à plat, celle du cadastre.','>Terrain plat<','>Relief<','>Coupe<','Dénivelé <b>','· Pente <b>'])assert.ok(p.includes(t),t);
 const c=lire('relief-coupe.js');for(const t of ['>Dans la pente<','>En travers<','Déplacer','>Fermer<','Terre enlevée','Terre ajoutée','Sol à '])assert.ok(c.includes(t),t);
});
test('Un nouveau terrain demande le relief ; il reste plat tant que ses altitudes ne sont pas là',()=>{
 const p=ouvrir();assert.equal(p.etat.S.relief,true);assert.equal(p.relief.actif(),false);assert.equal(p.etat.hist.length,0);
 p.poserRelief(terrain.id,relief);assert.equal(p.relief.actif(),true);assert.equal(p.etat.hist.length,0,'rien à annuler');
});
test('Plat, relief, plat : aucune surface ni aucun réglage ne change, et chaque pas s’annule',()=>{
 const p=garnir(ouvrir());p.poserRelief(terrain.id,relief);const b=p.bats()[0];b.alt=20.5;b.hj=3;p.etat.S.rdj={h:2.2,long:12};p.valider();
 const objets=JSON.stringify([p.etat.S.objs,p.etat.S.rdj]),b0=p.bilan(),surfaces=JSON.stringify([b0.terrain,b0.emprise,b0.plancher,b0.habitable]);const n=p.etat.hist.length;
 p.montrerRelief(false);assert.equal(p.relief.actif(),false);assert.equal(JSON.stringify([p.etat.S.objs,p.etat.S.rdj]),objets,'réglages mis de côté, jamais effacés');const b1=p.bilan();assert.equal(JSON.stringify([b1.terrain,b1.emprise,b1.plancher,b1.habitable]),surfaces);
 assert.equal(p.etat.hist.length,n+1);p.annuler();assert.equal(p.relief.actif(),true);p.retablir();assert.equal(p.relief.actif(),false);p.montrerRelief(true);assert.equal(JSON.stringify([p.etat.S.objs,p.etat.S.rdj]),objets);
});
test('Tout effacer pour recommencer garde le choix du relief',()=>{const p=garnir(ouvrir());p.poserRelief(terrain.id,relief);p.vider();assert.equal(p.etat.S.relief,true)});
test('Au-delà des points relevés, l’altitude n’est pas inventée : le terrain redevient plat',()=>{
 const p=ouvrir();p.poserRelief(terrain.id,relief);const s=p.relief.sol(),[x0,y0,x1,y1]=s.cadre;assert.equal(s.connu([x1+1,y1]),false);assert.equal(s.connu([x0,y0]),true);
 const t=p.terrains()[0];t.pts=[[0,0],[x1+30,0],[x1+30,20],[0,20]];p.valider();assert.equal(p.relief.actif(),false);p.annuler();assert.equal(p.relief.actif(),true);
});
test('Un voisin monte jusqu’à l’altitude de sa gouttière ; sans elle, il garde sa hauteur ; sans hauteur, il reste à plat',()=>{
 const p=ouvrir();p.poserRelief(terrain.id,relief);const c=[[30,0],[40,0],[40,10],[30,10]],sol=c.map(p.relief.alt),bas=Math.min(...sol),moyen=sol.reduce((a,b)=>a+b,0)/4;
 assert.deepEqual(p.relief.voisin({h:6,toit:bas+7.4},c),{bas,haut:bas+7.4});assert.ok(Math.abs(p.relief.voisin({h:6},c).haut-moyen-6)<1e-9);assert.equal(p.relief.voisin({h:null},c),null);
 assert.ok(Math.abs(p.relief.voisin({h:6,toit:bas-20},c).haut-moyen-6)<1e-9,'une altitude de toit sous le sol est une erreur de saisie');
});
test('Ce que la maquette demande couvre le terrain et tous les voisins affichés',()=>{
 const p=ouvrir(),c=R.cadres(p.terrains().map(t=>t.pts),p.voisins().dessines),dedans=(q,[a,b,d,e])=>q[0]>=a&&q[0]<=d&&q[1]>=b&&q[1]<=e;
 for(const t of p.terrains())for(const q of t.pts)assert.ok(dedans(q,c.terrain)&&dedans(q,c.tout));for(const v of p.voisins().dessines)for(const [k] of v.ps)for(const q of k)assert.ok(dedans(q,c.tout));
});
test('Une mesure prise en relief le reste après enregistrement',()=>{
 const p=ouvrir();p.poserRelief(terrain.id,relief);p.etat.S.mes.push({a:[0,0,1.2],b:[4,0,.8],r:true},{a:[0,0,0],b:[3,0,0]});p.valider();
 const B=require('../public/maquette-3d/bibliotheque'),f=B.controler(JSON.parse(JSON.stringify(p.complete())));assert.deepEqual(f.S.mes,[{a:[0,0,1.2],b:[4,0,.8],r:true},{a:[0,0,0],b:[3,0,0]}]);assert.equal(f.S.relief,true);
});
