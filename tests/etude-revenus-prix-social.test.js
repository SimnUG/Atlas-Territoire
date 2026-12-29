'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const prix=require('../prix-dvf'),social=require('../social-rpls-geo');
function projet(garde){
 const contexte={window:{},Intl,localStorage:{getItem:()=>garde?JSON.stringify(garde):null}};
 vm.runInNewContext(fs.readFileSync('public/marche-projet.js','utf8'),contexte);
 return contexte.window.AtlasProjet;
}
const simple=x=>JSON.parse(JSON.stringify(x));
test('crédit : 3,72 % hors assurance, assurance à part, 35 % assurance comprise',()=>{
 const P=projet(),f=P.finance({});
 assert.deepEqual(simple(P.borrowing(3011,f)),{monthly:1054,capital:196065});
 assert.match(P.conditions(f),/3,72 % hors assurance · assurance 0,30 % par an · endettement 35 % assurance comprise/);
 assert.match(P.origineTaux(f),/Observatoire Crédit Logement\/CSA, novembre 2026/);
 const v=P.calculate({...f,price:3000,size:60,income:3011,deposit:0});
 assert.ok(Math.abs(P.borrowing(3011,f).capital*v.monthly/v.ticket-1054)<1,'le même calcul dans les deux sens');
});
test('crédit : une hypothèse déjà enregistrée garde ses chiffres',()=>{
 const P=projet({years:25,rate:3.5,debt:33,deposit:0,charges:0}),f=P.finance({loc:{code_insee:'85191',adresse:'a'}});
 assert.equal(f.insurance,0);
 assert.deepEqual(simple(P.borrowing(3011,f)),{monthly:994,capital:198478});
 assert.match(P.conditions(f),/3,50 % assurance comprise · endettement 33 %/);
});
test('revenu médian 2023 : La Roche-sur-Yon, Challans et Nantes',()=>{
 const {revenuMedian}=require('../focus-commune');
 assert.deepEqual(['85191','85047','44109'].map(revenuMedian),[25090,25830,26720]);
});
test('prix : 2021 est une année entière, 2026 reste un semestre',async()=>{
 for(const lire of [()=>prix.commune('85191',new URLSearchParams({vue:'statistiques'})),()=>prix.epci('85191')]){
  const p=(await lire()).periodes;assert.equal(p[2021],'disponible');assert.equal(p[2026],'semestre_1');
 }
 const a=(await prix.commune('85191',new URLSearchParams({vue:'statistiques'}))).appartements.annees;
 assert.deepEqual([2024,2025].map(y=>[a[y].count,Math.round(a[y].prix_median)]),[[330,2380],[374,2428]]);
 // Une commune sans vente au premier semestre profite de l'année entière de son département ; ailleurs, rien n'est supposé.
 const fichier=code=>[{annee:2021,disponible:true,ventes:[{annee:2021,semestre:2}]}];
 assert.equal(prix.townData('85001',fichier(),{}).periodes[2021],'disponible');
 assert.equal(prix.townData('12001',fichier(),{}).periodes[2021],'semestre_2');
});
test('page Prix : médiane par défaut et deux vrais chiffres',()=>{
 const js=fs.readFileSync('public/prix-reference.js','utf8');
 assert.match(js,/measure:'volume-median'/);assert.match(js,/Trop peu de ventes/);
 assert.doesNotMatch(js,/Structure des ventes'|À analyser/);
});
test('parc social : points regroupés, sans aucun identifiant, et quatre messages',()=>{
 const r=social.aggregate([{X:'365550',Y:'6636050',EPSG:'2154',CONSTRUCT:'1980',DISTANCE_PRECISION:'5'},
  {X:'365550',Y:'6636050',EPSG:'2154',CONSTRUCT:'1990',DISTANCE_PRECISION:''},{X:'',Y:'',EPSG:'',CONSTRUCT:''}]);
 assert.deepEqual([r.nombre_points,r.nombre_logements,r.non_geolocalises,r.points[0].annee],[1,3,1,1985]);
 assert.deepEqual(Object.keys(r.points[0]).sort(),['annee','lat','lng','nombre','precision_m']);
 const js=fs.readFileSync('public/social-reference.js','utf8');
 for(const t of [/Chargement des positions/,/sans position connue/,/Aucun logement social recensé/,/la source ne répond pas/])assert.match(js,t);
});
test('parc social préparé : grandes communes comprises, commune sans logement social distinguée',async()=>{
 if(!fs.existsSync(social.FICHIER))return;
 for(const [code,mini] of [['85191',6800],['44109',30000],['85194',2000],['85146',500]]){
  const r=await social.get(code);assert.equal(r.statut,'disponible');assert.ok(r.nombre_logements>mini,code+' '+r.nombre_logements);
  assert.equal(r.points.reduce((s,p)=>s+p.nombre,0)+r.non_geolocalises,r.nombre_logements);
  assert.ok(r.points.every(p=>p.lat>46&&p.lat<48&&p.lng>-3&&p.lng<0));
 }
});
