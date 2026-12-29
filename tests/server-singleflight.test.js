'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

test('Deux requêtes publiques identiques partagent un calcul et restent intactes',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../server.js'),'utf8');
 const cache=require('../api-response-cache');
 let handler=null,queries=0,release;
 const gate=new Promise(resolve=>{release=resolve});
 const http={createServer:fn=>{handler=fn;return {listen:()=>{}}}};
 const load=id=>{
  if(id==='node:http')return http;
  if(id==='./site-auth')return {allow:()=>true};
  if(id==='./api-response-cache')return cache;
  if(id==='./etudes-preparees')return {lire:()=>null};
  if(id==='./pages-retirees')return require('../pages-retirees');
  if(id==='./administrative-profile')return {profile:async code=>{
   queries++;await gate;
   return {commune:{code},epci:{code:'244400404',nom:'Nantes Métropole'},comparaisons:[]};
  }};
  if(id==='node:fs'||id==='node:path')return require(id);
  return {};
 };
 vm.runInNewContext(source,{require:load,process:{env:{}},__dirname:path.join(__dirname,'..'),
  Buffer,URL,setTimeout,clearTimeout,console:{info(){},warn(){},log(){}},Date,Map,Set});
 assert.equal(typeof handler,'function');
 const result=()=>new Promise(resolve=>{
  const req={method:'GET',url:'/api/profil-administratif?code_insee=44109',headers:{}};
  const res={writableEnded:false,destroyed:false,
   once(){},writeHead(status,headers){this.status=status;this.headers=headers},
   end(raw){this.writableEnded=true;resolve({status:this.status,headers:this.headers,body:raw})}};
  handler(req,res);
 });
 const first=result(),second=result();
 await Promise.resolve();
 assert.equal(queries,1,'une seule consultation du référentiel externe');
 release();
 const [a,b]=await Promise.all([first,second]);
 assert.equal(a.status,200);assert.equal(b.status,200);
 assert.equal(a.body,b.body,'résultat exactement identique pour les deux visiteurs');
 assert.equal(a.headers['X-Atlas-Cache'],'MISS');
 assert.equal(b.headers['X-Atlas-Cache'],'SHARED');
 const third=await result();
 assert.equal(third.headers['X-Atlas-Cache'],'HIT');
 assert.equal(third.body,a.body);
 assert.equal(queries,1);
});
