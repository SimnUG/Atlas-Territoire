'use strict';
/* Historique local durable d'Atlas.
 * IndexedDB sur cet appareil, aucune date d'expiration fixée.
 * Les réponses API déjà consultées sont relues localement à la visite suivante.
 * Les cartes externes et les onglets jamais ouverts restent chargés normalement.
 */
(function(global){
 const DB='atlas-territoires-historique';
 const VER=2,STORE='recherches',RESP='reponses';
 const skip=new Set(['/api/etude-prete','/api/recherche','/api/analyse','/api/google-maps-config',
  '/api/health','/api/catalogue','/api/jeux-de-donnees','/api/batiments-import-status']);
 let opened=null,active=null,pending=new Set();
 const canUse=()=>typeof indexedDB!=='undefined';
 function openDB(){
  if(!canUse())return Promise.reject(Error('Historique indisponible sur ce navigateur'));
  if(opened)return opened;
  opened=new Promise((resolve,reject)=>{
   const req=indexedDB.open(DB,VER);
   req.onupgradeneeded=()=>{
    const db=req.result;
    if(!db.objectStoreNames.contains(STORE)){
     const entries=db.createObjectStore(STORE,{keyPath:'id'});
     entries.createIndex('by_date','visited');
    }
    if(!db.objectStoreNames.contains(RESP)){
     const responses=db.createObjectStore(RESP,{keyPath:'key'});
     responses.createIndex('by_entry','entryId');
     responses.createIndex('by_url','url');
    }else{
     const responses=req.transaction.objectStore(RESP);
     if(!responses.indexNames.contains('by_url'))responses.createIndex('by_url','url');
    }
   };
   req.onsuccess=()=>resolve(req.result);
   req.onerror=()=>reject(req.error||Error('Ouverture du stockage impossible'));
   req.onblocked=()=>reject(Error('Historique verrouillé par un autre onglet'));
  }).catch(e=>{opened=null;throw e});
  return opened;
 }
 async function transaction(mode,store,operation){
  const db=await openDB();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(store,mode);
   const request=operation(tx.objectStore(store));
   tx.oncomplete=()=>resolve(request?.result);
   tx.onerror=()=>reject(tx.error||Error('Erreur de stockage'));
   tx.onabort=()=>reject(tx.error||Error('Stockage interrompu'));
  });
 }
 // Onglets retirés du menu : une étude qui s'était arrêtée sur eux s'ouvre sur Focus commune.
 const RETIRES=new Set(['programmation','commercialisation']);
 const openable=item=>item&&RETIRES.has(item.lastTab)?{...item,lastTab:'focus-commune'}:item;
 const keyOf=(code,ban,address)=>{
  const c=String(code||'').trim().toUpperCase();
  if(!/^(?:\d{5}|2[AB]\d{3})$/.test(c))return null;
  const b=String(ban||'').trim();
  return c+':'+(b?'ban:'+b:'adresse:'+String(address||'').normalize('NFD')
   .replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' '));
 };
 const normalizeUrl=url=>{
  try{
   const u=new URL(String(url),global.location.href);
   if(u.origin!==global.location.origin||!u.pathname.startsWith('/api/')||skip.has(u.pathname))return null;
   // Liste annuelle complète utilisée pour le calcul de proximité. Ne pas
   // cloner ce flux dans le cache de préchargement ni dans IndexedDB.
   if(u.pathname==='/api/prix-dvf'&&u.searchParams.get('detail')==='ventes')return null;
   const p=[...u.searchParams.entries()].sort(([a,av],[b,bv])=>a.localeCompare(b)||av.localeCompare(bv));
   return u.pathname+'?'+new URLSearchParams(p);
  }catch(_){return null}
 };
 function isSavable(data){
  return data&&typeof data==='object'&&
   !data.erreur&&data.statut!=='indisponible'&&data.statut!=='invalide'&&data.statut!=='erreur'&&data.exhaustif!==false&&
   data.partiel!==true&&data.couverture!=='partielle'&&!data.erreurs_sources?.length;
 }
 async function list(){
  const data=await transaction('readonly',STORE,s=>s.getAll());
  return (data||[]).filter(entry=>entry.complete!==false)
   .sort((a,b)=>(b.visited||0)-(a.visited||0));
 }
 async function find(id){
  if(typeof id!=='string'||id.length>260)return null;
  return await transaction('readonly',STORE,s=>s.get(id))||null;
 }
 async function remember(loc,display){
  const id=keyOf(loc?.code_insee,loc?.ban_id,loc?.adresse||display);
  if(!id)return null;
  const old=await find(id);
  const item={
   id,adresse:String(loc?.adresse||display||old?.adresse||'').trim().slice(0,200),
   code_insee:loc.code_insee,commune:loc.commune||'',
   ban_id:loc.ban_id||'',code_postal:loc.code_postal||'',
   localisation:loc,created:old?.created||Date.now(),
   visited:Date.now(),lastTab:openable(old)?.lastTab||'focus-commune',
   complete:old?.complete===true,preloadProblems:old?.preloadProblems||[]
  };
  await transaction('readwrite',STORE,s=>s.put(item));
  active=id;
  return item;
 }
 async function markComplete(issues=[],timings=[]){
  if(!active)return;
  const item=await find(active);
  if(!item)return;
  item.complete=true;
  item.preloadProblems=Array.isArray(issues)?issues.slice(0,40):[];
  item.preloadedAt=Date.now();
  item.chargement=Array.isArray(timings)?timings.slice(0,50):[];
  await transaction('readwrite',STORE,s=>s.put(item));
 }
 async function rememberTab(tab){
  if(!active||!/^[a-z-]{2,40}$/.test(String(tab)))return;
  const item=await find(active);
  if(!item)return;
  item.lastTab=tab;
  await transaction('readwrite',STORE,store=>store.put(item));
 }
 async function activateSaved(id){
  const item=await find(id);
  if(!item||!item.localisation?.code_insee)return null;
  active=item.id;
  item.visited=Date.now();
  await transaction('readwrite',STORE,s=>s.put(item));
  return openable(item);
 }
 // Les anciennes versions conservaient aussi les tableaux entièrement
 // vides. Les écarter à la lecture sans supprimer les études de cet appareil.
 function legacyInseeFigures(data){
  const numeric=row=>Number.isFinite(row?.value);
  return Object.values(data.sections||{}).some(s=>Object.values(s||{}).some(area=>area?.rows?.some(numeric)))||
   Object.values(data.series||{}).some(series=>series?.some(numeric))||
   Object.values(data.concentration||{}).some(area=>Object.values(area||{}).some(numeric))||
   Number.isFinite(data.median?.annual)||Object.values(data.composition||{}).some(Number.isFinite)||
   Object.values(data.profiles||{}).some(profile=>
    Object.values(profile?.deciles||{}).some(d=>Number.isFinite(d?.monthly))||
    Object.values(profile?.composition||{}).some(Number.isFinite));
 }
 // Une étude enregistrée garde ses chiffres, sauf s'ils portent une erreur
 // corrigée les 22 et 29 décembre 2026 : seule la réponse concernée est relue.
 function beforeCorrection(url,data){
  if(url.startsWith('/api/contexte-foncier?'))return !data.risques;
  if(url.startsWith('/api/parc-social-rpls?'))return !!data.occupation&&!('association' in data.occupation);
  if(url.startsWith('/api/parc-social-rpls-points?'))return data.statut==='limite'||!data.millesime;
  if(url.startsWith('/api/revenus-insee?'))return !!data.median&&!data.median.annee;
  if(/^\/api\/prix-dvf(?:-epci)?\?/.test(url))return data.periodes?.[2021]==='semestre_2';
  if(url.startsWith('/api/logements-detail?')){
   const pieces=data.commune?.pieces;
   return Array.isArray(pieces)&&pieces.length>0&&!pieces.some(p=>parseInt(p?.piece,10)>=5);
  }
  if(url.startsWith('/api/elections-officielles?'))return !data.nuances_departement_2026;
  if(url.startsWith('/api/equipements-bpe?'))return !!data.types?.some(t=>/^Type /.test(t.label||''));
  if(url.startsWith('/api/focus-commune?'))return JSON.stringify(data.boards||[]).includes('"label":"Suroccupation"');
  if(url.startsWith('/api/migrations-detail-insee?'))return !!data.profilsParOrigine&&!data.noms;
  if(url.startsWith('/api/permis-sitadel?'))
   return !('edition' in data)||Array.isArray(data.dossiers)&&data.dossiers.some(d=>/\u00c3\u0082\u00c2/.test((d?.adresse||'')+(d?.demandeur||'')));
  return false;
 }
 function usableResponse(url,data){
  if(!isSavable(data))return false;
  if(/^\/api\/(?:population|familles|emploi|salaires|revenus)-insee\?/.test(url)&&
    (data.errors?.length||!legacyInseeFigures(data)))return false;
  if(/^\/api\/prix-dvf(?:-epci)?\?/.test(url)){
   const code=new URL(url,global.location.href).searchParams.get('code_insee');
   if(data.code_insee!==code||data.erreurs?.length)return false;
   if(url.startsWith('/api/prix-dvf?')&&!data.note_dvf&&
     (data.ventes_geolocalisees_partielles||data.total_ventes>data.ventes?.length||
      data.limite_par_annee!=null))return false;
  }
  if(beforeCorrection(url,data))return false;
  if(url.startsWith('/api/profil-administratif?')&&
    (!data.commune?.code||!data.epci?.code))return false;
  return true;
 }
 // Partage entre recherches d'une même commune uniquement : jamais les
 // diagnostics liés à une adresse, aux coordonnées ou à une parcelle.
 const SHAREABLE=new Set([
  '/api/profil-administratif','/api/population-insee','/api/familles-insee',
  '/api/emploi-insee','/api/salaires-insee','/api/revenus-insee',
  '/api/migrations-insee','/api/migrations-melodi','/api/migrations-detail-insee',
  '/api/logements-insee-complet','/api/logements-detail','/api/etude-complements',
  '/api/parc-social-rpls','/api/parc-social-rpls-points','/api/loi-sru',
  '/api/zonage-abc','/api/loyers','/api/loyers-epci','/api/loyers-rendement',
  '/api/prix-dvf','/api/prix-dvf-epci','/api/batiments-bdnb',
  '/api/permis-sitadel','/api/elections-officielles',
  '/api/elections-bureaux','/api/elections-persona-insee'
 ]);
 function shareable(urlKey){
  try{
   const u=new URL(urlKey,global.location.href);
   const programme=u.pathname==='/api/indicateurs'&&u.searchParams.get('vue')==='programmation';
   if((!programme&&!SHAREABLE.has(u.pathname))||(u.pathname==='/api/prix-dvf'&&u.searchParams.get('detail')==='ventes'))return false;
   if(!/^(?:\d{5}|2[AB]\d{3})$/i.test(u.searchParams.get('code_insee')||''))return false;
   return !['adresse','ban_id','lon','lat','latitude','longitude','parcelle','id'].some(x=>u.searchParams.has(x));
  }catch(_){return false}
 }
 async function savedResponse(entryId,urlKey){
  const own=await transaction('readonly',RESP,s=>s.get(entryId+'|'+urlKey));
  if(own)return own;
  if(!shareable(urlKey))return null;
  // Un ancien projet de la même commune détient déjà cette réponse :
  // la restituer directement sans refaire l'appel INSEE/DVF/BDNB.
  const shared=await transaction('readonly',RESP,s=>s.index('by_url').get(urlKey));
  // Une analyse historique conserve ses réponses indéfiniment, mais une
  // NOUVELLE adresse ne doit pas reprendre des statistiques devenues
  // trop anciennes : vérifier leur fraîcheur avant réutilisation.
  return shared&&Number.isFinite(shared.saved)&&Date.now()-shared.saved<7*86400000?shared:null;
 }
 async function saveResponse(entryId,urlKey,data){
  if(!entryId||!usableResponse(urlKey,data))return;
  const key=entryId+'|'+urlKey;
  await transaction('readwrite',RESP,s=>s.put({
   key,entryId,url:urlKey,data,saved:Date.now()
  }));
 }
 // Réponses déjà enregistrées pour l'étude ouverte : elle garde ses chiffres.
 async function propres(){
  if(!active)return [];
  const id=active,rows=await transaction('readonly',RESP,s=>s.index('by_entry').getAll(IDBKeyRange.only(id)));
  return (rows||[]).filter(r=>usableResponse(r.url,r.data)).map(r=>[r.url,r.data]);
 }
 // Garder en une fois les réponses reçues ensemble, sans remplacer celles de l'étude.
 async function garder(entrees){
  const id=active;if(!id)return;
  const lignes=entrees.map(([url,data])=>[normalizeUrl(url),data]).filter(([url,data])=>url&&usableResponse(url,data)&&JSON.stringify(data).length<=1024*1024);
  const db=await openDB();
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(RESP,'readwrite'),magasin=tx.objectStore(RESP);
   for(const [url,data] of lignes)magasin.put({key:id+'|'+url,entryId:id,url,data,saved:Date.now()});
   tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });
 }
 async function remove(id){
  const db=await openDB();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction([STORE,RESP],'readwrite');
   tx.objectStore(STORE).delete(id);
   const ix=tx.objectStore(RESP).index('by_entry');
   const cursor=ix.openCursor(IDBKeyRange.only(id));
   cursor.onsuccess=()=>{
    const c=cursor.result;
    if(c){c.delete();c.continue()}
   };
   tx.oncomplete=()=>{if(active===id)active=null;resolve()};
   tx.onerror=()=>reject(tx.error||Error('Suppression impossible'));
  });
 }
 async function removeAll(){
  const db=await openDB();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction([STORE,RESP],'readwrite');
   tx.objectStore(STORE).clear();tx.objectStore(RESP).clear();
   tx.oncomplete=()=>{active=null;resolve()};
   tx.onerror=()=>reject(tx.error||Error('Effacement impossible'));
  });
 }
 async function count(id){
  return await transaction('readonly',RESP,s=>s.index('by_entry').count(id));
 }
 async function storageStatus(){
  try{
   const estimated=await global.navigator.storage?.estimate?.();
   const persistent=await global.navigator.storage?.persisted?.();
   return {persisted:!!persistent,usage:estimated?.usage||null,quota:estimated?.quota||null};
  }catch(_){return {persisted:false,usage:null,quota:null}}
 }
 async function requestPersistence(){
  try{return !!await global.navigator.storage?.persist?.()}catch(_){return false}
 }
 function track(p){
  pending.add(p);
  p.catch(e=>{global.dispatchEvent(new CustomEvent('atlas-history-error',{detail:String(e?.message||e)}))})
   .finally(()=>pending.delete(p));
 }
 // Capture aussi les fetch effectués directement par d'autres onglets :
 // BDNB, DVF, ADEME, etc. Sans modification du format des réponses.
 const nativeFetch=global.fetch.bind(global);
 const PRELOAD_CACHE='atlas-preload-v1',PRELOAD_MANIFEST='atlas-preload-manifest';
 // Les réponses officielles obtenues à 100 % sont déjà sur disque.
 // Rejouer ces réponses dans les onglets, sans deuxième requête réseau.
 let preloadManifest=null;
 try{
  const saved=JSON.parse(global.sessionStorage.getItem(PRELOAD_MANIFEST)||'null');
  if(saved&&Date.now()-saved.at<45*60*1000&&Array.isArray(saved.urls))
   preloadManifest=new Set(saved.urls);
 }catch(_){}
 global.fetch=async function(input,init){
  const method=(init?.method||input?.method||'GET').toUpperCase();
  const url=normalizeUrl(typeof input==='string'||input instanceof URL?input:input?.url);
  const entryId=active;
  if(method==='GET'&&url&&preloadManifest?.has(url)){
   try{
    const cache=await global.caches.open(PRELOAD_CACHE);
    const cached=await cache.match(new Request(url));
    if(cached?.ok&&usableResponse(url,await cached.clone().json())){
     return cached.clone();
    }
   }catch(error){console.warn('[Atlas] Préchargement local inaccessible',error)}
  }
  if(!entryId||method!=='GET'||!url)return nativeFetch(input,init);
  try{
   const cached=await savedResponse(entryId,url);
   if(cached&&usableResponse(url,cached.data)){
    // Conserver une copie indépendante au nom du nouveau projet afin
    // que la suppression d'une autre recherche n'efface pas ses données.
    if(cached.entryId!==entryId)track(saveResponse(entryId,url,cached.data));
    return new Response(JSON.stringify(cached.data),{
     status:200,headers:{'Content-Type':'application/json; charset=utf-8',
      'X-Atlas-Historique':cached.entryId===entryId?'HIT':'COMMUNE'}
    });
   }
  }catch(_){/* IndexedDB indisponible : retour au réseau normal */}
  const response=await nativeFetch(input,init);
  if(response.ok){
   // Sauvegarder seulement les petites réponses : les grands jeux DVF,
   // BDNB, RPLS et migrations ne doivent jamais saturer IndexedDB/RAM.
   // Le flux cloné est interrompu dès 1 Mo, sans assembler de JSON géant.
   const MAX_CACHE_BYTES=1024*1024;
   const contentLength=Number(response.headers.get('content-length')||0);
   if(!contentLength||contentLength<=MAX_CACHE_BYTES){
    const cloned=response.clone();
    track((async()=>{
     if(!cloned.body?.getReader)return;
     const reader=cloned.body.getReader();
     let length=0,chunks=[],oversized=false;
     try{
      while(true){
       const part=await reader.read();
       if(part.done)break;
       length+=part.value.byteLength;
       if(length>MAX_CACHE_BYTES){oversized=true;break}
       chunks.push(part.value);
      }
     }finally{
      if(oversized)await reader.cancel().catch(()=>{});
      reader.releaseLock();
     }
     if(oversized)return;
     const bytes=new Uint8Array(length);
     let offset=0;
     for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
     chunks=[];
     const data=JSON.parse(new TextDecoder().decode(bytes));
     await saveResponse(entryId,url,data);
    })().catch(()=>{}));
   }
  }
  return response;
 };
 global.AtlasHistorique={
  list,find,remember,propres,garder:e=>track(garder(e)),markComplete,rememberTab,activateSaved,remove,removeAll,count,storageStatus,requestPersistence,
  flush:async()=>Promise.allSettled([...pending]),
  get active(){return active},
  keyOf,openable,normalizeUrl,shareable,usableResponse
 };
})(window);
