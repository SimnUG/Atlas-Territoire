'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const pdf=require('../synthese-pdf');
const word=require('../synthese-word');
const png='iVBORw0KGgoAAAANSUhEUgAAAAUAAAAFCAIAAAACDbGyAAAAFElEQVR4nGP8//8/AxJgYkAFpPIB6vYDBxf2tWQAAAAASUVORK5CYII=';
const sample={
 address:'11 rue Monte il 44000 Nantes',commune:'Nantes',code_insee:'44109',
 groups:[{title:'Population',parts:[{title:'Évolution en séries longues',
  paragraphs:['Source : INSEE RP 2023'],
  tables:[{rows:[['Année','EPCI','Nantes'],['2017','646 522','309 346'],['2023','689 456','325 070']]}],
  images:[{png,width:350,height:180},{png,width:350,height:180}]
 }]}]
};
test('Word avec deux graphiques et tableau éditable : document DOCX',async()=>{
 const output=await word.generate(sample);
 assert.equal(output.toString('hex',0,2),'504b');
 assert.ok(output.length>3500);
});
test('PDF avec les mêmes données et deux graphiques côte à côte : PDF valide',async()=>{
 const output=await pdf.generate(sample);
 assert.ok(Buffer.isBuffer(output));
 assert.equal(output.subarray(0,5).toString('ascii'),'%PDF-');
 assert.ok(output.length>1000);
});
test('PDF et Word refusent un rapport vide',async()=>{
 assert.throws(()=>pdf.generate({groups:[]}),/Aucune rubrique/);
 await assert.rejects(word.generate({groups:[]}),/Aucune rubrique/);
});
