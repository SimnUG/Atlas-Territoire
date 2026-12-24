'use strict';
/* Un seul étage (road book 9, partie 6), en 3D : terrasse au-dessus d'un recul, dessous fermé d'une avancée, toit sur le dernier étage. */
const test=require('node:test'),assert=require('node:assert/strict');
const D='../public/maquette-3d/',G=require(D+'geometrie'),C=require(D+'calculs'),L=require(D+'plans'),F=require(D+'facades'),S=require(D+'styles');
const BARRE=[[0,0],[40,0],[40,12],[0,12]];
/* Triangulation en éventail : les contours de ces essais sont convexes. */
const eventail=p=>p.slice(2).map((_,i)=>[0,i+1,i+2]);
const bat=(l,o={})=>({id:1,kind:'bat',pts:BARRE,n:3,h1:3,h:2.8,z0:0,toit:'plat',ret:2,pente:35,...(l?{propres:Object.fromEntries(Object.entries(l).map(([i,d])=>[i,{base:BARRE,pts:G.pousser(BARRE,1)(d)}]))}:{}),...o});
const faire=(o,style='blanche')=>F.construire(o,null,null,S.complet({style:{id:style}}),eventail);
/* Surface des faces horizontales d'une matière, à la hauteur z. */
const aPlat=(r,k,z)=>{const m=r.lots[k];let s=0;for(let i=0;m&&i<m.p.length;i+=9){const p=m.p.slice(i,i+9);if([1,4,7].every(j=>Math.abs(p[j]-z)<.01))s+=Math.abs((p[3]-p[0])*(p[8]-p[2])-(p[6]-p[0])*(p[5]-p[2]))/2}return s};
const large=r=>Math.max(...Object.values(r.lots).flatMap(m=>m.p.filter((_,i)=>i%3===0)));

test('Recul : terrasse sur le toit du dessous ; avancée : dessous fermé',()=>{
  const r=faire(bat({1:2,2:-3})); // R+1 avance de 2 m, R+2 recule de 3 m
  assert.ok(Math.abs(aPlat(r,'dalle',3)-42*12)<1);assert.equal(aPlat(r,'terrasse',3),0);
  assert.ok(Math.abs(aPlat(r,'terrasse',5.8)-42*12)<1);assert.ok(Math.abs(aPlat(r,'terrasse',8.6)-37*12)<1);
  const nu=faire(bat(null));assert.equal(aPlat(nu,'dalle',3),0);assert.ok(large(r)>41.9&&large(nu)<40.2);
});
test('L’attique et le toit en pente partent du dernier étage',()=>{
  const a=faire(bat({2:-6},{toit:'attique'}));assert.ok(Math.abs(aPlat(a,'terrasse',11.4)-30*8)<1);
  const p=faire(bat({2:-6},{toit:'pente'})),x=[];p.lots.toit.p.forEach((v,i)=>{if(i%3===0)x.push(v)});assert.ok(Math.abs(Math.max(...x)-34)<.01);
});
test('Aucun triangle invalide, dans tous les styles, avec attiques, combles et parties séparées',()=>{
  for(const id of Object.keys(S.STYLES))for(const toit of ['plat','attique','pente'])for(const l of [{0:-2,1:3},{1:-4,2:2}]){
    const r=faire(bat(l,{toit,hauts:2}),id);assert.ok(r.traits.flat().every(Number.isFinite),id);for(const [k,m] of Object.entries(r.lots))assert.ok(m.p.every(Number.isFinite),id+' '+k);
  }
});
test('Un contour propre égal au contour du bâtiment donne le même dessin',()=>{
  const a=faire(bat(null)),b=faire(bat({1:0}));for(const k of Object.keys(a.lots))assert.equal(b.lots[k].p.length,a.lots[k].p.length,k);
});
