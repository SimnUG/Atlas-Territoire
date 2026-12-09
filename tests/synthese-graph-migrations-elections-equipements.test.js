'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {generate}=require('../synthese-pdf');

function moduleApi(){
 const win={};
 vm.runInNewContext(fs.readFileSync('public/synthese-pdf-graphiques.js','utf8'),{
  window:win,Intl,Math,Number,Array,Object,document:{createElementNS:(namespace,tag)=>({
   tag,attrs:{},children:[],textContent:'',
   setAttribute(k,v){this.attrs[k]=String(v)},
   append(child){this.children.push(child)}
  })}
 });
 return win.AtlasSyntheseGraphiquesPdf;
}
const graph=moduleApi();
function person(label,value,change,share){return {label,value,change,share}}
function state(){
 return {
  loc:{commune:'Dompierre-sur-Yon',code_insee:'85081'},
  populationData:{sections:{
   ages:{commune:{rows:[{value:100,share:10,change:4.5},{value:250,share:25,change:1.2},
    {value:175,share:17.5,change:8.7},{value:50,share:5,change:-1}]}},
   csp:{commune:{rows:[{value:50,share:10,change:1},{value:120,share:24,change:9}]}}
  }},
  employmentData:{sections:{activite:{commune:{rows:[
   {value:500,share:55,change:3},{value:55,share:6,change:-1},
   {value:245,share:27,change:2}]}}}},
  electionsPersona:{
   diplomes:{rows:[person('Diplôme A',120,5,30),person('Diplôme B',200,-2,50)]},
   occupation:{rows:[person('Propriétaires',180,1,65),person('Locataires',115,4,35)]}
  },
  migrationsData:{statut:'disponible',entrants:55,origines:[
   {code:'44109',nom:'Nantes',valeur:31},{code:'85191',nom:'La Roche-sur-Yon',valeur:24}
  ]},
  migrationsDetail:{statut:'disponible',
   mobiles:{total:80,distributions:{csp:[{label:'Ouvriers',valeur:15},{label:'Cadres',valeur:8}],
    age:[{label:'25 à 39 ans',valeur:31}],occupation:[{label:'Locataire',valeur:12}],
    menage:[{label:'2 personnes',valeur:17}]}},
   memeLogement:480,intra:25,
   profilsParOrigine:{44109:{total:31,distributions:{csp:[{label:'Ouvriers',valeur:10}]}}}
  },
  electionsData:{scrutins:[{
   annee:2026,tour:1,inscrits:1200,abstentions:360,exprimes:810,
   candidats:[{nom:'Liste A',voix:490},{nom:'Liste B',voix:320}],
   bureaux:[{code:'1',inscrits:700,abstentions:210,exprimes:470,
    candidats:[{nom:'Liste A',voix:280},{nom:'Liste B',voix:190}]},
    {code:'2',inscrits:500,abstentions:150,exprimes:340,
     candidats:[{nom:'Liste A',voix:210},{nom:'Liste B',voix:130}]}]
  }]},
  equipementsBpeData:{statut:'disponible',domains:[
   {id:'A',label:'Services',count:50,types:[
    {label:'Cinquième',count:1},{label:'Troisième',count:7},
    {label:'Premier',count:20},{label:'Deuxième',count:12},{label:'Quatrième',count:3}]},
   {id:'B',label:'Commerces',count:22,types:[
    {label:'Boulangerie',count:14},{label:'Boucherie',count:8}]}
  ]}
 };
}
test('Équipements structurants : trois premiers par catégorie, classement réel décroissant',()=>{
 const charts=graph.build('equipements','structurants',state());
 assert.equal(charts.length,2);
 assert.equal(charts[0].rows.length,3);
 assert.deepEqual(Array.from(charts[0].rows,x=>x.label),['Premier','Deuxième','Troisième']);
 assert.deepEqual(Array.from(charts[0].rows,x=>x.value),[20,12,7]);
 assert.equal(charts[1].rows.length,2);
 const repart=graph.build('equipements','repartition',state());
 assert.equal(repart.length,1);
 assert.equal(repart[0].rows.length,2);
 assert.equal(repart[0].rows[0].value,50);
});
test('Personae : un seul plus représenté et un seul plus dynamique dans chaque sous-partie',()=>{
 const charts=graph.build('elections','portrait',state());
 assert.ok(charts.length>=4);
 const ages=charts.find(c=>c.title==='Population par tranche d’âge');
 assert.ok(ages);
 assert.equal(ages.kind,'persona');
 assert.equal(ages.represented.label,'15 à 24 ans');
 assert.equal(ages.represented.value,250);
 assert.equal(ages.dynamic.label,'25 à 39 ans');
 assert.equal(ages.dynamic.change,8.7);
 assert.equal(Object.keys(ages).includes('rows'),false,'Deux profils sélectionnés, pas quatre');
 const occupation=charts.find(c=>/statut d’occupation/.test(c.title));
 assert.equal(occupation.represented.label,'Propriétaires');
 assert.equal(occupation.dynamic.label,'Locataires');
});
test('Personae sans évolution observée : aucune valeur dynamique inventée',()=>{
 const out=graph.personaRows([
  {label:'Groupe 1',value:100,share:60},
  {label:'Groupe 2',value:20,share:12}
 ],null,'Sans évolution');
 assert.equal(out.represented.value,100);
 assert.equal(out.dynamic,null);
});
test('Migrations : six sous-parties en véritables graphiques avec effectifs INSEE',()=>{
 const x=state();
 for(const sub of ['mobilite','profils','mouvements','classement','selection','provenances']){
  const charts=graph.build('migrations',sub,x);
  assert.ok(charts.length>=1,'Graphique absent pour '+sub);
  assert.ok(charts.every(c=>c.kind==='bars'));
  assert.ok(charts.every(c=>c.rows.length>=1));
 }
 assert.equal(graph.build('migrations','provenances',x)[0].rows[0].value,31);
 assert.equal(graph.build('migrations','mobilite',x)[0].rows[0].value,480);
 const missing=graph.build('migrations','provenances',{loc:{commune:'Nantes'}});
 assert.equal(missing.length,0,'Aucune provenance non vérifiée ne doit être fabriquée');
});
test('Élections : graphiques municipaux, candidats, bureaux, participation et typologies',()=>{
 const x=state();
 for(const sub of ['municipales','bureaux','comportements','candidats','portrait','details','typologies']){
  const charts=graph.build('elections',sub,x);
  assert.ok(charts.length>0,sub+' sans graphique');
  assert.ok(charts.every(c=>['bars','persona'].includes(c.kind)));
 }
 const municipal=graph.build('elections','municipales',x)[0];
 assert.equal(municipal.rows[0].label,'Liste A');
 assert.ok(municipal.rows[0].value>60);
 assert.equal(graph.build('elections','municipales',{electionsData:{scrutins:[]}}).length,0);
});
test('Sortie graphique autonome : SVG avec valeurs officielles, jamais une capture de carte',()=>{
 const spec=graph.build('equipements','structurants',state())[0];
 const svg=graph.draw(spec);
 assert.equal(svg.tag,'svg');
 assert.equal(svg.attrs.role,'img');
 assert.ok(svg.children.length>=5);
 assert.equal(svg.attrs.width,'960');
 const persona=graph.draw(graph.build('elections','portrait',state())[0]);
 assert.equal(persona.attrs.height,'285');
});
test('Sélection Synthèse : bouton cartographie retiré pour Équipements, autres rubriques inchangées',()=>{
 const code=fs.readFileSync('public/synthese-donnees.js','utf8');
 const block=code.slice(code.indexOf("{id:'equipements',label:'Équipements et transports'"),
  code.indexOf("{id:'logements',label:'Logements'"));
 assert.ok(block.includes("['repartition'"));
 assert.ok(block.includes("['structurants'"));
 assert.doesNotMatch(block,/accessibilite|cartographie|carte/i);
 assert.match(code,/captureOriginalSectionForPdf\(g\.id,item\.id,state\)/);
 assert.match(code,/g\.id==='elections'&&item\.id==='portrait'/);
 assert.match(code,/g\.id==='equipements'&&item\.id==='structurants'/);
 assert.match(code,/html2canvas\(block/);
 assert.match(code,/fullWidth:true/);
 assert.match(fs.readFileSync('public/dashboard.html','utf8'),/src="\/synthese-pdf-graphiques\.js" defer/);
 assert.match(fs.readFileSync('synthese-pdf.js','utf8'),/images\[i\]\?\.fullWidth/);
});
test('Générateur PDF : accepte une illustration graphique haute définition sans modifier le Word',async()=>{
 const png='iVBORw0KGgoAAAANSUhEUgAAAAUAAAAFCAIAAAACDbGyAAAAFElEQVR4nGP8//8/AxJgYkAFpPIB6vYDBxf2tWQAAAAASUVORK5CYII=';
 const input={address:'Nantes',commune:'Nantes',code_insee:'44109',groups:[
  {title:'Équipements et transports',parts:[{
   title:'Équipements structurants',images:[{png,width:960,height:420,fullWidth:true}],
   paragraphs:['Source : INSEE — BPE 2025'],tables:[]
  }]}
 ]};
 const pdf=await generate(input);
 assert.equal(pdf.subarray(0,5).toString('ascii'),'%PDF-');
 assert.ok(pdf.length>900);
});
