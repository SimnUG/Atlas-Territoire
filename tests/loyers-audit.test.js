'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const group={code:'200000001',nom:'EPCI témoin'};
const members=['44001','85001','35001'].map((code,index)=>({code,nom:'Test '+index,population:1000+index}));
const files=['pred-app','pred-app12','pred-app3','pred-mai'];
const header='INSEE_C;loypredm2;nbobs_com;r2_adj;typ_pred;lwr_IPm2;upr_IPm2';
const csv=[header,'44001;10,5;12;0,7;commune;9;15','85001;9;65;0,8;commune;6;14','35001;11;53;0,9;maille;8;15'].join('\n');
function transport(t,{fail=false}={}){
 const calls={csv:0,profiles:0,epci:0};
 t.mock.method(global,'fetch',async input=>{
  const url=String(input),u=new URL(url);
  const json=async data=>({ok:true,json:async()=>data});
  const plain=body=>({ok:true,url,headers:new Headers(),text:async()=>body});
  if(fail)return {ok:false,status:503};
  if(u.pathname.startsWith('/departements/')){
   const dep=u.pathname.split('/')[2];
   return json(members.filter(m=>m.code.startsWith(dep)).map(m=>({...m,epci:group,codeEpci:group.code})));
  }
  if(u.pathname.includes('/epcis/')){calls.epci++;return json(members)}
  if(u.pathname.includes('/api/1/datasets/')){
   const year=u.pathname.match(/(20\d\d)\//)[1];
   return plain(JSON.stringify({organization:{name:'Ministère de la Transition écologique'},
    resources:files.map(name=>({format:'csv',url:'https://static.data.gouv.fr/'+year+'/'+name+'.csv'}))}));
  }
  if(u.pathname.endsWith('.csv')){calls.csv++;return plain(csv)}
  calls.profiles++;
  throw Error('Appel non attendu '+url);
 });
 return calls;
}
function fresh(t,prepared=null){
 for(const f of ['../rental-data','../loyers-epci','../loyers-rendement','../scripts/prepare-loyers'])
  delete require.cache[require.resolve(f)];
 const rental=require('../rental-data'),epci=require('../loyers-epci');
 const read=fs.readFileSync;
 t.mock.method(fs,'readFileSync',(p,...args)=>{
  if(p!==rental.indexPath)return read(p,...args);
  if(!prepared)throw Object.assign(Error('Index absent'),{code:'ENOENT'});
  return prepared;
 });
 return {rental,epci};
}

test('ANIL, deux communes et leurs dossiers partagent les mêmes 16 ressources et gardent leurs codes',async t=>{
 const {rental,epci}=fresh(t);
 const calls=transport(t);
 t.mock.method(require('../administrative-profile'),'profile',async()=>({epci:group}));
 const [one,two,three,merged,latest]=await Promise.all([
  epci.compare('44001',true),epci.compare('85001',true),
  rental.rent({code:'44001',historique:true}),rental.rent({code:'44001',historique:true}),
  epci.compare('44001',false)
 ]);
 assert.deepEqual(calls,{csv:16,epci:1,profiles:0});
 assert.equal(one.code_insee,'44001');assert.equal(two.code_insee,'85001');
 assert.equal(one.communes_total,3);
 assert.deepEqual(one.references,two.references);
 assert.deepEqual(latest.annees,[2025]);
 assert.deepEqual(latest.references[2025],one.references[2025]);
 assert.equal(latest.references[2025].maisons.mediane,10.5);
 assert.equal(three.types[0].dernier,10.5);
 assert.deepEqual(three.types,merged.types);
 assert.equal(three.partiel,false);
});

test('Préparation ANIL, même restitution locale et réseau, y compris membres hors département et calcul du rendement',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-loyers-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'snapshot.json');
 const {rental:live}=fresh(t);
 const calls=transport(t);
 assert.deepEqual(await require('../scripts/prepare-loyers').prepare(file),{epci:1,communes:3,series:16});
 const raw=fs.readFileSync(file,'utf8');
 const expected=await live.rent({code:'44001',historique:true});
 assert.equal(calls.csv,16);
 t.mock.restoreAll();
 const {rental,epci}=fresh(t,raw);
 const network=transport(t,{fail:true});
 const request=t.mock.method(require('../prix-dvf'),'getMutations',async()=>({data:{
  2025:{maisons:{prix_m2:2100,nombre_ventes:6}}
 }}));
 const report=await epci.compare('44001',true);
 assert.equal(report.communes_total,3);
 assert.equal(report.references[2023].maisons.mediane,10.5);
 const actual=await rental.rent({code:'44001',historique:true});
 assert.deepEqual(actual.types,expected.types);
 assert.equal((await rental.rent({code:'44001'})).types[0].serie.length,1);
 const result=await require('../loyers-rendement').rendement('44001');
 assert.equal(result.annees[2025].maisons.rendement,6);
 assert.equal(request.mock.callCount(),1);
 assert.equal(global.fetch.mock.callCount(),0);
 assert.deepEqual(network,{csv:0,profiles:0,epci:0});
 assert.equal(epci.membresPour('35001').epci.code,group.code);
 assert.equal(epci.membresPour('85002'),null);
 const invalid=JSON.parse(raw);
 delete invalid.series['2023:maisons'];
 assert.throws(()=>rental.readIndex(invalid),/absente/);
 await assert.rejects(require('../scripts/prepare-loyers').prepare(file),/503/);
 assert.equal(fs.readFileSync(file,'utf8'),raw);
});

test('Après une panne ANIL, une nouvelle recherche peut réussir sans vider le cache',async t=>{
 const {rental}=fresh(t);
 transport(t,{fail:true});
 const failure=await rental.rent({code:'44001',historique:true});
 assert.equal(failure.statut,'indisponible');
 t.mock.restoreAll();transport(t);
 const result=await rental.rent({code:'44001',historique:true});
 assert.equal(result.statut,'disponible');
 assert.equal(result.types[0].dernier,10.5);
});
