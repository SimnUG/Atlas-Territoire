'use strict';
// Rejouer le contrôle de démarrage Render dans une copie de travail CI.
const assert=require('node:assert/strict');
const {towns,warm}=require('../foncier-service');
(async()=>{
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.RENDER)return;
 process.env.RENDER_GIT_COMMIT=process.env.GITHUB_SHA;
 const directory=await towns();
 for(const code of ['44109','85081','44184','85191']){
  assert.ok(directory.items.some(c=>c.code===code&&c.centre?.length===2),'Commune absente du répertoire '+code);
 }
 assert.equal(await warm(),true,'Le moteur doit charger et renvoyer les contours cadastraux.');
})().catch(e=>{console.error(e.message);process.exitCode=1});
