'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const bdnb=require('../batiments-bdnb');
test('BDNB lit plusieurs pages en concurrence et s’arrête à la première page incomplète',async()=>{
 const original=global.fetch;
 const offsets=[];
 let active=0,peak=0;
 global.fetch=async input=>{
  const u=new URL(String(input));
  const offset=Number(u.searchParams.get('offset'));
  offsets.push(offset);
  active++;peak=Math.max(active,peak);
  await new Promise(resolve=>setTimeout(resolve,5));
  active--;
  const size=offset===0?10:offset===10?2:0;
  const rows=Array.from({length:size},(_,i)=>({
   batiment_groupe_id:'bdnb-bg-TEST-'+String(offset+i).padStart(4,'0'),
   code_commune_insee:'75056',latitude:48.86,longitude:2.35
  }));
  return {ok:true,json:async()=>rows};
 };
 try{
  const result=await bdnb.commune('75056');
  assert.equal(result.statut,'disponible');
  assert.equal(result.batiments.length,12);
  assert.equal(result.exhaustif,true);
  assert.ok(peak>=2,'Les appels ont lieu en parallèle');
  assert.ok(offsets.includes(0)&&offsets.includes(10));
  assert.ok(!offsets.includes(40),'La pagination doit s’arrêter après une page courte');
 }finally{global.fetch=original}
});
