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
test('Page initiale : recherche du marché, historique et chargement avant choix',()=>{
 const home=read('index.html');
 const market=read('etude-marche.html');
 assert.match(home,/id="form" class="search"/);
 assert.match(home,/id="address"/);
 assert.match(home,/id="historyGrid"/);
 assert.match(home,/\/chargement\.html\?/);
 assert.match(home,/return '\/choix-etude\.html\?'\+params/);
 assert.match(market,/id="form" class="search"/);
 assert.ok(home.includes('href="/contacts.html"'));
 for(const script of scripts(home))assert.doesNotThrow(()=>new Function(script));
});
test('Après chargement : page dédiée de choix pour la même adresse',()=>{
 const chooser=read('choix-etude.html');
 const preload=read('atlas-preload.js');
 assert.match(preload,/location\.replace\('\/choix-etude\.html\?'\+next\)/);
 assert.match(chooser,/id="chosenAddress"/);
 assert.match(chooser,/id="marketChoice"/);
 assert.match(chooser,/id="graphicChoice"/);
 assert.match(chooser,/\/dashboard\.html\?/);
 assert.match(chooser,/\/etude-graphique\.html\?/);
 assert.match(chooser,/params\.get\('adresse'\)/);
 assert.match(chooser,/params\.get\('code_insee'\)/);
 for(const script of scripts(chooser))assert.doesNotThrow(()=>new Function(script));
});
test('Graphique : utilise l’adresse partagée, sans nouvelle recherche',()=>{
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
 for(const script of scripts(html))assert.doesNotThrow(()=>new Function(script));
});
test('Nouvelle recherche depuis marché ou graphique retourne à la page d’accueil commune',()=>{
 const js=read('mockup-live.js'),graphic=read('etude-graphique.html');
 assert.match(js,/homeSearch'\)\.onclick=\(\)=>location\.assign\('\/'\)/);
 assert.match(graphic,/Nouvelle recherche commune aux deux études/);
 assert.match(graphic,/href="\/"/);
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
 assert.match(html,/href="\/"/);
 assert.match(layer,/CADASTRALPARCELS\.PARCELLAIRE_EXPRESS/);
 assert.match(layer,/transparent:true/);
 assert.match(layer,/tileIncluded\(polygons,coords\)/);
 assert.match(layer,/ctx\.clip\('evenodd'\)/);
 assert.match(layer,/pane:'atlasCadastre'/);
});

test('Navigation directe entre marché et graphique conserve l’identité de l’étude',()=>{
 const dashboard=read('dashboard.html'),dashboardJs=read('mockup-live.js');
 const graphic=read('etude-graphique.html');
 assert.match(dashboard,/id="openGraphic"/);
 assert.match(dashboardJs,/\$\('openGraphic'\)\.onclick=/);
 assert.match(dashboardJs,/params\.set\('historique',savedHistoryId\)/);
 assert.match(graphic,/const requested=\(params\.get\('adresse'\)/);
 assert.match(graphic,/\$\('marketDirect'\)\.href='\/dashboard\.html\?'/);
 assert.doesNotMatch(graphic,/id="communeForm"/);
});
