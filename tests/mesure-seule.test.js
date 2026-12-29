'use strict';
/* Saisir une longueur ne change qu'elle : les autres côtés gardent la leur, ce sont les angles qui s'adaptent. */
const test=require('node:test'),assert=require('node:assert/strict');
const D='../public/maquette-3d/',G=require(D+'geometrie'),P=require(D+'projet'),V=require(D+'separer'),{lg,sub}=G,copie=x=>JSON.parse(JSON.stringify(x));
const FORMES={barre:[[0,0],[40,0],[40,12],[0,12]],L:[[4,5],[43,5],[43,17],[16,17],[16,40],[4,40]],U:[[0,0],[40,0],[40,30],[28,30],[28,12],[12,12],[12,30],[0,30]],libre:[[0,0],[30,-4],[42,10],[25,22],[6,18]],travers:[[0,0],[40,3],[36,16],[2,14]],triangle:[[0,0],[20,0],[5,15]],aligne:[[0,0],[20,0],[40,0],[40,12],[0,12]]};
function depart(pts,o={}){const p=P.creer(),b=p.bats()[0];p.etat.S.horsTerrain=true;p.etat.S.objs=p.etat.S.objs.filter(x=>x.kind!=='bat'||x===b);Object.assign(b,{pts:copie(pts),n:3,toit:'plat',...o});p.etat.sel=b.id;p.valider();return p}
const cotes=p=>p.map((a,i)=>lg(sub(p[(i+1)%p.length],a))),pres=(a,b,e=1e-4)=>{assert.equal(a.length,b.length);a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<e,a.map(x=>x.toFixed(2))+' ≠ '+b.map(x=>x.toFixed(2))))};

test('Saisir une longueur ne change aucune autre longueur, quelle que soit la forme ; « Annuler » la rend en une fois',()=>{
 for(const [nom,f] of Object.entries(FORMES))for(let i=0;i<f.length;i++)for(const d of [-5,-1.37,.5,2,6]){
  const p=depart(f),avant=cotes(f);if(avant[i]+d<1)continue;const h=p.etat.hist.length;
  assert.equal(p.regler(i,(avant[i]+d).toFixed(2).replace('.',',')),true,nom+i+' '+d);
  const apres=cotes(p.choisi().pts);pres(apres,avant.map((x,j)=>j===i?+(x+d).toFixed(2):x));assert.ok(G.valide(p.choisi().pts));
  assert.equal(p.etat.hist.length,h+1);p.annuler();assert.deepEqual(p.bats()[0].pts,f);
 }
});
test('Saisir tous les côtés un par un : à la fin, les angles droits et l’orientation sont revenus',()=>{
 for(const [f,suite] of [[FORMES.barre,[[0,50],[2,50],[1,14],[3,14]]],[FORMES.L,[[0,42],[2,30]]],[FORMES.U,[[0,46],[4,22]]]]){
  const p=depart(f);for(const [i,x] of suite)assert.equal(p.regler(i,String(x)),true);
  const q=p.choisi().pts;for(let i=0;i<q.length;i++){const u=sub(q[(i+1)%q.length],q[i]);assert.ok(Math.min(Math.abs(u[0]),Math.abs(u[1]))<1e-4,JSON.stringify(q))}
  assert.ok(lg(sub(q[suite[0][0]],f[suite[0][0]]))<1e-6,'le premier coin n’a pas bougé');
 }
});
test('Une longueur impossible est refusée avec une phrase, et rien ne bouge',()=>{
 const p=depart(FORMES.barre),avant=JSON.stringify(p.etat.S);assert.equal(p.regler(0,'70'),p.SEUL);assert.equal(p.regler(0,'0,1'),false);assert.equal(p.regler(0,'abc'),false);assert.equal(JSON.stringify(p.etat.S),avant);
});
test('« Garder les angles » : le côté d’en face suit, comme avant ; le réglage n’est pas enregistré',()=>{
 const p=depart(FORMES.barre);p.etat.angles=true;assert.equal(p.regler(0,'70'),true);pres(cotes(p.choisi().pts),[70,12,70,12]);assert.ok(!JSON.stringify(p.complete()).includes('"angles"'));
});
test('Bâtiment séparé : le mur commun reste collé et l’autre partie ne bouge pas ; un étage seul suit la même règle',()=>{
 const p=depart(FORMES.barre),r=p.separer(p.bats()[0],[20,0],[20,12]),[x,y]=r.ids.map(p.obj);
 for(const meme of [false,true]){
  if(meme)p.memeBatiment(x,y,true);const X=p.obj(x.id),Y=p.obj(y.id),autre=copie(Y.pts),i=X.pts.findIndex((a,i)=>!V.contre(a,X.pts[(i+1)%4],Y.pts).length&&Math.abs(cotes(X.pts)[i]-20)<.6),avant=cotes(X.pts);p.etat.sel=X.id;
  assert.equal(p.regler(i,String(avant[i]+1)),true);pres(cotes(p.obj(x.id).pts),avant.map((v,j)=>j===i?v+1:v));pres(p.obj(y.id).pts.flat(),autre.flat(),1e-3);assert.equal(p.voisines(p.obj(x.id)).length,1);p.annuler();
 }
 const q=depart(FORMES.barre),o=q.bats()[0],c=q.mesurer(q.contourNiveau(o,1),0,38);assert.equal(q.tirerEtage(o,1,0,c),null);q.valider();pres(cotes(q.contourNiveau(q.bats()[0],1)),[38,12,40,12]);pres(cotes(q.bats()[0].pts),[40,12,40,12]);
});
