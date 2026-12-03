'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const publicFolder=path.join(__dirname,'..','public');
function read(name){return fs.readFileSync(path.join(publicFolder,name),'utf8')}
function scripts(source){
 return [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).filter(x=>x.trim());
}
test('Accueil : choix entre étude de marché et étude graphique',()=>{
 const html=read('index.html');
 assert.match(html,/href="\/etude-marche\.html"/);
 assert.match(html,/href="\/etude-marche\.html\?vue=graphique"/);
 assert.match(html,/Étude de marché/);
 assert.match(html,/Étude graphique/);
});
test('Ancienne étude de marché conservée avec recherche, historique et dashboard',()=>{
 const html=read('etude-marche.html');
 assert.match(html,/id="address"/);
 assert.match(html,/id="historyGrid"/);
 assert.match(html,/\/chargement\.html\?/);
 assert.match(html,/\/dashboard\.html\?/);
 for(const script of scripts(html))assert.doesNotThrow(()=>new Function(script));
});
test('Étude graphique : reprend l’adresse du marché, sans deuxième barre de recherche',()=>{
 const html=read('etude-graphique.html');
 assert.match(html,/id="map"/);
 assert.match(html,/\/api\/analyse\?/);
 assert.match(html,/function startStudy\(\)/);
 assert.match(html,/function displayStudy\(place\)/);
 assert.doesNotMatch(html,/id="communeInput"/);
 assert.doesNotMatch(html,/id="searchForm"/);
 assert.match(html,/id="marketDirect"/);
 assert.match(html,/Cadastre et parcelles/);
 assert.match(html,/Zonage PLU \/ PLUi/);
 assert.match(html,/Module à connecter/);
 assert.match(html,/Géoportail de l’urbanisme/);
 assert.match(html,/href="\/"/);
 for(const script of scripts(html))assert.doesNotThrow(()=>new Function(script));
});
test('Le dashboard ramène à la recherche de marché, sans détour obligatoire par le choix initial',()=>{
 const js=read('mockup-live.js');
 assert.match(js,/homeSearch'\)\.onclick=\(\)=>location\.assign\('\/etude-marche\.html'\)/);
});

test('Le fond graphique utilise l’IGN et se replie sans solliciter les serveurs OSM bloqués',()=>{
 const html=read('etude-graphique.html');
 assert.match(html,/https:\/\/data\.geopf\.fr\/wms-r/);
 assert.match(html,/GEOGRAPHICALGRIDSYSTEMS\.PLANIGNV2/);
 assert.match(html,/ORTHOIMAGERY\.ORTHOPHOTOS/);
 assert.match(html,/L\.tileLayer\.wms/);
 assert.match(html,/tileerror/);
 assert.match(html,/World_Topo_Map/);
 assert.doesNotMatch(html,/tile\.openstreetmap\.org/);
});

test('Le cadastre ne charge que le contour de la commune choisie',()=>{
 const html=read('etude-graphique.html');
 const layer=read('cadastre-zone.js');
 assert.doesNotMatch(html,/id="communeInput"/);
 assert.doesNotMatch(html,/id="communeForm"/);
 assert.match(html,/api\/commune-contour\?code_insee=/);
 assert.match(html,/AtlasCadastreZone\.makeLayer/);
 assert.match(html,/cadastre\?\.setCommune\(null\)/);
 assert.match(html,/cadastre\?\.setCommune\(feature\)/);
 assert.match(html,/loadCommune\(place\)/);
 assert.match(html,/getZoom\(\)>=15/);
 assert.match(html,/href="\/etude-marche\.html"/);
 assert.match(layer,/CADASTRALPARCELS\.PARCELLAIRE_EXPRESS/);
 assert.match(layer,/transparent:true/);
 assert.match(layer,/tileIncluded\(polygons,coords\)/);
 assert.match(layer,/ctx\.clip\('evenodd'\)/);
 assert.match(layer,/pane:'atlasCadastre'/);
});

test('Le parcours unique conserve la même recherche, le préchargement marché et l’ouverture graphique',()=>{
 const home=read('index.html');
 const market=read('etude-marche.html');
 const preload=read('atlas-preload.js');
 const dashboard=read('dashboard.html');
 const dashboardJs=read('mockup-live.js');
 const graphic=read('etude-graphique.html');
 assert.match(home,/href="\/etude-marche\.html\?vue=graphique"/);
 assert.match(market,/id="form" class="search"/);
 assert.match(market,/next\.set\('vue','graphique'\)/);
 assert.match(preload,/requestedView==='graphique'\?'\/etude-graphique\.html\?'/);
 assert.match(dashboard,/id="openGraphic"/);
 assert.match(dashboardJs,/\$\('openGraphic'\)\.onclick=/);
 assert.match(graphic,/const requested=\(params\.get\('adresse'\)/);
 assert.match(graphic,/\$\('marketDirect'\)\.href='\/dashboard\.html\?'/);
 assert.doesNotMatch(graphic,/id="searchForm"/);
 assert.doesNotMatch(graphic,/id="communeForm"/);
});
