'use strict';
const assert=require('node:assert/strict');
const dpe=require('../recherche-parcelles-dpe');
const {score}=require('../recherche-parcelles-moteur');
(async()=>{
 const p={type_bien:'maison',energie:123,ges:4,surface_habitable:143};
 const start=Date.now();
 const found=await dpe.search('85081',p);
 assert.ok(found.diagnostics.length>0,'Aucun diagnostic public récupéré');
 assert.ok(found.diagnostics.every(d=>d.source==='ADEME'));
 // Prioriser les diagnostics à partir des caractéristiques, pas de référence cadastrale attendue.
 const sorted=found.diagnostics.slice().sort((a,b)=>score(p,{diagnostics:[b]}).score-score(p,{diagnostics:[a]}).score);
 const match=await dpe.links('85081',sorted,{maxAddresses:8});
 console.log('RECETTE_DPE '+JSON.stringify({diagnostics:found.diagnostics.length,
  diagnostics_avec_ban:found.diagnostics.filter(d=>d.ban).length,
  groupes_lies:match.candidats.length,adresses_traitees:match.adresses_traitees,
  source_complete:found.complete,liaisons_completes:match.complete,
  warnings:[...found.warnings,...match.warnings],ms:Date.now()-start}));
 assert.ok(match.candidats.length>0,'Pas de correspondance réelle via la BDNB');
})().catch(e=>{console.error(e.message);process.exitCode=1});
