'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const store=require('../bdnb-store');
test('Aucune archive BDNB n’est considérée importée sans configuration PostgreSQL',async()=>{
 const old=process.env.BDNB_DATABASE_URL;
 delete process.env.BDNB_DATABASE_URL;
 try{
  assert.equal(store.configured(),false);
  assert.equal(await store.available('44109'),false);
  assert.equal(await store.commune('85081'),null);
  assert.equal(await store.fiche('85081','bdnb-bg-EPJS-1QZ2-LAN9'),null);
  const x=await store.status();
  assert.equal(x.configure,false);
 }finally{
  if(old===undefined)delete process.env.BDNB_DATABASE_URL;
  else process.env.BDNB_DATABASE_URL=old;
 }
});
test('Les archives départementales n’activent jamais les autres communes',async()=>{
 const old=process.env.BDNB_DATABASE_URL;
 delete process.env.BDNB_DATABASE_URL;
 try{
  assert.equal(await store.available('75056'),false);
  assert.equal(await store.available('2A004'),false);
 }finally{
  if(old===undefined)delete process.env.BDNB_DATABASE_URL;
  else process.env.BDNB_DATABASE_URL=old;
 }
});
