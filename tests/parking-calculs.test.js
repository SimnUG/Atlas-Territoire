'use strict';
/* Road book 7, étape 1 : sous-sols, rez-de-chaussée en parking, surfaces et places, sans écran. */
const test=require('node:test');
const assert=require('node:assert/strict');
const {G,K,C,L,S,exemple,bat,FORMES,compose,lireExemple}=require('./exemples/parking-outils');
const pres=(a,b,nom='',t=.05)=>assert.ok(Math.abs(a-b)<=t+1e-9,`${nom} : ${a} au lieu de ${b}`);
const AVANT={emprise:1030,plancher:3172.5,habitable:2950.4,logements:43,shab:2167};
const verifier=(t,l,nom)=>{for(const k in l)pres(t[k],l[k],nom+', '+k,k==='shab'||k==='emprise'?.5:.05)};
const niv=P=>JSON.stringify(P.active.plans.get(14).niv);

test('Chiffres à retrouver : l’exemple avant, puis le rez-de-chaussée du bâtiment A en parking',()=>{
 const {P,A,totaux,plan}=exemple();assert.equal(P.active.nom,'A, balcons dehors');verifier(totaux(),AVANT,'avant');
 const p=plan(),communs=C.lire(p.niv[0],p.contours[0]).pieces.filter(x=>x.t.log==='commun').reduce((s,x)=>s+x.s,0);
 assert.equal(P.rdcParking(p,true),true);const t=totaux();
 verifier(t,{emprise:1030,plancher:2502.9,habitable:2327.7,logements:35,shab:1735},'en parking');pres(P.info(P.active,A).rdc.ferme,communs,'hall, escalier et locaux : une information');
 assert.equal(t.rdc,0);assert.ok(t.couvert>540&&t.couvert<640);
 P.rdcParking(p,false);assert.deepEqual({...totaux(),pmr:0},{...exemple().totaux(),pmr:0});
});
test('Un, deux ou trois sous-sols ne changent ni surface, ni emprise, ni logement, ni hauteur, ni distance',()=>{
 const {e,P,A,totaux}=exemple(),avant=totaux(),h=K.hautTout(A),d=JSON.stringify(K.distances(A,e.S.objs.filter(o=>o.kind==='terrain'),e.S.objs.filter(o=>o.kind==='bat'))),d0=niv(P);let couvert=0;
 for(const n of [1,2,3]){
  A.sous=n;P.brancher();const t=totaux();verifier(t,AVANT,n+' sous-sols');assert.equal(t.logements,avant.logements);assert.ok(t.couvert>couvert+600);couvert=t.couvert;
  assert.equal(K.hautTout(A),h);assert.equal(JSON.stringify(K.distances(A,e.S.objs.filter(o=>o.kind==='terrain'),e.S.objs.filter(o=>o.kind==='bat'))),d);
  assert.deepEqual(K.sousSols(A).map(x=>x.nom),n===1?['Sous-sol']:['Sous-sol −1','Sous-sol −2','Sous-sol −3'].slice(0,n));
 }
 assert.equal(niv(P),d0,'les plans des étages et leurs numéros ne bougent pas');
});
test('Cocher, décocher, cocher : logements puis parking reviennent identiques ; Annuler et Rétablir aussi',()=>{
 const {P,plan}=exemple(),p=plan(),faire=f=>{const a=P.photo(p);f();assert.equal(P.noter(p,a),true)},depart=P.photo(p),numeros=p.niv[0].logements.map(l=>l.nom);
 faire(()=>P.rdcParking(p,true));assert.equal(p.niv[0].logements.length,0);
 faire(()=>p.niv[0].places.push({id:'q1',p:[4,3],rot:0,l:2.75,L:5}));const {autre,...parking}=JSON.parse(JSON.stringify(p.niv[0]));
 faire(()=>P.rdcParking(p,false));const {autre:mis,...logements}=p.niv[0];assert.equal(JSON.stringify([logements,...p.niv.slice(1)]),depart);assert.deepEqual(logements.logements.map(l=>l.nom),numeros);assert.deepEqual(JSON.parse(JSON.stringify(mis)),parking);
 faire(()=>P.rdcParking(p,true));const {autre:_,...revenu}=p.niv[0];assert.deepEqual(JSON.parse(JSON.stringify(revenu)),parking);assert.equal(P.rdcParking(p,true),false);
 const fin=P.photo(p);while(P.aller(p,'hist','futur'));assert.equal(P.photo(p),depart);while(P.aller(p,'futur','hist'));assert.equal(P.photo(p),fin);
});
test('Annuler ne perd pas les réglages saisis dans la version en logements',()=>{
 const {P,plan}=exemple(),p=plan();p.niv[0].essai={total:3,demande:[],balcon:false};const a=P.photo(p);P.rdcParking(p,true);P.noter(p,a);P.aller(p,'hist','futur');assert.deepEqual(p.niv[0].essai,{total:3,demande:[],balcon:false});
});
test('Changer le rez-de-chaussée d’une variante ne change ni l’autre variante, ni l’autre bâtiment',()=>{
 const {P,A,B,plan}=exemple(),[v,w]=P.variantes,photo=(x,o)=>P.photo(x.plans.get(o.id)),avant=[[v,B],[w,A],[w,B]].map(x=>photo(...x)),t=P.total(w).s;
 P.rdcParking(plan(),true);assert.deepEqual([[v,B],[w,A],[w,B]].map(x=>photo(...x)),avant);assert.equal(P.total(w).s,t);assert.equal(P.info(w,A),null);assert.ok(P.info(v,A).rdc);
 P.activer(w);const c=P.creerVariante(true);P.rdcParking(c.plans.get(14),true);c.plans.get(14).niv[0].places.push({id:'z',p:[3,3],rot:0,l:2.75,L:5});assert.equal(photo(w,A),avant[1]);assert.equal(v.plans.get(14).niv[0].places.length,0);
});
test('Ajouter puis retirer un sous-sol : il est mis de côté et revient tel quel',()=>{
 const {P,A,plan}=exemple(),d0=niv(P),noms=plan().niv.flatMap(n=>n.logements.map(l=>l.nom)).join();
 A.sous=2;P.brancher();let p=plan();p.ss[0].places.push({id:'a',p:[25,8],rot:0,l:2.75,L:5});p.ss[1].poteaux.push({id:'b',p:[20,8],rot:0,l:.3,L:.3});const ss=JSON.stringify(p.ss);
 A.sous=1;P.brancher();p=plan();assert.equal(p.ss.length,1);assert.equal(JSON.stringify(p.ss[0]),JSON.stringify(JSON.parse(ss)[0]));
 delete A.sous;P.brancher();p=plan();assert.equal(p.ss,undefined);assert.equal(niv(P),d0);assert.equal(p.niv.flatMap(n=>n.logements.map(l=>l.nom)).join(),noms);
 A.sous=2;P.brancher();assert.equal(JSON.stringify(plan().ss),ss);assert.equal(niv(P),d0);
});
test('Un sous-sol neuf reprend l’escalier et l’ascenseur du rez-de-chaussée, à la même place ; vide si le rez-de-chaussée est vide',()=>{
 for(const [nom,pts] of Object.entries(FORMES)){
  const o=bat(pts,{sous:1}),p=compose(o),x=S.enSousSol(p.niv[0],p.contours[0]),lu=C.lire(x,p.contours[0]),av=C.lire(p.niv[0],p.contours[0]).pieces.filter(q=>q.t&&/^(escalier|ascenseur)/i.test(q.t.nom));
  pres(C.difference(lu,p.contours[0]),0,nom,.1);assert.deepEqual(lu.pieces.filter(q=>q.t&&q.t.nom!=='Parking').map(q=>q.t.nom).sort(),av.map(q=>q.t.nom).sort(),nom);
  for(const a of av){const b=lu.pieces.find(q=>q.t?.id===a.t.id);pres(b.s,a.s,nom+' '+a.t.nom);assert.ok(G.lg(G.sub(a.c,b.c))<.6)}
  const debout=l=>l.filter(m=>S.DEBOUT.includes(m.type)).map(m=>[m.type,m.p]);assert.deepEqual(debout(x.meubles),debout(p.niv[0].meubles));assert.equal(x.logements.length+x.balcons.length,0);
 }
 const vide=L.neuf(bat(FORMES.l,{sous:3}));assert.equal(vide.ss.length,3);assert.ok(vide.ss.every(x=>!L.occupe(x)&&L.enParking(x)));
 assert.ok(!L.occupe(S.enSousSol(L.neuf(bat(FORMES.l)).niv[0],FORMES.l)));
});
test('Rez-de-chaussée en parking, toutes les formes : les communs restent à l’identique, le reste s’ouvre',()=>{
 for(const [nom,pts] of Object.entries(FORMES)){
  const p=compose(bat(pts)),av=C.lire(p.niv[0],p.contours[0]).pieces.filter(q=>q.t?.log==='commun'),x=S.enParking(p.niv[0],p.contours[0]),lu=C.lire(x,p.contours[0]);
  pres(C.difference(lu,p.contours[0]),0,nom,.1);assert.ok(lu.pieces.some(q=>S.estParking(q.t)),nom);
  for(const a of av)pres(lu.pieces.find(q=>q.t.id===a.t.id).s,a.s,nom+' '+a.t.nom);
  assert.equal(lu.pieces.filter(q=>q.t.nom!=='Parking').length,av.length,nom);assert.ok(lu.pieces.every(q=>q.t),nom);
  assert.equal(x.ouvertures.filter(o=>o.type==='fenetre'&&!av.length).length,0);
  const murs=new Map(lu.murs.map(m=>[m.id,m]));for(const o of x.ouvertures){const m=murs.get(o.mur);assert.ok(m&&o.d-o.l/2>0&&o.d+o.l/2<C.long(m)+.01,nom+' : '+o.type)}
  // Une ouverture n'en recouvre jamais une autre.
  for(const o of x.ouvertures)for(const q of x.ouvertures)if(o!==q&&o.mur===q.mur)assert.ok(Math.abs(o.d-q.d)>=(o.l+q.l)/2-.01,nom+' : ouvertures séparées');
  assert.equal(x.ouvertures.filter(o=>o.type==='parking').length,1,nom+' : une porte de parking');assert.equal(x.ouvertures.find(o=>o.type==='parking').l,3.5);assert.ok(x.ouvertures.some(o=>o.type==='grille'),nom);
  assert.equal(x.places.length,0);assert.equal(x.balcons.length,0);
 }
 const v=S.enParking(L.neuf(bat(FORMES.barre)).niv[0],FORMES.barre);assert.ok(v.ouvertures.some(o=>o.type==='parking'));assert.deepEqual(v.pieces.map(p=>p.nom),['Parking']);
});
test('Décocher un rez-de-chaussée qui n’avait pas de logements : il est vide, prêt à être composé',()=>{
 const o=bat(FORMES.barre),P=L.creer({batiments:()=>[o]});P.brancher();const p=P.active.plans.get(1);P.rdcParking(p,true);assert.equal(P.commence(),true);P.rdcParking(p,false);
 assert.deepEqual(Object.fromEntries(L.LISTES.map(k=>[k,p.niv[0][k].length])),{murs:0,ouvertures:0,pieces:0,meubles:0,balcons:0,logements:0});assert.equal(L.dessine(p.niv[0]),false);assert.equal(P.commence(),true,'le parking mis de côté est gardé');
});
test('La porte de parking se pose du côté de l’accès, sinon du côté le plus proche de la rue',()=>{
 for(const [cible,mur] of [[[[-5,-9],[60,-9]],'f0'],[[[48,-5],[48,30]],'f1'],[[[-5,30],[60,30]],'f2'],[[[-9,-5],[-9,30]],'f3']]){
  const c=[[0,0],[40,0],[40,13],[0,13]],x=S.enParking(L.neuf(bat(c)).niv[0],c,[cible]);assert.equal(x.ouvertures.find(o=>o.type==='parking').mur,mur);
 }
});
test('Un volume posé en hauteur : ni sous-sol, ni parking ; tout revient quand il est reposé',()=>{
 const {P,A,plan,totaux}=exemple();P.rdcParking(plan(),true);A.sous=1;P.brancher();plan().ss[0].places.push({id:'a',p:[25,8],rot:0,l:2.75,L:5});const ph=P.photo(plan()),t=totaux();
 A.z0=3;assert.deepEqual(K.sousSols(A),[]);assert.equal(P.info(P.active,A),null);P.brancher();assert.equal(L.enParking(plan().niv[0]),false);assert.equal(plan().ss,undefined);assert.equal(plan().niv[0].logements.length,8);
 A.z0=0;P.brancher();assert.equal(P.photo(plan()),ph);assert.deepEqual(totaux(),t);
});

/* ---------- compter les places ---------- */
const CONTOUR=[[0,0],[30,0],[30,16],[0,16]],place=(id,p,plus={})=>({id,p,rot:0,l:2.75,L:5,...plus});
function compter(places,plus={}){const x={...S.parking(),places,...plus},lu=C.lire(x,CONTOUR);return S.controler(x,CONTOUR,lu,plus.r||[])}
test('Une place compte si elle tient entièrement ; sinon la raison est dite',()=>{
 const raison=(l,plus,id='a')=>compter(l,plus).get(id).raison;
 assert.equal(raison([place('a',[1.675,2.8])]),null,'contre deux façades');assert.equal(raison([place('a',[1.6,2.8])]),'Elle touche la façade.');assert.equal(raison([place('a',[.5,2.8])]),'Elle dépasse du niveau.');assert.equal(raison([place('a',[40,2.8])]),'Elle dépasse du niveau.');
 assert.equal(raison([place('a',[5,2.8]),place('b',[7.75,2.8])]),null);assert.equal(raison([place('a',[5,2.8]),place('b',[7.7,2.8])]),'Elle touche une autre place.');
 assert.equal(raison([place('a',[5,2.8])],{poteaux:[{id:'p',p:[6,4],rot:0,l:.3,L:.3}]}),'Elle touche un poteau.');assert.equal(raison([place('a',[5,2.8])],{murs:[{id:'m',type:'cloison',a:[6,.15],b:[6,8]}]}),'Elle touche un mur.');
 assert.equal(raison([place('a',[5,2.8])],{r:[{p:[8,8],rot:90,l:3.5,L:18.7}]}),null);assert.equal(raison([place('a',[5,2.8])],{r:[{p:[8,5],rot:90,l:3.5,L:18.7}]}),'Elle touche une rampe.');
 assert.equal(raison([place('a',[5,2.8])],{meubles:[{id:'e',type:'escalier',p:[6,4],rot:0}]}),'Elle touche l’escalier.');
});
test('La tolérance de 6 mm vaut aussi pour les places du plan',()=>{
 assert.equal(compter([place('a',[1.671,2.796])]).get('a').ok,true);assert.equal(compter([place('a',[1.66,2.8])]).get('a').ok,false);
 assert.equal(compter([place('a',[5,2.8]),place('b',[7.746,2.8])]).get('b').ok,true);
});
test('Une place sans circulation devant elle est signalée, mais compte',()=>{
 assert.equal(compter([place('a',[5,2.8])]).get('a').sansAllee,false);
 const r=compter([place('a',[5,2.8]),place('b',[5,7.8]),place('c',[5,12.8])]);assert.deepEqual(['a','b','c'].map(i=>[r.get(i).ok,r.get(i).sansAllee]),[[true,true],[true,true],[true,true]]);
 const epi=S.rangee([.3,.3],[29.7,.3],1,K.PLACE,45);assert.ok(epi.length>=6);const e=compter(epi.map((x,i)=>({...x,id:'e'+i})));assert.ok([...e.values()].every(x=>x.ok&&!x.sansAllee),'en épi, avec 5 m devant');
});
test('Rangée : autant de places que la longueur le permet, dans tous les sens, droites ou en épi',()=>{
 for(const w of [0,.4,2,-1.1])for(const cote of [1,-1])for(const [L_,n] of [[27.5,10],[27.496,10],[27.48,9],[2.75,1],[2.7,0]]){
  const l=S.rangee([3,4],G.add([3,4],[Math.cos(w)*L_,Math.sin(w)*L_]),cote);assert.equal(l.length,n,L_+' m');
  for(const [i,e] of l.entries()){const d=G.sub(e.p,[3,4]),u=[Math.cos(w),Math.sin(w)];pres(G.dot(d,u),2.75*(i+.5),'écart',1e-6);pres(G.cro(u,d),2.5*cote,'côté',1e-6)}
 }
 for(const epi of [30,45,60,-45]){const l=S.rangee([0,0],[30,0],1,K.PLACE,epi).map(S.coins);assert.ok(l.length>3);l.forEach((a,i)=>{assert.ok(a.every(q=>q[0]>-.01&&q[0]<30.01&&q[1]>-.01));for(const b of l.slice(0,i))assert.equal(S.touche(a,b),false)})}
 const droite=S.rangee([0,0],[14,0],1),penchee=S.pencher(droite,45),bord=l=>[0,1].map(k=>Math.min(...l.flatMap(S.coins).map(q=>q[k])));bord(penchee).forEach((v,k)=>pres(v,bord(droite)[k],'le dos et le premier coin restent',1e-6));for(let i=1;i<penchee.length;i++)assert.equal(S.touche(S.coins(penchee[i]),S.coins(penchee[i-1])),false);
 S.pencher(penchee,0).forEach((e,i)=>{assert.equal(e.epi,undefined);assert.ok(G.lg(G.sub(e.p,droite[i].p))<1e-9)});
});
test('Rampe : 18,70 m pour 2,80 m à 15 %',()=>{
 assert.equal(S.longueurRampe(2.8,15),18.7);assert.equal(S.longueurRampe(3,15),20);assert.equal(S.longueurRampe(2.5,10),25);
 const {P,A,plan}=exemple();A.sous=2;P.brancher();plan().ss[1].rampes.push({id:'r',p:[25,8],rot:90,l:3.5,pente:15});
 assert.deepEqual([[-2,1,0],[-1,0,1],[0,0,0]].map(([i])=>{const r=P.rampes(plan(),i,A);return[r.propres.length,r.dessous.length]}),[[1,0],[0,1],[0,0]],'elle se voit sur ses deux niveaux');A.hs=3;assert.equal(P.rampes(plan(),-1,A).dessous[0].L,20);
});
test('Étirer le bâtiment en 3D : parkings et sous-sols suivent, les places qui dépassent ne comptent plus',()=>{
 const {P,A,plan,totaux}=exemple();P.rdcParking(plan(),true);A.sous=1;P.brancher();const l=[place('a',[34,2],{rot:90}),place('b',[25,2],{rot:90})];plan().ss[0].places=l;plan().niv[0].places=JSON.parse(JSON.stringify(l));
 let t=totaux();assert.deepEqual([t.rdc,t.sousSol,t.places],[2,2,14]);const avant=JSON.stringify(A.pts);
 K.fixerLongueur(A,0,30);t=totaux();assert.deepEqual([t.rdc,t.sousSol],[1,1]);const p=P.vue(P.active,A).p;assert.deepEqual(p.ss[0].places,l,'elles restent dans le plan, pour être signalées');pres(G.aire(p.contours[0]),G.aire(A.pts));
 A.pts=JSON.parse(avant);t=totaux();assert.deepEqual([t.rdc,t.sousSol],[2,2]);
 A.pts=A.pts.map(q=>G.add(G.tour(q,1.3),[80,-20]));t=totaux();assert.deepEqual([t.rdc,t.sousSol],[2,2],'déplacé et tourné');
 A.pts=G.pousser(A.pts,5)(3);t=totaux();assert.deepEqual([t.rdc,t.sousSol],[2,2],'le côté du premier coin poussé');P.brancher();t=totaux();assert.deepEqual([t.rdc,t.sousSol],[2,2]);
});
test('Un logement et un commerce dessinés dans un rez-de-chaussée en parking ne comptent pas (road book 9)',()=>{
 const o=bat(CONTOUR),P=L.creer({batiments:()=>[o]});P.brancher();const p=P.active.plans.get(1);P.rdcParking(p,true);const x=p.niv[0];x.murs.push({id:'m1',type:'mur',a:[20,.15],b:[20,15.85]},{id:'m2',type:'mur',a:[20,8],b:[29.85,8]});
 x.pieces=[];S.nommer(x,p.contours[0]);const lu=C.lire(x,p.contours[0]),[haut,bas]=lu.pieces.filter(q=>q.c[0]>20).sort((a,b)=>b.c[1]-a.c[1]);assert.equal(P.info(P.active,o).rdc.ferme,0);
 bas.t.nom='Commerce';haut.t.nom='Séjour';haut.t.log='l1';x.logements.push({id:'l1',nom:'001'});const i=P.info(P.active,o).rdc,s=G.aire(o.pts)*.9;
 pres(i.ferme,haut.s+bas.s);pres(K.plancher(o,P.info(P.active,o)),s*2,'',1e-6);pres(K.habitable(o,.93,P.info(P.active,o)),s*2*.93,'',1e-6);const t=P.total(P.active);assert.deepEqual([t.n,t.s,t.b,t.types],[0,0,0,'']);assert.equal(x.logements.length,1,'le dessin reste');
 const e=K.etages(o,.93,P.info(P.active,o));assert.equal(e.length,3);pres(e.reduce((a,b)=>a+b.plancher,0),K.plancher(o,P.info(P.active,o)));assert.ok(e[0].parking&&!e[1].parking);
});
test('Une maquette d’avant reste identique : aucun champ nouveau dans ses plans',()=>{
 const e=lireExemple(),ids=[14,15],lu=L.controler(e.plans,ids);assert.deepEqual(lu,JSON.parse(JSON.stringify(e.plans)));
 const {P}=exemple(),t=JSON.stringify(P.donnees());for(const k of ['usage','places','rampes','poteaux','"ss"','autre'])assert.equal(t.includes(k),false,k);
});
