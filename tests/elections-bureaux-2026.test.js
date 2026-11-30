'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const bureau=require('../elections-bureaux-2026');
const header=[
 'Code département','Code commune','Libellé commune','Code BV',
 'Inscrits','Votants','Abstentions','Exprimés','Blancs','Nuls',
 'Nom candidat 1','Prénom candidat 1','Nuance liste 1','Voix 1'
].join(';');
const row=(dept,code,bv)=>[
 dept,code,'Commune',bv,200,100,100,96,2,2,'DUPONT','Jeanne','DVG',96
].join(';');
test('bureaux officiels : extraire les seuls bureaux d’une commune',()=>{
 const csv=[header,row('44','109','001'),row('85','081','001'),
  row('85','081','002'),row('85','082','003')].join('\n');
 const offices=bureau.parseBureaux(csv,1,'85081');
 assert.equal(offices.length,2);
 assert.deepEqual(offices.map(x=>x.code),['001','002']);
 assert.equal(offices[0].inscrits,200);
 assert.equal(offices[0].candidats[0].voix,96);
});
test('bureaux officiels : Corse et outre-mer sans confusion de codes',()=>{
 const csv=[header,row('2A','004','0001'),row('971','01','A01'),
  row('44','109','001')].join('\n');
 assert.equal(bureau.parseBureaux(csv,1,'2A004').length,1);
 assert.equal(bureau.parseBureaux(csv,1,'97101').length,1);
 assert.equal(bureau.parseBureaux(csv,1,'44109').length,1);
});
test('bureaux officiels : détecter un doublon de bureau',()=>{
 const csv=[header,row('85','081','001'),row('85','081','001')].join('\n');
 assert.throws(()=>bureau.parseBureaux(csv,1,'85081'),/Doublon/);
});
