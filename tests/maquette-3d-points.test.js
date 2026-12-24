'use strict';
/* Road book 3, étape 3 : un point au milieu de chaque ligne du contour. */
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../public/maquette-3d/geometrie'),C=require('../public/maquette-3d/calculs'),P=require('../public/maquette-3d/projet');

const rect=(L,l)=>[[0,0],[L,0],[L,l],[0,l]],milieux=p=>p.map((a,i)=>G.mil(a,p[(i+1)%p.length]));
/* Contour vu à l'écran : k pixels par mètre, y vers le bas. */
const ecran=(p,k,w=0)=>p.map(a=>{const [x,y]=G.tour(a,w);return[x*k,-y*k]});
const vus=(p,k,w,obstacles)=>{const q=ecran(p,k,w);return{q,...G.reperes(q,milieux(q),obstacles)}};
const nombre=l=>l.filter(Boolean).length,dist=(a,b)=>G.lg(G.sub(a,b));

test('Un rectangle a quatre points, exactement au milieu ; après un angle ajouté, cinq',()=>{
 const p=P.creer();p.vider();p.poser('barre');const o=p.choisi(),aire=G.aire(o.pts);
 let r=vus(o.pts,12);assert.equal(nombre(r.points),4);assert.deepEqual(r.points,milieux(r.q));
 p.couperAuMilieu(o,0);assert.equal(o.pts.length,5);assert.ok(Math.abs(G.aire(o.pts)-aire)<1e-9,'cliquer sans glisser ne change pas la forme');
 assert.equal(nombre(vus(o.pts,12).points),5);
});
test('Dix angles de suite, puis dix fois « Annuler » : la forme de départ revient',()=>{
 for(const genre of ['bat','parking','voirie','vert']){
  const p=P.creer();p.vider();p.poser('barre');p.choisi().kind=genre;p.valider();const avant=JSON.stringify(p.choisi().pts);
  for(let i=0;i<10;i++)p.couperAuMilieu(p.choisi(),p.choisi().pts.reduce((m,_,j)=>C.longueur(p.choisi(),j)>C.longueur(p.choisi(),m)+1e-9?j:m,0));
  assert.equal(p.choisi().pts.length,14,genre);assert.ok(G.valide(p.choisi().pts));
  for(let i=0;i<10;i++)p.annuler();
  assert.equal(JSON.stringify(p.choisi().pts),avant,genre);
 }
});
test('Une ligne de moins de 0,60 m ne se coupe plus',()=>{
 assert.equal(G.creerAngle([[0,0],[.59,0],[.59,9],[0,9]],0),null);
 assert.equal(G.creerAngle([[0,0],[.6,0],[.6,9],[0,9]],0).length,5);
 const p=P.creer();p.vider();p.poser('barre');const o=p.choisi();o.pts=[[0,0],[.5,0],[.5,9],[0,9]];p.valider();const n=p.etat.hist.length;
 p.couperAuMilieu(o,0);assert.equal(o.pts.length,4);assert.equal(p.etat.hist.length,n,'rien à annuler');
});
test('Tirer un point : la forme suit, sauf si les lignes se croisent ou se replient',()=>{
 const p=rect(30,12);
 assert.equal(G.aire(G.creerAngle(p,0,[15,-5])),360+75);assert.equal(G.aire(G.creerAngle(p,0,[15,5])),360-75);
 for(const [c,cas] of [[[15,20],'au-delà du côté opposé'],[[40,0],'dans le prolongement du côté'],[[-3,0],'derrière le premier coin'],[[30,5],'replié sur le côté voisin'],[[0,.1],'à moins de 30 cm d’un coin']])assert.equal(G.creerAngle(p,0,c),null,cas);
});
test('Toit en pente : un cinquième côté garde les combles (road book 9)',()=>{
 const p=P.creer();p.vider();p.poser('maison');const o=p.choisi();assert.equal(C.etages(o).at(-1).nom,'Combles');
 p.couperAuMilieu(o,1);assert.deepEqual(C.etages(o).map(e=>e.nom),['RDC','Combles']);assert.equal(Math.round(C.plancher(o)),122);
});
test('Le point et la barrette ne se recouvrent jamais : 32 px pour chacun, au doigt',()=>{
 // Formes et zooms tirés au hasard, toujours les mêmes d'un essai à l'autre.
 let g=7;const alea=()=>(g=g*16807%2147483647)/2147483647;let barres=0;
 for(let t=0;t<600;t++){
  const n=3+Math.floor(alea()*9),p=Array.from({length:n},(_,i)=>{const a=(i+alea()*.8)/n*2*Math.PI,r=4+alea()*26;return[Math.cos(a)*r,Math.sin(a)*r]});if(!G.valide(p))continue;
  const k=1+alea()*24,c=ecran([G.centre(p)],k)[0],obstacle=[...c,14],r=vus(p,k,0,[obstacle]),pris=[];
  r.points.forEach((x,i)=>{if(x){assert.deepEqual(x,milieux(r.q)[i]);pris.push(x)}});
  r.barres.forEach((x,i)=>{if(!x)return;barres++;assert.ok(r.points[i],'jamais de barrette sans son point');assert.ok(G.dans(x,r.q),'à l’intérieur du contour');assert.ok(dist(x,obstacle)>=30);pris.push(x)});
  for(let i=0;i<pris.length;i++){for(let j=0;j<i;j++)assert.ok(dist(pris[i],pris[j])>=32-1e-9);for(const x of r.q)assert.ok(dist(pris[i],x)>=31-1e-9)}
 }
 assert.ok(barres>800,'les barrettes restent présentes : '+barres);
});
test('En dézoomant, la barrette disparaît d’abord, puis le point ; zoomer les fait revenir',()=>{
 for(const w of [0,.4,2])for(const [L,l] of [[30,12],[12,12],[60,15]]){
  const compte=k=>{const r=vus(rect(L,l),k,w);return[nombre(r.barres),nombre(r.points)]};
  assert.deepEqual(compte(12),[4,4],`${L} × ${l} m de près`);assert.deepEqual(compte(.5),[0,0],'de très loin');
  for(let k=12;k>.5;k*=.93){const r=vus(rect(L,l),k,w);r.barres.forEach((b,i)=>assert.ok(!b||r.points[i]))}
 }
 // Une barre de 12 m de large garde ses quatre barrettes dans une vue habituelle, à 7 pixels par mètre.
 assert.equal(nombre(vus(rect(30,12),7).barres),4);
});
