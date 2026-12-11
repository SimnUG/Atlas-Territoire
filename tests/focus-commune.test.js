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
test('Le Focus s’exporte en cinq planches A4 paysage suivies des sources, même avec une adresse longue',async()=>{
  for(const code of ['85160','44109','85113']){
    const buffer=await pdf.generate(focus.get(code),'13 rue du Stade, lieu-dit du centre-bourg, résidence du quartier, '.repeat(3));
    assert.equal(buffer.subarray(0,4).toString(),'%PDF');
    assert.equal((buffer.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,6);
  }
});

test('Dompierre : le détail des cinq planches utilise les séries de référence',()=>{
  const data=focus.get('85081');
  assert.deepEqual(data.boards.map(b=>b.title),['En un regard','Attractivité','Habitants & ménages','Habitat','Économie & emploi']);
  const blocks=i=>data.boards[i].rows.flat().flatMap(c=>c.panels);
  assert.deepEqual(blocks(0)[0].blocks[0].items.map(m=>clean(m.value)),['4 625','1 894','1 985','2 015']);
  const byTitle=(i,s)=>blocks(i).find(p=>p.title===s);
  const csp=byTitle(2,'Répartition des catégories socio-professionnelles (CSP)').blocks.find(b=>b.type==='bars').items;
  assert.equal(csp.length,8);assert.equal(csp[0].label,'Retraités');
  const rents=byTitle(3,'Loyers d’annonce du parc locatif privé').blocks.find(b=>b.type==='values').items;
  assert.deepEqual(rents.map(r=>r.value),['10,4 €/m²','12,1 €/m²','9,4 €/m²','9,7 €/m²']);
  const rooms=byTitle(3,'Typologies du parc').blocks.find(b=>b.type==='twobars').groups;
  assert.deepEqual(rooms[0].items.map(i=>i.value.toFixed(1)),['0.0','21.2','60.6','6.1','3.0','9.1']);
  const firms=byTitle(4,'Stock d’établissements');assert.equal(firms.blocks[0].items[0].value,'384');
  assert.deepEqual(byTitle(4,'Créations d’établissements').blocks[0].values,[60,74,71,76]);
  const sphere=byTitle(4,'Orientation présentielle / productive').blocks[0].items;
  assert.equal(sphere[0].count,'82');assert.equal(sphere[0].value.toFixed(1),'50.3');
});
