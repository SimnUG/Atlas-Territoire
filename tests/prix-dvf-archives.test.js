'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const archive=require('../prix-dvf-archives');
function dataset(y){
 const h='"","INSEE_COM","Annee","Nb_mutations","NbMaisons","NbApparts","propmaison","propappart","PrixMoyen","Prixm2Moyen","SurfaceMoy"';
 const content=[
  '"1","85081","'+y+'",19,12,7,60,40,215000,2030,85',
  '"2","44109","'+y+'",35,15,20,45,55,225000,2430,92',
  '"3","35238","'+y+'",20,8,12,40,60,265000,2830,78'
 ];
 const extra=Array.from({length:16000},(_,i)=>
  [i+4,'8'+String(i).padStart(4,'0'),String(y),'1','1','0','100','0','300000','2500','100'].map((x,j)=>j<3?'"'+x+'"':x).join(','));
 return [h,...content,...extra].join('\n');
}
test('Archives DVF 2019 : indexation par INSEE, prix globaux non ventilés',()=>{
 const rows=archive.parse(dataset(2019),2019);
 assert.equal(rows.get('85081').maisons,12);
 assert.equal(rows.get('85081').appartements,7);
 assert.equal(rows.get('85081').mutations,19);
 assert.equal(rows.get('85081').prix_moyen_m2_tous_logements,2030);
 assert.equal(rows.get('44109').prix_moyen_m2_tous_logements,2430);
 assert.equal(rows.size,16003);
});
test('Archives DVF 2020 : pas de chiffres inventés en cas de commune absente',()=>{
 const rows=archive.parse(dataset(2020),2020);
 assert.equal(rows.get('35238').mutations,20);
 assert.equal(rows.has('29001'),false);
});
test('Archives DVF : le mauvais millésime est rejeté, aucune statistique fictive',()=>{
 assert.throws(()=>archive.parse(dataset(2020),2019),/anormal|trop peu/);
});
