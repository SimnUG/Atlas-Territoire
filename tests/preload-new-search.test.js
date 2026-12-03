'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const script=fs.readFileSync(path.join(__dirname,'../public/atlas-preload.js'),'utf8');

test('Une source EPCI incomplète et un stockage saturé ne bloquent pas une nouvelle adresse',async()=>{
 const nodes=new Map(),destinations=[],requests=[];
 function node(id){
  if(!nodes.has(id))nodes.set(id,{
   textContent:'',hidden:true,style:{},setAttribute(){},prepend(){}
  });
  return nodes.get(id);
 }
 const loc={adresse:'1 rue Test 44000 Nantes',code_insee:'44109',commune:'Nantes',
  code_postal:'44000',ban_id:'44109_test',longitude:-1.55,latitude:47.21};
 const context={
  document:{getElementById:node,createElement:()=>({textContent:'',className:''})},
  window:{AtlasHistorique:{remember:async()=>{throw Error('QuotaExceededError')},
   requestPersistence:async()=>false}},
  location:{search:'?adresse=1%20rue%20Test%2044000%20Nantes',
   replace:target=>destinations.push(target)},
  fetch:async url=>{
   requests.push(String(url));
   if(String(url).includes('/api/analyse?'))
    return {ok:true,json:async()=>({localisation:loc})};
   if(String(url).includes('/api/profil-administratif?'))
    return {ok:true,json:async()=>({commune:{code:'44109'},epci:null})};
   return {ok:true,json:async()=>({statut:'disponible',valeurs:[]})};
  },
  URLSearchParams,AbortController,
  performance:{now:()=>1},setTimeout:()=>1,clearTimeout:()=>{},
  console:{warn(){},info(){}},encodeURIComponent
 };
 vm.runInNewContext(script,context);
 for(let i=0;i<200&&!destinations.length;i++)await Promise.resolve();
 assert.equal(destinations.length,1);
 assert.match(destinations[0],/^\/choix-etude\.html\?/);
 assert.match(destinations[0],/code_insee=44109/);
 assert.equal(node('progressPercent').textContent,'100 %');
 assert.equal(node('retryButton').hidden,true);
 assert.ok(requests.length>15);
});
