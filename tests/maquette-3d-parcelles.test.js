'use strict';
/* Road book 2 : choisir un terrain à partir d'une adresse. */
const test=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const index=require('../foncier-index'),zones=require('../maquette-3d-parcelles'),terrains=require('../maquette-3d-terrain'),auth=require('../site-auth');

/* ---------- étape 1 : parcelles d'une zone ---------- */
const METRES=111195,K=Math.cos(46.7*Math.PI/180);
// Point réel, sur la limite entre Dompierre-sur-Yon (85081) et La Roche-sur-Yon (85191).
const LIMITE=[-1.4106,46.7196],CENTRE=[-1.4258,46.6701],ILE=[-2.3464,46.7193];
const autour=([x,y],dx,dy=dx)=>[x-dx/2/METRES/K,y-dy/2/METRES,x+dx/2/METRES/K,y+dy/2/METRES];
const carre=([x,y],est,nord,cote=20)=>{
 const p=(a,b)=>[x+(est+a)/METRES/K,y+(nord+b)/METRES];
 return{type:'Polygon',coordinates:[[p(0,0),p(cote,0),p(cote,cote),p(0,cote),p(0,0)]]};
};
/* Cadastre d'essai : une base en mémoire par commune, sans téléchargement. */
function cadastre(communes){
 return code=>{
  const c=communes[code];
  if(!c||c.panne)throw Error('Cadastre HTTP 503');
  const db=new DatabaseSync(':memory:');index.create(db);const ajoute=index.insert(db,code);
  for(const [id,geometry,contenance] of c.parcelles)ajoute({type:'Feature',properties:{id:code+id,contenance},geometry});
  return{db,meta:{code,version:c.date||'2026-09-01'},stale:!!c.ancien};
 };
}
const options=communes=>{const lit=cadastre(communes);return{preparer:async code=>lit(code),local:()=>null}};

test('Zone de carte : invalide refusée, trop grande renvoie à « zoomer »',()=>{
 for(const x of ['','1,2,3','a,b,c,d','-1.4,,-1.3,46.7','-1.3,46.6,-1.4,46.7'])assert.throws(()=>zones.lire(x),{status:422,message:'Zone de carte invalide.'},x);
 assert.equal(zones.lire(autour(CENTRE,1199).join(',')).length,4);
 for(const [dx,dy] of [[1210,300],[300,1210]])assert.throws(()=>zones.lire(autour(CENTRE,dx,dy).join(',')),{status:422,message:'Zoomer pour voir les parcelles.'});
});
test('Communes d’une zone : une seule au centre, deux sur la limite, aucune hors du 44 et du 85',()=>{
 assert.deepEqual(zones.communesDe(autour(CENTRE,400)),['85191']);
 assert.deepEqual(zones.communesDe(autour(LIMITE,200)),['85081','85191']);
 assert.deepEqual(zones.communesDe(autour(ILE,400)),['85113'],'L’Île-d’Yeu');
 assert.deepEqual(zones.communesDe(autour([-1.555,47.2178],400)),['44109'],'Nantes');
 assert.deepEqual(zones.communesDe(autour([2.3522,48.8566],400)),[],'Paris');
});
test('Parcelles d’une zone : référence, contenance, contour, date et état du cadastre',async()=>{
 const o=options({85191:{parcelles:[['000AM0009',carre(CENTRE,0,0),108],['000AM0010',carre(CENTRE,20,0),null],['000AM0011',carre(CENTRE,900,0),50]]}});
 const r=await zones.zone({emprise:autour(CENTRE,300)},o);
 assert.deepEqual(r.communes,[{code:'85191',nom:'La Roche-sur-Yon',date:'2026-09-01',etat:'a_jour'}]);
 assert.deepEqual(r.parcelles.map(p=>[p.id,p.surface_m2]),[['85191000AM0009',108],['85191000AM0010',null]]);
 assert.equal(r.parcelles[0].geometry.type,'Polygon');
});
test('Deux communes : parcelles des deux, et commune en panne nommée sans bloquer l’autre',async()=>{
 const a={parcelles:[['000ZP0001',carre(LIMITE,-30,0),400]]},b={parcelles:[['000YA0001',carre(LIMITE,10,0),400]],ancien:true};
 const deux=await zones.zone({emprise:autour(LIMITE,200)},options({85081:a,85191:b}));
 assert.deepEqual(deux.parcelles.map(p=>p.id),['85081000ZP0001','85191000YA0001']);
 assert.deepEqual(deux.communes.map(c=>c.etat),['a_jour','ancien']);
 const une=await zones.zone({emprise:autour(LIMITE,200)},options({85081:a,85191:{panne:true}}));
 assert.deepEqual(une.parcelles.map(p=>p.id),['85081000ZP0001']);
 assert.deepEqual(une.communes[1],{code:'85191',nom:'La Roche-sur-Yon',date:null,etat:'indisponible'});
});
test('Lecture rapide : nomme les communes à charger sans rien télécharger',async()=>{
 const lit=cadastre({85081:{parcelles:[['000ZP0001',carre(LIMITE,-30,0),400]]}});
 const r=await zones.zone({emprise:autour(LIMITE,200),rapide:true},{local:code=>code==='85081'?lit(code):null,preparer:()=>assert.fail('aucun téléchargement attendu')});
 assert.deepEqual(r.communes.map(c=>[c.nom,c.etat]),[['Dompierre-sur-Yon','a_jour'],['La Roche-sur-Yon','a_charger']]);
 assert.equal(r.parcelles.length,1);
});
test('Cadastre ancien : une mise à jour ratée n’est pas retentée à chaque déplacement',async()=>{
 const lit=cadastre({85113:{parcelles:[['000AP1179',carre(ILE,0,0),318]],ancien:true}});let essais=0;
 const o={local:lit,preparer:async code=>{essais++;return lit(code)}};
 for(let i=0;i<3;i++)assert.equal((await zones.zone({emprise:autour(ILE,300)},o)).communes[0].etat,'ancien');
 assert.equal(essais,1);
});
test('Plus de 1 500 parcelles : demander de zoomer, jamais de liste coupée',async()=>{
 const n=k=>Array.from({length:k},(_,i)=>['000AM'+String(i+1).padStart(4,'0'),carre(CENTRE,(i%40)*2-40,Math.floor(i/40)*2-40,1.5),2]);
 assert.equal((await zones.zone({emprise:autour(CENTRE,300)},options({85191:{parcelles:n(1500)}}))).parcelles.length,1500);
 await assert.rejects(zones.zone({emprise:autour(CENTRE,300)},options({85191:{parcelles:n(1501)}})),{status:422,message:'Zoomer pour voir les parcelles.'});
});
test('Terrain sur deux communes : chaque commune est lue dans les références',async()=>{
 assert.deepEqual(terrains.lire('','85081000ZP0001,85191000YA0001'),['85081000ZP0001','85191000YA0001']);
 assert.throws(()=>terrains.lire('85081','85081000ZP0001,85191000YA0001'),{status:422},'ancien format : une seule commune');
 assert.throws(()=>terrains.lire('','75101000AA0001'),{status:422});
 const communes={85081:{parcelles:[['000ZP0001',carre(LIMITE,-20,0),400],['000ZP0002',carre(LIMITE,-40,0),400]]},85191:{parcelles:[['000YA0001',carre(LIMITE,0,0),390]]}};
 const r=await terrains.terrain({ids:['85191000YA0001','85081000ZP0001']},options(communes));
 assert.equal(r.commune,'Dompierre-sur-Yon et La Roche-sur-Yon');
 assert.deepEqual(r.parcelles.map(p=>p.id).sort(),['85081000ZP0001','85191000YA0001']);
 assert.deepEqual(r.voisines.map(p=>p.id),['85081000ZP0002']);
 // Terrain dans une seule commune : les voisines de l'autre côté de la limite sont là aussi.
 const seul=await terrains.terrain({ids:['85081000ZP0001']},options(communes));
 assert.equal(seul.commune,'Dompierre-sur-Yon');assert.deepEqual(seul.voisines.map(p=>p.id).sort(),['85081000ZP0002','85191000YA0001']);
 // Commune voisine en panne : le terrain s'ouvre, la panne est nommée. Commune du terrain en panne : refus clair.
 const panne={...communes,85191:{panne:true}};
 assert.deepEqual((await terrains.terrain({ids:['85081000ZP0001']},options(panne))).communes.map(c=>c.etat),['a_jour','indisponible']);
 await assert.rejects(terrains.terrain({ids:['85081000ZP0001','85191000YA0001']},options(panne)),{status:503,message:'Le cadastre de La Roche-sur-Yon ne répond pas.'});
});
test('Parcelles très éloignées : les communes du trajet ne sont pas téléchargées',async()=>{
 const lus=[],lit=cadastre({85191:{parcelles:[['000AM0009',carre(CENTRE,0,0),108]]},85113:{parcelles:[['000AP1179',carre(ILE,0,0),318]]}});
 const r=await terrains.terrain({ids:['85191000AM0009','85113000AP1179']},{local:()=>null,preparer:async code=>{lus.push(code);return lit(code)}});
 assert.deepEqual(lus.sort(),['85113','85191']);assert.equal(r.parcelles.length,2);assert.equal(r.voisines_limitees,true);
});
test('Mot de passe : service des parcelles et nouvelle page toujours protégés',t=>{
 const avant={...process.env};t.after(()=>{process.env=avant});
 process.env.ATLAS_PUBLIC_ACCESS='true';process.env.ATLAS_PRIVE_MOT_DE_PASSE='secret-de-test-assez-long';
 for(const url of ['/api/maquette-3d/parcelles?emprise=1,2,3,4','/maquette-3d/terrain.html','/maquette-3d%2Fterrain.html','/maquette-3d/choix-terrain.js']){
  let code=200;auth.allow({url,method:'GET',headers:{}},{writeHead:c=>{code=c},setHeader(){},end(){}});assert.equal(code,401,url);
 }
});

/* ---------- étapes 2 et 3 : adresse, carte et sélection ---------- */
const choix=require('../public/maquette-3d/choix-terrain'),reel=require('../public/maquette-3d/terrain-reel');
const {aire}=require('../public/maquette-3d/geometrie'),projets=require('../public/maquette-3d/projet');
const lue=(id,g,m)=>choix.parcelle({id,surface_m2:m,geometry:g});
const metres=(c,q)=>c.map(reel.repere(q)),proche=(a,b,ecart)=>assert.ok(Math.abs(a-b)<=ecart,a+' au lieu de '+b);

test('Adresse : zoom et message selon la précision',()=>{
 assert.deepEqual(choix.precision('housenumber'),{zoom:19,message:''});
 for(const t of ['street','locality'])assert.deepEqual(choix.precision(t),{zoom:18,message:'Numéro non trouvé : la carte est centrée sur la rue.'});
 assert.deepEqual(choix.precision('municipality'),{zoom:14,message:'Zoomer jusqu’au terrain pour voir les parcelles.'});
});
test('Zones demandées : jamais trop grandes pour le service, et tout l’écran est couvert',()=>{
 for(const [dx,dy,n] of [[300,200,1],[1000,800,1],[1300,700,2],[2600,1400,6]]){
  const vue=autour(CENTRE,dx,dy),z=choix.decouper(vue);assert.equal(z.length,n,dx+' × '+dy);
  for(const e of z)assert.equal(zones.lire(e.join(',')).length,4);
  assert.ok(choix.contient([Math.min(...z.map(e=>e[0])),Math.min(...z.map(e=>e[1])),Math.max(...z.map(e=>e[2])),Math.max(...z.map(e=>e[3]))],vue));
 }
 const [z]=choix.decouper(autour(CENTRE,300,200));assert.ok(choix.contient(z,autour(CENTRE,440,290)),'marge pour les petits déplacements');
 choix.decouper(autour(CENTRE,300,200),0)[0].forEach((v,i)=>proche(v,autour(CENTRE,300,200)[i],1e-6));
});
test('Clic : la parcelle sous le point, jamais celle qui entoure un trou',()=>{
 const grand=carre(CENTRE,-50,-50,100),trou=carre(CENTRE,-10,-10,20),anneau=lue('85191000AM0001',{type:'Polygon',coordinates:[grand.coordinates[0],trou.coordinates[0]]},9600),dedans=lue('85191000AM0002',trou,400);
 const p=(x,y)=>[CENTRE[0]+x/METRES/K,CENTRE[1]+y/METRES],l=[anneau,dedans];
 assert.equal(choix.trouver(l,p(30,0)).id,'85191000AM0001');assert.equal(choix.trouver(l,p(0,0)).id,'85191000AM0002');
 assert.equal(choix.trouver([anneau],p(0,0)),undefined);assert.equal(choix.trouver(l,p(80,0)),undefined);
 for(const x of l)assert.equal(choix.trouver([x],choix.etiquette(x)),x,'le numéro est écrit dans la parcelle');
});
test('Sélection : ajouter, retirer, 30 parcelles au plus, contenance manquante signalée',()=>{
 const s=choix.creerSelection(),p=i=>lue('85191000AM'+String(i).padStart(4,'0'),carre(CENTRE,i*20,0),i===3?null:400);
 assert.deepEqual(s.resume(),{nombre:0,total:0,inconnues:[],contours:[]},'aucune parcelle choisie d’avance');
 assert.equal(s.basculer(p(1)),'ajoutee');assert.equal(s.basculer(p(2)),'ajoutee');assert.equal(s.basculer(p(3)),'ajoutee');
 let r=s.resume();assert.deepEqual([r.nombre,r.total,r.inconnues,r.contours.length],[3,800,['AM 3'],1]);
 assert.equal(s.basculer(p(2)),'retiree');assert.equal(s.resume().contours.length,2,'terrain en deux morceaux');
 for(let i=4;i<32;i++)assert.equal(s.basculer(p(i)),'ajoutee');
 assert.equal(s.basculer(p(40)),'limite');assert.equal(s.ids().length,30);
 assert.equal(s.basculer(p(1)),'retiree','une parcelle peut toujours être retirée');
});
test('Contour de la carte et terrain de la maquette : exactement les mêmes',()=>{
 const g=[carre(CENTRE,0,0,20),carre(CENTRE,20.2,0,20),carre(CENTRE,0,20,20)],ids=['85191000AM0003','85191000AM0001','85191000AM0002'];
 const s=choix.creerSelection();ids.forEach((id,i)=>s.basculer(lue(id,g[i],400)));
 const t=reel.preparer({code_insee:'85191',commune:'La Roche-sur-Yon',parcelles:ids.map((id,i)=>({id,surface_m2:400,geometry:g[i]})),voisines:[],cadastre:{}});
 const p=projets.creer();p.ouvrirTerrain(t);
 const carte=s.resume().contours,maquette=p.terrains().map(o=>o.pts);
 assert.equal(carte.length,1);assert.equal(maquette.length,1);
 metres(carte[0],t.centre).forEach((q,i)=>{proche(q[0],maquette[0][i][0],.002);proche(q[1],maquette[0][i][1],.002)});
 const somme=t.parcelles.slice(0,3).reduce((a,x)=>a+aire(x.ps[0][0]),0);proche(aire(maquette[0]),somme+4,.5); // plus la fente de 20 cm

});

/* ---------- étape 4 : validation et changement de terrain ---------- */
const memoire=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
const terrain=(ids,adresse)=>({...reel.preparer({code_insee:ids[0].slice(0,5),commune:'La Roche-sur-Yon',parcelles:ids.map((id,i)=>({id,surface_m2:400,geometry:carre(CENTRE,i*20,0)})),voisines:[{id:'85191000AM0099',surface_m2:400,geometry:carre(CENTRE,0,20)}],cadastre:{date:'2026-09-01'}}),adresse});
const A='85191000AM0001',B='85191000AM0002',NAPOLEON={texte:'10 Place Napoléon 85000 La Roche-sur-Yon',commune:'La Roche-sur-Yon'};
test('Maquette enregistrée : même périmètre reconnu, adresse gardée, dessin retrouvé',()=>{
 const s=memoire(),creer=()=>projets.creer({stockage:()=>s}),p=creer();
 assert.equal(p.reprendre(),false);p.ouvrirTerrain(terrain([A,B],NAPOLEON));
 assert.deepEqual(p.etat.hist,[],'« Annuler » ne ramène pas l’exemple fictif');
 p.poser('barre');
 const q=creer();assert.equal(q.reprendre(),true);
 assert.equal(q.site().adresse.texte,NAPOLEON.texte);assert.equal(q.bats().length,1);
 assert.ok(q.memePerimetre([B,A]));assert.ok(!q.memePerimetre([A]));assert.ok(!q.memePerimetre([]));
 // L'outil « Parcelles » de la maquette ajoute une voisine : c'est ce périmètre-là qui compte ensuite.
 q.basculerParcelle(2);assert.deepEqual(q.parcelles().sort(),[A,B,'85191000AM0099']);assert.ok(!q.memePerimetre([A,B]));
 q.situer({...NAPOLEON,texte:'12 Place Napoléon 85000 La Roche-sur-Yon'});
 const r=creer();r.reprendre();assert.equal(r.site().adresse.texte,'12 Place Napoléon 85000 La Roche-sur-Yon');assert.equal(r.parcelles().length,3);
});
test('Ouvrir un autre terrain : le dessin est remplacé, « Annuler » le rend',()=>{
 const s=memoire(),p=projets.creer({stockage:()=>s});
 p.ouvrirTerrain(terrain([A,B],NAPOLEON));p.poser('barre');p.basculerParcelle(2);
 // Même clé d'ouverture que la maquette enregistrée, mais Simon a demandé un terrain neuf.
 p.ouvrirTerrain(terrain([A,B],null),{garder:false});
 assert.equal(p.bats().length,0);assert.deepEqual(p.parcelles().sort(),[A,B]);assert.equal(JSON.parse(s.getItem('atlas-maquette-3d-terrain-v1')).adresse,null);
 p.annuler();assert.equal(p.bats().length,1);
});
test('Vue de départ : habituelle si elle est dégagée, sinon d’un autre côté ou plus haut',()=>{
 const {regard}=require('../public/maquette-3d/calculs'),boite=(x,y,l,p,h)=>({h,ps:[[[[x,y],[x+l,y],[x+l,y+p],[x,y+p]]]]});
 const sol=[[[-6,-5],[6,-5],[6,5],[-6,5]]]; // petit terrain de centre-ville, 12 × 10 m
 assert.deepEqual(regard(sol,[],0),{az:0,pol:.92});
 assert.deepEqual(regard(sol,[boite(-6,60,12,10,9)],0),{az:0,pol:.92},'immeuble loin derrière');
 assert.deepEqual(regard(sol,[boite(-30,-19,60,14,12)],0),{az:Math.PI/2,pol:.92},'immeuble devant : regarder d’un autre côté');
 const cour=[boite(-30,-19,60,14,12),boite(-30,5,60,14,12),boite(-20,-5,14,10,12),boite(6,-5,14,10,12)];
 assert.ok(regard(sol,cour,0).pol<=.5,'cour fermée : vue plongeante');
});
