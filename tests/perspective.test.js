'use strict';
/* Road book « Perspective » : ce que l'image montre, où l'on peut marcher, les vues gardées, le chargement. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const D='../public/maquette-3d/',M=require(D+'projet'),B=require(D+'bibliotheque'),G=require(D+'geometrie'),C=require(D+'calculs'),L=require(D+'plans'),PC=require(D+'plan-calculs'),PT=require(D+'perspective-terrain');
const lire=f=>fs.readFileSync('public/maquette-3d/'+f,'utf8');
const stockage=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i],get length(){return m.size},m}};
/* L'exemple du fichier de référence, avec ses plans. Il ne sert qu'aux tests. */
const EXEMPLE=JSON.parse(fs.readFileSync('tests/fixtures/perspective-exemple.json','utf8'));
function ouvrir(f=EXEMPLE,s=stockage()){
 const P=M.creer({stockage:()=>s}),r=P.biblio.importer(B.exporter([{id:'exempleref00',...f}]));assert.equal(r.ajoutees.length,1);
 assert.ok(P.reprendre(r.ajoutees[0].id));return{P,s};
}
const photo=P=>JSON.stringify([P.etat.S,P.plans.donnees(),P.etat.fiche,P.etat.hist.length,P.etat.futur.length]);
const image='data:image/jpeg;base64,'+'A'.repeat(4000)+'==';
const vue=(id,o={})=>({id,nom:'Vue 1',date:'2026-12-23T10:00:00.000Z',p:[-8.7,-6.2],z:1.65,cap:.9,tang:.1,focale:28,droit:true,h:17.5,nu:'nuages',format:'16:9',taille:1920,decor:{arbres:true,haies:true,personnes:true,voitures:false,voisins:true},image,...o});

test('Les chiffres de l’exemple sont ceux du road book, avant et après la perspective',()=>{
 const {P}=ouvrir(),avant=photo(P),t0=C.totaux(P.etat.S.objs,P.ratio());
 const t=PT.creer(P);t.lieux();let p=[-8.7,-6.2];for(let i=0;i<50;i++)p=t.avancer(p,i,1);
 assert.equal(photo(P),avant,'regarder et marcher ne change rien');assert.deepEqual(C.totaux(P.etat.S.objs,P.ratio()),t0);
 assert.deepEqual([Math.round(t0.terrain),Math.round(t0.emprise/t0.terrain*100),C.enM2(t0.plancher),C.enM2(t0.habitable),P.etat.S.objs.filter(o=>o.kind==='parking').reduce((s,o)=>s+C.places(o).cases.length,0)].map(x=>String(x).replace(/\s/g,' ')),['2829','36','3 172,5 m²','2 950,4 m²','10']);
 const plan=P.plans.total(P.plans.variantes.find(v=>v.nom==='A, balcons dehors'));assert.deepEqual([Math.round(plan.s),plan.n],[2167,43]);
});

test('Portes, balcons et façades : ceux du plan 2D, pour chaque variante',()=>{
 const {P}=ouvrir();assert.ok(P.plans.variantes.length>1);
 for(const v of P.plans.variantes){
  P.plans.activer(v);const f=PT.facades(P);let portes=0,balcons=0;
  for(const o of P.bats()){
   if(!P.plans.active.plans.get(o.id)?.niv.some(L.dessine))continue;const plan=P.plans.vue(P.plans.active,o).p;
   plan.niv.forEach((n,i)=>{if(!L.dessine(n)||o.toit==='pente'&&i===o.n)return;const murs=new Set(PC.facades(plan.contours[i]).map(m=>m.id));balcons+=n.balcons.filter(b=>murs.has(b.mur)).length;if(!i)portes+=n.ouvertures.filter(q=>q.type==='porte'&&murs.has(q.mur)).length});
  }
  assert.equal(f.portes.length,portes,v.nom);assert.equal(f.pots.length,balcons,v.nom);
 }
 // Une seule fonction dessine les façades : la même, avec le même plan et le même style, en 3D et en perspective.
 const code=lire('rendu-reel.js');assert.match(code,/F\.construire\(o,planDe\(o\),P\.lire,s,trianguler,M\.auPied\(o\)\)/);assert.match(code,/const planDe=o=>\{const b=P\.active\.plans\.get\(o\.id\);return b\?\.niv\.some\(L\.dessine\)[^}]*\?P\.vue\(P\.active,o\)\.p:null\}/);
 assert.match(lire('peau.js'),/F\.construire\(o,plan,P\.lire,s,trianguler,relief\)/);assert.match(code,/s=S\.complet\(o\)/);
});

test('On ne se place pas dans un bâtiment, et on ne le traverse pas',()=>{
 const {P}=ouvrir(),t=PT.creer(P),murs=[...P.bats().map(o=>[o.pts]),...P.voisins().dessines.filter(v=>v.h).flatMap(v=>v.ps)],dedans=p=>murs.some(([c,...trous])=>G.dans(p,c)&&!trous.some(h=>G.dans(p,h)));
 for(const [c] of murs)assert.equal(t.libre(G.centre(c)),G.dans(G.centre(c),c)?false:t.libre(G.centre(c)));
 let n=1;const hasard=()=>(n=n*16807%2147483647)/2147483647;
 for(let k=0;k<60;k++){
  let p=[-9,-6],cap=0;for(let i=0;i<120;i++){cap+=(hasard()-.5)*1.4;const q=t.avancer(p,cap,hasard()*2.5,hasard()-.5);assert.ok(!dedans(q),'pas dans un mur');assert.ok(G.lg(G.sub(q,p))<3.2);p=q}
 }
 // Un mur mince n'est pas sauté, même d'une longue enjambée.
 const s=M.creer();s.etat.S.objs=s.etat.S.objs.filter(o=>o.kind==='terrain');s.etat.S.objs.push({id:90,kind:'bat',pts:[[10,10],[30,10],[30,10.4],[10,10.4]],n:1,h1:3,h:3,z0:0,toit:'plat',ret:2,pente:35,nom:'Mur'});
 const m=PT.creer(s);assert.ok(m.avancer([20,8],Math.PI/2,6)[1]<10);
 // La cour fermée d'un voisin reste une cour.
 const v=PT.ranger([[[[0,0],[20,0],[20,20],[0,20]],[[5,5],[15,5],[15,15],[5,15]]]]);assert.deepEqual([[2,2],[10,10],[25,3]].map(v),[true,false,false]);
});

test('Les points de vue proposés sont dehors, sans mur devant l’œil',()=>{
 const {P}=ouvrir(),l=PT.creer(P).lieux();assert.deepEqual(l.map(x=>x.nom),['À l’angle','Depuis la rue','L’entrée','Côté jardin']);
 const essais=[P];
 // Toutes les formes du projet, sans plan : le bâtiment posé seul sur le terrain de l'exemple.
 for(const k of ['barre','l','u','plot','maison']){const s=M.creer();s.etat.S.objs=s.etat.S.objs.filter(o=>o.kind==='terrain');s.poser(k);essais.push(s)}
 for(const s of essais){
  const t=PT.creer(s),lieux=t.lieux();assert.ok(lieux.length>=2);
  for(const x of lieux){assert.ok(t.libre(x.p),x.nom);const d=G.sub(x.vers,x.p),u=G.uni(d);for(let k=0;k<4;k+=.25)assert.ok(!t.occupe(G.add(x.p,u,k)),x.nom+' : un mur à moins de 4 m')}
 }
 // Un terrain entièrement bâti, enclavé : rien n'est proposé, et rien ne casse.
 const s=M.creer();s.etat.S.objs=[];assert.deepEqual(PT.creer(s).lieux(),[]);
});

/* Un petit quartier réel : deux rangées de parcelles et une rue de 8 m entre elles, dans une zone lue en entier. */
function quartier(plus={},hauteurs=[6,6,null]){
 const {preparer,enDegres}=require(D+'terrain-reel'),centre=[-1.55,47.21],deg=enDegres(centre),carre=(x,y,l,h)=>({type:'Polygon',coordinates:[[[x,y],[x+l,y],[x+l,y+h],[x,y+h],[x,y]].map(deg)]});
 const id=n=>'44109000AB'+String(n).padStart(4,'0'),parcelle=(n,x,y)=>({id:id(n),surface_m2:600,geometry:carre(x,y,20,30)});
 const coin=[deg([-55,-59]),deg([55,59])],t=preparer({code_insee:'44109',commune:'Nantes',emprise:[...coin[0],...coin[1]],cadastre:{},parcelles:[parcelle(1,-10,-30)],voisines:[parcelle(2,-30,-30),parcelle(3,10,-30),parcelle(4,-30,8),parcelle(5,-10,8),parcelle(6,10,8)],...plus},centre);
 const MURS=[[[-28,-20],[-14,-20],[-14,-8],[-28,-8]],[[14,-20],[28,-20],[28,-8],[14,-8]],[[-8,12],[6,12],[6,24],[-8,24]]];t.voisins=hauteurs.map((h,i)=>({h,ps:[[MURS[i]]]}));
 const P=M.creer({stockage:stockage});P.ouvrirTerrain(t);return{P,t};
}
const partout=ps=>PT.ranger(ps);
test('Vrai terrain : la rue n’est dessinée que sur le domaine public connu',()=>{
 const {P}=quartier(),z=PT.creer(P).zones,rue=partout(z.rue);
 assert.ok(rue([0,4]),'entre les deux rangées de parcelles');for(const p of [[0,-15],[-20,-15],[0,20]])assert.ok(!rue(p),'jamais sur une parcelle '+p);
 for(const q of z.rue)for(const p of q[0])assert.ok(Math.abs(p[0])<=55.01&&Math.abs(p[1])<=59.01,'rien au-delà de la zone lue');
 // Cadastre lu en partie : seule la rue entre deux rangées connues est sûre.
 const partiel=partout(PT.creer(quartier({voisines_limitees:true}).P).zones.rue);assert.ok(partiel([0,4]));assert.ok(!partiel([0,-34])&&!partiel([-36,0]),'pas de fausse rue autour');
 assert.ok(!partout(PT.creer(quartier({communes:[{etat:'indisponible',nom:'Rezé'}]}).P).zones.rue)([0,-34]));
 // Terrain dont les parcelles n'ont pas été relues : aucune rue.
 const {P:Q}=quartier(),R=M.creer();R.etat.S=JSON.parse(JSON.stringify(Q.etat.S));assert.equal(R.site().perdu,true);assert.deepEqual(PT.creer(R).zones.rue,[]);
});
test('Vrai terrain : latitude du terrain, voisins sans hauteur, centre-ville',()=>{
 const {P}=quartier(),t=PT.creer(P);assert.deepEqual(t.lieu,[-1.55,47.21]);assert.equal(PT.creer(M.creer()).lieu,null);
 const code=lire('rendu-reel.js');assert.match(code,/const \[lon,lat\]=ici\?\.lieu\|\|ICI,ph=lat\*Math\.PI\/180/);assert.doesNotMatch(code,/47\.2\*Math/);
 assert.ok(t.occupe([-20,-15]));assert.ok(!t.occupe([0,18]),'un voisin sans hauteur connue n’est pas dessiné');assert.ok(t.bati([0,18]),'mais aucun arbre n’y est planté');
 assert.match(code,/voisins\(\)\.dessines\.forEach\(\(v,i\)=>\{if\(!v\.h\)return/);
 assert.equal(t.ville,false);const {P:V,t:serre}=quartier();serre.voisins=[[-30,-30],[10,-30],[-30,8],[-10,8],[10,8]].map(([x,y])=>({h:15,ps:[[[x+1,y+1],[x+19,y+1],[x+19,y+22],[x+1,y+22]]].map(c=>[c])}));assert.equal(PT.creer(V).ville,true);
});

test('Les vues : gardées avec la maquette, sans toucher au projet',()=>{
 const {P,s}=ouvrir(),avant=photo(P),cle=[...s.m].filter(([k])=>!k.startsWith(B.VUES)).join();
 assert.equal(P.vues.ajouter(vue('aaaaaa')),true);assert.equal(P.vues.ajouter(vue('bbbbbb',{nom:'Vue 2'})),true);
 assert.equal(photo(P),avant,'ni le dessin, ni la date, ni l’historique');assert.equal([...s.m].filter(([k])=>!k.startsWith(B.VUES)).join(),cle);
 assert.deepEqual(P.vues.lire().map(v=>v.id),['bbbbbb','aaaaaa'],'la plus récente d’abord');
 // Fermer, rouvrir, puis continuer à dessiner.
 const Q=M.creer({stockage:()=>s});assert.ok(Q.reprendre(P.etat.fiche.id));assert.deepEqual(Q.vues.lire(),P.vues.lire());assert.deepEqual(Q.vues.lire()[1],vue('aaaaaa'));
 Q.niveaux(Q.bats()[0],1);assert.equal(Q.vues.lire().length,2);assert.equal('vues' in JSON.parse(s.getItem(B.PROJET+Q.etat.fiche.id)),false);
 // Télécharger, supprimer, recharger.
 const fichier=B.exporter([Q.complete()]),id=Q.etat.fiche.id;Q.biblio.supprimer(id);assert.equal([...s.m.keys()].filter(k=>k.startsWith(B.VUES)).length,0);
 const r=Q.biblio.importer(fichier);assert.equal(r.ajoutees.length,1);assert.deepEqual(Q.biblio.lireVues(id).map(v=>v.id),['bbbbbb','aaaaaa']);
 assert.equal(Q.biblio.importer(fichier).deja,1,'rechargé deux fois : une seule maquette');
 // Une copie garde les vues ; en retirer une ne touche pas l'original.
 assert.ok(Q.reprendre(id));assert.ok(Q.variante());assert.notEqual(Q.etat.fiche.id,id);assert.equal(Q.vues.lire().length,2);assert.ok(Q.vues.retirer('aaaaaa'));assert.deepEqual([Q.vues.lire().length,Q.biblio.lireVues(id).length],[1,2]);
});
test('Les vues : douze au plus, et un navigateur plein le dit',()=>{
 const {P}=ouvrir();for(let i=0;i<12;i++)assert.equal(P.vues.ajouter(vue('vue'+String(i).padStart(4,'0'))),true);
 assert.equal(P.vues.ajouter(vue('troptard')),false);assert.equal(P.vues.lire().length,12);
 const {P:Q,s}=ouvrir();s.setItem=()=>{throw Error('plein')};assert.equal(Q.vues.ajouter(vue('aaaaaa')),false);
});
test('Une vue abîmée est ignorée, la maquette reste entière',()=>{
 const base={id:'exempleref00',...EXEMPLE},saine=B.controler(base);
 const abimees=[null,3,{},vue('x'),vue('aaaaa1',{p:[1,NaN]}),vue('aaaaa2',{z:40}),vue('aaaaa3',{focale:35}),vue('aaaaa4',{nu:'neige'}),vue('aaaaa5',{decor:{}}),vue('aaaaa6',{image:'https://exemple.fr/a.jpg'}),vue('aaaaa7',{image:'data:image/svg+xml;base64,AAAA'}),vue('aaaaa8',{image:'data:image/jpeg;base64,'+'A'.repeat(200000)}),vue('aaaaa9',{droit:'oui'}),vue('aaaab1',{h:3}),vue('aaaab2',{format:'2:1'}),vue('aaaab3',{taille:9000})];
 const f=B.controler({...base,vues:[...abimees,vue('bonne1',{inconnu:1,nom:'  Vue 7 '}),vue('bonne1')]});assert.equal(f.vues.length,1);assert.deepEqual(f.vues[0],vue('bonne1',{nom:'Vue 7'}));
 const {vues,...reste}=f;assert.deepEqual(reste,saine);assert.deepEqual(B.controler({...base,vues:'abc'}),saine);
 const {P,s}=ouvrir();s.setItem(B.VUES+P.etat.fiche.id,'{abîmé');assert.deepEqual(P.vues.lire(),[]);assert.ok(P.vues.ajouter(vue('aaaaaa')));
});
test('Une ancienne maquette, sans vue, s’ouvre et reste identique',()=>{
 const {P,s}=ouvrir(),id=P.etat.fiche.id,texte=s.getItem(B.PROJET+id),plans=s.getItem(B.PLANS+id),Q=M.creer({stockage:()=>s});
 assert.ok(Q.reprendre(id));assert.deepEqual(Q.vues.lire(),[]);assert.equal('vues' in Q.complete(),false);assert.equal(s.getItem(B.PROJET+id),texte);assert.equal(s.getItem(B.PLANS+id),plans);assert.ok(![...s.m.keys()].some(k=>k.startsWith(B.VUES)));
});

test('Rien n’est chargé avant le clic, et tout reste protégé',()=>{
 const page=fs.readFileSync('public/maquette-3d.html','utf8'),bouton=lire('perspective-bouton.js'),FICHIERS=['perspective.css','perspective-terrain.js','biens.js','rendu-reel.js','perspective.js','perspective-vues.js'];
 for(const f of FICHIERS){assert.ok(!page.includes(f),f+' absent de la page');assert.ok(bouton.includes(`'${f}'`),f);assert.ok(fs.existsSync('public/maquette-3d/'+f),f)}
 assert.ok(bouton.length<6000);assert.match(bouton,/Préparation du décor…/);assert.match(bouton,/Le décor n’a pas pu être chargé\./);assert.match(lire('perspective.js'),/Cet ordinateur ne peut pas calculer la perspective\./);
 const verifies=fs.readFileSync('scripts/check-syntax.js','utf8');for(const f of [...FICHIERS.slice(1),'perspective-bouton.js'])assert.ok(verifies.includes('public/maquette-3d/'+f),f);
 const auth=require('../site-auth'),e={...process.env};process.env.ATLAS_PUBLIC_ACCESS='true';process.env.ATLAS_PRIVE_MOT_DE_PASSE='secret-de-test-assez-long';
 try{for(const f of [...FICHIERS,'perspective-bouton.js']){let code=200;auth.allow({url:'/maquette-3d/'+f,method:'GET',headers:{}},{writeHead:c=>{code=c},setHeader(){},end(){}});assert.equal(code,401,f)}}
 finally{for(const k of ['ATLAS_PUBLIC_ACCESS','ATLAS_PRIVE_MOT_DE_PASSE'])if(e[k]===undefined)delete process.env[k];else process.env[k]=e[k]}
});
test('Aucun autre site, aucune valeur de l’exemple, auteurs cités',()=>{
 for(const f of ['perspective-bouton.js','perspective-terrain.js','rendu-reel.js','perspective.js','perspective-vues.js','perspective.css'])assert.doesNotMatch(lire(f),/https?:\/\/|claude|2\s?829|3\s?172|2\s?950/i,f);
 const biens=lire('biens.js').slice(0,400),credits=fs.readFileSync('docs/CREDITS-PERSPECTIVE.md','utf8');
 for(const n of ['Rocketbox','EZ-Tree','prius_description','Poly Haven']){assert.ok(biens.includes(n),n);assert.ok(credits.includes(n),n)}
 for(const t of ['Copyright (c) 2020 Microsoft','Copyright (c) 2024 Daniel Greenheck','Apache License','CC0 1.0 Universal'])assert.ok(credits.includes(t),t);
});
test('L’image respecte la demande de Simon : aucun feuillage accroché à l’œil',()=>{
 const code=lire('rendu-reel.js');assert.doesNotMatch(code,/cam\.add\(|premierPlan|G\.cadre/);
});
test('Ordinateur lent : l’herbe puis les arbres au loin attendent l’arrêt, jamais les façades',()=>{
 assert.match(lire('perspective.js'),/const caches=\[R\.G\.herbe,R\.G\.loin\]\.slice\(0,leger\)/);assert.match(lire('perspective-vues.js'),/45000|45e3/);
});
test('Aux points de vue proposés, ni passant ni candélabre juste devant l’œil',()=>{
 const code=lire('rendu-reel.js');assert.match(code,/ici\.vues=ici\.lieux\(\)/);assert.match(code,/gene\(p,7,\.65\)/);assert.match(code,/gene\(p,12,\.85\)\|\|gene\(p,24,\.45\)/);
});
