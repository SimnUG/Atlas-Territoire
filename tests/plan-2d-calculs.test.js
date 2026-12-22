'use strict';
/* Road book Plan 2D, étape 1 : murs, pièces, surfaces et SHAB, sans écran. Chiffres de l'exemple fictif de la maquette. */
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../public/maquette-3d/geometrie'),C=require('../public/maquette-3d/plan-calculs'),{poser}=require('../public/maquette-3d/plan-pose');
const {niveau}=require('./exemples/plan-exemple');

const BAT=[[0,0],[39,0],[39,12],[12,12],[12,35],[0,35]],ATTIQUE=G.retrait(BAT,2);
const pres=(a,b,nom,t=.1)=>assert.ok(Math.abs(a-b)<=t+1e-9,`${nom} : ${a.toFixed(2)} au lieu de ${b}`);
const shab=(n,c)=>{const lu=C.lire(n,c);return n.logements.reduce((s,l)=>s+C.logement(l,n,lu).s,0)};
const types=n=>{const lu=C.lire(n.n,n.c),r={};for(const l of n.n.logements){const t=C.logement(l,n.n,lu).type;r[t]=(r[t]||0)+1}return r};
/* Les quatre niveaux d'une variante de l'exemple. */
const variante=grands=>[0,1,2].map(i=>({n:niveau(BAT,i,{grands:grands&&i>0}),c:BAT})).concat({n:niveau(ATTIQUE,3,{attique:true}),c:ATTIQUE});
const compter=v=>v.map(types).reduce((r,t)=>{for(const k in t)r[k]=(r[k]||0)+t[k];return r},{});

test('SHAB de l’exemple : chaque niveau et chaque variante',()=>{
 const a=variante(false),b=variante(true),sa=a.map(x=>shab(x.n,x.c)),sb=b.map(x=>shab(x.n,x.c));
 pres(sa[0],534.9,'RDC');pres(sa[1],576.6,'R+1 A');pres(sa[3],331.9,'attique');pres(sa.reduce((x,y)=>x+y),2019.9,'variante A');
 pres(sb[0],534.9,'RDC');pres(sb[1],551.1,'R+1 B');pres(sb[3],331.9,'attique');pres(sb.reduce((x,y)=>x+y),1969.1,'variante B');
 assert.deepEqual(compter(a),{T2:17,T3:11,T4:6});assert.deepEqual(compter(b),{T2:11,T3:15,T4:6});
});
test('Contrôle interne : pièces + murs + façade = contour',()=>{
 for(const [grands,s] of [[false,[744,744,744,464]],[true,[744,744,744,464]]])variante(grands).forEach((x,i)=>{
  const lu=C.lire(x.n,x.c);pres(G.aire(x.c),s[i],'contour');pres(C.difference(lu,x.c),0,'niveau '+i);assert.equal(lu.perdues.length,0);assert.ok(lu.pieces.every(p=>p.t));
 });
});
test('Pousser de 1 m le mur entre 101 et 102 : les murs accrochés et les surfaces suivent',()=>{
 const n=niveau(BAT,1),s=(nom,log)=>C.lire(n,BAT).pieces.find(p=>p.t.nom===nom&&n.logements.find(l=>l.id===p.t.log).nom===log).s;
 pres(s('Séjour-cuisine','102'),23.2,'séjour 102');pres(s('Chambre 2','101'),11.3,'chambre 2 du 101');
 const m=n.murs.find(x=>x.type==='mur'&&Math.abs(x.a[0]-12.6)<.01&&Math.abs(x.b[0]-12.6)<.01),avant=C.lire(n,BAT);
 C.pousserMur(n,m.id,-Math.sign(m.b[1]-m.a[1]));
 pres(s('Séjour-cuisine','102'),18.4,'séjour 102');pres(s('Chambre 2','101'),14.4,'chambre 2 du 101');
 const lu=C.lire(n,BAT);assert.equal(lu.pieces.length,avant.pieces.length);assert.equal(lu.perdues.length,0);pres(C.difference(lu,BAT),0,'total');
});
test('Un niveau vide est une seule pièce : la façade de 30 cm est retirée',()=>{
 const c=[[0,0],[10,0],[10,8],[0,8]],n=poser(c,1).n,lu=C.lire(n,c);
 assert.equal(lu.pieces.length,1);pres(lu.pieces[0].s,9.4*7.4,'pièce',1e-3);
 n.murs.push({id:'x',type:'mur',a:[5,.15],b:[5,7.85]});const l=C.lire(n,c);
 assert.equal(l.pieces.length,2);for(const p of l.pieces)pres(p.s,(4.7-.09)*7.4,'demi-niveau',1e-3);
 n.murs[0].type='cloison';for(const p of C.lire(n,c).pieces)pres(p.s,(4.7-.035)*7.4,'avec une cloison',1e-3);
 // Un mur qui ne touche rien ne ferme aucune pièce ; il prend seulement sa place.
 n.murs=[{id:'x',type:'mur',a:[3,3],b:[6,3]}];const seul=C.lire(n,c);assert.equal(seul.pieces.length,1);pres(seul.pieces[0].s,9.4*7.4-3*.18,'mur isolé',1e-3);pres(C.difference(seul,c),0,'total');
});
test('Le nom de la pièce décide de la SHAB, le séjour et les chambres du type',()=>{
 const c=[[0,0],[10,0],[10,8],[0,8]],P=poser(c,1);P.mur('mur',[5,.15],[5,7.85]);P.n.logements.push({id:'l',nom:'101'});
 P.piece([2,2],'Séjour','l');P.piece([8,2],'Chambre','l');P.balcon([2,.15],3,1.5,'l');
 const lire=()=>C.logement(P.n.logements[0],P.n,C.lire(P.n,c)),d=(4.7-.09)*7.4;
 let b=lire();assert.equal(b.type,'T2');pres(b.s,2*d,'SHAB',1e-3);pres(b.b,4.5,'annexes',1e-3);
 for(const nom of ['Loggia','Balcon','Terrasse','Véranda','Gaine technique','Escalier','Cave','Garage','Remise','Local vélos']){P.n.pieces[1].nom=nom;b=lire();assert.equal(b.type,'T1',nom);pres(b.s,d,nom,1e-3);pres(b.b,4.5+d,nom,1e-3)}
 for(const nom of ['Cuisine','Entrée','Dégagement','SDB','SDE','WC','Dressing','Cellier','Bureau']){P.n.pieces[1].nom=nom;pres(lire().s,2*d,nom,1e-3)}
 P.n.pieces[0].nom='Pièce';assert.equal(lire().type,'à compléter');
});
test('Contour biais ou tourné : le contrôle interne tient toujours',()=>{
 const L=[[0,0],[22,3],[20,14],[9,12],[7,25],[-4,23]];
 for(const w of [0,.4,1.3,-2]){
  const c=L.map(p=>G.tour(p,w)),n=poser(c,1).n;let lu=C.lire(n,c);assert.equal(lu.pieces.length,1);pres(C.difference(lu,c),0,'vide',.02);
  const f=C.facades(c);n.murs.push({id:'m',type:'mur',a:G.mil(f[0].a,f[0].b),b:G.mil(f[2].a,f[2].b)},{id:'k',type:'cloison',a:G.mil(f[5].a,f[5].b),b:G.mil(f[0].a,f[0].b)});
  lu=C.lire(n,c);assert.equal(lu.pieces.length,3);pres(C.difference(lu,c),0,'découpé',.02);
 }
});
test('Adapter un plan : ce qui touche la façade la suit, ce qui dépasse est coupé, les noms restent',()=>{
 const n=niveau(BAT,1),long=BAT.map(p=>p[1]===12?[p[0],14]:p),r=C.adapter(n,BAT,long),lu=C.lire(r,long);
 pres(G.aire(long),798,'contour');pres(C.difference(lu,long),0,'total');assert.equal(r.logements.length,10);assert.equal(lu.pieces.filter(p=>!p.t).length,0);
 const petit=C.adapter(n,BAT,ATTIQUE);pres(C.difference(C.lire(petit,ATTIQUE),ATTIQUE),0,'attique');assert.ok(petit.meubles.every(m=>C.coins(m,.9).every(q=>G.dans(q,ATTIQUE))));
 assert.deepEqual(C.adapter(n,BAT,BAT).murs.length,n.murs.length);
});
