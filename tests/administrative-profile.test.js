'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const profileModule=require('../administrative-profile');

test('L’EPCI est déterminé par le code INSEE, indépendamment du numéro de maison',async()=>{
 const original=global.fetch;
 const requests=[];
 global.fetch=async input=>{
  const u=new URL(String(input));requests.push(u);
  const p=u.pathname;
  const fields=(u.searchParams.get('fields')||'').split(',');
  const valid={
   communes:['nom','code','population','codeEpci','codeDepartement','codeRegion','epci','departement','region'],
   epcis:['nom','code','population'],
   departements:['nom','code','codeRegion'],
   regions:['nom','code']
  };
  const kind=p.split('/')[1];assert.ok(fields.every(f=>valid[kind]?.includes(f)),
   'Champ non autorisé par le référentiel '+kind);
  const rows={
   '/communes/44109':{nom:'Nantes',code:'44109',codeEpci:'244400404',codeDepartement:'44',codeRegion:'52',population:325070},
   '/epcis/244400404':{nom:'Nantes Métropole',code:'244400404',population:677879},
   '/departements/44':{nom:'Loire-Atlantique',code:'44'},
   '/regions/52':{nom:'Pays de la Loire',code:'52'}
  };
  return {ok:!!rows[p],json:async()=>rows[p]};
 };
 try{
  const result=await profileModule.profile('44109');
  assert.equal(result.commune.code,'44109');
  assert.equal(result.epci.code,'244400404');
  assert.equal(result.epci.nom,'Nantes Métropole');
  assert.equal(result.departement.code,'44');
  assert.equal(result.region.code,'52');
  assert.equal(requests.length,4);
 }finally{global.fetch=original}
});
