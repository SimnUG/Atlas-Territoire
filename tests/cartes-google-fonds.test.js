'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function provider(config={googleMapsEnabled:false,googleMapsKey:null}){
 const source=fs.readFileSync('public/atlas-map-provider.js','utf8');
 const created=[],js=[];
 class FakeLayer{
  constructor(url,options){this.url=url;this.options=options;this.events=new Map();}
  on(name,callback){this.events.set(name,callback);return this}
  addTo(map){map.layers.add(this);map.events.push('add:'+this.url);return this}
  bringToBack(){return this}
  fire(name){this.events.get(name)?.()}
 }
 const L={tileLayer:(url,opts)=>{
  const l=new FakeLayer(url,opts);created.push(l);return l;
 }};
 const map={_container:{},layers:new Set(),events:[],
  hasLayer(l){return this.layers.has(l)},
  removeLayer(l){this.layers.delete(l);this.events.push('remove:'+l.url)}
 };
 const context={window:{L},document:{head:{append(v){js.push(v.src);if(v.onload)v.onload()}},
  createElement:()=>({})},fetch:async()=>({ok:true,json:async()=>config}),
  AbortSignal:{timeout:()=>({})},
  console:{warn(){}},URL};
 vm.runInNewContext(source,context);
 return {create:context.window.AtlasMaps.create,google:context.window.AtlasMaps.google,map,created,js};
}
test('Cartes : fond principal IGN WMTS documenté sans clé Google',async()=>{
 const x=provider();
 const c=x.create(x.map,{mode:'plan'});
 assert.equal(x.created.length,1);
 assert.match(x.created[0].url,/^https:\/\/data\.geopf\.fr\/wmts\?/);
 assert.match(x.created[0].url,/LAYER=GEOGRAPHICALGRIDSYSTEMS\.PLANIGNV2/);
 assert.equal(await c.ready,false);
 assert.equal(x.js.length,0,'Sans configuration Google aucune ressource Google n’est chargée');
 assert.equal(c.provider,'ign');
});
test('Cartes : le plan se replie sur un secours si les tuiles IGN ne chargent pas',async()=>{
 const x=provider();
 const notices=[];
 const c=x.create(x.map,{onNotice:s=>notices.push(s)});
 const ign=x.created[0];
 for(let i=0;i<3;i++)ign.fire('tileerror');
 assert.equal(c.provider,'secours');
 assert.match(x.created[1].url,/server\.arcgisonline\.com/);
 assert.equal(x.map.layers.size,1);
 assert.equal(notices.length,1);
 await c.ready;
});
test('Cartes : mode satellite et maintien des surcouches utilisateur',async()=>{
 const x=provider(),c=x.create(x.map,{mode:'plan'});
 const parcelLayer={name:'cadastre'};
 x.map.layers.add(parcelLayer);
 c.setMode('satellite');
 assert.match(x.created[1].url,/LAYER=ORTHOIMAGERY\.ORTHOPHOTOS/);
 assert.equal(x.map.layers.has(parcelLayer),true);
 await c.ready;
 c.remove();
 assert.equal(x.map.layers.has(parcelLayer),true);
});
test('Pages cartographiques : tous les fonds adoptent le fournisseur commun',()=>{
 const source=file=>fs.readFileSync(file,'utf8');
 const providerJS=source('public/atlas-map-provider.js');
 assert.match(providerJS,/leaflet\.gridlayer\.googlemutant@0\.16\.0/);
 assert.match(providerJS,/googleMapsEnabled/);
 for(const path of ['public/etude-graphique.html','public/dashboard.html','public/parcelle-radar.html'])
  assert.match(source(path),/\/atlas-map-provider\.js/,'Script fournisseur absent : '+path);
 for(const path of ['public/etude-graphique.html','public/equipements-reference.js',
  'public/permis-reference.js','public/parcelle-radar.js'])
  assert.match(source(path),/AtlasMaps\.create/,'Fond non mutualisé : '+path);
 assert.match(source('server.js'),/\/api\/map-config/);
 assert.match(source('server.js'),/GOOGLE_MAPS_ENABLED==='true'/);
});
