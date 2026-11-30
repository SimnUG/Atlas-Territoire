'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const official=require('../elections-2026-live');
const local=require('../elections-officielles-44-85');

const header=[
 'Code département','Code commune','Libellé commune','Inscrits','Votants','Abstentions',
 'Exprimés','Blancs','Nuls','Nom candidat 1','Prénom candidat 1','Nuance liste 1',
 'Voix 1','Nom candidat 2','Prénom candidat 2','Nuance liste 2','Voix 2'
].join(';');
const row=(dept,code,nom,voix1,voix2)=>[
 dept,code,nom,100,80,20,78,1,1,'MARTIN','Ana','DVG',voix1,
 'DURAND','Paul','DVD',voix2
].join(';');
test('municipales 2026 : codes INSEE cohérents pour plusieurs départements',()=>{
 const csv=[header,row('44','109','Nantes',48,30),row('85','081','Dompierre-sur-Yon',42,36),
  row('33','109','Homonyme',50,28)].join('\n');
 const data=official.parseOfficial(csv,1);
 assert.equal(data.size,3);
 assert.equal(data.get('44109').commune,'Nantes');
 assert.equal(data.get('85081').commune,'Dompierre-sur-Yon');
 assert.equal(data.has('33109'),true);
 assert.equal(data.get('85081').candidats.length,2);
 assert.equal(data.get('85081').candidats[0].nom,'Ana MARTIN');
 assert.equal(data.get('85081').candidats[0].nuance,'DVG');
 assert.equal(data.get('85081').inscrits,100);
 assert.equal(data.get('85081').abstentions,20);
});
test('municipales 2026 : ne pas accepter des voix incohérentes',()=>{
 const csv=[header,row('44','109','Nantes',68,30)].join('\n');
 assert.equal(official.parseOfficial(csv,2).size,0);
});
test('municipales 2026 : le scrutin ne déduit aucun bureau de vote',()=>{
 const values=official.parseRound({
  'Code département':'85','Code commune':'081','Inscrits':'200',
  'Votants':'150','Abstentions':'50','Exprimés':'146','Blancs':'2','Nuls':'2',
  'Nom candidat 1':'DUPONT','Prénom candidat 1':'Louise',
  'Nuance liste 1':'DIV','Voix 1':'146'
 },1);
 assert.equal(values.code,'85081');
 assert.deepEqual(values.bureaux,[]);
 assert.equal(values.candidats[0].voix,146);
});
test('les anciennes élections restent disponibles depuis la base locale',()=>{
 assert.equal(typeof local.get,'function');
 assert.equal(typeof official.get,'function');
});

test('municipales 2026 : communes de plusieurs régions, Corse et outre-mer',()=>{
 const csv=[header,
  row('44','109','Nantes',48,30),
  row('85','081','Dompierre-sur-Yon',42,36),
  row('35','238','Rennes',45,33),
  row('29','232','Quimper',40,38),
  row('75','056','Paris',60,18),
  row('2A','004','Ajaccio',43,35),
  row('971','01','Les Abymes',44,34)
 ].join('\n');
 const items=official.parseOfficial(csv,1);
 assert.equal(items.size,7);
 for(const code of ['44109','85081','35238','29232','75056','2A004','97101']){
  assert.ok(items.has(code),'Code INSEE manquant : '+code);
  assert.equal(items.get(code).candidats.length,2);
 }
});
test('municipales 2026 : accents, code complet et colonnes typées',()=>{
 assert.equal(official.codeOf({'Code département':'85','Code commune':'081'}),'85081');
 assert.equal(official.codeOf({'Code département':'2A','Code commune':'004'}),'2A004');
 assert.equal(official.codeOf({'Code département':'971','Code commune':'01'}),'97101');
 assert.equal(official.codeOf({'Code INSEE':'44109'}),'44109');
 assert.equal(official.codeOf({'Code département':'85','Code commune':'00001'}),null);
});
