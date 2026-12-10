'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {DatabaseSync}=require('node:sqlite');
const index=require('../foncier-index');
const ad=require('../recherche-parcelles-annonce');
const engine=require('../recherche-parcelles-online');
const dpe=require('../recherche-parcelles-dpe');
const {score,assemblies}=require('../recherche-parcelles-moteur');

test('Registre géométrique : côtés divisés, coin isolé et parcelles divisées',()=>{
 const db=new DatabaseSync(':memory:');
 try{
  index.create(db);
  const add=index.insert(db,'44001');
  function shape(id,xy){
   add({type:'Feature',properties:{id:'44001000ZA000'+id,contenance:130},geometry:{type:'Polygon',coordinates:[xy.map(([x,y])=>[-1+x/10000,47+y/10000])]}});
  }
  shape(1,[[0,0],[0,2],[2,2],[2,0],[0,0]]);
  shape(2,[[2,0],[2,1],[4,1],[4,0],[2,0]]);
  shape(3,[[2,1],[2,2],[4,2],[4,1],[2,1]]);
  shape(4,[[4,2],[4,3],[6,3],[6,2],[4,2]]);
  index.neighbours(db);index.neighbours(db);
  const pairs=db.prepare('SELECT * FROM voisin ORDER BY a,b').all();
  assert.deepEqual(pairs.map(r=>[r.a,r.b]),[[1,2],[1,3],[2,3]]);
  assert.ok(pairs[0].metres>10&&pairs[0].metres<12);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM zone').get().n,4);
  assert.equal(index.shape(db,'44001000ZA0003').surface_m2,130);
  assert.equal(index.shape(db,'44001000ZA0009'),null);
 }finally{db.close()}
});
test('Assemblage sur quatre lots, vérifié quelle que soit la branche de départ',()=>{
 const parts=[1,2,3,4].map(v=>({id:'s'+v,surface_m2:100*v}));
 const edges=[['s1','s2'],['s2','s3'],['s3','s4']].map(([a,b])=>({a,b,limite_m:12}));
 const r=assemblies(parts,edges,1000,{seeds:new Set(['s3']),tolerance:0});
 assert.deepEqual(r.candidates.map(c=>c.id),['s1+s2+s3+s4']);
});
test('Le profil préserve le RDC, le GES nul et la négation explicite',()=>{
 const p=ad.parseText('Appartement 2 pièces 45,5 m² Nantes (44000). RDC. GES : 0 kgCO2/m²/an. Sans garage. Copropriété de 78 lots. Diagnostic réalisé le 07/03/2026.');
 assert.equal(p.commune,'Nantes');assert.equal(p.etage,0);assert.equal(p.ges,0);
 assert.equal(p.surface_habitable,45.5);assert.equal(p.date_dpe,'2026-03-07');
 assert.equal(p.lots,78);assert.equal(p.garage,false);assert.equal(p.piscine,null);
 assert.equal(engine.validate({...p,code_insee:'44109'}).p.ges,0);
});
test('Les valeurs de suggestions et titres éditoriaux ne remplacent pas la fiche',()=>{
 const v=ad.fromHtml('<h1>Maison 92 m²</h1><p>Terrain de 669 m². DPE 2027 : guide de la réforme</p><article>Maison de 200 m². DPE 50. Terrain de 770 m²</article>');
 assert.equal(v.champs.surface_habitable,92);assert.equal(v.champs.surface_terrain,669);assert.ok(v.champs.energie==null);
});
test('Contrôle des redirections, liens et données structurées',async()=>{
 for(const bad of ['https://localhost/a','https://orpi.com@127.0.0.1/a','https://www.orpi.com.exemple.org/a','https://www.orpi.com:9443/a'])assert.throws(()=>ad.safeUrl(bad));
 const f=await ad.fromUrl('https://www.orpi.com/annonce/1',{fetcher:async()=>new Response('<h1>13 408 biens immobiliers à vendre</h1><article>Appartement de 51 m²</article>',{headers:{'content-type':'text/html'}})});
 assert.equal(f.statut,'lecture_indisponible');
 const ld=ad.fromHtml('<script type="application/ld+json">{"@type":"House","address":{"addressLocality":"Exemple"},"floorSize":{"value":92},"image":["javascript:foo","https://example.org/a.jpg"]}</script><h1>Maison de 89 m²</h1>');
 assert.equal(ld.champs.surface_habitable,92);assert.equal(ld.conflits[0].texte,89);
 assert.equal(ld.photos.length,1);
});
test('Tolérances, zone et normalisation des références',()=>{
 const base={code_insee:'44001',surface_terrain:620};
 assert.equal(engine.validate({...base,tolerance:'exact'}).tolerance,0);
 assert.equal(engine.validate({...base,tolerance:'2%'}).tolerance,12.4);
 assert.equal(engine.validate({...base,reference:'AA 120'}).p.reference,'44001000AA0120');
 assert.throws(()=>engine.validate({...base,zone:[[1,0]]}));
 assert.throws(()=>engine.validate({...base,rayon:1000}));
 assert.ok(engine.inside([-1.9,47.1],[[-2,47],[-1,47],[-1,48],[-2,48]]));
 assert.ok(!engine.inside([-2.1,47.1],[[-2,47],[-1,47],[-1,48],[-2,48]]));
});
test('Lambert-93 et données absentes',()=>{
 const [lon,lat]=dpe.wgs(700000,6600000);assert.ok(Math.abs(lat-46.5)<1e-7&&Math.abs(lon-3)<1e-7);
 assert.equal(dpe.wgs(null,null),null);
 const p={type_bien:'appartement',energie:100,ges:10,etage:3,lots:40};
 const a=score(p,{diagnostics:[{id:'one',energie:100,ges:10,etage:1}]});
 assert.ok(a.divergents.length||a.preuves.some(v=>v.critere==='Étage'&&v.concordance<1));
 assert.ok(a.manquants.includes('Lots'));
});
test('Aucune référence attendue de la recette dans le moteur ni dans la page',()=>{
 for(const f of ['recherche-parcelles-online.js','recherche-parcelles-dpe.js','recherche-parcelles-moteur.js','recherche-parcelles-annonce.js','public/recherche-parcelles-pilote.js','foncier-service.js']){
  assert.doesNotMatch(fs.readFileSync(f,'utf8'),/44109000LM0356|85081000AK0116|85081000AH0109|85081000AI0046|44109000TX0185|3325297418|21156522|21099122|21054219/i);
 }
});
