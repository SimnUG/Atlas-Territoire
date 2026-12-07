'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const annonce=require('../parcelle-radar-annonce');
const radar=require('../parcelle-radar-search');

const provided='https://www.leboncoin.fr/ad/ventes_immobilieres/3325297418';
test('URL fournie : validation canonique uniquement, sans déduire une commune imaginaire',()=>{
 const target=annonce.normalizeUrl(provided);
 assert.equal(target.id,'3325297418');
 assert.equal(target.url,provided);
 assert.throws(()=>annonce.normalizeUrl('https://localhost/ad/ventes_immobilieres/3325297418'),/Seules/);
 assert.throws(()=>annonce.normalizeUrl('https://leboncoin.fr.evil.com/ad/ventes_immobilieres/3325297418'),/Seules/);
 assert.throws(()=>annonce.normalizeUrl('https://www.leboncoin.fr@evil.com/ad/ventes_immobilieres/3325297418'),/Seules/);
 assert.throws(()=>annonce.normalizeUrl('http://www.leboncoin.fr/ad/ventes_immobilieres/3325297418'),/Seules/);
});
test('Texte immobilier copié : surfaces, pièces, année, classe DPE et code postal interprétés',()=>{
 const parsed=annonce.extractText(
  'Maison de 108 m² habitables, 5 pièces, terrain : 523 m², construction en 1991. '+
  'Consommation énergie : 417 kWh/m²/an. DPE : F. GES : D. Nantes 44100.'
 );
 assert.equal(parsed.type_bien,'maison');
 assert.equal(parsed.surface_habitable_m2,108);
 assert.equal(parsed.surface_terrain_m2,523);
 assert.equal(parsed.pieces,5);
 assert.equal(parsed.annee_construction,1991);
 assert.equal(parsed.classe_dpe,'F');
 assert.equal(parsed.classe_ges,'D');
 assert.equal(parsed.consommation_kwh_m2_an,417);
 assert.equal(parsed.commune,null,'La commune non vérifiée ne doit pas être inventée');
});
test('HTML public : lire uniquement les métadonnées et JSON-LD réellement présents',()=>{
 const source='<html><head><meta property="og:title" content="Maison 5 pièces 108 m²">'+
  '<meta name="description" content="Terrain : 523 m². DPE : F">'+
  '<script type="application/ld+json">'+
   JSON.stringify({'@type':'RealEstateListing',
    address:{addressLocality:'Nantes',postalCode:'44100'},offers:{price:270000}})+
  '</script></head></html>';
 const out=annonce.htmlData(source).champs;
 assert.equal(out.commune,'Nantes');assert.equal(out.code_postal,'44100');
 assert.equal(out.surface_habitable_m2,108);assert.equal(out.surface_terrain_m2,523);
 assert.equal(out.classe_dpe,'F');
 assert.equal(out.prix_eur,270000);
});
test('Lien protégé : pas de contournement, aucun détail foncier fictif',async()=>{
 const original=global.fetch;
 try{
  global.fetch=async()=>({ok:false,status:403});
  const result=await annonce.fromUrl(provided);
  assert.equal(result.statut,'lecture_indisponible');
  assert.equal(result.identifiant,'3325297418');
  assert.equal(result.champs.commune,null);
  assert.equal(result.champs.surface_terrain_m2,null);
  assert.match(result.message,/Collez/);
 }finally{global.fetch=original}
});
function parcel(i){
 const lon=-1.55+i*0.00006,lat=47.22;
 return {type:'Feature',properties:{idu:'44109000AC'+String(i).padStart(4,'0'),code_insee:'44109',
  contenance:500+i,section:'AC',numero:String(i).padStart(4,'0')},
  geometry:{type:'Polygon',coordinates:[[ [lon,lat],[lon+.0001,lat],[lon+.0001,lat+.0001],
   [lon,lat+.0001],[lon,lat] ]]}}
}
test('Cadastre : classement de dix références réelles maximum et critères distingués',()=>{
 const p=radar.parameters({code_insee:'44109',lon:-1.55,lat:47.22,surface_m2:507,rayon:350});
 const result=radar.rank({type:'FeatureCollection',features:Array.from({length:15},(_,i)=>parcel(i))},p);
 assert.equal(result.nombre_parcelles_analysees,15);
 assert.equal(result.nombre_parcelles_compatibles,15);
 assert.equal(result.candidats.length,10);
 assert.equal(result.nombre_affiches,10);
 assert.equal(result.candidats[0].id,'44109000AC0007');
 assert.ok(result.candidats.every(x=>Number.isFinite(x.indice_surface_et_position)));
 assert.ok(result.candidats.every(x=>x.criteres_non_verifies.includes('DPE et GES')));
 assert.match(result.methode,/n’est pas une probabilité/);
});
test('Interface : bouton lecture Leboncoin, saisie manuelle et URL test transmissible',()=>{
 const page=fs.readFileSync('public/parcelle-radar.html','utf8');
 const client=fs.readFileSync('public/parcelle-radar.js','utf8');
 const server=fs.readFileSync('server.js','utf8');
 assert.match(page,/id="listingUrl"/);
 assert.match(page,/id="listingText"/);
 assert.match(page,/id="habitableInput"/);
 assert.match(page,/id="dpeInput"/);
 assert.match(page,/id="gesInput"/);
 assert.match(client,/\/api\/radar-annonce/);
 assert.match(client,/\/api\/radar-analyse-texte/);
 assert.match(client,/new URLSearchParams\(location\.search\)\.get\('annonce'\)/);
 assert.match(server,/\/api\/radar-annonce/);
 assert.match(server,/\/api\/radar-analyse-texte/);
});
