'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const radar=require('../parcelle-radar-search');
function parcel({lon=-1.55,lat=47.22,step=0.00015,id='44109000AC0042',code='44109'}={}){
 const ring=[[lon,lat],[lon+step,lat],[lon+step,lat+step],[lon,lat+step],[lon,lat]];
 return {type:'Feature',geometry:{type:'Polygon',coordinates:[ring]},
  properties:{idu:id,code_insee:code,section:'AC',numero:'0042'}};
}
test('Parcelle Radar : périmètre légal borné au 44 et au 85',()=>{
 const input={code_insee:'44109',lon:-1.55,lat:47.22,surface_m2:180,rayon:250};
 const p=radar.parameters(input);
 assert.equal(p.code,'44109');
 assert.equal(p.radius,250);
 assert.equal(radar.bbox(p).type,'Polygon');
 assert.throws(()=>radar.parameters({...input,code_insee:'75056'}),/hors 44\/85/);
 assert.throws(()=>radar.parameters({...input,rayon:1500}),/Rayon/);
 assert.throws(()=>radar.parameters({...input,surface_m2:0}),/Surface/);
});
test('Parcelle Radar : surfaces réelles et pas de résultat inventé',()=>{
 const p=radar.parameters({code_insee:'44109',lon:-1.55,lat:47.22,surface_m2:180,rayon:250});
 const a=radar.candidateFromFeature(parcel(),p);
 assert.ok(a);
 assert.equal(a.id,'44109000AC0042');
 assert.equal(a.surface_comparee_m2,a.surface_graphique_m2);
 assert.ok(a.ecart_surface_pourcent>=0);
 assert.equal(radar.candidateFromFeature(parcel({code:'85081'}),p),null);
 assert.equal(radar.rank({type:'FeatureCollection',features:[]},p).candidats.length,0);
});
test('Parcelle Radar : classement par écart de surface et dédoublonnage des références cadastrales',()=>{
 const p=radar.parameters({code_insee:'44109',lon:-1.55,lat:47.22,surface_m2:180,rayon:350});
 const first=parcel({step:0.00015,id:'44109000AC0042'});
 const second=parcel({lon:-1.5498,step:0.00012,id:'44109000AC0043'});
 const result=radar.rank({type:'FeatureCollection',features:[first,second,first]},p);
 assert.equal(result.statut,'disponible');
 assert.equal(result.nombre_parcelles_analysees,2);
 assert.ok(result.candidats.length>=1);
 assert.ok(result.candidats.every(x=>Number.isFinite(x.ecart_surface_pourcent)));
 assert.equal(result.methode.includes('surface cadastrale'),true);
});
test('Parcelle Radar : signaler explicitement un secteur trop dense',()=>{
 const p=radar.parameters({code_insee:'44109',lon:-1.55,lat:47.22,surface_m2:180,rayon:350});
 assert.throws(()=>radar.rank({type:'FeatureCollection',features:Array.from({length:1201},()=>parcel())},p),/Secteur trop dense/);
});
test('Accueil Atlas : Radar retiré du site, son code est conservé',()=>{
 const home=fs.readFileSync('public/index.html','utf8');
 const old=fs.readFileSync('public/recherche-adresse.html','utf8');
 const page=fs.readFileSync('public/parcelle-radar.html','utf8');
 const client=fs.readFileSync('public/parcelle-radar.js','utf8');
 const server=fs.readFileSync('server.js','utf8');
 for(const route of ['/recherche-adresse.html','/contacts.html','/maquette-3d/terrain.html'])
  assert.ok(home.includes('href="'+route+'"'),'Accès absent : '+route);
 for(const route of ['/parcelle-radar.html','/recherche-parcelles.html'])
  assert.ok(!home.includes('href="'+route+'"'),'Radar ne doit plus être sur l’accueil');
 assert.match(old,/id="historyGrid"/);
 assert.match(old,/\/chargement\.html\?/);
 assert.match(page,/id="radarForm"/);
 assert.match(page,/id="communeInput"/);
 assert.match(page,/id="terrainInput"/);
 assert.match(page,/id="map"/);
 assert.match(page,/id="exportCandidates"/);
 assert.match(client,/\/api\/communes-recherche/);
 assert.match(client,/\/api\/radar-parcelles/);
 assert.match(server,/\/api\/radar-parcelles/);
 assert.match(page,/Si Leboncoin bloque l’accès, collez son texte/);
 assert.match(page,/id="analyzeListingUrl"/);
 assert.match(page,/id="analyzeListingText"/);
});
