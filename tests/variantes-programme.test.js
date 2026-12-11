'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../public/variantes-calcul');
const c=global.AtlasVariantesCalcul;
const f={rate:0,years:20,debt:33,deposit:0,charges:0,fees:0,ptz:0,defer:0,ptzYears:15};
const a={name:'T3 A',type:'T3',count:10,size:60,price:2000,parking:0};
const b={...a,name:'T3 B',size:63};
test('Montant total respecté, y compris les égalités de restes',()=>{
 const parts=[10.72,39.53,35.81,13.94,0];
 assert.deepEqual(c.repartition(30,parts),[3,12,11,4,0]);assert.deepEqual(c.repartition(31,parts),[4,12,11,4,0]);
 assert.deepEqual(c.repartition(1,[1,1,1,1,1]),[1,0,0,0,0]);
 assert.equal(c.repartition(30,[0,0,0,0,0]),null);
});
test('Les revenus manquants et les tailles incompatibles restent identifiables',()=>{
 const uniform=[null,null,2000,2500,3000,3500,4000,null,null];
 const d={code_insee:'85160',version:'essai',origines:[
  {code:'85160',nom:'Nesmy',effectifs:[0,20,0,0,0],revenus:[null,uniform]},
  {code:'85191',nom:'La Roche-sur-Yon',effectifs:[0,50,0,0,0],revenus:[null,uniform]},
  {code:'85081',nom:'Dompierre',effectifs:[4,0,10,0,0],revenus:[]}]};
 const r=c.bassin([a,b],f,d);
 assert.deepEqual(r.total.normal,[49,70]);assert.deepEqual(r.total.aide,r.total.normal);
 assert.equal(r.inconnus,10);assert.equal(r.incompatibles,4);
 assert.deepEqual(r.produits[0].normal,r.total.normal);assert.deepEqual(r.produits[1].normal,r.total.normal);
 assert.equal(r.origines[0].code,'85191');
 assert.deepEqual(c.fourchette([null,null,2000,null,null,null,4000],3000),[1-.7,1-.3]);
 assert.equal(c.fourchette([null,null],3000),null);
});
test('Le PTZ est remboursé et le ticket inclut le parking',()=>{
 const s=c.seuils({...a,parking:5000},{...f,rate:4,ptz:20000,defer:20,ptzYears:10});
 assert.equal(s.ticket,125000);assert.ok(s.aide<s.normal);
 const p=c.seuils(a,{...f,ptz:120000,ptzYears:10});assert.equal(Math.round(p.aide*.33),1000);
 assert.equal(c.resume({products:[a,{...b,count:0,price:0}]}).recette,1200000);
});
test('Le bassin officiel couvre Nesmy, Dompierre et Nantes sans additionner les membres du ménage',()=>{
 const {bassin}=require('../bassin-acquereurs');
 for(const code of ['85160','85081','44109']){const d=bassin(code);assert.equal(d.code_insee,code);assert.ok(d.origines.length>1);assert.ok(d.origines.some(o=>o.code===code&&o.effectifs.some(n=>n>0)))}
 assert.equal(bassin('00000'),null);
});
test('La fiche foncière conserve les hectares et sépare un polygone de ses trous',()=>{
 const {enaf,contient}=require('../quartier-marche');
 const source=enaf('85081').valeurs;
 assert.equal(Math.round(source.naf11art25*10)/10,98.4);
 const geom={type:'Polygon',coordinates:[[[0,0],[4,0],[4,4],[0,4],[0,0]],[[1,1],[3,1],[3,3],[1,3],[1,1]]]};
 assert.ok(contient(geom,[.5,2]));assert.equal(contient(geom,[2,2]),false);
});
