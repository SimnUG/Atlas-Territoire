'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const zlib=require('node:zlib');
const mig=require('../migrations-detail-insee');
const bureaux=require('../elections-bureaux-2026');
const {prepare,targets}=require('../scripts/prepare-archives');

const header='COMMUNE;DCRAN;IPONDI;IRAN;GSM;TACTM;AGEMEN8;STOCD;NPERR';
const rows=[header,
 '35001;44001;1;3;2;11;20;22;2',
 '44001;44001;3,5;1;2;11;25;21;2',
 '44001;44001;1;2;6;11;40;10;3',
 '44001;85001;2;3;4;21;65;10;2',
 '44001;85001;0;3;4;21;65;10;2',
 '44001;85001;7;X;4;21;65;10;2',
 '85001;35001;3;3;2;11;15;23;1',
 '86001;44001;1;3;2;11;20;22;2'];
const csvHeader='Code département;Code commune;Code BV;Inscrits;Votants;Exprimés;Nom candidat 1;Voix 1';
const csv=[csvHeader,'44;001;10;20;18;16;Exemple;16','44;001;2;30;26;25;Exemple;25',
 '85;85001;01;10;9;8;Exemple;8','35;001;001;10;9;8;Exemple;8'].join('\n');
async function collect(iterable){
 const items=[];
 for await(const row of iterable)items.push(row);
 return items;
}
async function temporary(t){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'atlas-archives-test-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 return dir;
}
test('MIGCOM : même pondération pour la préparation en lot et la lecture individuelle',async()=>{
 const both=await collect(mig.aggregateRows(rows));
 assert.deepEqual(both.map(x=>x.code_insee),['44001','85001']);
 for(const city of both)assert.deepEqual(await collect(mig.aggregateRows(rows,city.code_insee)),[city]);
 const [first,second]=both;
 assert.equal(first.total,6.5);
 assert.equal(first.intra,1);
 assert.equal(first.memeLogement,3.5);
 assert.equal(first.mobiles.total,3);
 assert.equal(first.profilsParOrigine['85001'].parCsp['21'].total,2);
 assert.equal(second.profilsParOrigine['35001'].total,3);
 assert.equal(second.profilsParOrigine['85001'],undefined);
});
test('MIGCOM : un changement de format, un fichier tronqué ou non trié interrompt la préparation',async()=>{
 await assert.rejects(collect(mig.aggregateRows([header.replace('GSM','autre')])) ,/Variable/);
 await assert.rejects(collect(mig.aggregateRows(rows,null,10000)),/tronqué/);
 await assert.rejects(collect(mig.aggregateRows([...rows,rows[2]])),/non trié/);
});
test('Bureaux : index régional par commune, tri, codes longs et absence légitime de second tour',()=>{
 const first=bureaux.indexBureaux(csv,1);
 assert.deepEqual([...first.keys()],['44001','85001']);
 assert.deepEqual(first.get('44001').map(b=>b.code),['2','10']);
 assert.deepEqual(first.get('85001'),bureaux.parseBureaux(csv,1,'85001'));
 const outcomes=bureaux.FILES.map(source=>({status:'fulfilled',value:{source,
  bureaux:source.tour===1?first.get('85001'):[]}}));
 const report=bureaux.report('85001',outcomes);
 assert.equal(report.tours.length,1);
 assert.ok(!report.partiel);
 outcomes[1]={status:'rejected',reason:Error('test')};
 assert.equal(bureaux.report('85001',outcomes).partiel,true);
});
test('Bureaux : deux communes réutilisent les mêmes deux lectures nationales',async t=>{
 const mock=t.mock.method(global,'fetch',async()=>new Response(csv+'\n'.repeat(10000)));
 const [first,second]=await Promise.all(bureaux.FILES.map(source=>bureaux.localIndex(source)));
 assert.equal(first.get('44001').length,2);
 assert.equal(second.get('85001').length,1);
 for(const source of bureaux.FILES)assert.ok((await bureaux.localIndex(source)).has('85001'));
 assert.equal(mock.mock.callCount(),2);
});
test('Les index sont isolés par code, et un fichier absent ou endommagé laisse le repli disponible',async t=>{
 const root=await temporary(t);
 const [city]=await collect(mig.aggregateRows(rows));
 const offices=bureaux.report('44001',bureaux.FILES.map(source=>({status:'fulfilled',
  value:{source,bureaux:bureaux.parseBureaux(csv,source.tour,'44001')}})));
 for(const [mod,item] of [[mig,city],[bureaux,offices]]){
  const packed=zlib.gzipSync(JSON.stringify(item));
  await fs.writeFile(path.join(root,'44001.json.gz'),packed);
  await fs.writeFile(path.join(root,'85001.json.gz'),packed);
  assert.deepEqual(await mod.prepared('44001',root),item);
  assert.equal(await mod.prepared('85001',root),null);
  assert.equal(await mod.prepared('85002',root),null);
  await fs.writeFile(path.join(root,'44001.json.gz'),'invalide');
  assert.equal(await mod.prepared('44001',root),null);
 }
});
test('Une publication régionale incomplète préserve les anciens fichiers',async t=>{
 const root=await temporary(t);
 const existing=path.join(root,targets.migrations.name);
 await fs.mkdir(existing);
 await fs.writeFile(path.join(existing,'44001.json.gz'),'ancien');
 await assert.rejects(prepare({...targets.migrations,rows:()=>mig.aggregateRows(rows)},root),/couverture/);
 assert.equal(await fs.readFile(path.join(existing,'44001.json.gz'),'utf8'),'ancien');
 assert.deepEqual(await fs.readdir(root),[targets.migrations.name]);
});
