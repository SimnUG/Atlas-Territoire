'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const lire=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('Équipements : les 235 types de l’Insee ont un nom, aussi dans une étude déjà préparée',()=>{
 const {LABELS,nommer}=require('../equipements-bpe-2025');
 assert.equal(Object.keys(LABELS).length,235);
 assert.ok(Object.values(LABELS).every(x=>x&&!/^Type/.test(x)));
 const d=nommer({types:[{code:'D307',label:'Type D307 — nomenclature INSEE'}],domains:[{types:[{code:'A104',label:'Type A104'}]}]});
 assert.equal(d.types[0].label,'Pharmacie');assert.equal(d.domains[0].types[0].label,'Gendarmerie');
});
test('Élections : liste en tête du dernier tour, 8 communes sur 13 en couleur autour de La Roche-sur-Yon',async()=>{
 const d=await require('../elections-officielles-44-85').get('85191'),m=d.nuances_departement_2026;
 assert.equal(Object.keys(m).length,460);assert.equal(Object.values(m).filter(x=>x.nuance).length,146);
 const agglo=['85008','85046','85081','85089','85093','85118','85155','85160','85191','85213','85285','85291','85300'];
 const w={};vm.runInNewContext(lire('public/elections-map-points.js'),{window:w,Map,Set});
 const N=w.AtlasNuances;
 for(const c of ['LDVD','LDVG','LDVC','LDIV','LUD','LUG','LUDI'])assert.notEqual(N.nom(c),c);
 assert.equal(N.nom(''),'Pas de nuance publiée');assert.equal(N.nom('LDVC'),'Divers centre');
 assert.notEqual(N.couleur('LUDI'),N.couleur('LUD'));assert.notEqual(N.couleur('LDVC'),N.couleur(''));
 assert.deepEqual(Array.from(N.legende(['','LDVD','LDVG','LDVD']),x=>x[0]),['Divers gauche','Divers droite','Pas de nuance publiée']);
 assert.equal(agglo.filter(c=>m[c]?.nuance).length,8);
});
test('Focus commune : la suroccupation dit ce qu’elle compte',()=>{
 const t=JSON.stringify(require('../focus-commune').get('85191').boards);
 assert.match(t,/Suroccupation, studios d’une personne compris/);assert.match(t,/Un studio occupé par une personne seule/);
 assert.doesNotMatch(t,/[−-]0,0 /);
});
test('Textes : SRU, classement des loyers et bandeau',()=>{
 const sru=lire('public/sru-reference.js');assert.doesNotMatch(sru,/non indiqué/);assert.equal(sru.match(/inventaire publié en '/g).length,2);
 assert.match(lire('public/loyers-reference.js'),/rank===1\?'re':'e'/);
 assert.doesNotMatch(lire('public/synthese-donnees.css'),/ff4e60/);
});
test('Études enregistrées : chaque correction fait relire la réponse concernée',()=>{
 const t=lire('public/atlas-history.js'),i=t.indexOf(' function beforeCorrection('),f=new Function(t.slice(i,t.indexOf(' function usableResponse('))+';return beforeCorrection')();
 assert.equal(f('/api/elections-officielles?code_insee=1',{}),true);
 assert.equal(f('/api/elections-officielles?code_insee=1',{nuances_departement_2026:{}}),false);
 assert.equal(f('/api/equipements-bpe?code_insee=1',{types:[{label:'Type A104 — nomenclature INSEE'}]}),true);
 assert.equal(f('/api/equipements-bpe?code_insee=1',{types:[{label:'Gendarmerie'}]}),false);
 assert.equal(f('/api/focus-commune?code_insee=1',{boards:[{x:{label:'Suroccupation',count:1}}]}),true);
 assert.equal(f('/api/focus-commune?code_insee=1',{boards:[{x:{label:'Suroccupation, studios d’une personne compris'}}]}),false);
});
