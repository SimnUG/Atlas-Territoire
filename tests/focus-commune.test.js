'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const focus=require('../focus-commune');
const pdf=require('../focus-commune-pdf');
const clean=value=>value.replace(/\s/g,' ');
test('Nesmy : cinq rubriques communales, ménages et logements conservent leurs champs respectifs',()=>{
  const data=focus.get('85160');
  assert.equal(data.name,'Nesmy');
  assert.ok(data.epci);
  assert.deepEqual(data.sections.map(s=>s.title),['Vue d’ensemble','Attractivité','Habitants et ménages','Habitat','Économie et emploi']);
  assert.deepEqual(data.sections[0].cards.slice(0,3).map(c=>clean(c.value)),['3 100','1 306','1 394']);
  const rows=data.sections[1].tables[1].rows;
  assert.equal(Number(rows[0][2]),217);
  assert.equal(Number(rows[1][2])+Number(rows[2][2]),217);
  const cityLine=data.sections[1].chart.series.find(s=>s.name==='Commune');
  assert.equal(cityLine.values[0],100);
});
test('Une commune sans EPCI conserve ses valeurs et les cellules de comparaison restent absentes',()=>{
  const study=focus.get('85113');
  assert.equal(study.epci,null);
  assert.ok(study.sections[0].cards[0].value!=='—');
  assert.ok(study.sections.every(s=>s.tables.every(t=>t.rows.every(r=>r.at(-1)==='—'))));
  assert.equal(focus.get('85999'),null);
});
test('Le Focus s’exporte en cinq pages A4 même avec une adresse longue',async()=>{
  for(const code of ['85160','44109','85113']){
    const buffer=await pdf.generate(focus.get(code),'13 rue du Stade, lieu-dit du centre-bourg, résidence du quartier, '.repeat(3));
    assert.equal(buffer.subarray(0,4).toString(),'%PDF');
    assert.equal((buffer.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,5);
  }
});
