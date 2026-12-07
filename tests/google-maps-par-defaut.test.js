'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=path=>fs.readFileSync(path,'utf8');

test('Étude graphique : Google Maps devient le premier fond, cadastre préservé à la demande',()=>{
 const html=read('public/etude-graphique.html');
 const toolbar=html.slice(html.indexOf('<div class="map-toolbar"'),html.indexOf('<div class="cadastre-panel"'));
 assert.ok(toolbar.indexOf('id="googleMapButton"')<toolbar.indexOf('id="planButton"'));
 assert.match(html,/void showGoogle\('place'\)/);
 assert.match(html,/function ensureTechnicalMap\(\)/);
 assert.match(html,/googlePanel.hidden&&!!activeCommune/);
 assert.match(html,/if\(!ok\)\{\s*setLayer\('plan'\)/);
 assert.match(html,/googlePanel\.hidden=true/);
 assert.match(html,/id="cadastreToggle"/);
});
test('Parcelle Radar : Google Maps par défaut, résultats contrôlables sur cadastre',()=>{
 const js=read('public/parcelle-radar.js');
 const html=read('public/parcelle-radar.html');
 const bar=html.slice(html.indexOf('<div class="map-tools"'),html.indexOf('</div>',html.indexOf('<div class="map-tools"')));
 assert.ok(bar.indexOf('id="radarGoogleMap"')<bar.indexOf('id="radarAtlasView"'));
 assert.match(js,/void googleEmbed\.show\('place'\)/);
 assert.match(js,/if\(listings\.length\)atlasView\(\)/);
 assert.match(js,/function ensureTechnicalMap\(\)/);
 assert.match(js,/googlePanel.hidden=false/);
 assert.match(html,/Plan cadastral/);
});
test('Équipements et permis : Google Maps initial, données géolocalisées toujours accessibles',()=>{
 const equip=read('public/equipements-reference.js'),permis=read('public/permis-reference.js');
 const dashboard=read('public/dashboard.html'),embed=read('public/atlas-google-embed.js');
 assert.match(dashboard,/\/atlas-google-embed\.js/);
 assert.match(equip,/AtlasGoogleEmbed\?\.mountOnMap/);
 assert.match(equip,/analysisLabel:'Isochrones \/ arrêts'/);
 assert.match(equip,/onAnalysis:\(\)=>\{showTechnicalBase\(\)/);
 assert.match(equip,/updateIsochrone\(state\)/);
 assert.match(permis,/AtlasGoogleEmbed\?\.mountOnMap/);
 assert.match(permis,/analysisLabel:'Opérations \/ contours'/);
 assert.match(permis,/onAnalysis:\(\)=>\{showTechnicalBase\(\)/);
 assert.match(permis,/markers=L\.featureGroup\(\)/);
 assert.match(embed,/void select\('place'\)/);
 assert.match(embed,/if\(!ok\)\{\s*select\('analysis'\)/);
});
test('Maps Embed : aucun fond technique IGN imposé avant de choisir le mode cadastral',()=>{
 const graphic=read('public/etude-graphique.html');
 const radar=read('public/parcelle-radar.js');
 const equip=read('public/equipements-reference.js');
 const permis=read('public/permis-reference.js');
 assert.match(graphic,/function ensureTechnicalMap\(\)/);
 assert.match(radar,/function ensureTechnicalMap\(\)/);
 assert.match(equip,/function showTechnicalBase\(\)/);
 assert.match(permis,/function showTechnicalBase\(\)/);
 for(const source of [graphic,radar,equip,permis])
  assert.match(source,/AtlasMaps\.create/);
 const server=read('server.js');
 assert.match(server,/\/api\/google-embed-config/);
 assert.match(server,/GOOGLE_MAPS_EMBED_KEY/);
});
