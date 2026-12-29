'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const engine=require('../recherche-parcelles-online');
const extract=require('../recherche-parcelles-annonce');
test('Extraction texte : critères numériques et valeurs inconnues',()=>{
 const r=extract.parseText('Maison de 120 m². Terrain de 850 m². DPE : 148 kWh/m²/an. GES : 12 kgCO2/m²/an. 5 pièces. Sans piscine.');
 assert.equal(r.surface_habitable,120);
 assert.equal(r.surface_terrain,850);
 assert.equal(r.energie,148);
 assert.equal(r.ges,12);
 assert.equal(r.piscine,false);
 assert.equal(r.garage,null);
});
test('URL publique : refus des redirections, aucune lecture fictive',async()=>{
 assert.throws(()=>extract.safeUrl('http://www.orpi.com/annonce/1'));
 assert.throws(()=>extract.safeUrl('https://localhost/annonce/1'));
 let calls=0;
 const r=await extract.fromUrl('https://www.orpi.com/annonce/1',{fetcher:async(url,options)=>{
  calls++;assert.equal(options.redirect,'manual');
  return new Response(null,{status:302,headers:{location:'http://localhost'}});
 }});
 assert.equal(calls,1);assert.equal(r.statut,'lecture_indisponible');
});
test('Le moteur rejette les paramètres invalides et conserve la saisie manuelle',()=>{
 assert.throws(()=>engine.validate({code_insee:'75056',surface_terrain:800}));
 assert.throws(()=>engine.validate({code_insee:'44109',surface_terrain:-1}));
 assert.equal(engine.validate({code_insee:'85081',type_bien:'terrain',surface_terrain:800}).p.surface_terrain,800);
});
test('Interface du Radar, gardée hors du site : trois entrées et route POST',()=>{
 const html=fs.readFileSync('public/recherche-parcelles.html','utf8');
 const js=fs.readFileSync('public/recherche-parcelles-pilote.js','utf8');
 for(const id of ['listing','listingText','search','energy','ges','mode','map','results'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.doesNotThrow(()=>new Function(js));
 assert.match(js,/method:'POST'/);
 assert.doesNotMatch(fs.readFileSync('public/index.html','utf8'),/recherche-parcelles/);
});
