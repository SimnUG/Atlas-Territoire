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
test('Accueil : choisir entre les trois outils sans perdre la recherche d’adresse',()=>{
 const portal=read('index.html');
 const search=read('recherche-adresse.html');
 const market=read('etude-marche.html');
 assert.match(portal,/id="toolEtudes"/);
 assert.match(portal,/id="toolContacts"/);
 assert.equal((portal.match(/<a class="tool /g)||[]).length,3);
 assert.doesNotMatch(portal,/toolRechercheParcelles|recherche-parcelles\.html|Radar foncier|graphique/i);
 assert.match(portal,/href="\/maquette-3d\/terrain\.html" id="toolMaquette3D"/);
 assert.match(portal,/trois outils/);
 assert.doesNotMatch(portal,/id="toolParcelleRadar"/);
 assert.match(portal,/href="\/recherche-adresse\.html"/);
 assert.match(portal,/href="\/contacts\.html"/);
 assert.doesNotMatch(portal,/href="\/parcelle-radar\.html"/);
 assert.match(search,/id="form" class="search"/);
 assert.match(search,/id="address"/);
 assert.match(search,/id="historyGrid"/);
 assert.match(search,/\/chargement\.html\?/);
 assert.match(search,/return '\/dashboard\.html\?'\+params/);
 for(const page of [search,market])assert.doesNotMatch(page,/graphique|choix-etude/i);
 assert.match(market,/id="form" class="search"/);
 for(const script of scripts(search))assert.doesNotThrow(()=>new Function(script));
});
test('Après chargement : l’étude de marché s’ouvre directement pour la même adresse',()=>{
 const preload=read('atlas-preload.js');
 assert.match(preload,/location\.replace\('\/dashboard\.html\?'\+next\)/);
 assert.doesNotMatch(preload,/choix-etude/);
});
test('Page de choix, gardée hors du site : même adresse pour les deux études',()=>{
 const chooser=read('choix-etude.html');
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
 assert.match(js,/homeSearch'\)\.onclick=\(\)=>location\.assign\('\/recherche-adresse\.html'\)/);
 assert.match(graphic,/Nouvelle recherche commune aux deux études/);
 assert.match(graphic,/href="\/recherche-adresse\.html"/);
});
test('Les fonds graphiques utilisent IGN WMTS, secours de carte et Google Maps exclusivement optionnel',()=>{
 const html=read('etude-graphique.html');
 const provider=read('atlas-map-provider.js');
 assert.match(html,/\/atlas-map-provider\.js/);
 assert.match(html,/AtlasMaps\.create/);
 assert.match(provider,/https:\/\/data\.geopf\.fr\/wmts/);
 assert.match(provider,/GEOGRAPHICALGRIDSYSTEMS\.PLANIGNV2/);
 assert.match(provider,/ORTHOIMAGERY\.ORTHOPHOTOS/);
 assert.match(provider,/World_Topo_Map/);
 assert.match(provider,/googleMapsEnabled/);
 assert.doesNotMatch(provider,/tile\.openstreetmap\.org/);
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

test('L’étude de marché ne mène plus à l’étude graphique, gardée hors du site',()=>{
 const dashboard=read('dashboard.html'),dashboardJs=read('mockup-live.js');
 const graphic=read('etude-graphique.html');
 assert.doesNotMatch(dashboard+dashboardJs,/openGraphic|etude-graphique/);
 assert.match(graphic,/const requested=\(params\.get\('adresse'\)/);
 assert.match(graphic,/\$\('marketDirect'\)\.href='\/dashboard\.html\?'/);
 assert.doesNotMatch(graphic,/id="communeForm"/);
});
