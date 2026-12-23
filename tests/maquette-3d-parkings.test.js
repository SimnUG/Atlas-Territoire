'use strict';
/* Road book 3, étape 4 : une ligne blanche tous les 2,75 m, et autant de places comptées que dessinées. */
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../public/maquette-3d/geometrie'),C=require('../public/maquette-3d/calculs'),P=require('../public/maquette-3d/projet');

const rect=(L,l)=>[[0,0],[L,0],[L,l],[0,l]],places=pts=>C.places({kind:'parking',pts}),dist=(a,b)=>G.lg(G.sub(a,b));
/* Contrôles valables pour toute forme : places entières dans le contour, sans recouvrement, lignes de 5 m tous les 2,75 m. */
function controler(pts,nom){
 const r=places(pts),bord=q=>Math.min(...pts.map((a,i)=>{const b=pts[(i+1)%pts.length],f=G.pied(q,a,b);return dist(q,G.add(a,G.sub(b,a),Math.max(0,Math.min(1,f.t))))})),tient=q=>G.dans(q,pts)||bord(q)<.007; // les arrondis à l'écran, au plus
 assert.equal(r.n,r.cases.length,nom);
 r.cases.forEach((c,i)=>{
  assert.ok(Math.abs(dist(c[0],c[1])-2.75)<1e-6&&Math.abs(dist(c[1],c[2])-5)<1e-6,nom+' : 2,75 × 5 m');
  // Points répartis sur tout le rectangle, bords compris.
  for(let a=0;a<=8;a++)for(let b=0;b<=8;b++)assert.ok(tient(G.add(G.add(c[0],G.sub(c[1],c[0]),a/8),G.sub(c[3],c[0]),b/8)),nom+' : place entière dans le parking');
  const centre=G.mil(c[0],c[2]),u=G.uni(G.sub(c[1],c[0])),v=G.uni(G.sub(c[3],c[0]));
  for(const d of r.cases.slice(0,i)){const e=G.sub(G.mil(d[0],d[2]),centre);assert.ok(Math.abs(G.dot(e,u))>2.75-1e-6||Math.abs(G.dot(e,v))>5-1e-6,nom+' : deux places ne se recouvrent pas')}
  for(const l of [[c[0],c[3]],[c[1],c[2]]])assert.ok(r.lignes.some(x=>dist(x[0],l[0])+dist(x[1],l[1])<1e-6),nom+' : chaque place est fermée par deux lignes');
 });
 for(const l of r.lignes){assert.ok(Math.abs(dist(l[0],l[1])-5)<1e-6&&l.every(tient),nom);assert.ok(r.cases.some(c=>dist(c[0],l[0])<1e-6||dist(c[1],l[0])<1e-6),nom+' : pas de ligne sans place')}
 return r;
}

test('Jeu d’essai : le tableau des parkings, dans tous les sens',()=>{
 for(const [L,l,n] of [[27.5,5,10],[30,12,10],[30,16,20],[25,15,18],[29.5,10,10],[30,4.99,0],[2.7,30,0],[5.5,5,2]])for(const w of [0,.3,1,2.5,-1.2])for(const p of [rect(L,l),rect(l,L)]){
  const t=p.map(a=>G.add(G.tour(a,w),[31.7,-12.3]));assert.equal(controler(t,`${L} × ${l}`).n,n,`${L} × ${l} m, tourné de ${w}`);
 }
});
test('Une rangée part du plus grand côté, la seconde du bord opposé',()=>{
 const r=places(rect(30,16));
 assert.equal(r.lignes.length,22);assert.ok(r.lignes.slice(0,11).every(([a,b],i)=>dist(a,[i*2.75,0])<1e-9&&dist(b,[i*2.75,5])<1e-9));
 assert.ok(r.lignes.slice(11).every(([a,b],i)=>dist(a,[i*2.75,16])<1e-9&&dist(b,[i*2.75,11])<1e-9));
});
test('Exemple au départ : 10 places, et le total de tous les parkings dans le projet',()=>{
 const p=P.creer(),o=p.etat.S.objs.find(x=>x.kind==='parking');assert.deepEqual(o.pts.map((_,i)=>Math.round(C.longueur(o,i)*100)/100),[29.5,10,29.5,10]);
 assert.equal(C.places(o).n,10);p.etat.sel=o.id;p.dupliquer();assert.equal(C.totaux(p.etat.S.objs).places,20);
});
test('Ajouter un angle sans changer la forme ne change ni les lignes ni le nombre',()=>{
 for(const [L,l] of [[29.5,10],[30,16]])for(let i=0;i<4;i++){
  const avant=places(rect(L,l)),apres=places(G.creerAngle(rect(L,l),i));
  assert.equal(apres.n,avant.n);apres.lignes.forEach((x,j)=>assert.ok(dist(x[0],avant.lignes[j][0])+dist(x[1],avant.lignes[j][1])<1e-9));
 }
});
test('Parking à cinq côtés, en L, en triangle : mêmes règles, plus de division par 25 m²',()=>{
 for(const [nom,pts,n] of [
  ['Cinq côtés, un angle tiré vers l’extérieur',[[0,0],[14.75,-1.5],[29.5,0],[29.5,10],[0,10]],10],
  ['Cinq côtés, un angle poussé vers l’intérieur',[[0,0],[14.75,4],[29.5,0],[29.5,10],[0,10]],10],
  ['Cinq côtés, deux rangées',[[0,0],[30,0],[30,16],[15,18],[0,16]],20],
  ['En L',[[0,0],[30,0],[30,6],[10,6],[10,20],[0,20]],13],
  ['Triangle',[[0,0],[30,0],[0,20]],10],
  ['Trop étroit partout',[[0,0],[30,0],[30,4],[15,4.5],[0,4]],0]
 ])assert.equal(controler(pts,nom).n,n,nom);
});
test('Formes au hasard : aucune ligne ne dépasse, aucune place ne se recouvre',()=>{
 let g=11,vues=0;const alea=()=>(g=g*16807%2147483647)/2147483647;
 for(let t=0;t<250;t++){
  const n=3+Math.floor(alea()*8),pts=Array.from({length:n},(_,i)=>{const a=(i+alea()*.8)/n*2*Math.PI,r=5+alea()*25;return[Math.cos(a)*r,Math.sin(a)*r]});
  if(G.valide(pts))vues+=controler(pts,'forme '+t).n;
 }
 assert.ok(vues>400,'des places sont trouvées : '+vues);
});
test('Une cote affichée 5,00 m donne toujours des places, même un peu en dessous ou de travers',()=>{
 for(const l of [4.995,4.996,4.999,5,5.001])assert.equal(controler(rect(27.5,l),'bande de '+l).n,10,l+' m');
 for(const l of [4.95,4.99])assert.equal(places(rect(27.5,l)).n,0,l+' m : trop étroit');
 assert.equal(places(rect(5.496,5)).n,2);assert.equal(places(rect(30,14.996)).n,20,'deux rangées à 15,00 m');
 // Coins arrondis au centimètre, dans tous les sens.
 for(let k=0;k<400;k++){
  const p=rect(29,5).map(a=>G.tour(a,k*.0157).map(v=>Math.round(v*100)/100));
  if([0,1,2,3].every(i=>dist(p[i],p[(i+1)%4])>=(i%2?4.995:28.99)))assert.equal(places(p).n,10,'tourné de '+k);
 }
});
