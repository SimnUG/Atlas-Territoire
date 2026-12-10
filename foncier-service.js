'use strict';
// Isoler la décompression, les calculs géométriques et SQLite du serveur des études.
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
if(!isMainThread){
 const engine=require('./recherche-parcelles-online');
 const listing=require('./recherche-parcelles-annonce');
 parentPort.on('message',async({op,input})=>{
  try{
   let value;
   if(op==='shapes')value=await engine.shapes(input);
   else if(op==='extract'){
    if(typeof input.url==='string')value=await listing.fromUrl(input.url);
    else if(typeof input.texte==='string'&&input.texte.trim().length>=8)
     value={statut:'lecture_texte',champs:listing.parseText(input.texte),source:'Texte collé',date:new Date().toISOString(),message:'Vérifiez les critères extraits avant la recherche.'};
    else throw Object.assign(Error('Collez le texte de la fiche du bien.'),{status:422});
   }else value=await engine.search(input);
   parentPort.postMessage({value});
  }catch(e){parentPort.postMessage({status:e.status||503,error:e.status?e.message:'Source cadastrale indisponible. Réessayez dans quelques instants.'})}
 });
}else{
 let worker=null,busy=false;
 const queue=[];
 function next(){
  if(busy||!queue.length)return;
  const item=queue.shift();
  if(item.cancelled){next();return}
  busy=true;
  const w=worker??=new Worker(__filename,{resourceLimits:{maxOldGenerationSizeMb:220,maxYoungGenerationSizeMb:20}});
  const stop=()=>finish({error:'Le calcul a été interrompu. Réduisez la zone ou relancez la recherche.',status:503},true);
  function finish(r,discard=false){
   clearTimeout(timer);
   w.removeListener('message',message);w.removeListener('error',stop);w.removeListener('exit',stop);
   if(discard){worker=null;void w.terminate()}else w.unref();
   busy=false;
   if(r.error)item.reject(Object.assign(Error(r.error),{status:r.status}));
   else item.resolve(r.value);
   next();
  }
  const message=r=>finish(r);
  const timer=setTimeout(stop,65000);
  w.ref();w.once('message',message);w.once('error',stop);w.once('exit',stop);
  w.postMessage({op:item.op,input:item.input});
 }
 function run(op,input,res){
  if(queue.length>=8)return Promise.reject(Object.assign(Error('Des recherches sont déjà en cours. Réessayez dans un instant.'),{status:429}));
  return new Promise((resolve,reject)=>{
   const item={op,input,resolve,reject};
   res?.once('close',()=>{item.cancelled=true;resolve(null)});
   queue.push(item);next();
  });
 }
 let communes=null;
 async function towns(){
  if(communes?.expires>Date.now())return communes.value;
  const data=await Promise.allSettled(['44','85'].map(async dep=>{
   const r=await fetch('https://geo.api.gouv.fr/departements/'+dep+'/communes?fields=nom,code,codesPostaux,centre&geometry=centre&format=json',{signal:AbortSignal.timeout(8500)});
   if(!r.ok)throw Error();
   return (await r.json()).filter(c=>c.code.startsWith(dep)&&c.centre?.coordinates).map(c=>({nom:c.nom,code:c.code,cp:c.codesPostaux,centre:c.centre.coordinates}));
  }));
  const items=data.flatMap(x=>x.value||[]);
  if(!items.length&&communes)return communes.value;
  const value={items,partiel:data.some(x=>x.status!=='fulfilled')};
  if(items.length)communes={value,expires:Date.now()+(value.partiel?60000:86400000)};
  return value;
 }
 module.exports={run,towns};
}
