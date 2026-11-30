'use strict';
/* Régression : comparaison exacte avec les captures Terre de Données
 * Dompierre-sur-Yon, Appartements, 5 logements et plus, 2013-2026.
 * Jeux d'essai : données de permis vérifiées dans la réponse SDES le 30/11/2026.
 */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const ctx={};
const file=fs.readFileSync(path.join(__dirname,'..','public','permis-reference.js'),'utf8');
new Function('window',file)(ctx);
const choose=ctx.AtlasPermisPage.filterRows;

const inputs=[
 ['08508114R0004',2014,14,0,'Autorisé'],
 ['08508115R0039',2016,14,0,'Autorisé'],
 ['08508115R0045',2016,4,2,'Commencé'],
 ['08508116Y0013',2016,14,0,'Commencé'],
 ['08508117Y0010',2017,3,3,'Terminé'],
 ['08508117Y0042',2018,12,0,'Terminé'],
 ['08508119Y0007',2019,5,0,'Commencé'],
 ['08508120Y0010',2020,6,0,'Terminé'],
 ['08508122Y0024',2022,8,0,'Commencé'],
 ['08508124Y0012',2024,12,0,'Commencé'],
 ['0850812500038',2026,6,0,'Commencé']
].map(([id,annee,col,ind,status])=>({id,annee,col,ind,nombre:col+ind,status}));

const options={type:'apartments',period:'all',size:5};
const sum=items=>items.reduce((acc,r)=>acc+r.qty,0);
test('Référence Dompierre-sur-Yon : exactement 9 opérations et 91 appartements',()=>{
 const rows=choose(inputs,options);
 assert.equal(rows.length,9);
 assert.equal(sum(rows),91);
 assert.equal(rows.find(r=>r.record.id==='08508115R0045'),undefined);
 assert.equal(rows.find(r=>r.record.id==='08508117Y0010'),undefined);
});
test('Les permis mixtes 2016 et 2017 réapparaissent au seuil 2 appartements',()=>{
 const rows=choose(inputs,{...options,size:2});
 assert.equal(rows.length,11);
 assert.equal(sum(rows),98);
});
test('Filtre maisons : ne compte que les maisons d’un permis mixte',()=>{
 const rows=choose(inputs,{...options,type:'houses',size:2});
 assert.equal(rows.length,2);
 assert.equal(sum(rows),5);
});
test('Filtre tous logements : la taille est calculée sur la totalité des logements',()=>{
 const rows=choose(inputs,{...options,type:'all',size:5});
 assert.equal(rows.length,11);
 assert.equal(sum(rows),103);
});
test('Volumes et statuts de la capture : 2016 = 28, autorisés 28, commencés 45, terminés 18',()=>{
 const rows=choose(inputs,options);
 assert.equal(sum(rows.filter(x=>x.record.annee===2016)),28);
 const counts=Object.fromEntries(['Autorisé','Commencé','Terminé'].map(status=>
  [status,sum(rows.filter(x=>x.record.status===status))]));
 assert.deepEqual(counts,{Autorisé:28,Commencé:45,Terminé:18});
});
test('Période restreinte et seuil 10 : calcul cohérent par type',()=>{
 assert.equal(sum(choose(inputs,{...options,period:'recent5'})),26);
 assert.equal(sum(choose(inputs,{...options,size:10})),66);
});
