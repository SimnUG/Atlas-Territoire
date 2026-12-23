'use strict';
/* Le rez-de-chaussée en parking sur les façades : ouvertures grillagées, porte de parking, porte du hall, dans la 3D et la perspective. */
const test=require('node:test'),assert=require('node:assert/strict'),T=require('three');
const {G,K,C,L,exemple,bat,FORMES}=require('./exemples/parking-outils'),J='../public/maquette-3d/',F=require(J+'facades'),St=require(J+'styles'),PT=require(J+'perspective-terrain');
const {lg,sub,dot,add}=G,trianguler=p=>T.ShapeUtils.triangulateShape(p.map(a=>new T.Vector2(a[0],a[1])),[]);
const styles=St.LISTE?St.LISTE.map(s=>s.id):Object.keys(St.STYLES),dresser=(o,p,P,style)=>F.construire(o,p,P?P.lire:C.lire,St.complet({...o,style:{id:style||styles[0]}}),trianguler);
/* Étendue d'un lot de triangles le long d'une façade : ce que couvre chaque rectangle posé à plat. */
const largeurs=lot=>{let s=0;for(let i=0;i<lot.p.length;i+=18){const q=[...Array(6)].map((_,k)=>lot.p.slice(i+3*k,i+3*k+3));s+=Math.hypot(Math.max(...q.map(a=>a[0]))-Math.min(...q.map(a=>a[0])),Math.max(...q.map(a=>a[2]))-Math.min(...q.map(a=>a[2])))}return s};

test('Un RDC en parking : plus aucune fenêtre de logement, des grilles, une porte de parking et la porte du hall',()=>{
 const {P,A,plan,totaux}=exemple(),avant=dresser(A,plan(),P),emprise=totaux().emprise;P.rdcParking(plan(),true,[]);
 const r=dresser(A,plan(),P),n=plan().niv[0].ouvertures.filter(o=>o.mur[0]==='f');
 const compte=t=>n.filter(o=>o.type===t).length;assert.equal(compte('fenetre'),0);assert.ok(compte('grille')>10);assert.equal(compte('parking'),1);
 assert.deepEqual([r.compte.grilles,r.compte.garages,r.compte.portes],[compte('grille'),1,compte('porte')]);assert.ok(r.compte.portes>=1,'la porte du hall reste');
 assert.ok(r.compte.fenetres<avant.compte.fenetres);assert.equal(avant.lots.creux,undefined);assert.equal(totaux().emprise,emprise);
 assert.ok(Math.abs(largeurs(r.lots.creux)-n.filter(o=>o.type==='grille').reduce((s,o)=>s+o.l,0))<.01,'chaque grille à sa largeur');
 P.rdcParking(plan(),false);assert.deepEqual(dresser(A,plan(),P).compte,avant.compte);
});
test('Toutes les formes : des grilles régulières, jamais l’une sur l’autre, jamais hors du mur ; une porte de 3,50 m si un mur la permet',()=>{
 for(const [nom,pts] of Object.entries(FORMES)){
  const o=bat(pts),P=L.creer({batiments:()=>[o]});P.brancher();const p=P.active.plans.get(1);P.rdcParking(p,true,[]);const f=C.facades(p.contours[0]),r=dresser(o,p,P);
  for(const m of f){const l=p.niv[0].ouvertures.filter(q=>q.mur===m.id).sort((a,b)=>a.d-b.d),L=lg(sub(m.b,m.a));l.forEach((q,i)=>{assert.ok(q.d-q.l/2>.3&&q.d+q.l/2<L-.3,nom+' : dans le mur');if(i)assert.ok(q.d-q.l/2-l[i-1].d-l[i-1].l/2>.5,nom+' : espacées')})}
  assert.ok(r.compte.grilles>=4,nom);assert.equal(r.compte.garages,1,nom);assert.equal(r.compte.fenetres,0,nom);
 }
});
test('Les styles changent l’apparence des grilles, pas leur place ni les surfaces',()=>{
 const {P,A,plan,totaux}=exemple();P.rdcParking(plan(),true,[]);const t=JSON.stringify(totaux()),creux=styles.map(s=>dresser(A,plan(),P,s).lots.creux.p.filter((_,i)=>i%3!==1).join());
 assert.equal(new Set(creux).size,1);assert.equal(JSON.stringify(totaux()),t);assert.ok(styles.length>=8);
});
test('Hauteurs : la porte part du sol, la grille est au-dessus d’un muret, et tout reste sous le plancher du dessus',()=>{
 const z=l=>{const y=l.p.filter((_,i)=>i%3===1);return[Math.min(...y),Math.max(...y)]};
 for(const h1 of [2.2,2.5,3,4.5]){
  const o=bat(FORMES.barre,{h1}),P=L.creer({batiments:()=>[o]});P.brancher();const p=P.active.plans.get(1);P.rdcParking(p,true,[]);const {porte,creux}=dresser(o,p,P).lots,[a,b]=z(porte),[c,d]=z(creux);
  assert.ok(a<.1&&b<=h1-.29&&b>=1.8,'porte '+h1);assert.ok(c>=.5&&d<=h1-.29&&d-c>=.55,'grille '+h1);
 }
});
test('En perspective : un passage devant la porte de parking, aussi large qu’elle',()=>{
 const {e,P,plan}=exemple(),projet={plans:P,bats:()=>e.S.objs.filter(o=>o.kind==='bat')};assert.equal(PT.facades(projet).garages.length,0);
 P.rdcParking(plan(),true,[]);const g=PT.facades(projet).garages;assert.equal(g.length,1);assert.equal(g[0].l,3.5);assert.ok(Math.abs(lg(g[0].n)-1)<1e-9);
});
