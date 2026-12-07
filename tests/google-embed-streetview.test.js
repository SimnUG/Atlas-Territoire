'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function embedModule(){
 const source=fs.readFileSync('public/atlas-google-embed.js','utf8');
 const context={window:{},URLSearchParams,console:{warn(){}}};
 vm.runInNewContext(source,context);
 return context.window.AtlasGoogleEmbed;
}
const fakeKey='AIza'+'X'.repeat(35);
test('Maps Embed : aucune clé réelle dans les fichiers du site',()=>{
 for(const path of ['server.js','public/atlas-google-embed.js',
  'public/etude-graphique.html','public/parcelle-radar.html','public/parcelle-radar.js']){
  const code=fs.readFileSync(path,'utf8');
  assert.doesNotMatch(code,/AIza[A-Za-z0-9_-]{35}/,
   'Une clé communiquée en conversation ne doit jamais être commise dans le dépôt');
 }
 assert.match(fs.readFileSync('server.js','utf8'),/GOOGLE_MAPS_EMBED_KEY/);
 assert.match(fs.readFileSync('server.js','utf8'),/\/api\/google-embed-config/);
});
test('Maps Embed : URLs officielles Google Maps et Street View construites avec coordonnées',()=>{
 const api=embedModule();
 const position={lat:47.2184,lon:-1.5536};
 const map=new URL(api.embedUrl({key:fakeKey,position,mode:'place'}));
 const street=new URL(api.embedUrl({key:fakeKey,position,mode:'streetview'}));
 assert.equal(map.hostname,'www.google.com');
 assert.equal(map.pathname,'/maps/embed/v1/place');
 assert.equal(map.searchParams.get('q'),'47.2184,-1.5536');
 assert.equal(map.searchParams.get('zoom'),'17');
 assert.equal(street.pathname,'/maps/embed/v1/streetview');
 assert.equal(street.searchParams.get('location'),'47.2184,-1.5536');
 assert.equal(street.searchParams.get('fov'),'90');
});
test('Maps Embed : adresses et coordonnées invalides rejetées',()=>{
 const api=embedModule();
 assert.equal(api.safePosition(98,0),null);
 assert.equal(api.safePosition(40,190),null);
 assert.throws(()=>api.embedUrl({key:'bad',position:{lat:47,lon:-1.5},mode:'place'}),/Clé/);
 assert.throws(()=>api.embedUrl({key:fakeKey,position:{lat:91,lon:-1.5},mode:'place'}),/Coordonnées/);
});
test('Google Maps et Street View : panneaux intégrés distincts du cadastre',()=>{
 const graphic=fs.readFileSync('public/etude-graphique.html','utf8');
 const radar=fs.readFileSync('public/parcelle-radar.html','utf8');
 const radarJs=fs.readFileSync('public/parcelle-radar.js','utf8');
 assert.match(graphic,/id="googleMapButton"/);
 assert.match(graphic,/id="streetViewButton"/);
 assert.match(graphic,/id="googleEmbedPanel"/);
 assert.match(graphic,/id="cadastreToggle"/);
 assert.match(graphic,/googleEmbed\?\.setPosition/);
 assert.match(radar,/id="radarGoogleMap"/);
 assert.match(radar,/id="radarStreetView"/);
 assert.match(radar,/id="radarGooglePanel"/);
 assert.match(radarJs,/googleEmbed\?\.setPosition/);
 assert.match(graphic,/src="\/atlas-google-embed\.js"/);
 assert.match(radar,/src="\/atlas-google-embed\.js"/);
 const embed=fs.readFileSync('public/atlas-google-embed.js','utf8');
 assert.match(embed,/strict-origin-when-cross-origin/);
 assert.match(embed,/loading='lazy'/);
 assert.match(embed,/\/api\/google-embed-config/);
});
