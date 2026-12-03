'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const zone=require('../public/cadastre-zone');
const official=require('../communes-contour');
const city={
 type:'Feature',properties:{code:'44109',nom:'Nantes'},
 geometry:{type:'Polygon',coordinates:[[[-1.60,47.17],[-1.48,47.17],
  [-1.48,47.27],[-1.60,47.27],[-1.60,47.17]]]}
};
const tileAt=(lon,lat,z)=>{
 const p=zone.project([lon,lat],z);
 return {x:Math.floor(p.x/256),y:Math.floor(p.y/256),z};
};
test('Seules les tuiles dans la commune sélectionnée sont autorisées',()=>{
 const z=16,shapes=zone.prep(city,z);
 assert.equal(shapes.length,1);
 assert.equal(zone.tileIncluded(shapes,tileAt(-1.55,47.22,z)),true);
 assert.equal(zone.tileIncluded(shapes,tileAt(-2.20,47.22,z)),false);
 assert.equal(zone.tileIncluded(shapes,tileAt(-1.55,48.20,z)),false);
});
test('Les trous de la géométrie communale ne sont pas téléchargés',()=>{
 const hole={type:'Feature',geometry:{type:'Polygon',coordinates:[
  [[-2,46],[-1,46],[-1,47],[-2,47],[-2,46]],
  [[-1.6,46.4],[-1.4,46.4],[-1.4,46.6],[-1.6,46.6],[-1.6,46.4]]
 ]}};
 const z=15,geometry=zone.prep(hole,z);
 assert.equal(zone.tileIncluded(geometry,tileAt(-1.5,46.5,z)),false);
 assert.equal(zone.tileIncluded(geometry,tileAt(-1.8,46.5,z)),true);
});
test('L’API refuse les contours mal formés, les communes sont strictement validées',()=>{
 assert.throws(()=>official.normalize({type:'Feature',geometry:null},'44109'),/Contour/);
 assert.throws(()=>official.normalize({type:'Feature',properties:{code:'85191'},geometry:city.geometry},'44109'),/correspond pas/);
 const n=official.normalize(city,'44109');
 assert.equal(n.properties.code,'44109');
 assert.equal(n.geometry.type,'Polygon');
});
