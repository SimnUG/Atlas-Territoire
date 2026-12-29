'use strict';
/* Les rampes qui sortent du bâtiment : le trou dans le sol, la pente, les murs, et le sol de la perspective percé. */
const test=require('node:test'),assert=require('node:assert/strict');
const {G,exemple}=require('./exemples/parking-outils'),R=require('../public/maquette-3d/rampes'),PT=require('../public/maquette-3d/perspective-terrain');
const {aire,lg,sub}=G,surface=l=>l.reduce((s,q)=>s+q.reduce((a,c,i)=>a+(i?-1:1)*Math.abs(aire(c)),0),0),pres=(a,b,t,e=.05)=>assert.ok(Math.abs(a-b)<e,(t||'')+' : '+a+' au lieu de '+b);
const monter=(rampes,sous=1)=>{const t=exemple();t.A.sous=sous;t.P.brancher();t.plan().ss[0].rampes.push(...rampes);const objs=t.e.S.objs;
 return{...t,projet:{plans:t.P,etat:{S:t.e.S,fiche:null},bats:()=>objs.filter(o=>o.kind==='bat'),terrains:()=>objs.filter(o=>o.kind==='terrain'),voisins:()=>({dessines:[]}),site:()=>({parcelles:[{ps:objs.filter(o=>o.kind==='terrain').map(o=>[o.pts])}],voisins:[]})}}};
const sortie={id:'r1',p:[30,16],rot:0,l:3.5,pente:15};

test('Percer : le trou est retiré, même s’il touche le bord ; sans trou, rien ne change',()=>{
 const c=[[0,0],[10,0],[10,10],[0,10]],ps=[c,[[1,1],[2,1],[2,2],[1,2]]];assert.equal(R.percer(ps,[])[0],ps);
 pres(surface(R.percer(ps,[[[4,4],[6,4],[6,6],[4,6]]])),95);pres(surface(R.percer([c],[[[8,8],[12,8],[12,12],[8,12]]])),96);assert.equal(R.percer([c],[[[4,-1],[6,-1],[6,11],[4,11]]]).length,2,'un trou qui traverse coupe la surface en deux');
});
test('Une rampe dehors : seule sa partie hors du bâtiment ouvre le sol, et la pente rejoint le sol',()=>{
 const {projet}=monter([sortie]),l=R.dehors(projet);assert.equal(l.length,1);const r=l[0];pres(surface(r.sol.map(c=>[c])),3.5*(16+9.35-12),'13,35 m dehors',.1);
 const z=r.sol[0].map(r.z);pres(Math.max(...z),0,'le haut au sol',.02);pres(Math.min(...z),-2.8*(1-(12-6.65)/18.7),'sous la façade',.02);
 assert.equal(r.murs.filter(m=>m.ouvert).length,1,'une entrée sous le bâtiment');assert.equal(r.murs.filter(m=>!m.ouvert).length,2,'un mur de chaque côté');
 assert.ok(r.bord.length>=1);for(const q of r.bord)for(const c of q)for(const p of c)assert.ok(r.z(p)<=0);
});
test('Rampe à l’intérieur, au deuxième sous-sol ou hors du terrain : rien ne se voit dehors',()=>{
 assert.equal(R.dehors(monter([{id:'r',p:[25,6],rot:90,l:3.5,pente:15}]).projet).length,0);assert.equal(R.dehors(monter([{...sortie,p:[30,900]}]).projet).length,0);assert.equal(R.dehors(monter([]).projet).length,0);
 const t=monter([],2);t.plan().ss[1].rampes.push(sortie);assert.equal(R.dehors(t.projet).length,0);
});
test('Tenir sur le terrain : au bord oui, un peu dehors non, dans un angle rentrant non',()=>{
 const L=[[[0,0],[20,0],[20,10],[10,10],[10,20],[0,20]]],c=(x,y)=>[[x,y],[x+4,y],[x+4,y+4],[x,y+4]];assert.ok(R.surTerrain(c(0,0),L));assert.ok(R.surTerrain(c(16,6),L));assert.ok(!R.surTerrain(c(17,3),L));assert.ok(!R.surTerrain(c(8,8),L));assert.ok(R.surTerrain(c(100,100),[]));
});
test('Un parking extérieur traversé par une rampe : ni ligne ni voiture au-dessus du trou, le reste ne bouge pas',()=>{
 const m=require('../public/maquette-3d/calculs').places({pts:[[0,0],[27.5,0],[27.5,10],[0,10]]}),t=[[8,-1],[11.5,-1],[11.5,12],[8,12]],r=R.horsTrou(m,[t]);
 assert.deepEqual(R.horsTrou(m,[]),m);assert.ok(r.cases.length<m.cases.length&&r.cases.length>=m.cases.length-3);assert.equal(r.n,m.n,'le compte ne change pas');for(const l of r.lignes)for(const q of l)assert.ok(q[0]<8.01||q[0]>11.49||q[1]>9.9);
});
test('En perspective, tout ce qui couvre le sol est percé ; sans rampe dehors, rien ne change',()=>{
 const sans=PT.creer(monter([]).projet).zones,avec=PT.creer(monter([sortie]).projet).zones;assert.equal(sans.trous.length,0);assert.equal(avec.trous.length,1);
 let perdu=0;for(const k of ['pelouse','voirie','parking','chemins','verts','bordure'])perdu+=surface(sans[k])-surface(avec[k]);assert.ok(perdu>45,'le trou est ouvert : '+perdu);
});
