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
 assert.match(html,/href="\/etude-graphique\.html"/);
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
test('Étude graphique : recherche réelle 44/85 et présentation honnête des modules PLU à venir',()=>{
 const html=read('etude-graphique.html');
 assert.match(html,/id="map"/);
 assert.match(html,/\/api\/recherche\?adresse=/);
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
 assert.match(html,/id="communeInput"/);
 assert.match(html,/id="communeForm"/);
 assert.match(html,/id="communeSuggestions"/);
 assert.match(html,/api\/communes-recherche\?nom=/);
 assert.match(html,/api\/commune-contour\?code_insee=/);
 assert.match(html,/AtlasCadastreZone\.makeLayer/);
 assert.match(html,/cadastre\?\.setCommune\(null\)/);
 assert.match(html,/cadastre\?\.setCommune\(feature\)/);
 assert.match(html,/getZoom\(\)>=15/);
 assert.match(html,/href="\/etude-marche\.html"/);
 assert.match(layer,/CADASTRALPARCELS\.PARCELLAIRE_EXPRESS/);
 assert.match(layer,/transparent:true/);
 assert.match(layer,/tileIncluded\(polygons,coords\)/);
 assert.match(layer,/ctx\.clip\('evenodd'\)/);
 assert.match(layer,/pane:'atlasCadastre'/);
});
