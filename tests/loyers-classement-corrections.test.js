'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const rental=require('../rental-data');
const epci=require('../loyers-epci');
test('ANIL 2022 : distinguer T1/T2 et T3+ malgré une description contenant 1 ou 2 pièces',()=>{
 assert.equal(rental.category({title:'Indicateurs de loyer appartement de 3 pièces et plus',
  description:'La documentation mentionne appartements de 1 ou 2 pièces',
  url:'https://static.data.gouv.fr/resources/example/pred-app3-mef-dhup.csv'}),'grands');
 assert.equal(rental.category({title:'Indicateur de loyer appartement de 1 ou 2 pièces',
  description:'Toutes typologies sont documentées, notamment les T3',
  url:'https://static.data.gouv.fr/resources/example/pred-app12-mef-dhup.csv'}),'petits');
});
test('ANIL 2023 : retrouver ensemble des appartements même avec des descriptions trompeuses',()=>{
 assert.equal(rental.category({title:'Indicateurs de loyer appartement',
  description:'Autres catégories : 1 ou 2 pièces, et 3 pièces ou plus.',
  url:'https://static.data.gouv.fr/resources/example/pred-app-mef-dhup.csv'}),'appartements');
 assert.equal(rental.category({title:'Indicateurs de loyer maison',
  description:'Comparaison des appartements de 1 ou 2 pièces',
  url:'https://static.data.gouv.fr/resources/example/pred-mai-mef-dhup.csv'}),'maisons');
});
test('ANIL : les quatre noms de fichiers officiels correspondent à quatre catégories distinctes',()=>{
 const expected={
  'pred-app-mef-dhup.csv':'appartements',
  'pred-app12-mef-dhup.csv':'petits',
  'pred-app3-mef-dhup.csv':'grands',
  'pred-mai-mef-dhup.csv':'maisons'
 };
 const actual=Object.fromEntries(Object.entries(expected).map(([name])=>[name,rental.category({url:'https://static.data.gouv.fr/'+name})]));
 assert.deepEqual(actual,expected);
});
test('EPCI : la médiane des chiffres communaux conserve les périodes 2022-2025',()=>{
 const values=[9.7,10.4,11.8,null].filter(Number.isFinite);
 assert.equal(epci.median(values),10.4);
});
