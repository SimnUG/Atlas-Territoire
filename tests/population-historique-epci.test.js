'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const epci=require('../population-historique-epci');
const years=[1968,1975,1982,1990,1999,2007,2012,2017,2023];
test('Extrait neuf recensements EPCI officiels sans interpolation',()=>{
 const fixture='<!doctype html><h3>POP T2 - Population en historique depuis 1968</h3>'+
  '<table><tr><th>Population et densité</th>'+years.map(y=>'<th>'+y+'</th>').join('')+'</tr>'+
  '<tr><td>Population</td>'+
  ['411 555','460 825','475 229','505 076','554 478','580 502','602 923','646 522','689 456']
   .map(n=>'<td>'+n+'</td>').join('')+'</tr>'+
  '<tr><td>Densité moyenne</td>'+years.map(()=>'<td>1000</td>').join('')+'</tr></table>';
 const rows=epci.extract(fixture);
 assert.deepEqual(rows.map(x=>x.year),years);
 assert.deepEqual(rows.map(x=>x.value),[411555,460825,475229,505076,554478,580502,602923,646522,689456]);
});
test('Refuse une table partielle et ne remplit pas les années manquantes',()=>{
 const fixture='<h3>POP T2 - Population en historique depuis 1968</h3>'+
 '<table><tr><th>Population et densité</th><th>2012</th><th>2017</th><th>2023</th></tr>'+
 '<tr><td>Population</td><td>602 923</td><td>646 522</td><td>689 456</td></tr></table>';
 assert.deepEqual(epci.extract(fixture),[]);
});
