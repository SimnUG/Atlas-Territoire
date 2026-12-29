'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../public/marche-projet');
const api=global.AtlasProjet;
const lot={programme:'Quai',lot:'A3',adresse:'rue du Port',type:'T3',surface:60,prix:300000,taxe:'TTC',parking:'Inclus ventilé',montantParking:18000,segment:'Libre',statut:'Affiché',date:'2026-10-01',source:'Grille'};
test('Les observations restent distinctes par segment et les relevés successifs ne doublent pas les lots',()=>{
 const r=api.normalizeRef(lot);
 assert.equal(api.net(r),4700);
 const rows=[r,{...r,date:'2026-09-10',prix:260000},{...r,lot:'B2',parking:'Inclus non ventilé'},
  {...r,lot:'C',segment:'BRS'},{...r,lot:'D',taxe:'HT'},{...r,lot:'E',statut:'Signé'}];
 assert.deepEqual(api.sample(rows,r),[4700]);
 assert.equal(api.quantile([],0.5),null);
 assert.throws(()=>api.normalizeRef({...lot,date:'2026-02-31'}),/Date/);
});
test('Financement à taux zéro et mensualités existantes',()=>{
 const f={...api.finance({}),price:4700,size:60,parking:18000,deposit:60000,rate:0,insurance:0,years:20,income:4000,debt:33,charges:100};
 assert.deepEqual(api.calculate(f),{ticket:300000,monthly:1000,budget:1220});
 assert.deepEqual(api.borrowing(4000,f),{monthly:1220,capital:292800});
});
test('CSV français accepte décimales et séparateurs dans un champ cité',()=>{
 const header='programme;lot;adresse;type;surface;prix;taxe;parking;montantParking;segment;statut;date;source';
 const data=api.csvParse(header+'\nQuai;A3;Nantes;T3;60,5;300000;TTC;Hors parking;;Libre;Affiché;2026-12-01;"Fiche; promoteur"');
 assert.equal(data[0].surface,60.5);assert.equal(data[0].source,'Fiche; promoteur');
});
const fs=require('node:fs'),vm=require('node:vm');
test('Note territoriale : période de permis strictement couverte et millésime des ménages',()=>{
 const ctx={window:{}};vm.runInNewContext(fs.readFileSync('public/note-synthese.js','utf8'),ctx);
 const y=new Date().getFullYear()-1;
 const state={familiesData:{sections:{menages:{commune:{year:2023,denominator:100}}}},
  permisData:{statut:'disponible',tous_dossiers:true,dossiers:[{annee:y-2,nombre:12},{annee:y,nombre:15}]}};
 const payload=()=>ctx.window.AtlasNoteSynthese.payload(state).metrics;
 assert.equal(payload().households.year,2023);assert.equal(payload().permits.years.length,2);
 state.permisData.annees_couvertes=[y-2,y-1,y];
 assert.deepEqual(Array.from(payload().permits.years,x=>x.count),[12,0,15]);
});
test('Le prix médian neuf seul ne remplit pas la carte du prix moyen neuf',()=>{
 const ctx={window:{}};const src=fs.readFileSync('public/atlas-real-panels.js','utf8');
 vm.runInNewContext(src.replace('window.AtlasPanels={render}', 'window.AtlasPanels={render,officialKpi}'),ctx);
 const kpi=nom=>ctx.window.AtlasPanels.officialKpi({analysis:{categories:{prix:[{nom,valeur:4500,statut:'disponible'}]}}},'commercialisation','Prix moyen neuf',{});
 assert.equal(kpi('Prix médian neuf')?.value??null,null);assert.equal(kpi('Prix moyen neuf').value,4500);
});
