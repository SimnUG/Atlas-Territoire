const test=require('node:test'),assert=require('node:assert/strict'),T=require('three');
const J='../public/maquette-3d/',C=require(J+'calculs'),G=require(J+'geometrie'),H=require(J+'toits'),L=require(J+'plans'),P=require(J+'projet'),B=require(J+'bibliotheque'),F=require(J+'facades'),S=require(J+'styles'),PC=require(J+'plan-calculs');
const a1=x=>Math.round(x*10)/10,R=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],copie=x=>JSON.parse(JSON.stringify(x));
const FORMES={L:[[4,5],[43,5],[43,17],[16,17],[16,40],[4,40]],T:[[0,0],[40,0],[40,12],[26,12],[26,30],[14,30],[14,12],[0,12]],U:[[0,0],[40,0],[40,30],[28,30],[28,12],[12,12],[12,30],[0,30]],
 libre:[[0,0],[27.31,2.4],[31.02,14.77],[18.4,21.13],[6.2,17.9]],creux:[[0,0],[40,0],[40,14],[24,14],[22,8],[18,8],[16,14],[0,14]],pan:[[0,0],[30,0],[30,11],[29,12],[0,12]]};
const bat=(pts,o={})=>({id:1,kind:'bat',pts,n:3,h1:3,h:2.8,z0:0,toit:'attique',ret:2,pente:35,nom:'A',...o}),noms=o=>C.etages(o).map(e=>e.nom);
const chiffres=p=>{const t=C.totaux(p.etat.S.objs,p.ratio(),{info:p.info});return[a1(t.plancher),a1(t.habitable)]};

test('Chiffres du road book : 0, 1 et 2 attiques sur l’exemple',()=>{
 const p=P.creer(),o=p.choisi();assert.deepEqual(chiffres(p),[2477.5,2304.1]);
 p.hauts(o,1);assert.deepEqual(chiffres(p),[2805.6,2609.2]);assert.deepEqual(noms(o).slice(3),['Attique 1','Attique 2']);
 p.hauts(o,-1);p.hauts(o,-1);assert.equal(o.toit,'plat');assert.deepEqual(chiffres(p),[2008.8,1868.2]);
 p.hauts(o,1);assert.equal(o.toit,'attique');assert.deepEqual(chiffres(p),[2477.5,2304.1]);assert.deepEqual(noms(o).slice(3),['Attique']);
});
test('La ligne « Attique / comble » : toit plat, attique, toit en pente, de 0 à 3',()=>{
 const p=P.creer(),o=p.choisi(),etat=()=>[o.toit,C.nbHauts(o)];
 p.regler('toit','plat');assert.deepEqual(etat(),['plat',0]);p.regler('toit','pente');assert.deepEqual(etat(),['pente',1]);
 p.hauts(o,1);p.hauts(o,1);assert.deepEqual(etat(),['pente',3]);assert.equal(p.hauts(o,1),null);assert.deepEqual(etat(),['pente',3]);assert.deepEqual(noms(o).slice(3),['Combles 1','Combles 2','Combles 3']);
 for(let i=0;i<4;i++)p.hauts(o,-1);assert.deepEqual(etat(),['pente',0],'des combles perdus');assert.deepEqual(noms(o),['RDC','R+1','R+2']);assert.ok(C.hautTout(o)>C.hautMur(o)+3,'le toit reste');
 p.regler('toit','attique');assert.deepEqual(etat(),['attique',1]);p.hauts(o,1);p.regler('toit','pente');assert.deepEqual(etat(),['pente',2],'le nombre reste');
 p.regler('toit','plat');assert.deepEqual(etat(),['plat',0]);assert.equal('hauts' in o,false);
});
test('Retrait trop grand : le nombre n’augmente pas et la raison est dite',()=>{
 const p=P.creer(),o=p.choisi();p.regler('ret','3');p.hauts(o,1);assert.equal(C.hauts(o).length,1,'une aile de 12 m ne porte pas deux retraits de 3 m');
 assert.equal(o.hauts,undefined);assert.equal(p.hauts(o,1),'Retrait trop grand pour cette forme.');assert.deepEqual(noms(o).slice(3),['Attique']);
});
test('Un pan coupé de 0,71 m ou de 1,41 m, une aile de 3,50 m : l’attique existe',()=>{
 for(const k of [.5,1]){const c=C.hauts(bat([[0,0],[30,0],[30,12-k],[30-k,12],[0,12]]))[0];assert.ok(Math.abs(G.aire(c)-26*8)<.5);assert.ok(G.valide(c))}
 const c=C.hauts(bat([[0,0],[40,0],[40,12],[21.75,12],[21.75,30],[18.25,30],[18.25,12],[0,12]]))[0];assert.equal(c.length,4);assert.ok(Math.abs(G.aire(c)-36*8)<.01,'l’aile trop étroite n’en porte pas');
});
test('Un attique en plusieurs morceaux les garde tous, sauf ceux de moins de 10 m²',()=>{
 const halter=(a,b)=>[[0,0],[a,0],[a,5],[a+10,5],[a+10,0],[a+10+b,0],[a+10+b,14],[a+10,14],[a+10,8.5],[a,8.5],[a,14],[0,14]];
 const deux=C.hauts(bat(halter(14,20)))[0];assert.equal(deux.length,2);assert.deepEqual(deux.map(m=>Math.round(G.aire(m))),[160,100]);
 assert.equal(G.morceaux(C.hauts(bat(halter(14,4.9)))[0]).length,1,'un morceau de 9 m² ne se garde pas');
 const o=bat(halter(14,20)),p=L.neuf(o),lu=PC.lire(p.niv[3],p.contours[3]);assert.equal(lu.pieces.length,2);assert.equal(PC.facades(p.contours[3]).length,8);assert.ok(Math.abs(PC.difference(lu,p.contours[3]))<1e-3);
});
test('Là où l’attique marchait déjà, son contour ne bouge pas d’un millimètre',()=>{
 let n=0;for(const p of [...Object.values(FORMES),R(0,0,30,12),R(3,2,9,9)])for(const ret of [.5,1,2,3,4.5]){const r=G.retrait(p,ret);if(!r)continue;n++;assert.deepEqual(C.hauts(bat(p,{ret}))[0],r)}assert.ok(n>15);
});
test('Retrait à chaque attique, ou tous le contour du premier : dessin et surfaces',()=>{
 const p=P.creer(),o=p.choisi();p.regler('ret','1');p.hauts(o,1);p.hauts(o,1);
 const s=()=>C.hauts(o).map(c=>Math.round(G.surface(c)));assert.ok(s()[0]>s()[1]&&s()[1]>s()[2]);
 p.retraitAttique(o,false);assert.equal(new Set(s()).size,1);const e=C.etages(o).slice(3);for(const x of e)assert.ok(Math.abs(x.plancher-669.6*.7)<1e-9,'chacun compte 70 % de l’étage courant');
 p.annuler();assert.equal(p.choisi().memeAttique,undefined);p.retablir();assert.equal(p.choisi().memeAttique,true);
});
test('Toit en pente sur toutes les formes : versants fermés, sans trou, sans hauteur négative',()=>{
 for(const [nom,pts] of Object.entries(FORMES)){
  const t=C.croupes(pts);assert.ok(Math.abs(H.couvert(t)-G.aire(pts))<1e-3,nom);assert.equal(new Set(t.bandes.map(b=>b.i)).size,pts.length,nom+' : un versant par façade');
  let g=5;const alea=()=>(g=g*16807%2147483647)/2147483647,xs=pts.map(a=>a[0]),ys=pts.map(a=>a[1]);
  for(let k=0;k<400;k++){const q=[Math.min(...xs)+alea()*(Math.max(...xs)-Math.min(...xs)),Math.min(...ys)+alea()*(Math.max(...ys)-Math.min(...ys))];if(!G.dans(q,pts))continue;
   const l=t.bandes.filter(b=>G.dans(q,[b.a,b.b,b.c,b.d]));assert.equal(l.length,1,nom+' : un seul versant au-dessus de chaque point');
   const u=G.uni(G.sub(pts[(l[0].i+1)%pts.length],pts[l[0].i])),h=G.cro(u,G.sub(q,pts[l[0].i]));assert.ok(h>=-1e-6&&h<=t.max+1e-6);
  }
  for(const a of t.aretes)assert.ok(a.dp>=0&&a.dq<=t.max+1e-6);
  const o=bat(pts,{toit:'pente'});assert.ok(Math.abs(C.hautTout(o)-C.hautMur(o)-t.max*Math.tan(35*Math.PI/180))<1e-9);assert.deepEqual(noms(o).slice(3),['Combles']);
 }
});
test('Quatre côtés : deux versants et deux pignons, comme avant',()=>{
 const o=bat(R(0,0,20,10),{toit:'pente',pente:45});assert.ok(Math.abs(C.hautTout(o)-C.hautMur(o)-5)<1e-9);assert.deepEqual(C.hauts(o),[o.pts]);
 const deux=C.hauts({...o,hauts:2})[1];assert.ok(Math.abs(G.aire(deux)-20*(10-5.6))<1e-6,'le second niveau n’a que ce qui reste sous le toit');assert.ok(G.lg(G.sub(deux[0],[0,2.8]))<1e-9);
});
test('Toit trop bas : un avis, le nombre reste',()=>{
 const o=bat(R(0,0,20,10),{toit:'pente',pente:35,hauts:2});assert.equal(C.toitBas(o),true);assert.equal(noms(o).length,5);assert.equal(C.toitBas({...o,pente:50}),false);assert.equal(C.toitBas({...o,hauts:1}),false);
});
test('0, 1, 2, 3 puis 0 attiques : chaque plan est mis de côté et revient tel quel',()=>{
 const p=P.creer(),o=p.choisi(),plans=p.plans,plan=()=>plans.active.plans.get(o.id);p.regler('ret','1');p.hauts(o,1);p.hauts(o,1);plans.brancher();
 for(const i of [3,4,5])plan().niv[i].murs.push({id:'m'+i,type:'cloison',a:[4+i,6],b:[4+i,8]});const murs=()=>plan().niv.slice(3).map(n=>n.murs.map(m=>m.id).join()),avant=copie(plan().niv);
 assert.deepEqual(murs(),['m3','m4','m5']);p.hauts(o,-1);plans.brancher();assert.deepEqual(murs(),['m3','m4']);assert.ok(plan().reserve.haut3);
 for(let i=0;i<2;i++){p.hauts(o,-1);plans.brancher()}assert.deepEqual(murs(),[]);assert.deepEqual(Object.keys(plan().reserve).sort(),['haut','haut2','haut3']);
 for(let i=0;i<3;i++){p.hauts(o,1);plans.brancher()}assert.deepEqual(copie(plan().niv),avant);assert.deepEqual(plan().reserve,{});
 for(let i=0;i<3;i++)p.annuler();plans.brancher();assert.deepEqual(murs(),[]);for(let i=0;i<3;i++)p.retablir();plans.brancher();assert.deepEqual(copie(plan().niv),avant);
 // Un étage de plus ne décale pas les attiques.
 p.niveaux(p.choisi(),1);plans.brancher();assert.deepEqual(plan().niv.map(n=>n.murs.length),[0,0,0,0,1,1,1]);
});
test('Une maquette d’avant s’ouvre avec un attique, son plan devient celui du premier',()=>{
 const p=P.creer(),o=p.choisi();p.plans.brancher();const plan=p.plans.active.plans.get(o.id);plan.niv[3].murs.push({id:'m',type:'cloison',a:[6,6],b:[6,8]});
 const d=copie(p.plans.donnees());assert.equal(d.variantes[0].plans[0].haut,true,'écrit comme avant tant qu’il n’y en a qu’un');
 const lu=L.controler(d,[o.id]);p.plans.charger(lu);p.hauts(o,1);p.plans.brancher();const n=p.plans.active.plans.get(o.id).niv;assert.equal(n.length,5);assert.equal(n[3].murs[0].id,'m');assert.equal(n[4].murs.length,0);
});
test('Enregistrer, relire et dupliquer gardent le nombre, le contour commun et les plans',()=>{
 const p=P.creer(),o=p.choisi();p.regler('ret','1');p.hauts(o,1);p.hauts(o,1);p.retraitAttique(o,false);p.plans.brancher();p.plans.active.plans.get(o.id).niv[5].murs.push({id:'m',type:'cloison',a:[8,6],b:[8,8]});
 const S=copie(p.etat.S),f=B.controler({S,plans:copie(p.plans.donnees())}),lu=f.S.objs.find(x=>x.id===o.id);assert.equal(lu.hauts,3);assert.equal(lu.memeAttique,true);assert.equal(f.plans.variantes[0].plans[0].haut,3);assert.equal(f.plans.variantes[0].plans[0].niv[5].murs.length,1);
 p.dupliquer();assert.equal(p.choisi().hauts,3);assert.equal(p.choisi().memeAttique,true);
 for(const mauvais of [4,-1,1.5,'2'])assert.equal(B.controler({S:{...S,objs:S.objs.map(x=>x.id===o.id?{...x,hauts:mauvais}:x)}}).S.objs.find(x=>x.id===o.id).hauts,undefined);
 // Des combles perdus restent perdus.
 const q=P.creer(),c=q.choisi();q.regler('toit','pente');q.hauts(c,-1);assert.equal(B.controler({S:copie(q.etat.S)}).S.objs.find(x=>x.id===c.id).hauts,0);
});
test('Un attique en deux morceaux garde son plan à l’enregistrement et quand la forme change',()=>{
 const pts=[[0,0],[20,0],[20,5],[30,5],[30,0],[44,0],[44,14],[30,14],[30,8.5],[20,8.5],[20,14],[0,14]],o=bat(pts),p=L.neuf(o);p.niv[3].murs.push({id:'m',type:'cloison',a:[8,2],b:[8,12]});p.niv[3].ouvertures.push({id:'q',type:'fenetre',mur:'f5',d:4,l:1.2,cote:1,charn:0});
 const x=L.controler({format:1,active:'v',nid:1,variantes:[{id:'v',nom:'A',plans:[{bat:1,...copie(p),haut:true}]}]},[1]);assert.equal(x.variantes[0].plans[0].contours[3].length,2);
 const r=L.suivre(p,{...o,pts:pts.map(a=>G.tour(G.add(a,[3,1]),.3))});assert.equal(r.p.niv[3].murs.length,1);assert.equal(r.change,false,'déplacer et tourner ne change pas le plan');
 const large=L.suivre(p,{...o,pts:pts.map(a=>a[0]===44?[46,a[1]]:a)});assert.equal(large.p.niv[3].ouvertures.length,1);assert.equal(large.p.niv[3].murs.length,1);
});
test('La 3D dessine chaque attique, et le toit de toutes les formes avec tous les styles',()=>{
 const tri=p=>T.ShapeUtils.triangulateShape(p.map(q=>new T.Vector2(q[0],q[1])),[]),dessin=(o,plan,s='blanche')=>F.construire(o,plan,(x,c)=>PC.lire(x,c),S.complet({style:{id:s}}),tri),haut=r=>Math.max(...Object.values(r.lots).flatMap(m=>m.p.filter((_,i)=>i%3===1)));
 for(const [nom,pts] of Object.entries(FORMES))for(const toit of ['attique','pente'])for(const hauts of [0,1,2,3])for(const s of Object.keys(S.STYLES)){
  if(toit==='attique'&&!hauts)continue;const o=bat(pts,{toit,hauts,n:2}),r=dessin(o,null,s);for(const m of Object.values(r.lots))assert.ok(m.p.every(Number.isFinite)&&m.p.length===m.n.length);
  assert.ok(Math.abs(haut(r)-C.hautTout(o))<.12,`${nom}, ${toit} ${hauts}, ${s}`);assert.equal(r.compte.sansPlan,2+(toit==='attique'?C.hauts(o).length:0));
 }
 // Une fenêtre du plan des combles devient une fenêtre de toit, au bon niveau et sur le bon versant.
 const o=bat(FORMES.L,{toit:'pente',hauts:2,pente:45,n:1}),p=L.neuf(o);for(const i of [1,2])p.niv[i]={...p.niv[i],murs:[{id:'m',type:'cloison',a:[4,3.5],b:[4,8]}],ouvertures:[{id:'q'+i,type:'fenetre',mur:'f0',d:12,l:1.2,cote:1,charn:0}]};
 const r=dessin(o,p),v=r.lots.vitre.p,ys=v.filter((_,i)=>i%3===1);assert.equal(r.compte.fenetres,2);assert.ok(Math.min(...ys)>3+.9&&Math.max(...ys)>3+2.8+.9&&Math.max(...ys)<C.hautTout(o));
 for(let i=0;i<v.length;i+=3)assert.ok(Math.abs(v[i+1]-(3-v[i+2]))<.15,'la vitre est posée sur le toit');
});
