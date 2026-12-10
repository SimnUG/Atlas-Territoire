'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {score,rank,assemblies}=require('../recherche-parcelles-moteur');
const profile={type_bien:'maison',surface_terrain:520,surface_habitable:86,energie:252,ges:8,annee:1989};
test('Une correspondance multicritère prévaut sur la surface seule',()=>{
 const exactArea={id:'fixture-A',surface_m2:520,type_bien:'maison'};
 const multiple={id:'fixture-B',surface_m2:528,type_bien:'maison',annee:1989,diagnostics:[{id:'d1',energie:252,ges:8,surface_m2:86}]};
 assert.equal(rank(profile,[exactArea,multiple])[0].id,'fixture-B');
 assert.equal(rank(profile,[exactArea,multiple],'surface')[0].id,'fixture-A');
 assert.ok(score(profile,multiple).couverture>score(profile,exactArea).couverture);
});
test('Les champs non renseignés ne sont ni zéro ni une contradiction',()=>{
 const missing=score(profile,{id:'fixture-C',surface_m2:520});
 assert.ok(missing.manquants.includes('diagnostic'));
 assert.equal(missing.divergents.length,0);
 assert.equal(missing.couverture,30);
});
test('On compare énergie et GES dans un même diagnostic, sans fusion de DPE',()=>{
 const candidate={id:'fixture-D',surface_m2:520,diagnostics:[{id:'d1',energie:252,ges:80,surface_m2:86},{id:'d2',energie:480,ges:8,surface_m2:86}]};
 const result=score(profile,candidate);
 const evidence=result.preuves.filter(e=>e.famille==='diagnostic');
 assert.ok(evidence.some(e=>e.concordance===0));
 assert.ok(result.diagnostic_id);
});
test('Assemblage de trois parcelles contiguës : aire cumulée, dédoublonnage, contact en angle exclu',()=>{
 const p=[{id:'p1',surface_m2:650},{id:'p2',surface_m2:350},{id:'p3',surface_m2:200},{id:'p4',surface_m2:200}];
 const edges=[{a:'p1',b:'p2',limite_m:12},{a:'p2',b:'p3',limite_m:6},{a:'p2',b:'p4',limite_m:0}];
 const result=assemblies(p,edges,1200);
 assert.equal(result.truncated,false);
 assert.equal(result.candidates.filter(c=>c.id==='p1+p2+p3').length,1);
 assert.equal(result.candidates.find(c=>c.id==='p1+p2+p3').surface_m2,1200);
 assert.ok(result.candidates.every(c=>!c.parcelles.includes('p4')));
});
test('Le plafond de calcul est signalé, pas silencieux',()=>{
 const result=assemblies([{id:'p1',surface_m2:100},{id:'p2',surface_m2:100}],[{a:'p1',b:'p2',limite_m:1}],200,{maxStates:1});
 assert.equal(result.truncated,true);
});
test('Un terrain nu ne dépend pas du DPE',()=>{
 const r=score({type_bien:'terrain',surface_terrain:800},{id:'p',surface_m2:800});
 assert.equal(r.couverture,65);
 assert.ok(!r.manquants.includes('diagnostic'));
});
