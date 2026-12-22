'use strict';
/* Road book Façades et styles, étape 1 : les fenêtres et les portes de la 3D viennent du plan 2D de la variante active. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const T=require('three');
const J='../public/maquette-3d/';
const {add,sub,dot,lg,uni,tour,aire}=require(J+'geometrie'),C=require(J+'plan-calculs'),K=require(J+'calculs'),L=require(J+'plans'),D=require(J+'donnees'),F=require(J+'facades'),S=require(J+'styles');
const E=require('./exemples/facades-exemple');
const trianguler=p=>T.ShapeUtils.triangulateShape(p.map(a=>new T.Vector2(a[0],a[1])),[]);
const construire=(o,p)=>F.construire(o,p,S.complet(o),trianguler);

const FORMES={...D.FORMES,biais:[[0,0],[30,0],[30,13],[0,11.5]],libre:[[0,0],[18,-3],[27,8],[14,17],[3,12]]};
const bat=(pts,plus={})=>({id:1,kind:'bat',pts:pts.map(p=>p.slice()),n:2,h1:3,h:2.8,z0:0,toit:'plat',ret:1.5,pente:35,...plus});
const POSES=[['fenetre',1.2],['fenetre',2.4],['coulissante',1.6],['porte',.93]];
/* Un plan qui porte, sur chaque façade, autant d'ouvertures que la place le permet, jamais au milieu : un sens inversé se verrait. */
function percer(o){
 const p=L.neuf(o);let k=0;
 p.niv.forEach((n,i)=>{
  n.murs=[{id:'m1',type:'cloison',a:[1,1],b:[2,1]}];
  C.facades(p.contours[i]).forEach((m,j)=>{const l=C.long(m);let d=.5;for(let q=0;q<3;q++){const [type,w]=POSES[(k+j)%4];if(d+w+.3>l)break;k++;n.ouvertures.push({id:'o'+k,type,mur:m.id,d:d+w/2,l:w,cote:1,charn:0});d+=w+.45+q*.2}});
 });
 return p;
}
/* Rectangles de face d'une matière : [milieu à plat, largeur, bas, haut], un par paire de triangles. */
function rectangles(lot){
 const r=[];if(!lot)return r;
 for(let i=0;i<lot.p.length;i+=18){
  const q=[];for(let j=0;j<18;j+=3)q.push(lot.p.slice(i+j,i+j+3));const n=lot.n.slice(i,i+3);if(Math.abs(n[1])>.01)continue;
  const a=[q[0][0],-q[0][2]],b=[q[1][0],-q[1][2]],y=q.map(v=>v[1]);r.push({m:[(a[0]+b[0])/2,(a[1]+b[1])/2],l:lg(sub(b,a)),bas:Math.min(...y),haut:Math.max(...y),n:[n[0],-n[2]]});
 }
 return r;
}
/* Là où chaque ouverture doit être, calculé depuis le plan seul : sur la face extérieure du mur, puis en retrait du tableau. */
function attendues(o,p,types){
 const l=[];
 p.niv.forEach((n,i)=>{if(!L.dessine(n)||i>=o.n&&o.toit==='pente')return;const z=o.z0+(i?o.h1+(i-1)*o.h:0);
  for(const m of C.facades(p.contours[i]))for(const q of n.ouvertures)if(q.mur===m.id&&types.includes(q.type)){const u=C.sens(m);l.push({m:add(add(m.a,u,q.d),[u[1],-u[0]],C.EPAIS.facade/2-F.RETRAIT),l:q.l,z,q})}
 });
 return l;
}
/* Chaque ouverture attendue se retrouve une fois et une seule, et rien d'autre n'est dessiné. */
function comparer(vus,attendus,nom){
 assert.equal(vus.length,attendus.length,nom);const reste=vus.slice();
 for(const a of attendus){
  const i=reste.findIndex(v=>lg(sub(v.m,a.m))<.005&&Math.abs(v.l-a.l)<.005&&v.bas>=a.z&&v.bas<a.z+1);
  assert.ok(i>=0,nom+' : ouverture '+a.q.id+' ('+a.q.type+') absente ou mal placée');reste.splice(i,1);
 }
}
/* Une porte est une boîte : sa face avant, puis son dos, puis ses chants. Seule la face avant compte. */
const portes=r=>rectangles(r.lots.porte).filter(v=>v.l>.2).filter((_,i)=>i%2===0);

test('L’exemple du road book : fenêtres et portes du bâtiment A, dans les deux variantes',()=>{
 const bats=E.batiments(),P=E.plans(bats),[A,B]=bats;
 const de=v=>construire(A,P.vue(v,A).p),[a,b]=P.variantes.map(de);
 assert.equal(a.compte.fenetres,77);assert.equal(a.compte.portes,1);assert.equal(a.compte.sansPlan,0);
 // Plan B : 98 fenêtres au total, dont celles du fond des balcons creusés, qui viennent à l'étape 2.
 assert.equal(b.compte.portes,1);assert.ok(b.compte.fenetres<98);
 P.variantes.forEach((v,k)=>{const p=P.vue(v,A).p;comparer(rectangles([a,b][k].lots.vitre),attendues(A,p,['fenetre','coulissante']),v.nom)});
 // Bâtiment B, sous son toit en pente : les étages courants seuls, les combles viennent à l'étape 2.
 const q=P.vue(P.variantes[0],B).p;comparer(rectangles(construire(B,q).lots.vitre),attendues(B,q,['fenetre','coulissante']),'bâtiment B');
});
test('Barre, L, U, plot, maison, biais et forme libre : chaque ouverture une seule fois, à sa place et à sa largeur',()=>{
 for(const [nom,pts] of Object.entries(FORMES))for(const toit of ['plat','attique','pente']){
  if(toit==='pente'&&pts.length!==4)continue;
  const o=bat(pts.map(p=>add(tour(p,.4),[12,-7])),{toit,z0:toit==='plat'?2.5:0}),p=percer(o),r=construire(o,p),t=nom+' '+toit;
  comparer(rectangles(r.lots.vitre),attendues(o,p,['fenetre','coulissante']),t);comparer(portes(r),attendues(o,p,['porte']),t+' portes');
  assert.equal(r.compte.sansPlan,0,t);assert.equal(r.lots.indicatif,undefined,t+' : aucune fenêtre inventée');
 }
});
test('Les murs sont vraiment percés : leur surface est celle de la façade, moins les ouvertures',()=>{
 for(const [nom,pts] of Object.entries(FORMES)){
  const o=bat(pts),p=percer(o),{mur,vitre,porte}=construire(o,p).lots,face=lot=>{let s=0;const cs=L.contour(o,0).map((a,i,l)=>({a,n:(u=>[u[1],-u[0]])(uni(sub(l[(i+1)%l.length],a)))}));
   for(let i=0;i<lot.p.length;i+=9){const t=[0,3,6].map(j=>new T.Vector3(...lot.p.slice(i+j,i+j+3))),n=[lot.n[i],-lot.n[i+2]];
    if(cs.some(c=>dot(c.n,n)>.9999&&t.every(v=>Math.abs(dot(sub([v.x,-v.z],c.a),c.n))<1e-6)))s+=t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).length()/2}
   return s};
  const tour=L.contour(o,0).reduce((s,a,i,l)=>s+lg(sub(l[(i+1)%l.length],a)),0),trous=[...rectangles(vitre),...portes({lots:{porte}})].reduce((s,v)=>s+v.l*(v.haut-v.bas),0);
  assert.ok(Math.abs(face(mur)-(tour*5.8-trous))<.01,nom+' '+face(mur)+' '+(tour*5.8-trous));
 }
});
test('Toutes les faces sont tournées vers l’extérieur et sans valeur aberrante, même pour un contour tracé à l’envers',()=>{
 for(const [nom,pts] of Object.entries(FORMES))for(const toit of ['plat','attique','pente'])for(const envers of [false,true]){
  if(toit==='pente'&&(pts.length!==4||envers))continue;
  const o=bat(envers?pts.slice().reverse():pts,{toit}),r=construire(o,envers?null:percer(o)),c=L.contour(o,0),m=c.reduce((s,a)=>add(s,a,1/c.length),[0,0]);
  for(const [k,l] of Object.entries(r.lots)){
   assert.ok(l.p.length&&l.p.length===l.n.length&&l.u.length===l.p.length/3*2&&[...l.p,...l.n,...l.u].every(Number.isFinite),nom+' '+k);
   for(let i=0;i<l.p.length;i+=9){const [a,b,d]=[0,3,6].map(j=>new T.Vector3(...l.p.slice(i+j,i+j+3)));assert.ok(b.sub(a).cross(d.sub(a)).dot(new T.Vector3(...l.n.slice(i,i+3)))>0,nom+' '+toit+' '+k)}
  }
  if(nom==='barre'||nom==='plot')for(const v of rectangles(r.lots.indicatif))assert.ok(dot(v.n,sub(v.m,m))>0,nom+' : façade vue de dehors');
 }
});
test('Hauteurs des ouvertures : celles du tableau du road book',()=>{
 const h=(type,l,plus={},o={})=>{const b=bat(D.FORMES.barre,o),p=L.neuf(b),n=p.niv[1];n.murs=[{id:'m',type:'mur',a:[1,1],b:[2,1]}];n.ouvertures=[{id:'o',type,mur:'f0',d:9,l,cote:1,charn:0}];n.balcons=plus.balcon?[{id:'b',mur:'f0',d:9.5,l:3,p:1.5,log:null}]:[];
  const r=construire(b,p),v=type==='porte'?portes(r)[0]:rectangles(r.lots.vitre)[0];return[v.bas-b.h1,v.haut-b.h1].map(x=>Math.round(x*100)/100)};
 assert.deepEqual(h('fenetre',1.2),[.95,2.2]);assert.deepEqual(h('fenetre',1.79),[.95,2.2]);
 assert.deepEqual(h('fenetre',1.8),[.04,2.2]);assert.deepEqual(h('coulissante',1.4),[.04,2.2]);assert.deepEqual(h('fenetre',1.2,{balcon:true}),[.04,2.2]);
 assert.deepEqual(h('porte',.93),[.04,2.15]);
 // Un niveau bas : le haut reste 30 cm sous le niveau du dessus.
 assert.deepEqual(h('fenetre',1.2,{},{h:2.3}),[.95,2]);assert.deepEqual(h('porte',.93,{},{h:2.3}),[.04,2]);
});
test('Deux fenêtres qui se chevauchent dans le plan sont dessinées toutes les deux',()=>{
 const o=bat(D.FORMES.barre),p=L.neuf(o);p.niv[0].murs=[{id:'m',type:'mur',a:[1,1],b:[2,1]}];p.niv[0].ouvertures=[8,8.6].map((d,i)=>({id:'o'+i,type:'fenetre',mur:'f0',d,l:1.2,cote:1,charn:0}));
 const r=construire(o,p);assert.equal(r.compte.fenetres,2);assert.equal(rectangles(r.lots.vitre).length,2);
});
test('Un niveau sans plan garde des fenêtres régulières et pâles, et il est compté',()=>{
 const o=bat(D.FORMES.barre,{n:3,toit:'attique'}),seul=construire(o,null);
 assert.deepEqual(seul.compte,{fenetres:0,portes:0,sansPlan:4});assert.equal(seul.lots.vitre,undefined);assert.ok(rectangles(seul.lots.indicatif).length>20);
 const p=percer(o);p.niv[1]=L.vide();const r=construire(o,p);assert.equal(r.compte.sansPlan,1);
 for(const v of rectangles(r.lots.indicatif))assert.ok(v.bas>3&&v.haut<5.8,'seulement au R+1');
});
test('Dessiner les façades ne touche ni au bâtiment, ni au plan, ni aux surfaces',()=>{
 const bats=E.batiments(),P=E.plans(bats),etat=()=>JSON.stringify([bats,P.variantes.map(v=>[...v.plans].map(([k,{hist,futur,...p}])=>[k,p])),K.totaux(bats,.93),P.variantes.map(v=>P.total(v))]),avant=etat();
 for(const v of P.variantes)for(const o of bats)construire(o,P.vue(v,o).p);
 assert.equal(etat(),avant);assert.deepEqual(P.variantes.map(v=>Math.round(P.total(v).s)),[2167,2097]);
});

/* ---------- la scène, avec la vraie bibliothèque 3D mais sans écran ---------- */
function scene(t){
 const bats=E.batiments(),P=E.plans(bats),M={A:{},projet:{plans:P},construire(){M.refaits++;for(const o of bats)M.habiller(o,false)},noterFacades(){},refaits:0};
 const avant=globalThis.window;globalThis.window={Maquette3D:M,THREE:T,MaquetteStyles:S,MaquetteFacades:F,PlanProjet:L};
 delete require.cache[require.resolve(J+'peau')];require(J+'peau');t.after(()=>{if(avant===undefined)delete globalThis.window;else globalThis.window=avant});
 return{M,P,bats,formes:o=>M.habiller(o,false).map(m=>m.geometry)};
}
test('La 3D suit la variante active et les changements faits dans le plan 2D',t=>{
 const {M,P,bats:[A],formes}=scene(t);
 formes(A);assert.equal(M.comptes[A.id].fenetres,77);const base=formes(A);assert.deepEqual(formes(A),base,'rien n’a changé : rien n’est refait');
 P.activer(P.variantes[1]);const b=M.habiller(A,false);assert.notEqual(b[0].geometry,base[0]);assert.notEqual(M.comptes[A.id].fenetres,77);
 P.activer(P.variantes[0]);formes(A);assert.equal(M.comptes[A.id].fenetres,77);
 const n=P.active.plans.get(A.id).niv[1],i=n.ouvertures.findIndex(o=>o.type==='fenetre'&&/^f/.test(o.mur));n.ouvertures.splice(i,1);
 formes(A);assert.equal(M.comptes[A.id].fenetres,76,'fenêtre supprimée en 2D');
});
test('Déplacer ou tourner un bâtiment garde ses façades ; l’étirer les remplace le temps du geste, puis les rend',async t=>{
 const {M,bats:[A]}=scene(t),objets=()=>M.habiller(A,false),lots=l=>l.filter(m=>m.isMesh).length;const base=objets(),plein=lots(base);
 const x=base[0].position.x;A.pts=A.pts.map(p=>add(p,[3.37,1.11]));assert.equal(objets()[0].geometry,base[0].geometry);assert.ok(Math.abs(objets()[0].position.x-x-3.37)<1e-9);
 for(let i=0;i<40;i++){A.pts=A.pts.map(p=>tour(p,.0137*i,[10,10]));assert.equal(objets()[0].geometry,base[0].geometry,'rotation '+i)}
 let jetees=0;base.forEach(m=>m.geometry.addEventListener('dispose',()=>jetees++));
 const u=uni(sub(A.pts[1],A.pts[0]));for(const i of [1,2])A.pts[i]=add(A.pts[i],u,1.5);
 const geste=objets();assert.ok(lots(geste)<plein,'pendant le geste, seulement le volume');assert.equal(jetees,base.length,'la mémoire des anciennes formes est rendue');assert.equal(M.comptes[A.id].fenetres,77);
 await new Promise(r=>setTimeout(r,320));assert.equal(M.refaits,1);assert.equal(lots(objets()),plein);assert.equal(M.comptes[A.id].fenetres,77);
});
test('Un bâtiment supprimé est oublié et sa mémoire rendue',t=>{
 const {M,bats:[A,B]}=scene(t),b=M.habiller(B,false);let n=0;b.forEach(m=>m.geometry.addEventListener('dispose',()=>n++));M.habiller(A,true);
 M.garderFacades(new Set([A.id]));assert.equal(n,b.length);assert.equal(M.comptes[B.id],undefined);assert.ok(M.comptes[A.id]);
});
test('La page charge les fichiers dans l’ordre, les vérifie au démarrage et les protège par le mot de passe',()=>{
 const page=fs.readFileSync('public/maquette-3d.html','utf8'),l=[...page.matchAll(/<script src="\/maquette-3d\/([^"]+)"/g)].map(m=>m[1]),i=l.indexOf('scene.js'),verifies=fs.readFileSync('scripts/check-syntax.js','utf8'),auth=require('../site-auth');
 assert.deepEqual(l.slice(i-3,i),['styles.js','facades.js','peau.js']);
 const p=process.env.ATLAS_PUBLIC_ACCESS,m=process.env.ATLAS_PRIVE_MOT_DE_PASSE;process.env.ATLAS_PUBLIC_ACCESS='true';process.env.ATLAS_PRIVE_MOT_DE_PASSE='secret-de-test-assez-long';
 try{for(const f of ['styles.js','facades.js','peau.js']){
  let code=200;auth.allow({url:'/maquette-3d/'+f,method:'GET',headers:{}},{writeHead:c=>{code=c},setHeader(){},end(){}});assert.equal(code,401,f);
  assert.ok(verifies.includes('public/maquette-3d/'+f),f);assert.doesNotMatch(fs.readFileSync('public/maquette-3d/'+f,'utf8'),/fetch\(|XMLHttpRequest|https?:\/\/|\.(png|jpe?g|webp)/,f+' : ni réseau, ni image extérieure');
 }}finally{if(p===undefined)delete process.env.ATLAS_PUBLIC_ACCESS;else process.env.ATLAS_PUBLIC_ACCESS=p;if(m===undefined)delete process.env.ATLAS_PRIVE_MOT_DE_PASSE;else process.env.ATLAS_PRIVE_MOT_DE_PASSE=m}
});
