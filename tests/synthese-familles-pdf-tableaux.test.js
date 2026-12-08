'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pdfContentForGroup,generate}=require('../synthese-pdf');

function part(){
 return {
  title:'Ménages en fonction de leur composition',
  images:[{png:'image-factice-uniquement-pour-ce-test',width:200,height:100}],
  tables:[{rows:[
   ['Catégorie','EPCI (effectif)','Commune (effectif)'],
   ['Avec famille','125 000','48 000'],
   ['Une personne','77 000','31 000']
  ]}],
  paragraphs:[
   'Comparaison graphique des ménages',
   'Répartition des catégories de ménages',
   'Source : INSEE — Recensement de la population, ménages et familles.',
   'Sources : Insee',
   'Les données affichées sont indicatives.'
  ]
 };
}

test('PDF Synthèse des données : Familles et ménages conserve seulement les vrais tableaux et sources',()=>{
 const original=part();
 const filtered=pdfContentForGroup({title:'Familles et ménages'},original);
 assert.equal(filtered.tables,original.tables,'Les valeurs et colonnes des tableaux restent intactes');
 assert.deepEqual(filtered.images,[],'Pas de graphique ni image dans le PDF Familles et ménages');
 assert.deepEqual(filtered.paragraphs,[
  'Source : INSEE — Recensement de la population, ménages et familles.',
  'Sources : Insee'
 ]);
 assert.equal(original.images.length,1,'L’objet d’origine reste intact pour le Word');
 assert.equal(original.paragraphs.length,5,'Aucun texte modifié dans la version source');
});
test('PDF Synthèse : Population et autres rubriques conservent leurs graphiques et descriptions',()=>{
 const p=part();
 const population=pdfContentForGroup({title:'Population'},p);
 assert.equal(population,p);
 assert.equal(population.images.length,1);
 assert.equal(population.paragraphs.length,5);
});
test('PDF Familles et ménages : production PDF valide à partir des tableaux malgré une image source invalide',async()=>{
 const sample={address:'12 rue Exemple, 44000 Nantes',code_insee:'44109',
  groups:[{title:'Familles et ménages',parts:[part()]}]};
 const output=await generate(sample);
 assert.equal(output.subarray(0,5).toString('ascii'),'%PDF-');
 assert.ok(output.length>1000);
});
test('Client : Familles en tableaux seulement pour le PDF, Word et note de synthèse hors périmètre',()=>{
 const client=fs.readFileSync('public/synthese-donnees.js','utf8');
 const server=fs.readFileSync('synthese-pdf.js','utf8');
 const word=fs.readFileSync('synthese-word.js','utf8');
 const note=fs.readFileSync('note-synthese-pdf.js','utf8');
 assert.match(client,/g\.id==='familles'&&format==='pdf'/);
 assert.match(client,/images:\[\]/);
 assert.match(client,/result\.parts\.push\(\{id:item\.id,title:item\.label,paragraphs:paragraphs\.slice\(0,350\),tables,images\}\)/);
 assert.match(server,/pdfContentForGroup\(g,originalPart\)/);
 assert.match(word,/for\(let i=0;i<part\.images\.length;i\+=2\)/);
 assert.doesNotMatch(note,/pdfContentForGroup/);
});
