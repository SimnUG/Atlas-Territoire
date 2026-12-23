'use strict';
/* Road book 8, étape 3 : les bâtiments dans la pente. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs');
const {creer:creerProjet}=require('../public/maquette-3d/projet'),K=require('../public/maquette-3d/calculs'),F=require('../public/maquette-3d/facades'),St=require('../public/maquette-3d/styles'),L=require('../public/maquette-3d/plans'),C=require('../public/maquette-3d/plan-calculs'),{relief,terrain,projet}=require('./exemples/relief-exemple');
const lire=f=>fs.readFileSync('public/maquette-3d/'+f,'utf8');
const memoire=()=>{const m=new Map();return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
const ouvrir=()=>{const s=memoire(),p=creerProjet({stockage:()=>s});p.ouvrirTerrain(structuredClone(terrain));for(const o of projet())p.etat.S.objs.push(o);p.poserRelief(terrain.id,relief);p.etat.sel=p.bats()[0].id;p.valider();return p};
const trianguler=p=>Array.from({length:p.length-2},(_,i)=>[0,i+1,i+2]);
const bat=(plus={})=>({id:1,kind:'bat',pts:[[0,0],[20,0],[20,12],[0,12]],n:2,h1:3,h:2.8,z0:0,toit:'plat',ret:2,pente:35,...plus}),style=St.complet({style:{id:'blanche'}});
const dessiner=(o,r,plan=null)=>F.construire(o,plan,C.lire,style,trianguler,r),hauteurs=l=>l?l.p.filter((_,i)=>i%3===1):[],bornes=l=>[Math.min(...hauteurs(l)),Math.max(...hauteurs(l))];

test('Altitude : saisie, plus et moins 10 cm, trois raccourcis, et chaque pas s’annule',()=>{
 const p=ouvrir(),b=()=>p.relief.batiment(p.choisi()),o=()=>p.choisi(),depart=b().rdc;assert.equal(o().alt,undefined);
 assert.equal(p.reglerPente('monter',.1),true);assert.equal(o().alt,Math.round((depart+.1)*100)/100);p.reglerPente('monter',-.1);p.reglerPente('monter',-.1);assert.ok(Math.abs(b().rdc-depart+.1)<1e-9);
 p.reglerPente('haut');assert.equal(o().alt,undefined,'il suit de nouveau le point haut du sol');p.reglerPente('milieu');assert.ok(Math.abs(o().alt-b().milieu)<=.0251);p.reglerPente('bas');assert.ok(Math.abs(o().alt-b().bas)<=.0251);
 assert.equal(p.reglerPente('alt',20.35),true);assert.equal(o().alt,20.35);const n=p.etat.hist.length;for(const v of [null,500.5,b().haut+13,b().bas-13])assert.equal(p.reglerPente('alt',v),false,String(v));assert.equal(o().alt,20.35);assert.equal(p.etat.hist.length,n,'un refus ne s’annule pas');
 p.annuler();assert.ok(Math.abs(o().alt-b().bas)<=.0251);p.retablir();assert.equal(o().alt,20.35);
});
test('Sans altitude choisie le bâtiment suit le terrain ; avec une altitude choisie elle ne bouge plus',()=>{
 const p=ouvrir(),o=p.choisi(),avant=p.relief.batiment(o).rdc,pousser=()=>{o.pts=o.pts.map(([x,y])=>[x-6,y-6]);p.valider()};pousser();const apres=p.relief.batiment(o).rdc;assert.notEqual(apres,avant);
 assert.ok(apres>=p.relief.batiment(o).haut&&apres-p.relief.batiment(o).haut<.0501);p.reglerPente('alt',20);pousser();assert.equal(p.relief.batiment(o).rdc,20);
});
test('En terrain plat, aucun réglage de la pente ne passe',()=>{const p=ouvrir();p.montrerRelief(false);const avant=JSON.stringify(p.etat.S);for(const c of ['haut','bas','milieu'])assert.equal(p.reglerPente(c),false);assert.equal(p.reglerPente('alt',20),false);assert.equal(JSON.stringify(p.etat.S),avant)});
test('Les noms des niveaux suivent la pente, sans toucher aux surfaces ni aux numéros',()=>{
 const p=ouvrir(),o=p.choisi(),R=p.relief,bilan=()=>JSON.stringify({...p.bilan(),rdjLibre:0}),surfaces=bilan();assert.deepEqual([0,1,2].map(i=>R.nomNiveau(o,i)),['RDC','R+1','Attique']);
 p.reglerPente('bas');assert.deepEqual([0,1,2].map(i=>R.nomNiveau(o,i)),['RDJ','RDC','Attique']);assert.equal(bilan(),surfaces);assert.equal(p.bilan().rdjLibre,0);
 o.sous=1;p.valider();assert.equal(R.nomNiveau(o,-1),'Sous-sol');const r=p.relief.batiment(o);assert.equal(r.lui,true);
 p.etat.S.rdj={long:200};p.valider();assert.equal(R.batiment(o).sousSol,true);assert.deepEqual([-1,0,1].map(i=>R.nomNiveau(o,i)),['Sous-sol −1','Sous-sol','RDC'],'deux niveaux ne portent pas le même nom');
 p.montrerRelief(false);assert.deepEqual([-1,0,1,2].map(i=>R.nomNiveau(o,i)),['Sous-sol','RDC','R+1','Attique']);
});
test('Les noms affichés viennent tous du même calcul',()=>{for(const [f,r] of [['panneau.js',/R\.nomNiveau\(o,e\.iv\)/],['plan-etat.js',/M\.projet\.relief\.nomNiveau\(objet\(\),i\)/],['relief-coupe.js',/R\.nomNiveau\(o,i\)/]])assert.match(lire(f),r,f)});
test('Façades : sur un sol plat au niveau du rez-de-chaussée, rien ne change',()=>{
 const a=dessiner(bat(),null),b=dessiner(bat(),{rdj:0,seuil:2.5,sol:()=>0});assert.deepEqual(b.lots,a.lots);assert.deepEqual(b.traits,a.traits);assert.deepEqual(b.compte,a.compte);
});
test('Façades : pas de fenêtre indicative là où le mur est enterré',()=>{
 // Le sol monte de l'ouest vers l'est, de 0 à 4 m : le rez-de-chaussée se perd dans la terre.
 const sol=([x])=>x/5,o=bat(),r=dessiner(o,{rdj:0,seuil:2.5,sol}),plat=dessiner(o,null);assert.ok(hauteurs(r.lots.indicatif).length<hauteurs(plat.lots.indicatif).length);
 const p=r.lots.indicatif.p;for(let i=0;i<p.length;i+=3)if(p[i+1]<3)assert.ok(3-sol([p[i]])>=2.44,'dégagée de 2,50 m, à 5 cm près');assert.deepEqual(r.lots.mur,plat.lots.mur,'les murs ne changent pas');
});
test('Façades : le RDJ ajouté est un vrai niveau, avec ses fenêtres du côté dégagé, sans changer les autres',()=>{
 const o=bat(),sol=([x])=>-2.8+x*.14,sans=dessiner(o,null),r=dessiner(o,{rdj:2.8,seuil:2.5,sol});assert.deepEqual(bornes(sans.lots.mur),[0,5.8]);assert.deepEqual(bornes(r.lots.mur),[-2.8,5.8]);assert.equal(r.compte.sansPlan,3);
 const p=r.lots.indicatif.p,bas=[];for(let i=0;i<p.length;i+=3)if(p[i+1]<0)bas.push(p[i]);assert.ok(bas.length);assert.ok(Math.max(...bas)<4,'aucune fenêtre dans la terre');
});
test('Façades : un balcon du plan au-dessus de la pente garde son garde-corps, une terrasse au sol n’en a pas',()=>{
 const o=bat({n:1}),plan=L.neuf(o);plan.niv[0].murs.push({id:'m',type:'cloison',a:[8,1],b:[8,11]});plan.niv[0].balcons.push({id:'b1',mur:'f0',d:4,l:3,p:1.5,log:null},{id:'b2',mur:'f0',d:16,l:3,p:1.5,log:null});
 assert.equal(dessiner(o,null,plan).lots.garde,undefined,'en terrain plat, deux terrasses');
 const r=dessiner(o,{rdj:0,seuil:2.5,sol:([x])=>x<10?-3:0},plan);assert.equal(r.compte.balcons,2);const x=r.lots.garde.p.filter((_,i)=>i%3===0);assert.ok(x.length&&Math.max(...x)<6,'seul le balcon du côté bas');
});
test('L’onglet « Pente » : ses champs et ses mots, et sa place après « Surfaces »',()=>{
 const p=lire('relief-pente.js');for(const t of ['Côté haut','Milieu','Côté bas','Façades du RDJ','Façades du niveau bas','Hauteur depuis le vrai sol','Terrassement estimé','Terre à enlever','Terre à ajouter','Vide à remblayer','Sous l’emprise seulement, sans les fondations, les talus ni les accès.','En partie enterrée'])assert.ok(p.includes(t),t);
 assert.ok(fs.readFileSync('scripts/check-syntax.js','utf8').includes('public/maquette-3d/relief-pente.js'));
});
