'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {pdfContentForGroup,generate}=require('../synthese-pdf');

function setup(){
 const win={};
 vm.runInNewContext(fs.readFileSync('public/synthese-pdf-tableaux.js','utf8'),{
  window:win,Intl,Math,Number
 });
 return win.AtlasSynthesePdfTableaux;
}
const api=setup();
const normal=value=>String(value).replace(/[\u00A0\u202F]/g,' ');

test('PDF Emploi et activité : quatre sous-parties et colonnes INSEE (EPCI, commune)',()=>{
 const state={employmentData:{
  sections:{
   activite:{epci:{rows:[{value:100,share:40,change:1.2}]},
    commune:{rows:[{value:80,share:35.5,change:-2.1}]}},
   chomage:{commune:{rows:[{value:12,share:21.7,change:1.4}]}},
   inactifs:{commune:{rows:[{value:7,share:12.5,change:0}]}}
  },
  concentration:{epci:{2012:{value:95.1},2017:{value:99.6,change:4.5},
   2023:{value:104.2,change:4.6}},commune:{2012:{value:70.7},
    2017:{value:76.8,change:6.1},2023:{value:90.2,change:13.4}}}
 }};
 for(const id of ['activite','chomage','inactifs','concentration']){
  const tables=api.build('emploi',id,state);
  assert.equal(tables.length,1,id+' doit produire un tableau');
  assert.ok(tables[0].rows.length>=4,id+' a des lignes d’indicateurs');
 }
 const activity=api.build('emploi','activite',state)[0].rows;
 assert.equal(activity[1][1],'100');
 assert.equal(activity[1][2],'+1,2 %');
 assert.equal(activity[1][4],'80');
 assert.equal(activity[1][5],'-2,1 %');
 assert.equal(activity[2][1],'—','Ne pas inventer une valeur non observée');
 const conc=api.build('emploi','concentration',state)[0].rows;
 assert.equal(conc[3][3],'90,2');
 assert.equal(conc[3][4],'+13,4 pt');
});

test('PDF Salaires nets : salaires 2022 et évolutions sur trois territoires en vrais tableaux',()=>{
 const state={salariesData:{sections:{
  moyen:{
   departement:{rows:[{value:2300,change:8.1}]},
   epci:{rows:[{value:2400,change:5.7}]},
   commune:{rows:[{value:2339,change:18.2}]}},
  csp:{
   departement:{rows:[{value:4200,change:6.1}]},
   epci:{rows:[{value:4020,change:5.2}]},
   commune:{rows:[{value:3990,change:4.3}]}},
  age:{}
 }}};
 const avg=api.build('salaires','moyen',state)[0].rows;
 assert.equal(avg[0].length,7);
 assert.equal(normal(avg[1][1]),'2 300 €');
 assert.equal(normal(avg[1][5]),'2 339 €');
 assert.equal(avg[1][6],'+18,2 %');
 const csp=api.build('salaires','csp',state)[0].rows;
 const age=api.build('salaires','age',state)[0].rows;
 assert.equal(csp.length,5,'CSP: en-tête + quatre professions');
 assert.equal(age.length,4,'Âges: en-tête + trois classes');
 assert.ok(age.slice(1).every(row=>row[1]==='—'&&row[5]==='—'));
});

test('PDF Revenus disponibles : profils et déciles en montants réels, indicateurs manquants neutres',()=>{
 const data={revenusData:{
  profiles:{
   p1:{uc:1,deciles:{'Médiane':{monthly:2000}},composition:{activite:55.2}},
   p2:{uc:1.5,deciles:{D3:{monthly:2695},'Médiane':{monthly:3159}},
    composition:{activite:60.5,pensions:26.3,salaires:49.9}}
  },
  median:{monthly:2026,annual:24310}
 }};
 for(const id of ['profils','emprunt','composition','details','mediane']){
  const tables=api.build('revenus',id,data);
  assert.equal(tables.length,1,id+' produit une table');
  assert.ok(tables[0].rows.length>=3);
 }
 const profiles=api.build('revenus','profils',data)[0].rows;
 assert.equal(profiles.length,8);
 assert.equal(normal(profiles[2][2]),'2 695 €');
 assert.equal(normal(profiles[2][4]),'3 159 €');
 assert.equal(profiles[2][3],'—');
 const loan=api.build('revenus','emprunt',data)[0].rows;
 assert.equal(loan.length,50,'7 profils × 7 déciles + en-tête');
 const p2Median=loan.find(row=>row[0]==='2 personnes'&&row[1]==='Médiane');
 assert.equal(normal(p2Median[2]),'3 159 €');
 assert.notEqual(p2Median[3],'—');
 assert.notEqual(p2Median[4],'—');
 const comp=api.build('revenus','composition',data)[0].rows;
 assert.equal(comp[2][1],'60,5 %');
 const median=api.build('revenus','mediane',data)[0].rows;
 assert.equal(normal(median[2][1]),'24 310 €');
 assert.match(api.source('revenus'),/simulation/i);
 assert.match(api.source('salaires'),/151,67 h/);
});

test('PDF uniquement : filtrer toutes les images et les textes décoratifs des quatre rubriques',async()=>{
 const names=['Familles et ménages','Emploi et activité','Salaires nets','Revenus disponibles'];
 const image={png:'fichier-invalide-qui-doit-être-rejeté',width:200,height:100};
 const groups=names.map(title=>({title,parts:[{
  title:'Un indicateur',
  paragraphs:['Histogramme et tendances','Source : INSEE — valeurs vérifiées'],
  tables:[{rows:[['Rubrique','Valeur'],['Donnée INSEE','25']]}],
  images:[image]
 }]}));
 const sample={address:'Nantes',code_insee:'44109',groups};
 for(const group of groups){
  const original=group.parts[0];
  const filtered=pdfContentForGroup(group,original);
  assert.deepEqual(filtered.images,[],group.title);
  assert.deepEqual(filtered.paragraphs,['Source : INSEE — valeurs vérifiées']);
  assert.equal(filtered.tables,original.tables);
  assert.equal(original.images.length,1,'Le Word conserve les graphiques');
 }
 const pdf=await generate(sample);
 assert.equal(pdf.subarray(0,5).toString('ascii'),'%PDF-');
 assert.ok(pdf.length>1200);
 const other=groups[0].parts[0];
 assert.equal(pdfContentForGroup({title:'Population'},other),other);
});

test('Module PDF chargé avant synthèse, ni Word ni note de synthèse modifiés',()=>{
 const dashboard=fs.readFileSync('public/dashboard.html','utf8');
 const client=fs.readFileSync('public/synthese-donnees.js','utf8');
 assert.ok(dashboard.indexOf('/synthese-pdf-tableaux.js')>0);
 assert.ok(dashboard.indexOf('/synthese-pdf-tableaux.js')<dashboard.indexOf('/synthese-donnees.js'));
 assert.match(client,/format==='pdf'&&\['emploi','salaires','revenus'\]\.includes\(g\.id\)/);
 assert.match(client,/AtlasSynthesePdfTableaux\?\.build/);
 assert.match(client,/tables,images:\[\]/);
 const note=fs.readFileSync('note-synthese-pdf.js','utf8');
 assert.doesNotMatch(note,/pdfContentForGroup/);
});
