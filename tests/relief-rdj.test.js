'use strict';
/* Road book 8, étape 4 : le rez-de-jardin. Règle, surfaces, plan 2D à part, sous-sols et rampes. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs');
const P=require('../public/maquette-3d/projet'),K=require('../public/maquette-3d/calculs'),L=require('../public/maquette-3d/plans'),S=require('../public/maquette-3d/parking'),G=require('../public/maquette-3d/plan-granulometrie'),A=require('../public/maquette-3d/parking-avis'),B=require('../public/maquette-3d/bibliotheque'),Z=require('../public/maquette-3d/relief'),{dehors}=require('../public/maquette-3d/rampes'),X=require('./exemples/relief-exemple');
const memoire=()=>{const m=new Map();return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
const ouvrir=(s=memoire(),plus={})=>{const p=P.creer({stockage:()=>s});p.ouvrirTerrain(structuredClone(X.terrain));for(const o of X.projet())p.etat.S.objs.push(o);p.poserRelief(X.terrain.id,X.relief);const o=p.bats()[0];Object.assign(o,plus);p.etat.sel=o.id;p.valider();p.plans.brancher();return p};
const pres=(a,b,e=.05)=>assert.ok(Math.abs(a-b)<=e,a+' au lieu de '+b),R=K.RDJ,lePlan=p=>p.plans.active.plans.get(p.bats()[0].id),copie=v=>JSON.parse(JSON.stringify(v));
const faire=(p,f)=>{const q=lePlan(p),avant=p.plans.photo(q);f(q);return p.plans.noter(q,avant,p.bats()[0])};
/* Un logement d'une pièce, fermée par un mur. */
const loger=(p,i=R)=>faire(p,q=>{const n=L.lireNiv(q,i),nom=p.plans.numero(n,i);n.logements.push({id:'l'+n.logements.length+'x'+Math.abs(i*10),nom});if(!n.pieces.length){n.murs.push({id:'m1',type:'mur',a:[20,17.65],b:[20,29.85]});n.pieces.push({id:'p1',p:[27,24],nom:'Séjour',log:n.logements[0].id})}});

test('Chiffres de la référence : RDJ hors total, puis compté comme les autres niveaux',()=>{
 const p=ouvrir(),o=p.bats()[0],b=p.bilan();pres(b.plancher,1637.1);pres(b.habitable,1522.5);pres(b.rdjLibre,606.3);assert.deepEqual(p.info(o),{rdc:null,ss:[],rdj:{compte:false,logements:0,parking:null}});
 assert.equal(p.reglerPente('compter',true),true);const c=p.bilan();pres(c.plancher,2243.4);pres(c.habitable,2086.3);assert.equal(c.rdjLibre,0);
 p.montrerRelief(false);const plat=p.bilan();pres(plat.plancher,1637.1);pres(plat.habitable,1522.5);assert.equal(p.rdjDeCote(o),true);assert.equal(p.info(o),null);assert.equal(o.rdjCompte,true,'mis de côté, pas effacé');
 p.montrerRelief(true);pres(p.bilan().plancher,2243.4);assert.equal(p.rdjDeCote(p.bats()[0]),false);
 p.annuler();p.annuler();p.annuler();pres(p.bilan().plancher,1637.1);assert.equal(p.bats()[0].rdjCompte,undefined);
});
test('« Le niveau bas devient le RDJ » : ni ligne en plus, ni surface qui change',()=>{
 const p=ouvrir();p.reglerPente('bas');const o=p.bats()[0],b=p.bilan();pres(b.plancher,1637.1);assert.equal(b.rdjLibre,0);assert.equal(p.info(o),null);assert.deepEqual(p.plans.numeros(lePlan(p),o),[0,1,2]);
 // En parking, ses places se rangent sous son nom.
 faire(p,q=>{p.plans.rdcParking(q,true,[]);q.niv[0].places.push({id:'a',p:[27,24],rot:0,l:2.75,L:5})});const t=p.bilan();assert.equal(p.info(o).bas,'RDJ');assert.deepEqual([t.rdc,t.rdj],[0,1]);assert.equal(t.rdj+t.exterieures,t.places);
});
test('Hauteur, retrait, remise et règle : bornes, annulation, et rien d’inutile dans le dessin',()=>{
 const p=ouvrir(),o=()=>p.bats()[0],b=()=>p.relief.batiment(o()),depart=JSON.stringify(p.etat.S);
 for(const v of [null,1.9,6.1])assert.equal(p.reglerPente('hj',v),false);assert.equal(p.reglerPente('hj',3.1),true);assert.equal(b().hj,3.1);p.reglerPente('hj',2.8);assert.equal(o().hj,undefined);
 assert.equal(p.reglerPente('oter'),true);assert.equal(o().sansRdj,true);assert.equal(b().possible,true);assert.equal(p.bilan().rdjLibre,0);p.reglerPente('mettre');assert.equal(JSON.stringify(p.etat.S),depart);
 for(const [k,v] of [['h',.9],['h',4.1],['long',0],['long',201],['h',null]])assert.equal(p.reglerRdj(k,v),false);
 assert.equal(p.reglerRdj('long',30),true);assert.deepEqual(p.etat.S.rdj,{long:30});assert.equal(b().ajoute,false);p.reglerRdj('long',10);assert.equal(p.etat.S.rdj,undefined);assert.equal(JSON.stringify(p.etat.S),depart);
 p.reglerRdj('h',2.2);p.annuler();assert.equal(JSON.stringify(p.etat.S),depart);p.retablir();assert.deepEqual(p.etat.S.rdj,{h:2.2});
});
test('Le plan du RDJ est à part : aucun numéro ne glisse, il revient avec le RDJ',()=>{
 const p=ouvrir(),o=()=>p.bats()[0],avant=JSON.stringify(lePlan(p).niv);assert.deepEqual(p.plans.numeros(lePlan(p),o()),[R,0,1,2]);
 loger(p);const plan=JSON.stringify(lePlan(p).rdj);assert.equal(lePlan(p).rdj.logements[0].nom,'J01');assert.equal(JSON.stringify(lePlan(p).niv),avant,'les autres niveaux ne bougent pas');
 for(const quitter of [()=>p.reglerPente('oter'),()=>p.reglerPente('bas'),()=>p.montrerRelief(false)]){
  const q=lePlan(p);assert.equal(p.plans.total(p.plans.active).n,1);quitter();p.plans.brancher();assert.deepEqual(p.plans.numeros(q,o()),[0,1,2]);assert.equal(JSON.stringify(q.rdj),plan,'mis de côté');assert.equal(p.plans.total(p.plans.active).n,0);
  p.annuler();p.plans.brancher();assert.deepEqual(p.plans.numeros(lePlan(p),o()),[R,0,1,2]);assert.equal(JSON.stringify(lePlan(p).rdj),plan);
 }
 // Retiré, puis le bâtiment s'allonge : le plan gardé suit la façade.
 p.reglerPente('oter');o().pts=o().pts.map(([x,y])=>[x*1.02,y*1.02]);p.valider();p.plans.brancher();p.reglerPente('mettre');p.plans.brancher();const q=lePlan(p),lu=p.plans.lire(q.rdj,q.contours[0]);assert.ok(lu.pieces.some(x=>x.t?.nom==='Séjour'));
});
test('Le premier logement dessiné coche « Compter ses m² » ; « Annuler » et « Rétablir » rendent les deux',()=>{
 const p=ouvrir(),o=()=>p.bats()[0],q=lePlan(p);assert.equal(o().rdjCompte,undefined);loger(p);assert.equal(o().rdjCompte,true);pres(p.bilan().plancher,2243.4);
 assert.equal(p.plans.aller(q,'hist','futur',o()),true);assert.equal(q.rdj.logements.length,0);assert.equal(o().rdjCompte,undefined);
 p.plans.aller(q,'futur','hist',o());assert.equal(q.rdj.logements.length,1);assert.equal(o().rdjCompte,true);
 // Simon peut décocher ensuite ; un autre logement ne recoche pas.
 p.reglerPente('compter',false);loger(p);assert.equal(o().rdjCompte,undefined);assert.deepEqual(q.rdj.logements.map(l=>l.nom),['J01','J02']);
});
test('Copier un niveau vers le RDJ et retour : numéros J01 et 101, rien d’autre ne change',()=>{
 const p=ouvrir(),q=lePlan(p);loger(p,1);loger(p,1);assert.deepEqual(q.niv[1].logements.map(l=>l.nom),['101','102']);p.plans.copier(q,1,R);assert.deepEqual(q.rdj.logements.map(l=>l.nom),['J01','J02']);p.plans.copier(q,R,0);assert.deepEqual(q.niv[0].logements.map(l=>l.nom),['001','002']);assert.deepEqual(q.niv[1].logements.map(l=>l.nom),['101','102']);
 // La granulométrie compose comme au rez-de-chaussée, puis numérote J01, J02…
 const r=G.composer({contour:q.contours[0],etage:0,niveau:L.vide(),autres:[],etages:q.contours,balconDedans:false,demande:[{type:'T2',n:3,m:44},{type:'T3',n:3,m:62}]});assert.ok(r.niveau,r.refus);L.renumeroter(r.niveau,0,R);assert.deepEqual(r.niveau.logements.map(l=>l.nom).sort(),['J01','J02','J03','J04','J05','J06']);
});
test('RDJ en parking : les règles d’un RDC en parking, chaque version gardée, ni porte ni grille derrière la terre',()=>{
 const p=ouvrir(),o=()=>p.bats()[0],q=lePlan(p);loger(p);const logements=copie(q.rdj),libre=(k,d,bas)=>!p.relief.enterree(o(),R,+k.slice(1),d,.4,bas);
 faire(p,q=>{assert.equal(p.plans.rdcParking(q,true,[],{niveau:R,libre}),true);q.rdj.places.push({id:'a',p:[27,24],rot:0,l:2.75,L:5})});
 const i=p.info(o()).rdj,t=p.bilan();assert.ok(i.parking);assert.equal(t.rdj,1);assert.equal(i.parking.places,1);assert.equal(t.places,t.exterieures+t.rdj);assert.ok(t.couvert>500);assert.equal(t.avecCouvert,true);assert.equal(t.rdjLibre,0);pres(t.plancher,1637.1+i.parking.plancher);
 for(const e of q.rdj.ouvertures)assert.equal(libre(e.mur,e.d,.9),true,'derrière la terre : '+e.mur+' à '+e.d);assert.ok(q.rdj.ouvertures.some(e=>e.type==='parking'),'une porte du côté dégagé');
 faire(p,q=>p.plans.rdcParking(q,false,[],{niveau:R}));const {autre,...n}=copie(q.rdj);assert.deepEqual(n,logements);assert.equal(autre.places.length,1);assert.equal(L.enParking(q.niv[0]),false,'le RDC n’a pas bougé');
 // Sans la pente, un RDC en parking garde toutes ses grilles.
 const a=ouvrir(),b=ouvrir();b.montrerRelief(false);for(const [x,l] of [[a,undefined],[b,undefined]])faire(x,q=>x.plans.rdcParking(q,true,[],{libre:l}));assert.equal(JSON.stringify(lePlan(a).niv[0]),JSON.stringify(lePlan(b).niv[0]));
});
test('Avec 1, 2 et 3 sous-sols : tout passe sous le RDJ',()=>{
 for(const n of [1,2,3]){
  const p=ouvrir(undefined,{sous:n,hs:2.6}),o=p.bats()[0],q=lePlan(p),P0=p.plans;assert.deepEqual(P0.numeros(q,o),[...[-3,-2,-1].slice(3-n),R,0,1,2]);
  pres(P0.fond(o,R),-2.8,1e-9);for(let k=1;k<=n;k++)pres(P0.fond(o,-k),-2.8-2.6*k,1e-9);assert.deepEqual([P0.dessous(o,0),P0.dessous(o,R),P0.dessous(o,-1),P0.dessus(o,-1),P0.dessus(o,R)],[R,-1,-2,R,0]);
  pres(p.relief.pied(o)+P0.fond(o,-n),p.relief.batiment(o).fond-p.relief.REF(),1e-6);
  p.montrerRelief(false);P0.brancher();assert.deepEqual([P0.dessous(o,0),P0.dessus(o,-1)],[-1,0]);pres(P0.fond(o,-1),-2.6,1e-9);
 }
});
test('Une rampe extérieure part du vrai sol à son point haut ; dedans, elle monte d’un niveau',()=>{
 const p=ouvrir(undefined,{sous:2}),o=p.bats()[0],q=lePlan(p),P0=p.plans,c=q.contours[0],milieu=[c.reduce((s,a)=>s+a[0],0)/c.length,c.reduce((s,a)=>s+a[1],0)/c.length],monde=a=>{const w=q.r.w;return[q.r.o[0]+a[0]*Math.cos(w)-a[1]*Math.sin(w),q.r.o[1]+a[0]*Math.sin(w)+a[1]*Math.cos(w)]};
 let vus=0;for(let k=0;k<4;k++){
  const [a,b]=[c[k],c[(k+1)%c.length]],rot=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI+180,m=[(a[0]+b[0])/2,(a[1]+b[1])/2],e={id:'r'+k,p:m,rot,l:3.5,pente:15};
  q.ss[0].rampes=[e];const r=P0.rampes(q,-1,o).propres[0],w=r.rot*Math.PI/180,haut=[r.p[0]-Math.sin(w)*r.L/2,r.p[1]+Math.cos(w)*r.L/2];assert.ok(r.H>=.3);pres(r.L,S.longueurRampe(r.H,15),1e-9);
  if(r.H>.31){pres(p.relief.pied(o)+P0.fond(o,-1)+r.H,p.relief.hauteur(monde(haut)),.03);vus++}
  for(const d of dehors(p).filter(d=>d.id===o.id))pres(d.z(monde(haut)),d.dessus(monde(haut)),.03);
 }
 assert.ok(vus>=2);
 const e={id:'d',p:milieu,rot:0,l:3.5,pente:17};q.ss[0].rampes=[];q.ss[1].rampes=[e];pres(P0.rampes(q,-2,o).propres[0].H,2.8,1e-9);assert.equal(P0.rampes(q,-1,o).dessous.length,1);
 // En terrain plat, la hauteur reste celle du sous-sol, dehors comme dedans.
 p.montrerRelief(false);q.ss[0].rampes=[{...e,id:'x',p:c[0]}];pres(P0.rampes(q,-1,o).propres[0].H,2.8,1e-9);assert.equal(P0.rampes(q,0,o).dessous.length,1);
});
test('Avis du parking : le RDJ se lit avec les niveaux qui le touchent vraiment',()=>{
 const p=ouvrir(undefined,{sous:1}),o=p.bats()[0],q=lePlan(p);faire(p,q=>p.plans.rdcParking(q,true,[],{niveau:R,libre:()=>false}));
 const lire=i=>A.avis(q,i,o,{plans:p.plans,allee:5,projet:{places:0,pmr:0},nom:i=>p.relief.nomNiveau(o,i)}).map(a=>a.texte);assert.ok(lire(R).includes('Ce RDJ en parking n’a pas de porte de parking.'));assert.ok(!lire(R).some(t=>/sous-sol/.test(t)));
 q.ss[0].poteaux.push({id:'a',p:[10,5],rot:0,l:.3,L:.3});q.rdj.poteaux.push({id:'b',p:[14,5],rot:0,l:.3,L:.3});assert.ok(lire(R).some(t=>/au niveau Sous-sol/.test(t)));assert.ok(lire(-1).some(t=>/au niveau RDJ/.test(t)));
});
test('Une ouverture derrière la terre est repérée, et seulement elle',()=>{
 const p=ouvrir(),o=p.bats()[0],d=p.relief.devant(o,R),l=d.cotes.map((c,k)=>({k,n:d.tour[k].L,max:Math.max(...c.e),min:Math.min(...c.e)})),libre=l.find(x=>x.min>2),cachee=l.find(x=>x.max<1.2);assert.ok(libre&&cachee);
 assert.equal(p.relief.enterree(o,R,libre.k,libre.n/2,1.2,.9),false);assert.equal(p.relief.enterree(o,R,cachee.k,cachee.n/2,1.2,.9),true);assert.equal(p.relief.enterree(o,2,cachee.k,cachee.n/2,1.2,.9),false);assert.equal(p.relief.devant(o,-1),null);
 p.montrerRelief(false);assert.equal(p.relief.enterree(o,R,cachee.k,1,1,0),false);assert.equal(p.relief.devant(o,0),null);
});
test('Enregistrer, rouvrir, dupliquer, nouvelle variante : le RDJ garde tout, et « Mes maquettes » montre les mêmes surfaces',()=>{
 const s=memoire(),p=ouvrir(s);p.reglerPente('hj',3);loger(p);p.plans.enregistrer();const plan=copie(lePlan(p).rdj),b=p.bilan(),id=p.etat.fiche.id;pres(b.plancher,2243.4);
 const v=p.plans.creerVariante(true);p.plans.enregistrer();assert.deepEqual(copie(v.plans.get(104).rdj).logements,plan.logements);v.plans.get(104).rdj.logements=[];p.plans.enregistrer();assert.equal(p.plans.variantes[0].plans.get(104).rdj.logements.length,1,'chaque variante a son plan');
 const q=P.creer({stockage:()=>s});q.reprendre();assert.equal(q.bats()[0].hj,3);assert.equal(q.plans.variantes[0].plans.get(104).rdj.logements[0].nom,'J01');q.plans.activer(q.plans.variantes[0]);pres(q.bilan().plancher,b.plancher,1e-6);q.plans.enregistrer();
 const biblio=B.creer({stockage:()=>s});pres(biblio.bilan(biblio.lire(id)).plancher,b.plancher,1e-6);
 const f=JSON.parse(JSON.stringify(biblio.complete(biblio.lire(id)))),t=memoire(),autre=B.creer({stockage:()=>t}),c=L.controler(f.plans,[104]);assert.equal(c.variantes[0].plans[0].rdj.logements[0].nom,'J01');assert.ok(autre);
});
test('Un plan de RDJ vide ne s’enregistre pas ; un plan abîmé est signalé et laissé de côté',()=>{
 const p=ouvrir();assert.equal(p.plans.rien(),true);loger(p,1);const d=copie(p.plans.donnees());assert.ok(!('rdj' in d.variantes[0].plans[0]));
 loger(p);const e=copie(p.plans.donnees());let n=0;assert.ok(L.controler(e,[104],()=>n++).variantes[0].plans[0].rdj);assert.equal(n,0);
 e.variantes[0].plans[0].rdj.murs='x';const r=L.controler(e,[104],()=>n++);assert.equal(n>0,true);assert.equal('rdj' in r.variantes[0].plans[0],false);assert.equal(r.variantes[0].plans[0].niv.length,3);
});
test('Une ancienne maquette, avec ou sans sous-sol, garde le même format de plan',()=>{
 for(const plus of [{},{sous:1}]){const p=ouvrir(undefined,plus);p.montrerRelief(false);const q=lePlan(p);delete q.rdj;p.plans.brancher();assert.equal('rdj' in q,false);loger(p,0);const x=p.plans.donnees().variantes[0].plans[0];assert.equal('rdj' in x,false);assert.equal('ss' in x,!!plus.sous);assert.equal(Array.isArray(JSON.parse(p.plans.photo(q))),!plus.sous)}
});
test('L’écran ne propose jamais l’usage du RDJ',()=>{
 const f=fs.readFileSync('public/maquette-3d/relief-pente.js','utf8');assert.match(f,/L’usage reste à choisir/);assert.doesNotMatch(f,/conseil|propos(é|er) des logements|idéal/i);
});
