'use strict';
// Fixtures représentatives pour un contrôle de mise en page réel avec LibreOffice.
const fs=require('node:fs'),path=require('node:path');
const word=require('../synthese-word');
const PNG='iVBORw0KGgoAAAANSUhEUgAAAAUAAAAFCAIAAAACDbGyAAAAFElEQVR4nGP8//8/AxJgYkAFpPIB6vYDBxf2tWQAAAAASUVORK5CYII=';
const img=()=>({png:PNG,width:460,height:200});
const simple=(name)=>({title:name,paragraphs:['Evolution territoriale et valeur observée : 2023 / 2024.','Source : INSEE RP 2023'],
 tables:[{rows:[['Catégorie','Nombre','Part'],...Array.from({length:6},(_,i)=>['Catégorie '+i,String(100+i*8),(12+i)+' %'])]}],
 images:[img()]});
async function main(){
 const dir=path.join(__dirname,'..','word-layout-fixtures');
 fs.mkdirSync(dir,{recursive:true});
 const cases={
  compact:{name:'compact.docx',data:{commune:'Nantes',groups:[
   {title:'Population',parts:[simple('Évolution'),simple('Tranches d’âge'),simple('CSP')]},
   {title:'Logements',parts:[simple('Parc principal'),simple('Typologie')]},
   {title:'Équipements',parts:[simple('Commerce'),simple('Santé')]}
  ]}},
  dense:{name:'dense.docx',data:{commune:'Villeneuve-en-Retz',groups:[
   {title:'Population',parts:[{title:'85 années exhaustives',paragraphs:['Source : INSEE'],
    tables:[{rows:[['Année','Valeur'],...Array.from({length:85},(_,i)=>[String(1900+i),'Valeur '+i])]}],images:[]},
    simple('Autre sous-partie')]}
  ]}},
  short:{name:'short.docx',data:{commune:'Nantes',groups:[
   {title:'Population',parts:[{title:'Tranches d’âge',paragraphs:['Source : INSEE'],tables:[],images:[]},
    {title:'CSP',paragraphs:['Source : INSEE'],tables:[],images:[]}]},
   {title:'Revenus',parts:[{title:'Revenu médian',paragraphs:['Source : FiLoSoFi'],tables:[],images:[]}]}
  ]}}
 };
 for(const {name,data} of Object.values(cases)){
  fs.writeFileSync(path.join(dir,name),await word.generate(data));
  process.stdout.write('Generated '+name+'\n');
 }
}
main().catch(e=>{console.error(e);process.exit(1)});
