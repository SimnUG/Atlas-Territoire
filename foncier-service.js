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
   else if(op==='maquette')value=await require('./maquette-3d-terrain').terrain(input);
   else if(op==='maquette-zone')value=await require('./maquette-3d-parcelles').zone(input);
   else if(op==='extract'){
    if(typeof input.url==='string')value=await listing.fromUrl(input.url,{cacheRecent:true});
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
 // L'attente de Fluximmo ne doit pas immobiliser le worker du cadastre.
 // Les contrôles de démarrage (sans requête utilisateur) n'utilisent aucun crédit.
 const cleFlux=process.env.FLUXIMMO_API_KEY?.trim();
 const lectureFlux=cleFlux&&require('./foncier-fluximmo').creerLecture({cle:cleFlux});
 async function run(op,input,res){
  if(op==='extract'&&typeof input?.url==='string'&&process.env.ATLAS_VEILLE_FLUX_URL){
   const fiche=await require('./foncier-veille-flux').rechercher(input.url);
   if(fiche||res?.destroyed)return fiche;
  }
  const resultat=await enfile(op,input,res);
  if(lectureFlux&&op==='extract'&&res&&!res.destroyed&&typeof input?.url==='string')
   return lectureFlux(input.url,resultat);
  return resultat;
 }
 function enfile(op,input,res){
  if(queue.length>=8)return Promise.reject(Object.assign(Error('Des recherches sont déjà en cours. Réessayez dans un instant.'),{status:429}));
  return new Promise((resolve,reject)=>{
   const item={op,input,resolve,reject};
   res?.once('close',()=>{item.cancelled=true;resolve(null)});
   queue.push(item);next();
  });
 }
 const disk=require('node:path').join(__dirname,'.foncier','communes.json');
 const fs=require('node:fs');
 let communes=null;
 try{
  const {value,expires}=JSON.parse(fs.readFileSync(disk,'utf8'));
  if(value?.items?.length)communes={value,expires};
 }catch{}
 let refresh=null;
 async function readTowns(){

  const data=await Promise.allSettled(['44','85'].map(async dep=>{
   const query='fields=nom,code,codesPostaux,centre&geometry=centre&format=json';
   for(const endpoint of ['departements/'+dep+'/communes?','communes?codeDepartement='+dep+'&']){
    try{
     const r=await fetch('https://geo.api.gouv.fr/'+endpoint+query,{signal:AbortSignal.timeout(6000)});
     if(!r.ok)continue;
     const rows=(await r.json()).filter(c=>c.code.startsWith(dep)&&c.centre?.coordinates).map(c=>({nom:c.nom,code:c.code,cp:c.codesPostaux,centre:c.centre.coordinates}));
     if(rows.length)return rows;
    }catch{}
   }
   throw Error('Département indisponible');
  }));
  const items=data.flatMap((x,i)=>x.value||communes?.value.items.filter(c=>c.code.startsWith(i?'85':'44'))||[]);
  const value={items,partiel:data.some(x=>x.status!=='fulfilled')};
  if(items.length){
   communes={value,expires:Date.now()+(value.partiel?60000:7*86400000)};
   try{
    fs.mkdirSync(require('node:path').dirname(disk),{recursive:true});
    fs.writeFileSync(disk,JSON.stringify(communes));
   }catch{}
  }
  return value;
 }
 async function towns(){
  if(communes?.expires>Date.now())return communes.value;
  refresh??=readTowns().finally(()=>{refresh=null});
  return communes?.value||refresh;
 }
 // Contrôle non bloquant sur l'instance déployée. Uniquement au premier
 // démarrage de cette révision et sans publier de données sur le bien.
 async function warm(){
  const rev=String(process.env.RENDER_GIT_COMMIT||'');
  if(!/^[a-f0-9]{40}$/i.test(rev))return;
  const marker=require('node:path').join(__dirname,'.foncier','ok-'+rev);
  if(fs.existsSync(marker))return;
  const [town,data]=await Promise.all([towns(),run('search',{type_bien:'maison',code_insee:'85081',surface_terrain:800,surface_habitable:100,limit:1})]);
  const ok=town.items.length>0&&data.candidats[0]?.composants?.[0]?.geometry;
  console.info('ATLAS-FONCIER',ok?'OK':'INCOMPLET','communes',town.items.length,'index',data.cadastre_importe,'DPE',data.diagnostics_lus,'liens',data.liaisons,'ms',data.duree_ms);
  if(process.env.ATLAS_RECETTE_RADAR_REVISION===rev&&process.env.ATLAS_RECETTE_RADAR_LISTE){
   const lecture=await run('extract',{url:process.env.ATLAS_RECETTE_RADAR_LISTE});
   const cible=process.env.ATLAS_RECETTE_RADAR_FICHE;
   const exemples=[...(cible?[{url:cible}]:[]),...(lecture?.annonces||[]).filter(a=>!cible||new URL(a.url).pathname!==new URL(cible).pathname)].slice(0,5);
   let confirmes=0;
   for(const annonce of exemples){
    const fiche=await run('extract',{url:annonce.url});
    const commune=town.items.find(t=>t.nom===fiche?.champs?.commune&&t.cp?.includes(String(fiche?.champs?.code_postal)));
    if(!commune)continue;
    const recherche=await run('search',{...fiche.champs,code_insee:commune.code,limit:10});
    if(recherche?.candidats?.length)confirmes++;
    if(cible===annonce.url)console.info('ATLAS-RECETTE-FICHE',recherche?.candidats?.length||0,'pistes',fiche.date_index?'index':'direct');
   }
   console.info('ATLAS-RECETTE-LIENS',lecture?.annonces?.length||0,'annonces',confirmes,'sur',exemples.length,'avec parcelles');
  }
  if(ok)fs.writeFileSync(marker,'ok');
  return !!ok;
 }
 module.exports={run,towns,warm};
}
