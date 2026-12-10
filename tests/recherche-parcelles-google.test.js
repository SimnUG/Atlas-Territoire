'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {center,urls}=require('../public/recherche-parcelles-google.js');
const fakeKey='AIza'+'X'.repeat(35);
const candidate={composants:[{geometry:{type:'Polygon',coordinates:[[[1,45],[1,46],[2,46],[2,45],[1,45]]]}},{geometry:{type:'MultiPolygon',coordinates:[[[[2,45],[3,45],[3,46],[2,45]]]]}}]};
test('Google : sélection des coordonnées depuis les géométries, y compris assemblages',()=>{
 assert.deepEqual(center(candidate),{lat:45.5,lng:2});
 assert.equal(center({composants:[]}),null);
 assert.equal(urls({lat:100,lng:2},'plan',fakeKey),null);
});
test('Google : URLs officielles gratuites et fallback sans clé',()=>{
 for(const mode of ['plan','satellite','streetview']){
  const result=urls(center(candidate),mode,null);
  assert.equal(result.embed,null);
  const external=new URL(result.external);
  assert.equal(external.hostname,'www.google.com');
  assert.equal(external.searchParams.get('api'),'1');
  assert.equal(external.searchParams.get('map_action'),mode==='streetview'?'pano':'map');
  assert.equal(external.searchParams.get(mode==='streetview'?'viewpoint':'center'),'45.5000000,2.0000000');
  assert.equal(external.searchParams.has('key'),false);
 }
});
test('Google : Embed utilise uniquement les modes documentés',()=>{
 const map=new URL(urls(center(candidate),'satellite',fakeKey).embed);
 assert.equal(map.pathname,'/maps/embed/v1/view');
 assert.equal(map.searchParams.get('maptype'),'satellite');
 const street=new URL(urls(center(candidate),'streetview',fakeKey).embed);
 assert.equal(street.pathname,'/maps/embed/v1/streetview');
 assert.equal(street.searchParams.get('location'),'45.5000000,2.0000000');
 assert.equal(street.searchParams.get('source'),'outdoor');
 assert.equal(street.searchParams.get('radius'),'150');
 assert.equal(urls(center(candidate),'plan','bad').embed,null);
});
test('Google : panneau et carte cadastrale indépendants, synchronisés et réinitialisés',()=>{
 const html=fs.readFileSync('public/recherche-parcelles.html','utf8');
 const client=fs.readFileSync('public/recherche-parcelles-pilote.js','utf8');
 const google=fs.readFileSync('public/recherche-parcelles-google.js','utf8');
 assert.match(html,/id="map"/);
 assert.match(html,/id="googleFrame" hidden/);
 assert.match(html,/referrerpolicy="strict-origin-when-cross-origin"/);
 assert.ok(html.indexOf('/recherche-parcelles-google.js')<html.indexOf('/recherche-parcelles-pilote.js'));
 assert.ok(client.includes('googleViewer?.select(c)'));
 assert.ok(client.includes('googleViewer?.clear()'));
 assert.ok(google.includes('/api/google-embed-config'));
 assert.doesNotThrow(()=>new Function(client));
});
