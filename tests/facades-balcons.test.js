'use strict';
/* Road book Façades et styles, étape 2 : balcons, terrasses, balcons creusés et toits. */
const test=require('node:test');
const assert=require('node:assert/strict');
const T=require('three');
const J='../public/maquette-3d/';
const {add,sub,dot,lg,uni,tour,aire}=require(J+'geometrie'),C=require(J+'plan-calculs'),K=require(J+'calculs'),L=require(J+'plans'),D=require(J+'donnees'),F=require(J+'facades');
const E=require('./exemples/facades-exemple'),{FORMES,construire,bat,percer,rectangles}=require('./exemples/facades-outils');

const pres=(a,b,e=.005,m)=>assert.ok(Math.abs(a-b)<=e,(m||'')+' '+a+' au lieu de '+b);
/* Boîtes d'une matière : 36 sommets chacune. Rend leurs coins extrêmes, à plat et en hauteur. */
const boites=lot=>{const r=[];for(let i=0;i<(lot?.p.length||0);i+=108){const q=[];for(let j=0;j<108;j+=3)q.push(lot.p.slice(i+j,i+j+3));const y=q.map(p=>p[1]);r.push({bas:Math.min(...y),haut:Math.max(...y),q:q.map(p=>[p[0],-p[2]])})}return r};
/* Étendue d'une boîte vue depuis une façade : le long du mur et vers l'extérieur. */
const vue=(b,m)=>{const u=C.sens(m),n=[u[1],-u[0]],a=add(m.a,n,C.EPAIS.facade/2),t=b.q.map(p=>dot(sub(p,a),u)),d=b.q.map(p=>dot(sub(p,a),n));return{t0:Math.min(...t),t1:Math.max(...t),d0:Math.min(...d),d1:Math.max(...d)}};
const surface=lot=>{let s=0;for(let i=0;i<(lot?.p.length||0);i+=9){const t=[0,3,6].map(j=>new T.Vector3(...lot.p.slice(i+j,i+j+3)));s+=t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).length()/2}return s};
const plan=(o,i,x)=>{const p=L.neuf(o);p.niv[i]={...L.vide(),murs:[{id:'m',type:'mur',a:[1,1],b:[2,1]}],...x};return p};
const fen=(mur,d,l,type='fenetre',id='o'+mur+d)=>({id,type,mur,d,l,cote:1,charn:0}),balc=(mur,d,l,p,id='b'+mur+d)=>({id,mur,d,l,p,log:null});

test('L’exemple du road book : fenêtres, portes et balcons des deux bâtiments, surfaces comprises',()=>{
 const bats=E.batiments(),P=E.plans(bats),l=P.variantes.map(v=>bats.map(o=>{const c=construire(o,P.vue(v,o).p).compte;return[c.fenetres,c.portes,c.balcons+c.loggias]}));
 assert.deepEqual(l,[[[77,1,31],[24,0,8]],[[98,1,31],[24,0,6]]]);
 assert.deepEqual(P.variantes.map(v=>Math.round(P.total(v).s)),[2167,2097]);
 const t=K.totaux(bats,.93);pres(t.plancher,3172.5,.01);pres(t.habitable,2950.4,.05);pres(t.emprise,1030,.01);
});
test('Balcon en étage : une dalle de 20 cm et un garde-corps de 1,02 m sur trois côtés, à la place du plan',()=>{
 for(const [nom,pts] of Object.entries(FORMES)){
  const o=bat(pts.map(p=>add(tour(p,-.7),[5,9]))),p=percer(o),r=construire(o,p),m=C.facades(p.contours[1]),b=p.niv[1].balcons,z=o.h1,dalles=boites(r.lots.dalle);
  assert.equal(dalles.length,b.length,nom);
  b.forEach((x,i)=>{const mur=m.find(m=>m.id===x.mur),k=dalles.findIndex(d=>{const v=vue(d,mur);return Math.abs(v.t0-(x.d-x.l/2))<.005+C.EPAIS.facade&&Math.abs(v.d0)<.005});assert.ok(k>=0,nom+' '+x.id);
   const v=vue(dalles[k],mur);pres(v.t1-v.t0,x.l);pres(v.d1,x.p);pres((v.t0+v.t1)/2,x.d);pres(dalles[k].haut-dalles[k].bas,.2);pres(dalles[k].haut,z+.02);dalles.splice(k,1)});
  // Trois vitres et neuf montants par balcon, jamais du côté du mur.
  assert.equal(rectangles(r.lots.verre).length,3*b.length,nom);const g=boites(r.lots.garde);assert.equal(g.length,9*b.length);
  for(const x of g){assert.ok(x.bas>=z&&x.haut<=z+.02+1.02+1e-6);}pres(Math.max(...g.map(x=>x.haut)),z+.02+1.02);
  assert.equal(r.compte.balcons,p.niv.reduce((s,n)=>s+n.balcons.length,0));
 }
});
test('Au rez-de-chaussée, une terrasse au sol sans garde-corps ; un volume posé en hauteur garde le sien',()=>{
 const x={balcons:[balc('f0',9,4,2)]},bas=bat(D.FORMES.barre),r=construire(bas,plan(bas,0,x));
 assert.equal(r.lots.garde,undefined);assert.equal(r.lots.dalle,undefined);const [s]=boites(r.lots.sol);assert.equal(s.bas,0);assert.ok(s.haut>.14&&s.haut<=.15);pres(vue(s,C.facades(bas.pts)[0]).d1,2);
 const haut=bat(D.FORMES.barre,{z0:3}),q=construire(haut,plan(haut,0,x));assert.equal(rectangles(q.lots.verre).length,3);assert.equal(q.lots.sol,undefined);
});
test('Terrasse d’attique : un sol, et le garde-corps au bord du toit du dessous',()=>{
 const o=bat(D.FORMES.barre,{toit:'attique',ret:1.8}),r=construire(o,plan(o,2,{balcons:[balc('f0',9,4,1.7)]}));
 assert.equal(boites(r.lots.sol).length,1);assert.equal(r.lots.dalle,undefined);assert.equal(r.compte.balcons,1);
 const v=rectangles(r.lots.verre);assert.equal(v.length,4);for(const x of v){pres(x.bas,5.8+.08);const d=Math.min(...o.pts.map((a,i)=>Math.abs(dot(sub(x.m,a),(u=>[u[1],-u[0]])(uni(sub(o.pts[(i+1)%4],a)))))));pres(d,.12)}
 // Plus profond que le retrait, il dépasse du bâtiment : c'est un balcon, avec sa dalle et ses trois côtés.
 const q=construire(o,plan(o,2,{balcons:[balc('f0',9,4,2.6)]}));assert.equal(boites(q.lots.dalle).length,1);assert.equal(rectangles(q.lots.verre).length,7);
 // Un attique sans plan reste nu.
 assert.equal(construire(o,plan(o,1,{})).lots.garde,undefined);
});
/* Une loggia de 4 m sur 2 au milieu de la façade A d'une barre, et sa fenêtre sur le séjour. */
const loggia=(nom='Loggia')=>({murs:[{id:'l1',type:'mur',a:[8,.15],b:[8,2.15]},{id:'l2',type:'facade',a:[8,2.15],b:[12,2.15]},{id:'l3',type:'mur',a:[12,2.15],b:[12,.15]}],
 pieces:[{id:'p1',p:[10,1],nom,log:null},{id:'p2',p:[10,6],nom:'Séjour',log:null}],ouvertures:[fen('f0',9.85,3.6,'ouvert'),fen('l2',2.5,2.4),fen('f0',3,1.2)]});
test('Balcon dans l’emprise : le volume est creusé, avec son sol, son plafond et la fenêtre du fond',()=>{
 for(const i of [0,1]){
  const o=bat(D.FORMES.barre),p=plan(o,i,loggia()),r=construire(o,p),z=i?3:0,H=i?2.8:3,net=C.lire(p.niv[i],p.contours[i]).pieces.find(x=>x.t.nom==='Loggia').s;
  assert.equal(r.compte.loggias,1);assert.equal(r.compte.fenetres,2);
  const v=rectangles(r.lots.vitre),fond=v.find(x=>x.m[1]>1);assert.equal(v.length,2);pres(fond.m[0],10.5);pres(fond.l,2.4);pres(fond.m[1],2+.12);pres(fond.bas,z+.04,.03);assert.ok(fond.n[1]<-.99,'tournée vers la façade');
  pres(surface(r.lots.plafond),net,.01);pres(r.lots.plafond.p[1],z+H-.25);assert.ok(r.lots.plafond.n[1]<0);
  // La façade est ouverte : le mur de la face A est percé sur 3,60 m, de son sol à son plafond.
  const face=rectangles(r.lots.mur).filter(x=>Math.abs(x.m[1])<1e-6&&x.bas>=z-1e-6&&x.haut<=z+H+1e-6&&x.n[1]<-.99);assert.ok(!face.some(x=>x.m[0]>8.3&&x.m[0]<11.7&&x.bas<z+1&&x.haut>z+1.2),'plus de mur devant la loggia');
  assert.equal(rectangles(r.lots.verre).length,i?1:0,'garde-corps seulement en étage');
 }
});
test('Sans pièce extérieure, ou sans ouverture sur la façade, rien n’est creusé',()=>{
 const o=bat(D.FORMES.barre);let r=construire(o,plan(o,1,loggia('Bureau')));assert.equal(r.compte.loggias,0);assert.equal(r.lots.plafond,undefined);assert.equal(r.compte.fenetres,2,'l’ouverture devient un vitrage');
 const x=loggia();x.ouvertures[0].type='fenetre';r=construire(o,plan(o,1,x));assert.equal(r.compte.loggias,0);assert.equal(r.compte.fenetres,2);
 for(const nom of ['Balcon','balcon 2','Terrasse','LOGGIA'])assert.equal(construire(o,plan(o,1,loggia(nom))).compte.loggias,1,nom);
});
test('Couvertine au bord des toits plats, au ras de la hauteur du bâtiment',()=>{
 for(const [toit,n] of [['plat',4],['attique',8],['pente',0]]){const o=bat(D.FORMES.barre,{toit}),b=boites(construire(o,null).lots.couvertine);assert.equal(b.length,n,toit);if(n)pres(Math.max(...b.map(x=>x.haut)),K.hautTout(o));for(const x of b)pres(x.haut-x.bas,.103)}
});

/* ---------- toit en pente ---------- */
const versant=lot=>{const r=[];for(let i=0;i<(lot?.p.length||0);i+=18){if(lot.n[i+1]<.01||lot.n[i+1]>.999)continue;const q=[0,3,6,9,12,15].map(j=>lot.p.slice(i+j,i+j+3));const x=q.map(p=>p[0]),y=q.map(p=>p[1]);r.push({x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y),z:-q[0][2]})}return r.sort((a,b)=>a.x0-b.x0)};
const maison=(plus={})=>bat(D.FORMES.barre,{n:1,toit:'pente',pente:40,...plus}); // versants f0 et f2, pignons f1 et f3
test('Combles : une fenêtre d’un versant devient une fenêtre de toit, à sa place et à sa largeur',()=>{
 const o=maison(),r=construire(o,plan(o,1,{ouvertures:[fen('f0',4,1),fen('f0',10,2.4),fen('f2',6,1.2,'coulissante')]})),v=versant(r.lots.vitre),h=K.faite(o).h;
 assert.equal(r.compte.fenetres,3);assert.equal(v.length,4,'2,40 m : deux fenêtres côte à côte');
 const a=v.filter(q=>q.z<6);pres(a[0].x0,4.15-.5);pres(a[0].x1,4.15+.5);pres(a[1].x0,10.15-1.2);pres(a[2].x1,10.15+1.2);assert.ok(a[2].x0-a[1].x1<.09);
 for(const q of v){assert.ok(q.y0>3.9&&q.y1<3+h-.2,'dans la pente');}
 const b=v.find(q=>q.z>6);pres((b.x0+b.x1)/2,30-6.15,.01,'versant opposé, dans le bon sens');
});
test('Combles : une fenêtre de pignon perce le mur, sous le rampant ; un balcon de pignon est dessiné',()=>{
 const o=maison(),h=K.faite(o).h,r=construire(o,plan(o,1,{ouvertures:[fen('f1',5.85,1.2),fen('f1',3.2,1),fen('f3',5.85,1.2)],balcons:[balc('f3',5.85,3,1.2)]})),v=rectangles(r.lots.vitre),m=x=>v.find(q=>Math.abs(q.m[0]-(x[0]?30-F.RETRAIT:F.RETRAIT))<.01&&Math.abs(q.m[1]-x[1])<.01);
 assert.equal(r.compte.fenetres,3);assert.equal(v.length,3);
 const [c,b,p]=[m([1,6]),m([1,3.35]),m([0,6])];pres(c.bas,3+.95);pres(c.haut,3+2.2);pres(c.l,1.2);assert.ok(b.haut<=3+h*(3.35-.5)/6-.19&&b.haut-b.bas>.44,'sous le toit');pres(p.bas,3+.04,.005,'porte-fenêtre devant le balcon');
 assert.equal(r.compte.balcons,1);assert.equal(boites(r.lots.dalle).length,1);assert.equal(rectangles(r.lots.verre).length,3);
 // La surface des deux pignons est celle du triangle, moins les percements.
 const mur=r.lots.mur;let s=0;for(let i=0;i<mur.p.length;i+=9){const q=[0,3,6].map(j=>new T.Vector3(...mur.p.slice(i+j,i+j+3)));if(Math.abs(mur.n[i])>.999&&q.every(p=>p.y>=3-1e-6&&(Math.abs(p.x)<1e-6||Math.abs(p.x-30)<1e-6)))s+=q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).length()/2}
 pres(s,2*12*h/2-v.reduce((s,q)=>s+q.l*(q.haut-q.bas),0),.01);
});
test('Combles : ce que le toit empêche de dessiner est compté, jamais oublié ni inventé',()=>{
 const o=maison(),r=construire(o,plan(o,1,{ouvertures:[fen('f0',4,1.2),fen('f1',.6,.8),fen('f2',4,.9,'porte')],balcons:[balc('f0',4,3,1.5),balc('f2',9,3,1.5)]}));
 assert.deepEqual(r.compte.absents,{balcons:2,ouvertures:2});assert.equal(r.compte.fenetres,1);assert.equal(r.compte.balcons,0);assert.equal(r.lots.dalle,undefined);
 const plat=maison({pente:8}),q=construire(plat,plan(plat,1,{ouvertures:[fen('f0',4,1.2)]}));assert.equal(q.compte.absents.ouvertures,1,'toit trop bas');
 // Loggia sous un versant : elle demanderait d'ouvrir le toit.
 const l=construire(o,plan(o,1,loggia()));assert.equal(l.compte.absents.balcons,1);assert.equal(l.lots.plafond,undefined);
 // Combles sans plan : dit à part, sans fenêtre inventée.
 const vide=construire(o,plan(o,0,{}));assert.equal(vide.compte.comblesVides,true);assert.equal(vide.compte.sansPlan,0);assert.equal(construire(o,null).compte.comblesVides,false);
});
test('Combles : une loggia au milieu d’un grand pignon se creuse sous le toit',()=>{
 const o=bat([[0,0],[24,0],[24,18],[0,18]],{n:1,toit:'pente',pente:45}),x={murs:[{id:'l1',type:'mur',a:[23.85,7.5],b:[21.85,7.5]},{id:'l2',type:'facade',a:[21.85,7.5],b:[21.85,10.5]},{id:'l3',type:'mur',a:[21.85,10.5],b:[23.85,10.5]}],pieces:[{id:'p1',p:[23,9],nom:'Loggia',log:null}],ouvertures:[fen('f1',8.85,2.6,'ouvert'),fen('l2',1.5,1.6)]};
 const r=construire(o,plan(o,1,x));assert.equal(r.compte.loggias,1);assert.equal(r.compte.fenetres,1);assert.deepEqual(r.compte.absents,{balcons:0,ouvertures:0});assert.ok(r.lots.plafond.p[1]>3+2&&r.lots.plafond.p[1]<=3+2.5);assert.equal(rectangles(r.lots.verre).length,1);
});
test('Le toit garde sa hauteur et son emprise, avec ou sans fenêtres',()=>{
 for(const toit of ['plat','attique','pente']){const o=bat(D.FORMES.barre,{toit}),y=r=>Math.max(...Object.entries(r.lots).filter(([k])=>!['garde','verre'].includes(k)).flatMap(([,l])=>l.p.filter((_,i)=>i%3===1)));
  pres(y(construire(o,null)),K.hautTout(o),.004,toit);pres(y(construire(o,percer(o))),K.hautTout(o),.004,toit)}
});
test('Supprimer un balcon du plan le retire de la 3D, et seulement lui',()=>{
 const bats=E.batiments(),P=E.plans(bats),[A]=bats,p=P.vue(P.active,A).p,avant=construire(A,p);p.niv[2].balcons.splice(3,1);const apres=construire(A,p);
 assert.equal(apres.compte.balcons,avant.compte.balcons-1);assert.equal(boites(apres.lots.dalle).length,boites(avant.lots.dalle).length-1);
});
