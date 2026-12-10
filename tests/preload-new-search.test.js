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
test('100 % seulement quand les 30 rubriques sont récupérées et prêtes en cache',async()=>{
 const f=fixture({historyError:true});
 await settle(f);
 assert.ok(f.requests.length>=26,'Toutes les rubriques doivent être interrogées');
 for(const endpoint of ['/api/indicateurs?','/api/migrations-detail-insee?',
  '/api/prix-dvf?','/api/equipements-bpe?','/api/logements-insee-complet?'])
  assert.ok(f.requests.some(url=>url.includes(endpoint)),endpoint+' absent');
 assert.equal(f.destinations.length,1);
 assert.match(f.destinations[0],/^\/choix-etude\.html\?/);
 assert.equal(f.node('progressPercent').textContent,'100 %');
 assert.equal(f.node('retryButton').hidden,true);
 const manifest=JSON.parse(f.session.get('atlas-preload-manifest')||'null');
 assert.equal(manifest.code,'44109');
 assert.ok(manifest.urls.length>=25,'Les réponses réelles doivent être conservées');
 assert.ok(f.stored.size>=25,'Toutes les réponses téléchargées doivent être persistées');
});

test('Une source indisponible ne peut pas produire un faux 100 %',async()=>{
 const f=fixture({unavailable:true});
 await settle(f);
 assert.equal(f.destinations.length,0,'Ne pas ouvrir le site automatiquement si une source manque');
 assert.notEqual(f.node('progressPercent').textContent,'100 %');
 assert.equal(f.node('retryButton').hidden,false);
 assert.equal(f.node('fallbackButton').hidden,false);
 assert.match(f.node('progressMessage').textContent,/réessayer/i);
 assert.ok(typeof f.node('fallbackButton').onclick==='function');
 f.node('fallbackButton').onclick();
 assert.equal(f.destinations.length,1,'L’utilisateur peut ouvrir les seules données disponibles');
});
