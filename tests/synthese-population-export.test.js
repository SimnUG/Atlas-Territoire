'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../public/synthese-donnees.js'),'utf8');
const word=fs.readFileSync(path.join(__dirname,'../synthese-word.js'),'utf8');
const pdf=fs.readFileSync(path.join(__dirname,'../synthese-pdf.js'),'utf8');
test('Population séries longues : image des graphiques et légende source, sans tableau',()=>{
 assert.match(src,/item\.id==='evolution'[\s\S]{0,170}paragraphs:\[source\],tables:\[\],images/);
 assert.match(src,/pngFromPopulationCard\(card\)/);
});
test('Population tranches d’âge, CSP, origines : tableau seulement et légende source',()=>{
 assert.match(src,/\['ages','csp','origines'\]\.includes\(item\.id\)/);
 assert.match(src,/paragraphs:\[source\],tables,images:\[\]/);
 assert.match(src,/atlas-pop-matrix-row/);
});
test('Sources compactes dans Word et PDF, sans supprimer leurs mentions',()=>{
 assert.match(word,/function sourceParagraph\(value\)/);
 assert.match(word,/italics:true/);
 assert.match(word,/sourceSize/);
 assert.match(pdf,/while\(fontsize>4\.5/);
 assert.match(pdf,/lineBreak:false/);
});
