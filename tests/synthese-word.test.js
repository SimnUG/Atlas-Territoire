'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const word=require('../synthese-word');
test('Générer un vrai DOCX avec seulement les sous-parties sélectionnées',async()=>{
 const input={
  address:'12 rue Exemple, 44600 Saint-Nazaire',commune:'Saint-Nazaire',code_insee:'44184',
  groups:[{title:'Population',parts:[{
   title:'Population : évolution en séries longues',
   paragraphs:['CA de la Région Nazairienne et de l’Estuaire','Population 2023 : 133 408 habitants',
    'Saint-Nazaire','Population 2023 : 74 568 habitants','Source : INSEE RP 2023'],
   tables:[{rows:[['Année','CARENE','Saint-Nazaire'],['2017','124 487','69 993'],['2023','133 408','74 568']]}],
   images:[{png:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Yk2wyoAAAAASUVORK5CYII=',width:150,height:80}]
  }]}]
 };
 const blob=await word.generate(input);
 assert.equal(Buffer.isBuffer(blob),true);
 assert.equal(blob.toString('hex',0,2),'504b','Un fichier DOCX est un conteneur ZIP');
 assert.ok(blob.length>3000);
});
test('Refuser les synthèses non sélectionnées et les contenus invalides',()=>{
 assert.throws(()=>word.validate({groups:[]}),/Aucune rubrique/);
 assert.throws(()=>word.validate({groups:[{title:'Population',parts:[{title:'Test',paragraphs:null,images:[]}]}]}),/invalide/);
});
