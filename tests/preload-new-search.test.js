'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('public/atlas-preload.js','utf8');

function fixture({unavailable=false,historyError=false}={}){
 const nodes=new Map(),destinations=[],requests=[],stored=new Map(),session=new Map();
 const node=id=>{
  if(!nodes.has(id))nodes.set(id,{
   textContent:'',hidden:true,style:{},setAttribute(){},prepend(){},onclick:null
  });
  return nodes.get(id);
 };
 const loc={adresse:'4 rue Exemple 44000 Nantes',code_insee:'44109',commune:'Nantes',
  code_postal:'44000',ban_id:'44109_test',longitude:-1.55,latitude:47.21};
 const cache={
  put:async(request,response)=>{stored.set(request.url,await response.text())},
  delete:async request=>stored.delete(request.url),
  match:async request=>stored.has(request.url)?new Response(stored.get(request.url)):undefined
 };
 const wrappedRequest=class extends Request{
  constructor(url,options){super(new URL(url,'https://atlas.test/'),options)}
 };
 const history={
  remember:async()=>{if(historyError)throw Error('QuotaExceededError');return {id:'test'}},
  requestPersistence:async()=>false,markComplete:async()=>{},flush:async()=>new Promise(()=>{})
 };
 const ctx={
  window:{AtlasHistorique:history},
  document:{getElementById:node,createElement:()=>({textContent:'',className:''})},
  location:{search:'?adresse=4%20rue%20Exemple&code_insee=44109',
   origin:'https://atlas.test',replace:target=>destinations.push(target)},
  fetch:async url=>{
   requests.push(String(url));
   if(String(url).includes('/api/analyse?'))
    return new Response(JSON.stringify({localisation:loc}),{status:200});
   if(String(url).includes('/api/profil-administratif?'))
    return new Response(JSON.stringify({
     commune:{code:'44109'},epci:{code:'244400404',nom:'Nantes Métropole'},departement:{code:'44'}
    }),{status:200});
   if(unavailable&&String(url).includes('/api/prix-dvf?'))
    return new Response(JSON.stringify({erreur:'DVF momentanément indisponible'}),{status:503});
   return new Response(JSON.stringify({statut:'disponible',valeurs:[]}),{status:200});
  },
  caches:{open:async()=>cache},sessionStorage:{
   getItem:key=>session.get(key)||null,setItem:(key,v)=>session.set(key,v),
   removeItem:key=>session.delete(key)
  },
  URL,URLSearchParams,Request:wrappedRequest,Response,TextDecoder,AbortController,
  performance:{now:()=>1},setTimeout:()=>1,clearTimeout:()=>{},
  console:{warn(){},info(){}},encodeURIComponent
 };
 vm.runInNewContext(source,ctx);
 return {nodes,destinations,requests,stored,session,node,ctx};
}
async function settle(f){
 for(let i=0;i<2500&&!f.destinations.length&&!f.node('fallbackButton').onclick;i++)
  await new Promise(resolve=>setImmediate(resolve));
}
test('Après géocodage, ouvrir le choix sans télécharger les statistiques',async()=>{
 const f=fixture({unavailable:true,historyError:true});await settle(f);
 assert.equal(f.requests.length,1);assert.match(f.requests[0],/api\/analyse/);
 assert.equal(f.destinations.length,1);assert.match(f.destinations[0],/code_insee=44109/);
 assert.equal(f.node('progressPercent').textContent,'100 %');
 assert.equal(JSON.parse(f.session.get('atlas-etude-localisee')).loc.ban_id,'44109_test');
});
test('Une adresse localisée est conservée dans son historique',async()=>{
 const f=fixture();await settle(f);assert.match(f.destinations[0],/historique=test/);
});
