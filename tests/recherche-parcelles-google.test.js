'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {center,urls}=require('../public/recherche-parcelles-google.js');
const {streetLinks}=require('../public/recherche-parcelles-google');
const facade=require('../public/foncier-facade');
const road=require('../foncier-vue-rue');
const fakeKey='AIza'+'X'.repeat(35);
test('La rue de l’adresse et le bâti déterminent une vue identique pour la photo et Maps',()=>{
 const building={type:'Polygon',coordinates:[[[-1.001,47],[-.999,47],[-.999,47.001],[-1.001,47.001],[-1.001,47]]]};
 const t=facade.target({batiment:building,composants:[]});
 assert.equal(t.kind,'bâtiment');assert.ok(Math.abs(t.point.lng+1)<.00001);
 const nearest=road.closestOnLine({lat:t.point.lat,lon:t.point.lng},[[-1.01,47],[-.99,47]]);
 assert.ok(nearest.distance>50&&nearest.distance<60);
 const view=facade.viewpoint(t,[{...nearest,names:['Rue du Dr Charcot']},{lat:47.0008,lng:-1,distance:32,names:['Allée du Bois']}],'181 Rue du Docteur Charcot');
 assert.equal(view.heading,0);assert.equal(view.point.lat,47);
 const {embed,external}=streetLinks(view.point,view.heading);
 assert.equal(new URL(embed).searchParams.get('cbp'),'12,0,0,0,0');
 assert.equal(new URL(external).searchParams.get('heading'),'0');
 assert.equal(new URL(embed).searchParams.get('cbll'),new URL(external).searchParams.get('viewpoint'));
});
test('Assemblage sans bâti et absence de voie : cible du composant lié et orientation libre',()=>{
 const geom=x=>({type:'Polygon',coordinates:[[[x,47],[x+.0001,47],[x+.0001,47.001],[x,47]]]});
 const t=facade.target({parcelle_liee:'B',composants:[{id:'A',geometry:geom(-1.3)},{id:'B',geometry:geom(-1.8)}]});
 assert.equal(t.kind,'parcelle');assert.ok(t.point.lng< -1.79);
 assert.deepEqual(facade.viewpoint(t,[],null),{point:t.point,heading:null});
 assert.equal(facade.target({}),null);
 assert.equal(new URL(streetLinks(t.point).external).searchParams.has('heading'),false);
});
test('La dépendance ne masque pas la maison et les adresses voisines sont exclues',()=>{
 const geom=x=>({type:'Polygon',coordinates:[[[x,47],[x+.0001,47],[x+.0001,47.001],[x,47]]]});
 const outlines=[{id:'P',geometry:geom(-1.5)}];
 const main=facade.mainBuilding([{batiment:geom(-1.51),emprise_m2:8},{batiment:geom(-1.5),emprise_m2:100,logements:1}]);
 assert.ok(main.point.lng> -1.51);
 const candidate={composants:outlines};
 const near={position:[-1.49992,47.0001],label:'181 rue de la Maison',street:'rue de la Maison'};
 const other={position:[-1.51,47.0001],label:'8 rue Voisine',street:'rue Voisine'};
 assert.equal(facade.parcelAddress(candidate,[other,near]),near.label);
 assert.equal(facade.parcelAddress(candidate,[other]),null);
});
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
