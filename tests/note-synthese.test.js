'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const report=require('../note-synthese-pdf');
const code='44184';
function example(metrics){
 return {code_insee:code,address:'12 avenue de la République, Saint-Nazaire',
  commune:'Saint-Nazaire',epci:'CARENE',date:'2026-12-07',metrics};
}
test('note de synthèse : refuser les communes hors 44/85',()=>{
 assert.throws(()=>report.validate({...example({}),code_insee:'75056'}),/hors périmètre/);
});
test('note de synthèse : rendre les cinq pages même avec des données indisponibles',async()=>{
 const pdf=await report.generate(example({}));
 assert.equal(pdf.toString('latin1',0,8),'%PDF-1.3');
 assert(pdf.length>3500);
 assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,5);
});
test('note de synthèse : générer les indicateurs réels, leurs périodes et les précautions',async()=>{
 const metrics={
  population:{commune:[{year:2017,value:68000},{year:2023,value:72000}],
   epci:[{year:2017,value:120000},{year:2023,value:128000}]},
  households:{total:36000,onePersonShare:45,familyShare:52},
  income:{medianAnnual:23000},
  housing:{total:41000,apartmentShare:58,vacancyShare:7.8,secondaryShare:4.2,ownerShare:49},
  permits:{years:[{year:2023,count:300},{year:2024,count:500},{year:2025,count:400}]},
  dvf:{apartments:{median:3200,count:80},houses:{median:3550,count:50},period:'2022–2025'},
  rents:{apartments:12.9,level:'commune'},
  equipements:{available:true,year:2025,total:42,
   domains:[{id:'A',label:'Services pour les particuliers',count:28},{id:'B',label:'Commerces',count:14}],
   essentials:[{label:'Boulangerie-pâtisserie',count:4},{label:'École primaire',count:2}]}
 };
 const pdf=await report.generate(example(metrics));
 assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,5);
 assert(pdf.length>6000);
});
