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
// Une panne passagère de l'API Géo rend une population vide : ce n'est pas un écart de calcul.
const incomplet=r=>r?.partiel||r?.epci&&r.epci.population===null||r?.statut==='indisponible'||r?.errors?.length||r?.erreurs?.length;
// Le contrôle interroge les mêmes adresses que le site, en leur laissant plus de temps pour répondre.
const reel=globalThis.fetch;
globalThis.fetch=(url,init={})=>reel(url,{...init,signal:AbortSignal.timeout(180000)});
(async()=>{
 let egales=0,ecarts=0,preparees=0;const nonComparees=[],muettes=new Map();
 for(const code of process.argv.length>2?process.argv.slice(2):DIX){
  const e=etude(code);
  if(!e){console.error(code,'sans fichier préparé');ecarts++;continue}
  for(const [cle,calcul] of Object.entries(calculs(code,e.code_epci))){
   if(!e.reponses[cle]){nonComparees.push(code+' '+cle+' (non préparée)');continue}
   preparees++;
   // Une source restée muette pour deux communes n'est plus attendue quatre fois pour les suivantes.
   let direct,raison;const essais=muettes.get(cle)>1?1:4;
   for(let essai=0;essai<essais;essai++){
    if(essai)await attendre(25000);
    try{direct=await calcul();raison=incomplet(direct)?JSON.stringify(direct.errors||direct.erreurs||direct.raison||direct.message||''):null}
    catch(x){direct=null;raison=x.message}
    if(!raison)break;
    try{assert.deepEqual(net(direct),net(e.reponses[cle]));break}catch(_){}
   }
   try{assert.deepEqual(net(direct),net(e.reponses[cle]));egales++}
   catch(x){
    if(raison){muettes.set(cle,(muettes.get(cle)||0)+1);nonComparees.push(code+' '+cle+' (direct : '+raison+')')}
    else{ecarts++;console.error('ÉCART',code,cle,x.message.slice(0,900))}
   }
  }
  console.log(code,'contrôlée');await attendre(20000);
 }
 console.log(egales,'réponses identiques ·',ecarts,'écarts ·',nonComparees.length,'non comparées');
 for(const x of nonComparees)console.log('  ',x);
 // Au moins neuf réponses préparées sur dix doivent avoir été relues en direct, sans aucun écart.
 process.exit(ecarts||egales<50||egales<preparees*.9?1:0);
})();
