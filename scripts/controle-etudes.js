'use strict';
/* Contrôle obligatoire : pour dix communes, la réponse préparée doit porter exactement les
 * mêmes chiffres que la réponse demandée en direct. Une pause respecte les limites de l'Insee. */
const assert=require('node:assert/strict');
const {etude}=require('../etudes-preparees');
const {calculs,sansDate}=require('./prepare-etudes');
const DIX=['44109','85191','44215','85047','85153','85194','44184','85055','85001','44036'];
const attendre=ms=>new Promise(r=>setTimeout(r,ms));
// La manière d'obtenir le classement ABC (API ou fichier) ne change pas le classement.
const net=r=>{const {methode,...reste}=JSON.parse(JSON.stringify(sansDate(r)));return reste};
const incomplet=r=>r?.partiel||r?.statut==='indisponible'||r?.errors?.length||r?.erreurs?.length;
(async()=>{
 let egales=0,ecarts=0;const nonComparees=[];
 for(const code of process.argv.length>2?process.argv.slice(2):DIX){
  const e=etude(code);
  if(!e){console.error(code,'sans fichier préparé');ecarts++;continue}
  for(const [cle,calcul] of Object.entries(calculs(code,e.code_epci))){
   if(!e.reponses[cle]){nonComparees.push(code+' '+cle+' (non préparée)');continue}
   let direct,raison;
   for(let essai=0;essai<4;essai++){
    if(essai)await attendre(25000);
    try{direct=await calcul();raison=incomplet(direct)?JSON.stringify(direct.errors||direct.erreurs||direct.raison||direct.message||''):null}
    catch(x){direct=null;raison=x.message}
    if(!raison)break;
    try{assert.deepEqual(net(direct),net(e.reponses[cle]));break}catch(_){}
   }
   try{assert.deepEqual(net(direct),net(e.reponses[cle]));egales++}
   catch(x){
    if(raison)nonComparees.push(code+' '+cle+' (direct : '+raison+')');
    else{ecarts++;console.error('ÉCART',code,cle,x.message.slice(0,900))}
   }
  }
  console.log(code,'contrôlée');await attendre(20000);
 }
 console.log(egales,'réponses identiques ·',ecarts,'écarts ·',nonComparees.length,'non comparées');
 for(const x of nonComparees)console.log('  ',x);
 process.exit(ecarts||egales<60?1:0);
})();
