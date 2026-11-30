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
test('Poids des appartements de la capture : 91 logements sur 129, soit 70,5 %',()=>{
 // Le contrôle Sitadel réel donne 7 opérations de maisons >=5, totalisant 38 maisons.
 // Le détail de ces sept opérations est représenté par un jeu d'essai synthétique.
 const houseCounts=[5,5,5,5,6,6,6];
 const houses=houseCounts.map((ind,i)=>({id:'MAISON-FICTIVE-'+i,annee:2018,
  col:0,ind,nombre:ind,status:'Autorisé'}));
 const observed=ctx.AtlasPermisPage.apartmentShare([...inputs,...houses],options);
 assert.equal(Number(observed.toFixed(1)),70.5);
});
test('Typologie des 9 PC retenus : 69 logements connus, 22 non renseignés',()=>{
 const pieces={
  '0850812500038':[0,2,4,0,0,0],
  '08508124Y0012':[0,5,7,0,0,0],
  '08508122Y0024':[0,0,0,0,0,0],
  '08508120Y0010':[0,3,3,0,0,0],
  '08508119Y0007':[0,3,2,0,0,0],
  '08508117Y0042':[0,0,6,6,0,0],
  '08508116Y0013':[0,3,10,0,1,0],
  '08508115R0039':[0,0,0,0,0,0],
  '08508114R0004':[0,1,5,8,0,0]
 };
 const sums=[0,0,0,0,0,0],selected=choose(inputs,options);
 for(const {record} of selected){
  for(let i=0;i<6;i++)sums[i]+=(pieces[record.id]||[])[i]||0;
 }
 assert.deepEqual(sums,[0,17,37,14,1,0]);
 assert.equal(sum(selected)-sums.reduce((a,b)=>a+b,0),22);
});
test('Période restreinte et seuil 10 : calcul cohérent par type',()=>{
 assert.equal(sum(choose(inputs,{...options,period:'recent5'})),26);
 assert.equal(sum(choose(inputs,{...options,size:10})),66);
});
