'use strict';
/* Road book Plan 2D, étape 5 : granulométrie, contrôles chiffrés de la partie 8, au R+1 de l'exemple. */
const test=require('node:test');
const assert=require('node:assert/strict');
const {retrait,tour,aire}=require('../public/maquette-3d/geometrie'),C=require('../public/maquette-3d/plan-calculs'),G=require('../public/maquette-3d/plan-granulometrie');
const {niveau}=require('./exemples/plan-exemple'),{verifier}=require('./exemples/verifier'),H=require('./exemples/contours');

const BAT=[[0,0],[39,0],[39,12],[12,12],[12,35],[0,35]],ATTIQUE=retrait(BAT,2);
const D=s=>s.split(' ').map(x=>{const [n,type,m]=x.split('/');return{type,n:+n,m:+m}});
const pres=(a,b,nom,t=.1)=>assert.ok(Math.abs(a-b)<=t+1e-9,`${nom} : ${a.toFixed(3)} au lieu de ${b}`);
const appliquer=(contour,demande,plus={})=>{const r=G.composer({contour,etage:1,niveau:null,autres:[],demande,temps:8,...plus});return r};
const juste=(r,contour,demande,plus={})=>{assert.ok(r.niveau,r.refus);assert.deepEqual(verifier({contour,niveau:r.niveau,demande,...plus}),[]);return r.resultat};
const R1={etage:1,niveau:niveau(BAT,1)};

test('5 T2 de 42 m², 3 T3 de 60 m² et 2 T4 de 84 m² : 558,0 m², à 0,1 m² près par typologie',()=>{
 const d=D('5/T2/42 3/T3/60 2/T4/84'),x=juste(appliquer(BAT,d,R1),BAT,d),t=Object.fromEntries(x.lignes.map(l=>[l.type,l]));
 pres(t.T2.total,210,'T2');pres(t.T3.total,180,'T3');pres(t.T4.total,168,'T4');pres(x.shab,558,'SHAB');
 assert.ok(t.T3.mini>=57-.01&&t.T3.maxi<=63+.01);
});
test('Balcon coché : 432,0 m² et huit balcons dans l’emprise, hors SHAB',()=>{
 const d=D('4/T2/42 3/T3/60 1/T4/84'),r=appliquer(BAT,d,{...R1,balconDedans:true});pres(juste(r,BAT,d,{dedans:true}).shab,432,'SHAB');
 assert.equal(r.niveau.pieces.filter(p=>/^balcon/i.test(p.nom)).length,8);assert.equal(r.niveau.balcons.length,0);
});
test('Trop de surface : refus, plan inchangé, et une proposition avec les mêmes nombres qui tient',()=>{
 const d=D('7/T2/44 4/T3/62'),n=niveau(BAT,1),avant=JSON.stringify(n),r=appliquer(BAT,d,{etage:1,niveau:n});
 assert.ok(!r.niveau&&/Le plan n’a pas changé/.test(r.refus));assert.equal(JSON.stringify(n),avant);
 assert.deepEqual(r.conseil.map(x=>[x.type,x.n]),[['T2',7],['T3',4]]);r.conseil.forEach((x,i)=>assert.ok(x.m<=d[i].m));
 pres(juste(appliquer(BAT,r.conseil,R1),BAT,r.conseil).shab,r.conseil.reduce((s,x)=>s+x.n*x.m,0),'proposition');
});
test('Attique : 2 T2 de 48 m² et 2 T3 de 85 m² donnent 266,0 m²',()=>{
 const d=D('2/T2/48 2/T3/85');pres(juste(appliquer(ATTIQUE,d,{etage:3,niveau:niveau(ATTIQUE,3,{attique:true})}),ATTIQUE,d).shab,266,'SHAB');
});
test('Rez-de-chaussée : le hall, le local vélos et le local déchets restent en place',()=>{
 const d=D('4/T2/42 3/T3/60'),avant=niveau(BAT,0),r=appliquer(BAT,d,{etage:0,niveau:avant});juste(r,BAT,d);
 const lieux=n=>{const lu=C.lire(n,BAT);return lu.pieces.filter(p=>/^(hall|local (vélos|déchets)|escalier|ascenseur)/i.test(p.t.nom)).map(p=>[p.t.nom,Math.round(p.s),...p.c.map(v=>Math.round(v))].join(' ')).sort()};
 assert.equal(lieux(avant).length,5);assert.deepEqual(lieux(r.niveau),lieux(avant));
});
test('Un niveau vide reprend l’escalier d’un autre étage, à la même place',()=>{
 const d=D('4/T2/42 2/T3/60'),bas=niveau(BAT,1),coeur=n=>C.lire(n,BAT).pieces.filter(p=>/^(escalier|ascenseur)/i.test(p.t.nom)).sort((a,b)=>a.t.nom<b.t.nom?-1:1);
 const r=appliquer(BAT,d,{etage:2,niveau:null,autres:[bas]});juste(r,BAT,d);
 const a=coeur(r.niveau),b=coeur(bas);assert.equal(a.length,2);a.forEach((p,i)=>{assert.equal(p.t.nom,b[i].t.nom);pres(p.s,b[i].s,p.t.nom,.3);p.c.forEach((v,k)=>pres(v,b[i].c[k],p.t.nom))});
});
test('Refus expliqués : surface trop petite, bâtiment trop étroit, trop petit, logement trop grand',()=>{
 const dit=(c,d,plus)=>{const r=appliquer(c,D(d),plus);assert.ok(!r.niveau,d);return r.refus};
 assert.match(dit(BAT,'4/T2/28 3/T3/60',R1),/^Un T2 demande au moins 3\d m² dans ce bâtiment\.$/);
 assert.match(dit(BAT,'20/T2/42',R1),/il manque \d+ m²/);
 assert.match(dit([[0,0],[20,0],[20,4.5],[0,4.5]],'2/T2/42'),/trop (petit|étroit)/);
 assert.match(dit([[0,0],[60,0],[60,5],[0,5]],'4/T2/42'),/trop étroit.*devant le côté [A-D].*Il manque [\d,]+ m/);
 assert.match(dit([[0,0],[10,0],[10,8],[0,8]],'1/T4/80'),/il fait 80 m² dans ses murs extérieurs/);
 assert.match(appliquer(BAT,[]).refus,/au moins un logement/);
});
test('Maison de 10 × 8 m : un T3 de 55 m² sans palier, à 0,1 m² près',()=>{
 for(const w of [0,.7,2.1]){const c=[[0,0],[10,0],[10,8],[0,8]].map(p=>tour(p,w)),d=D('1/T3/55');pres(juste(appliquer(c,d,{etage:0}),c,d,{seul:true}).shab,55,'SHAB')}
});
test('Façade biaise : totaux exacts, balcons dehors ou dans l’emprise',()=>{
 const c=[[0,0],[34,3.5],[33,15.5],[-1,13]].map(p=>tour(p,.4));
 for(const [l,shab,dedans] of [['3/T2/43 2/T3/63',255,false],['2/T2/43 2/T3/63',212,true]]){const d=D(l);pres(juste(appliquer(c,d,{balconDedans:dedans}),c,d,{dedans}).shab,shab,'SHAB')}
});
test('Le calcul répond en moins de 3 secondes, refus compris',()=>{
 const temps=[];const chrono=(nom,o)=>{const c=process.cpuUsage();G.composer({etage:1,niveau:null,autres:[],temps:1,...o});const u=process.cpuUsage(c);temps.push([nom,(u.user+u.system)/1e6])};
 for(const d of ['5/T2/42 3/T3/60 2/T4/84','7/T2/44 4/T3/62','20/T2/42','4/T2/28','3/T5/120 3/T4/90'])for(const balconDedans of [false,true])chrono(d,{contour:BAT,...R1,demande:D(d),balconDedans});
 for(const f of ['u','coude','pentagone','biais']){const h=H.hasard(9000+f.length*13),{p}=H.contour(h,f);chrono(f,{contour:p,demande:H.demande(h,aire(p),.75)})}
 for(const [nom,s] of temps)assert.ok(s<3.3,`${nom} : ${s.toFixed(2)} s`);
});
/* Une façade n'est pas coupée en deux par un escalier toujours au milieu : il se décale quand les logements le demandent. */
test('Bâtiment neuf : l’escalier reste au milieu si possible, et se décale plutôt que de refuser',()=>{
 const barre=[[0,0],[30,0],[30,12],[0,12]],esc=r=>r.niveau.pieces.find(p=>p.nom==='Escalier').p;
 for(const d of ['4/T2/43 1/T3/62','6/T2/40','1/T1/30 2/T2/43 2/T3/62','5/T2/43 1/T1/28'])for(const a of [0,.7]){
  const p=barre.map(q=>tour(q,a,[0,0]));juste(appliquer(p,D(d)),p,D(d));
 }
 const r=appliquer(barre,D('3/T2/43 1/T3/62'));juste(r,barre,D('3/T2/43 1/T3/62'));assert.ok(Math.abs(esc(r)[0]-15)<2.6,'au milieu : '+esc(r));
 for(const [p,d] of [[[[0,0],[30,0],[30,13],[0,11.5]],'2/T3/59 1/T2/41.5 1/T4/83.5'],[[[0,0],[30,0],[30,13],[0,11.5]],'1/T1/31.5 2/T3/60 2/T2/44'],[[[0,0],[34,0],[34,12],[23,12],[23,24],[11,24],[11,12],[0,12]],'2/T2/41 1/T4/76.5 2/T3/59.5']])juste(appliquer(p,D(d)),p,D(d));
});
test('Un escalier décalé doit pouvoir continuer dans les autres étages',()=>{
 const barre=[[0,0],[30,0],[30,12],[0,12]],haut=retrait(barre,2),demande=D('4/T2/43 1/T3/62'),r=appliquer(barre,demande,{etages:[haut]});
 if(r.niveau){const e=r.niveau.pieces.find(p=>p.nom==='Escalier').p;assert.ok(e[0]>4&&e[0]<26,'dans l’attique : '+e)}else assert.ok(r.conseil);
});
test('Deux logements qui prennent chacun un bout du palier : la porte d’un voisin reste devant le palier raccourci',()=>{
 const h=H.hasard(6362),{p}=H.contour(h,'plot',true),demande=H.demande(h,aire(p),.5);juste(appliquer(p,demande,{balconDedans:true}),p,demande,{dedans:true});
});
