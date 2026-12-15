'use strict';
// Les templates HTML restent inertes jusqu'à la première utilisation.
// Une seule promesse par ressource, également partagée avec les exports.
(function(global){
 const dependencies={
  familles:['population'],emploi:['population'],salaires:['population'],revenus:['population'],
  elections:['cartes','population','emploi'],equipements:['cartes'],social:['cartes'],
  permis:['cartes'],prix:['cartes'],batiments:['cartes'],
  focus:['contexte-marche'],risques:['contexte-marche'],artificialisation:['contexte-marche']
 };
 const loaded=new Map(),bundles=new Map(),ready=new Set();
 function resource(node){
  const script=node.tagName==='SCRIPT';
  const src=node.getAttribute(script?"src":"href");
  if(loaded.has(src))return loaded.get(src);
  const task=new Promise((resolve,reject)=>{
   const el=document.createElement(script?'script':'link');
   if(script){el.async=false;el.src=src}
   else{el.rel='stylesheet';el.href=src}
   el.onload=()=>resolve();
   el.onerror=()=>{
    el.remove();loaded.delete(src);
    reject(Error('Chargement impossible de '+new URL(src,document.baseURI).pathname));
   };
   document.head.append(el);
  });
  loaded.set(src,task);
  return task;
 }
 function load(key){
  if(bundles.has(key))return bundles.get(key);
  const template=document.getElementById('assets-'+key);
  const work=(dependencies[key]||[]).map(load);
  if(template)work.push(...Array.from(template.content.querySelectorAll('script,link'),resource));
  if(!work.length)ready.add(key);
  const task=Promise.all(work).then(()=>{ready.add(key)}).catch(e=>{bundles.delete(key);throw e});
  bundles.set(key,task);
  return task;
 }
 global.AtlasAssets={load,ready:key=>ready.has(key)};
 global.AtlasLoadMaps=()=>load('cartes');
 global.AtlasLoadPdfAssets=({capture=false}={})=>Promise.all([load('pdf'),capture?load('capture'):null]);
})(window);
