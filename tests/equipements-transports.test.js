'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const bpe=require('../equipements-bpe-2025');
const ign=require('../equipements-isochrone');
const gtfs=require('../equipements-gtfs');
const src=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

function obs(type,domain,count,geo='2026-COM-85147'){
 return {dimensions:{GEO:geo,TIME_PERIOD:'2025',BPE_MEASURE:'FACILITIES',
  FACILITY_TYPE:type,FACILITY_DOM:domain},
  measures:{OBS_VALUE_NIVEAU:{value:count}}};
}
test('Équipements : BPE 2025 agrège uniquement les observations INSEE validées',()=>{
 const response=bpe.parseObservations([
  obs('A401','A',12),obs('A505','A',5),obs('B207','B',3),
  obs('C107','C',2),obs('A401','A',500,'2026-COM-44109'),
  {...obs('B202','B',2),dimensions:{...obs('B202','B',2).dimensions,TIME_PERIOD:'2024'}}
 ],'85147');
 assert.equal(response.statut,'disponible');
 assert.equal(response.total,22);
 assert.equal(response.domains.find(x=>x.id==='A').count,17);
 assert.equal(response.domains.find(x=>x.id==='B').count,3);
 assert.equal(response.domains.find(x=>x.id==='C').count,2);
 assert.equal(response.types.length,4);
 assert.equal(response.source.millesime,2025);
});
test('Équipements : ne pas inventer de chiffres si la source ne fournit aucune observation',()=>{
 assert.throws(()=>bpe.parseObservations([], '85147'),/Aucun dénombrement/);
 assert.throws(()=>bpe.parseObservations([obs('A401','A',-1)],'85147'),/Aucun dénombrement/);
 assert.throws(()=>bpe.parseObservations([obs('A401','A',4),obs('A401','A',6)],'85147'),/doublon incohérent/);
});
test('Isochrones : géométrie uniquement issue du service IGN, coordonnées vérifiées',()=>{
 const polygon={type:'Polygon',coordinates:[[[-1.60,47.2],[-1.59,47.2],[-1.60,47.21],[-1.60,47.2]]]};
 const feat={type:'FeatureCollection',features:[{type:'Feature',geometry:polygon}]};
 assert.deepEqual(ign.extractGeometry(feat),polygon);
 assert.equal(ign.extractGeometry({type:'Point',coordinates:[-1.6,47.2]}),null);
 assert.equal(ign.validPoint(-1.6,47.2),true);
 assert.equal(ign.validPoint(2.4,48.8),false);
});
test('GTFS : ne pas inventer de points si une réponse ne possède aucune géolocalisation',()=>{
 const r=gtfs.normalize([{name:'Arrêt fictif sans coordonnées'}],-1.5,47.2);
 assert.equal(r.stops.length,0);
});
test('GTFS : reconnaître une géométrie PAN [latitude, longitude] et conserver le mode inconnu',()=>{
 const source={type:'FeatureCollection',features:[{
  type:'Feature',geometry:{type:'Point',coordinates:[47.2175,-1.553]},
  properties:{stop_id:'stop-1',stop_name:'Arrêt officiel',
   dataset_title:'Transports publics métropolitains'}
 }]};
 const result=gtfs.normalize(source,-1.55,47.22);
 assert.equal(result.stops.length,1);
 assert.equal(result.stops[0].lat,47.2175);
 assert.equal(result.stops[0].lon,-1.553);
 assert.equal(result.stops[0].bus,false);
 assert.equal(result.stops[0].train,false);
});
test('Dashboard : équipement branché, BPE et carte dans onglet et la synthèse',()=>{
 const dashboard=src('public/dashboard.html'),
  main=src('public/mockup-live.js'),
  listing=src('public/synthese-donnees.js'),
  capture=src('public/synthese-contenu.js'),
  download=src('public/note-synthese.js');
 assert.match(dashboard,/equipements-reference\.js/);
 assert.match(dashboard,/equipements-reference\.css/);
 assert.match(main,/AtlasEquipementsPage\?\.render/);
 assert.match(main,/function ensureEquipements/);
 assert.match(main,/chosen\.has\('equipements'\)/);
 assert.match(listing,/Répartition des équipements par domaine BPE 2025/);
 assert.match(capture,/equipements:'AtlasEquipementsPage'/);
 assert.match(download,/const keys=\['population'.*'equipements'/);
});
