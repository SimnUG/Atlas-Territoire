'use strict';
/* Road book Plan 2D : niveaux, variantes, historique et lien avec le bâtiment 3D, sans écran. */
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../public/maquette-3d/geometrie'),K=require('../public/maquette-3d/calculs'),C=require('../public/maquette-3d/plan-calculs'),L=require('../public/maquette-3d/plans');
const {niveau}=require('./exemples/plan-exemple');

const BAT=[[0,0],[39,0],[39,12],[12,12],[12,35],[0,35]];
const pres=(a,b,nom='',t=.1)=>assert.ok(Math.abs(a-b)<=t+1e-9,`${nom} : ${a.toFixed(2)} au lieu de ${b}`);
const bat=(o={})=>({id:10,kind:'bat',pts:BAT.map(p=>p.slice()),n:3,h1:3,h:2.8,z0:0,toit:'attique',ret:2,pente:35,nom:'Bâtiment A',...o});
/* Le bâtiment d'exemple avec ses deux variantes, tel qu'on l'aurait dessiné en 2D. */
function exemple(o=bat()){
 const objs=[o],P=L.creer({batiments:()=>objs});P.brancher();
 const remplir=(v,grands)=>{const p=v.plans.get(o.id);p.niv=p.niv.map((_,i)=>i===3?niveau(p.contours[3],3,{attique:true}):niveau(p.contours[i],i,{grands:grands&&i>0}))};
 remplir(P.active,false);remplir(P.creerVariante(false),true);P.activer(P.variantes[0]);
 return{P,o,objs,plan:()=>P.active.plans.get(o.id)};
}
const shab=P=>P.total(P.active).s;
const sain=(P,o)=>{const {p}=P.vue(P.active,o);p.niv.forEach((n,i)=>{const lu=C.lire(n,p.contours[i]);pres(C.difference(lu,p.contours[i]),0,'niveau '+i);assert.ok(n.ouvertures.every(x=>lu.murs.some(m=>m.id===x.mur)),'chaque ouverture garde son mur')});return p};

test('Un terrain neuf : une seule variante vide, « Variante A »',()=>{
 const o=bat(),P=L.creer({batiments:()=>[o]});assert.deepEqual(P.variantes.map(v=>v.nom),['Variante A']);assert.equal(P.commence(),false);
 P.brancher();const p=P.active.plans.get(10),t=P.total(P.active);
 assert.equal(p.niv.length,4);assert.ok(p.niv.every(n=>!L.dessine(n)&&n.gran===undefined));assert.deepEqual([t.faits,t.niveaux,t.n,t.s],[0,4,0,0]);
 pres(G.aire(p.contours[0]),744);pres(G.aire(p.contours[3]),464);assert.equal(P.commence(),false);
 // L'exemple fictif n'apparaît jamais, même sur un bâtiment qui porte le même nom et la même forme.
 assert.equal(JSON.stringify(P.donnees()).includes('Séjour'),false);
});
test('Totaux des deux variantes de l’exemple',()=>{
 const {P}=exemple(),[a,b]=P.variantes.map(P.total);
 pres(a.s,2019.9,'A');pres(b.s,1969.1,'B');assert.deepEqual([a.n,b.n],[34,32]);assert.equal(a.types,'17 T2, 11 T3, 6 T4');assert.equal(b.types,'11 T2, 15 T3, 6 T4');assert.deepEqual([a.faits,a.niveaux],[4,4]);
});
test('Déplacer ou tourner le bâtiment ne change rien aux plans',()=>{
 const {P,o}=exemple(),avant=JSON.stringify(P.active.plans.get(10).niv);
 o.pts=o.pts.map(p=>G.add(G.tour(p,1.1,[9,4]),[120,-35]));const r=P.vue(P.active,o);
 assert.equal(r.change,false);assert.equal(JSON.stringify(r.p.niv),avant);pres(shab(P),2019.9);
});
test('Côté B à 14 m : le contour passe à 798,0 m² et les murs suivent la façade',()=>{
 const {P,o}=exemple();assert.ok(K.fixerLongueur(o,1,14));pres(G.aire(o.pts),798);
 const p=sain(P,o);assert.equal(P.vue(P.active,o).change,true);pres(G.aire(p.contours[1]),798);
 const lu=C.lire(p.niv[1],p.contours[1]);assert.equal(p.niv[1].logements.length,10);assert.ok(lu.pieces.every(x=>x.t));assert.ok(shab(P)>2019.9+80);
});
test('Côté A à 20 m puis de nouveau à 39 m, sans quitter la 3D : le plan est intact',()=>{
 const {P,o,plan}=exemple(),avant=JSON.stringify(plan().niv);
 K.fixerLongueur(o,0,20);sain(P,o);assert.ok(shab(P)<1500,'ce qui dépasse est coupé');
 K.fixerLongueur(o,0,39);assert.equal(JSON.stringify(P.vue(P.active,o).p.niv),avant);pres(shab(P),2019.9);P.brancher();assert.equal(JSON.stringify(plan().niv),avant);assert.notEqual(plan().change,true);
 // Entrer en 2D valide la nouvelle forme et le signale.
 K.fixerLongueur(o,0,20);P.brancher();assert.equal(plan().change,true);assert.notEqual(JSON.stringify(plan().niv),avant);
});
test('Étirer puis déplacer et tourner dans la même visite en 3D',()=>{
 const {P,o}=exemple();K.fixerLongueur(o,1,14);const seul=shab(P);o.pts=o.pts.map(p=>G.add(G.tour(p,-.7),[40,60]));
 sain(P,o);pres(shab(P),seul,'SHAB',.02);
});
test('Pousser le côté du premier coin : le reste du plan garde sa place',()=>{
 const {P,o}=exemple();o.pts=G.pousser(o.pts,5)(3); // côté F, à gauche : le premier coin se déplace de 3 m
 const p=sain(P,o),n=p.niv[1],s=C.lire(n,p.contours[1]).pieces.find(x=>x.t.nom==='Séjour-cuisine'&&n.logements.find(l=>l.id===x.t.log)?.nom==='102');
 pres(s.s,23.2,'le séjour du 102, loin du côté poussé');
});
test('Ajouter un angle : les fenêtres et les balcons des autres façades restent en place',()=>{
 const {P,o,plan}=exemple(),place=(p,x)=>{const m=C.facades(p.contours[1]).find(f=>f.id===x.mur);return G.add(G.tour(G.add(m.a,C.sens(m),x.d),p.r.w),p.r.o)}; // sur le terrain : le repère du plan suit le côté A
 const lieux=p=>[...p.niv[1].ouvertures.filter(x=>x.mur[0]==='f'),...p.niv[1].balcons].map(x=>place(p,x));
 const avant=lieux(plan()).filter(q=>q[1]>.2);o.pts=G.creerAngle(o.pts,0,[19.5,-3]);assert.equal(o.pts.length,7);
 const p=sain(P,o),apres=lieux(p);assert.ok(avant.length>20);
 for(const q of avant)assert.ok(apres.some(x=>G.lg(G.sub(x,q))<.02),'toujours en '+q.map(v=>v.toFixed(2)));
});
test('Passer de 3 à 4 étages : l’attique garde son plan, le nouveau R+3 est vide',()=>{
 const {P,o,plan}=exemple(),attique=JSON.stringify(plan().niv[3]);o.n=4;
 let {p}=P.vue(P.active,o);assert.equal(p.niv.length,5);assert.equal(JSON.stringify(p.niv[4]),attique);assert.equal(L.dessine(p.niv[3]),false);
 // Retirer deux étages, entrer en 2D, puis les remettre : leurs plans reviennent.
 const r2=JSON.stringify(plan().niv[2]);o.n=1;P.brancher();assert.equal(plan().niv.length,2);assert.equal(JSON.stringify(plan().niv[1]),attique);
 o.n=3;P.brancher();assert.equal(JSON.stringify(plan().niv[2]),r2);assert.equal(JSON.stringify(plan().niv[3]),attique);
 // Retirer l'attique, puis le remettre.
 o.toit='plat';P.brancher();assert.equal(plan().niv.length,3);o.toit='attique';P.brancher();assert.equal(JSON.stringify(plan().niv[3]),attique);
});
test('Changer le retrait : seul le plan de l’attique s’adapte',()=>{
 const {P,o,plan}=exemple(),avant=plan().niv.map(n=>JSON.stringify(n));o.ret=2.5;const p=sain(P,o);
 assert.deepEqual(p.niv.map((n,i)=>JSON.stringify(n)===avant[i]),[true,true,true,false]);
});
test('Supprimer un bâtiment retire ses plans, « Annuler » les rend ; un double commence vide',()=>{
 const {P,o,objs}=exemple();objs.length=0;assert.equal(P.total(P.active).niveaux,0);assert.equal(P.donnees().variantes[0].plans.length,0);
 objs.push(o);pres(shab(P),2019.9);objs.push({...bat(),id:11,nom:'Bâtiment B'});P.brancher();assert.equal(P.total(P.active).niveaux,8);assert.equal(P.active.plans.get(11).niv.some(L.dessine),false);
});
test('Copier un niveau : les numéros suivent l’étage, l’attique coupe ce qui dépasse',()=>{
 const {P,plan}=exemple(),p=plan();
 assert.equal(P.copier(p,1,2),false);assert.deepEqual(p.niv[2].logements.map(l=>l.nom),p.niv[1].logements.map(l=>String(+l.nom+100)));
 assert.equal(P.copier(p,1,3),true);assert.ok(p.niv[3].logements.every(l=>/^3\d\d$/.test(l.nom)));const lu=C.lire(p.niv[3],p.contours[3]);pres(C.difference(lu,p.contours[3]),0);
 assert.equal(P.copier(p,3,1),false,'vers un niveau plus grand, rien ne dépasse');assert.equal(P.numero(p.niv[2],2),'211');assert.equal(P.numero(L.vide(),0),'001');
});
test('Le total suit chaque action : copie d’un niveau, niveau vidé, annulation',()=>{
 const {P,plan}=exemple(),p=plan(),depart=P.photo(p);pres(shab(P),2019.9);
 p.niv[2]=L.vide();pres(shab(P),2019.9-576.6);P.copier(p,1,2);pres(shab(P),2019.9);P.copier(p,1,3);assert.ok(Math.abs(shab(P)-2019.9)>5);
 P.noter(p,depart);P.aller(p,'hist','futur');pres(shab(P),2019.9);
});
test('Historique : 80 étapes par bâtiment et par variante',()=>{
 const {P,plan}=exemple(),p=plan(),depart=P.photo(p);
 for(let i=0;i<90;i++){const a=P.photo(p);p.niv[1].logements[0].nom='n'+i;assert.ok(P.noter(p,a))}
 assert.equal(p.hist.length,80);let k=0;while(P.aller(p,'hist','futur'))k++;assert.equal(k,80);assert.equal(p.niv[1].logements[0].nom,'n9');while(P.aller(p,'futur','hist'));assert.equal(p.niv[1].logements[0].nom,'n89');
 assert.equal(P.noter(p,P.photo(p)),false,'rien n’a changé : pas d’étape');assert.notEqual(P.photo(p),depart);
 assert.equal(P.variantes[1].plans.get(10).hist.length,0,'l’autre variante a le sien');
});
test('Variantes : copier, vider, renommer, supprimer sans toucher aux autres',()=>{
 const {P}=exemple(),a=P.active,avant=JSON.stringify(a.plans.get(10).niv);
 const c=P.creerVariante(true);assert.equal(c.nom,'Variante C');assert.equal(P.active,c);pres(P.total(c).s,2019.9);
 c.plans.get(10).niv[1].murs.length=0;c.plans.get(10).niv[1].logements.length=0;assert.ok(P.total(c).s<1500);assert.equal(JSON.stringify(a.plans.get(10).niv),avant);
 const v=P.creerVariante(false);assert.equal(v.nom,'Variante D');assert.deepEqual([P.total(v).s,P.total(v).faits,P.total(v).niveaux],[0,0,4]);
 assert.equal(P.renommer(v,'  Grands logements '),true);assert.equal(v.nom,'Grands logements');assert.equal(P.renommer(v,'  '),false);assert.equal(P.creerVariante(false).nom,'Variante D','le nom libéré ressert');
 while(P.variantes.length>1)assert.equal(P.supprimer(P.active),true);assert.equal(P.supprimer(P.active),false);assert.equal(P.variantes.length,1);
});
test('Enregistrer puis relire rend les mêmes variantes et les mêmes SHAB',()=>{
 const {P,o,objs}=exemple();P.variantes[1].plans.get(10).niv[0].gran={demande:[{type:'T2',n:3,m:42.5}],balcon:true};P.variantes[0].plans.get(10).niv[2].essai={total:4,demande:[{type:'T3',n:1,m:61}],balcon:false};
 P.activer(P.variantes[1]);const d=JSON.parse(JSON.stringify(P.donnees())),r=L.controler(d,[10]);assert.deepEqual(r,d);
 const Q=L.creer({batiments:()=>objs});Q.charger(r);assert.equal(Q.active.nom,'Variante B');assert.deepEqual(Q.variantes.map(v=>[v.nom,Q.total(v).s.toFixed(2),Q.total(v).types]),P.variantes.map(v=>[v.nom,P.total(v).s.toFixed(2),P.total(v).types]));
 assert.deepEqual(JSON.parse(JSON.stringify(Q.donnees())),d,'aucune dérive');assert.ok(JSON.stringify(d).length<260000,'taille : '+JSON.stringify(d).length);
 assert.ok(![...Q.variantes].some(v=>v.id===Q.id('v')),'les nouveaux identifiants sont libres');
 Q.charger(null);assert.deepEqual(Q.variantes.map(v=>v.nom),['Variante A']);
});
test('Un plan abîmé est refusé et signalé, sans emporter les autres',()=>{
 const {P}=exemple(),bon=()=>JSON.parse(JSON.stringify(P.donnees())),n=d=>d.variantes[0].plans[0].niv[1];
 const lire=d=>{let signal=0;const r=L.controler(d,[10],()=>signal++);return{r,signal}},sain=lire(bon());assert.equal(sain.signal,0);assert.equal(sain.r.variantes[0].plans.length,1);
 for(const [nom,f] of Object.entries({format:d=>{d.format=9},'sans variante':d=>{d.variantes=[]},'nom vide':d=>{d.variantes[0].nom=' '},'mur sans type':d=>{n(d).murs[0].type='béton'},'point infini':d=>{n(d).murs[0].a=[null,1]},'point très loin':d=>{n(d).murs[0].a=[1e9,1]},
  'meuble inconnu':d=>{n(d).meubles[0].type='piano'},'identifiant avec du code':d=>{n(d).murs[0].id='"><img onerror=x>'},'logement inconnu':d=>{n(d).pieces[0].log='zzz'},'double':d=>{n(d).murs[1].id=n(d).murs[0].id},'niveau en moins':d=>{d.variantes[0].plans[0].niv.pop()},'contour absent':d=>{d.variantes[0].plans[0].contours[0]=[]},
  'granulométrie illisible':d=>{n(d).gran={demande:[{type:'T9',n:1,m:3}],balcon:false}},'liste absente':d=>{delete n(d).balcons}})){const d=bon();f(d);const {r,signal}=lire(d);assert.equal(signal,1,nom);
  if(/^(format|sans variante|nom vide)$/.test(nom))assert.equal(r,null,nom);else{assert.equal(r.variantes[0].plans.length,0,nom);assert.deepEqual(r.variantes[1],sain.r.variantes[1],nom)}}
 assert.deepEqual(lire(null),{r:null,signal:1});
 // Les champs inconnus sont laissés de côté, les plans d'un bâtiment absent aussi.
 const d=bon();d.variantes[0].plans[0].piege=1;n(d).murs[0].piege=1;assert.equal(JSON.stringify(L.controler(d,[10])).includes('piege'),false);assert.equal(L.controler(bon(),[99]).variantes[0].plans.length,0);
});
test('Réglages saisis et pas encore appliqués : ils restent quand on annule, et n’entrent pas dans l’historique',()=>{
 const {P,plan}=exemple(),p=plan(),avant=P.photo(p),essai={total:5,demande:[{type:'T2',n:5,m:42}],balcon:false};
 p.niv[1].essai=essai;assert.equal(P.photo(p),avant);assert.equal(P.noter(p,avant),false);
 p.niv[1].murs=[];assert.equal(P.noter(p,avant),true);P.aller(p,'hist','futur');
 assert.equal(P.photo(p),avant);assert.deepEqual(p.niv[1].essai,essai);pres(shab(P),2019.9);
});
