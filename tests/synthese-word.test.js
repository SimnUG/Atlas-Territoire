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

test('Pagination Word : chaque sous-partie repart sur une page, longues séries conservées',async()=>{
 const yauzl=require('yauzl');
 const rows=[['Année','Commune'],...Array.from({length:85},(_,i)=>[String(1900+i),'Valeur '+i])];
 const result=await word.generate({
  commune:'Nantes',code_insee:'44109',
  groups:[{title:'Population',parts:[
   {title:'Séries chronologiques exhaustives',paragraphs:['Source : INSEE RP'],
    tables:[{rows}],images:[]},
   {title:'Autre sous-partie',paragraphs:['Contenu indépendant'],tables:[],images:[]}
  ]}]
 });
 const xml=await new Promise((resolve,reject)=>{
  yauzl.fromBuffer(result,{lazyEntries:true},(error,zip)=>{
   if(error)return reject(error);
   zip.readEntry();
   zip.on('entry',entry=>{
    if(entry.fileName!=='word/document.xml'){zip.readEntry();return}
    zip.openReadStream(entry,(err,stream)=>{
     if(err)return reject(err);
     const parts=[];stream.on('data',x=>parts.push(x));
     stream.on('end',()=>{zip.close();resolve(Buffer.concat(parts).toString('utf8'))});
     stream.on('error',reject);
    });
   });
   zip.on('end',()=>reject(Error('document.xml absent')));
   zip.on('error',reject);
  });
 });
 assert.match(xml,/w:pageBreakBefore/);
 assert.match(xml,/Valeur 84/,'La dernière valeur reste présente en Word');
 assert.match(xml,/Séries chronologiques exhaustives/);
 assert.match(xml,/Autre sous-partie/);
 assert.match(xml,/suite intégrale/,'Une annexe est explicite plutôt que tronquer une longue série');
});

test('Le Word regroupe plusieurs sous-parties sur une page par rubrique',async()=>{
 const yauzl=require('yauzl');
 const groups=['Population','Familles'].map(title=>({title,parts:[
  {title:'Sous-partie A',paragraphs:['Valeur A : 12','Source : INSEE'],tables:[],images:[]},
  {title:'Sous-partie B',paragraphs:['Valeur B : 35','Source : INSEE'],tables:[],images:[]}
 ]}));
 const document=await word.generate({commune:'Nantes',groups});
 const xml=await new Promise((resolve,reject)=>{
  yauzl.fromBuffer(document,{lazyEntries:true},(error,zip)=>{
   if(error)return reject(error);
   zip.on('entry',entry=>{
    if(entry.fileName==='word/document.xml'){
     zip.openReadStream(entry,(err,stream)=>{
      if(err)return reject(err);
      const pieces=[];stream.on('data',x=>pieces.push(x));
      stream.on('end',()=>{zip.close();resolve(Buffer.concat(pieces).toString('utf8'))});
      stream.on('error',reject);
     });
    }else zip.readEntry();
   });zip.on('error',reject);zip.on('end',()=>reject(Error('XML Word absent')));
   zip.readEntry();
  });
 });
 assert.equal((xml.match(/<w:pageBreakBefore\\b/g)||[]).length,1,
  'Une seule nouvelle page pour la deuxième rubrique, pas une par sous-partie');
 for(const phrase of ['Valeur A : 12','Valeur B : 35','Sous-partie A','Sous-partie B'])
  assert.match(xml,new RegExp(phrase));
 assert.doesNotMatch(xml,/suite intégrale/,'Une rubrique courte ne doit pas créer de pages supplémentaires');
});
