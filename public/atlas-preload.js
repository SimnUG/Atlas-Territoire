'use strict';
/* Préchargement avant affichage d'une étude Atlas Territoires.
 * La progression est fondée sur le nombre réel de tâches terminées.
 * Aucun pourcentage artificiel, aucune valeur estimée.
 */
(function(){
 const $=id=>document.getElementById(id);
 const params=new URLSearchParams(location.search);
 const requested=(params.get('adresse')||'').trim();

 const selectedCode=(params.get('code_insee')||'').trim().toUpperCase();
 const selectedBan=(params.get('ban_id')||'').trim();
 const history=window.AtlasHistorique;
 const done=new Set(),problems=[],timings=[],preloadedUrls=new Set();
 const CACHE_NAME='atlas-preload-v1',MANIFEST='atlas-preload-manifest';
 let preloadCache=null;
 let tasks=[],completed=0,stopped=false,locationData=null,historyEntry=null,phase='initialisation';
 const percent=()=>tasks.length<=2?Math.min(6,completed*3):Math.min(99,Math.floor(completed/tasks.length*100));
 function setTitle(t){$('progressHeadline').textContent=t}
 function status(t){$('progressMessage').textContent=t}
 function update(){
  const p=phase==='complete'&&problems.length===0?100:percent();
  $('progressBar').style.width=p+'%';
  $('progressBar').setAttribute('aria-valuenow',String(p));
  $('progressPercent').textContent=p+' %';
  $('progressCount').textContent=completed+' / '+tasks.length+' vérifications terminées';
  $('progressErrors').textContent=problems.length?
   problems.length+' rubrique'+(problems.length>1?'s':'')+' non disponible'+(problems.length>1?'s':'')+' auprès des sources officielles.':'';
 }
 function add(id,label,url,timeout=90000,validate=null){
  if(tasks.some(x=>x.id===id))return;
  tasks.push({id,label,url,timeout,validate});
 }
 const canonical=url=>{
  const u=new URL(url,location.origin);
  const pairs=[...u.searchParams.entries()].sort(([ak,av],[bk,bv])=>ak.localeCompare(bk)||av.localeCompare(bv));
  return u.pathname+(pairs.length?'?'+new URLSearchParams(pairs):'');
 };
 async function request(url,timeout=90000,preloadOnly=false){
  if(preloadOnly){
   // Une recherche répétée sur cette commune réutilise la réponse déjà
   // vérifiée au lieu de retélécharger de volumineux fichiers INSEE/DVF.
   try{
    const previous=JSON.parse(sessionStorage.getItem(MANIFEST)||'null');
    const key=canonical(url);
    if(previous?.code===locationData?.code_insee&&
       Date.now()-previous.at<45*60*1000&&previous.urls?.includes(key)){
     if(!preloadCache)preloadCache=await caches.open(CACHE_NAME);
     const hit=await preloadCache.match(new Request(key));
     if(hit?.ok){
      preloadedUrls.add(key);
      return {preloaded:true};
     }
    }
   }catch(error){console.warn('[Atlas] Cache de préchargement non réutilisable',error)}
  }
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{
   const response=await fetch(url,{headers:{Accept:'application/json'},signal:controller.signal});
   if(!response.ok)throw Error('HTTP '+response.status);
   if(preloadOnly){
    // Sauvegarder la réponse complète et pas seulement contrôler son statut.
    // Les gros jeux DVF/BDNB/MIGCOM passent par CacheStorage (sur disque),
    // sans matérialiser tous leurs objets JavaScript en mémoire.
    if(!preloadCache)preloadCache=await caches.open(CACHE_NAME);
    const key=canonical(url);
    const saved=preloadCache.put(new Request(key),response.clone()).then(()=>null,error=>error);
    let first='',bytes=0,large=false;
    if(response.body?.getReader){
     const reader=response.body.getReader(),decoder=new TextDecoder();
     try{
      while(true){
       const part=await reader.read();
       if(part.done)break;
       bytes+=part.value.byteLength;
       if(!large&&bytes<=128*1024)first+=decoder.decode(part.value,{stream:true});
       else{large=true;first=''}
      }
     }finally{reader.releaseLock()}
     if(!large)first+=decoder.decode();
    }else{
     first=await response.text();
     large=first.length>128*1024;
    }
    const saveError=await saved;
    if(saveError)throw Error('Stockage local indisponible : '+(saveError.message||saveError));
    // Ne jamais déclarer une erreur officielle comme un succès à 100 %.
    let payload=null;
    if(!large){
     payload=JSON.parse(first);
     if(!payload||payload.statut==='indisponible'||payload.statut==='invalide'||
        payload.statut==='erreur'||payload.erreur||payload.exhaustif===false)
      {
       await preloadCache.delete(new Request(key)).catch(()=>{});
       throw Error(payload?.erreur||payload?.raison||'Données officielles indisponibles');
      }
    }
    await saved;
    preloadedUrls.add(key);
    return payload||{preloaded:true};
   }
   const payload=await response.json();
   if(!payload||payload.statut==='indisponible'||payload.statut==='invalide'||payload.erreur)
    throw Error(payload?.erreur||payload?.raison||'Données officielles indisponibles');
   return payload;
  }finally{clearTimeout(timer)}
 }
 // Les mêmes URL sont utilisées par le tableau de bord : une fois
 // préchargées, les réponses sont reprises depuis CacheStorage sans nouvel appel.
 function createTasks(){
  tasks=[
   {id:'localisation',label:'Adresse et code INSEE identifiés'},
   {id:'administratif',label:'Commune et intercommunalité vérifiées'}
  ];
  completed=0;update();
 }
 function buildDataTasks(admin){
  const loc=locationData,code=loc.code_insee,e=admin?.epci?.code||'';
  const base='code_insee='+encodeURIComponent(code);
  const epci=/^[0-9]{9}$/.test(e)?'&code_epci='+encodeURIComponent(e):'';
  const overview=new URLSearchParams({code_insee:code,adresse:loc.adresse||requested,
   code_postal:loc.code_postal||'',ban_id:loc.ban_id||''});
  add('indicateurs','Indicateurs généraux et étude de marché','/api/indicateurs?'+overview,55000);
  add('complements','Compléments territoriaux','/api/etude-complements?'+base,33000);
  add('population','Population INSEE','/api/population-insee?'+base+epci,48000);
  add('familles','Familles et ménages INSEE','/api/familles-insee?'+base+epci,60000);
  add('emploi','Emploi et activité INSEE','/api/emploi-insee?'+base+epci,62000);
  const sal=new URLSearchParams({code_insee:code});
  if(epci)sal.set('code_epci',e);
  const dep=admin?.departement?.code||admin?.commune?.code_departement||'';
  if(/^(?:[0-9]{2,3}|2[AB])$/i.test(dep))sal.set('code_departement',dep);
  add('salaires','Salaires nets INSEE','/api/salaires-insee?'+sal,83000);
  add('revenus','Revenus disponibles et niveaux de vie','/api/revenus-insee?'+base,87000);
  add('migrations','Migrations résidentielles INSEE','/api/migrations-insee?'+base,90000);
  add('migrations-melodi','Flux migratoires complémentaires','/api/migrations-melodi?'+base,20000);
  add('migrations-detail','Profils détaillés des migrations','/api/migrations-detail-insee?'+base,210000);
  add('elections','Résultats électoraux officiels','/api/elections-officielles?'+base,18000);
  add('elections-persona','Portrait communal et Personae','/api/elections-persona-insee?'+base,39000);
  add('elections-bureaux','Résultats par bureau de vote','/api/elections-bureaux?'+base,105000);
  add('equipements','Équipements et transports BPE','/api/equipements-bpe?'+base,33000);
  const housing=new URLSearchParams({code_insee:code,nom_commune:loc.commune||''});
  if(epci){housing.set('code_epci',e);if(admin?.epci?.nom)housing.set('nom_epci',admin.epci.nom)}
  add('logements-insee','Logements INSEE et typologies','/api/logements-insee-complet?'+housing,65000);
  add('logements-detail','Parc et caractéristiques des logements','/api/logements-detail?'+base,65000);
  add('social','Parc locatif social RPLS','/api/parc-social-rpls?'+base,32000);
  add('social-points','Localisation du parc social','/api/parc-social-rpls-points?'+base,90000);
  add('sru','Loi SRU','/api/loi-sru?'+base,32000);
  add('zonage','Zonage ABC','/api/zonage-abc?'+base,45000);
  add('permis','Permis de construire Sitadel','/api/permis-sitadel?'+base,115000);
  add('prix','Prix immobiliers DVF','/api/prix-dvf?'+base,125000);
  add('prix-epci','Prix DVF à l’échelle intercommunale','/api/prix-dvf-epci?'+base,195000);
  add('loyers','Loyers du parc privé','/api/loyers?'+base,60000);
  add('loyers-historique','Évolution des loyers','/api/loyers?historique=1&'+base,115000);
  add('loyers-epci','Loyers intercommunaux','/api/loyers-epci?'+base,90000);
  add('loyers-epci-historique','Historique intercommunal des loyers','/api/loyers-epci?historique=1&'+base,120000);
  add('rendement','Rendement locatif','/api/loyers-rendement?'+base,90000);
  if(Number.isFinite(loc.longitude)&&Number.isFinite(loc.latitude))
   add('contexte','Urbanisme et risques de l’adresse',
    '/api/contexte-foncier?'+base+'&lon='+loc.longitude+'&lat='+loc.latitude,24000);
  // BDNB est conservé dans le préchargement lorsqu’il constitue une donnée
  // des onglets disponibles, même si les fichiers peuvent être volumineux.
  add('batiments','Bâtiments et DPE','/api/batiments-bdnb?'+base,145000);
  update();
 }
 function completeLightTask(id){
  if(done.has(id))return;
  const item=tasks.find(t=>t.id===id);if(!item)return;
  done.add(id);completed++;
  const element=document.createElement('li');
  element.textContent='Terminé — '+item.label;
  element.className='step-ok';
  $('progressSteps').prepend(element);
  timings.push({id,label:item.label,secondes:0,statut:'disponible'});
  update();
 }
 async function run(task){
  if(stopped||done.has(task.id)||!task.url)return;
  const started=performance.now();
  status('Recherche : '+task.label);
  const row=$('progressSteps');
  const el=document.createElement('li');
  el.textContent='En cours — '+task.label;
  row.prepend(el);
  // Les erreurs 4xx et les requêtes très longues ne doivent pas être
  // répétées automatiquement : auparavant un échec pouvait coûter
  // deux fois 255 secondes sans amélioration possible.
  let ok=false,lastError=null;
  for(let attempt=0;attempt<(task.timeout>=45000?1:2)&&!ok;attempt++){
   try{
    const data=await request(task.url,task.timeout,true);
    if(task.validate&&!task.validate(data))throw Error('Réponse incomplète');
    ok=true;
   }catch(e){
    lastError=e;
    if(/HTTP 4\d\d/.test(String(e.message||e)))break;
    // Réessayer seulement les appels courts en erreur réseau/serveur.
   }
  }
  const elapsed=Math.round((performance.now()-started)/1000);
  if(ok){
   el.textContent='Terminé — '+task.label+' ('+elapsed+' s)';
   el.className='step-ok';
  }else{
   const reason=String(lastError?.message||lastError||'Source indisponible');
   problems.push({label:task.label,reason,secondes:elapsed});
   el.textContent='Indisponible — '+task.label+' ('+elapsed+' s)';
   el.className='step-error';
  }
  timings.push({id:task.id,label:task.label,secondes:elapsed,statut:ok?'disponible':'indisponible'});
  console.info('[Atlas] Préchargement',task.id,elapsed+' s',ok?'OK':'Indisponible');
  done.add(task.id);completed++;update();
 }
 async function pool(){
  // Deux files indépendantes : les archives nationales et agrégations
  // intercommunales ne monopolisent plus tous les créneaux réservés aux
  // statistiques INSEE ordinaires. Aucune rubrique n'est supprimée.
  const heavyIds=new Set(['migrations-detail','prix-epci','batiments','prix','permis']);
  const queued=tasks.filter(t=>t.url&&!done.has(t.id));
  const heavy=queued.filter(t=>heavyIds.has(t.id));
  const ordinary=queued.filter(t=>!heavyIds.has(t.id));
  async function lane(queue,workers){
   let i=0;
   await Promise.all(Array.from({length:Math.min(workers,queue.length)},async()=>{
    while(i<queue.length&&!stopped){
     await run(queue[i++]);
    }
   }));
  }
  await Promise.all([lane(heavy,1),lane(ordinary,2)]);
 }
 function goDashboard(){
  const next=new URLSearchParams({adresse:locationData?.adresse||requested,
   code_insee:locationData?.code_insee||selectedCode});
  if(locationData?.ban_id)next.set('ban_id',locationData.ban_id);
  if(historyEntry?.id)next.set('historique',historyEntry.id);
  location.replace('/choix-etude.html?'+next);
 }
 async function start(){
  if(!requested){location.replace('/');return}
  $('progressAddress').textContent=requested;
  createTasks();
  setTitle('Identification du territoire');
  try{
   phase='localisation';
   status('Identification de l’adresse et de la commune…');
   const geoQuery=new URLSearchParams({adresse:requested});
   if(/^(?:\d{5}|2[AB]\d{3})$/.test(selectedCode))geoQuery.set('code_insee',selectedCode);
   if(selectedBan&&selectedCode)geoQuery.set('ban_id',selectedBan);
   // Si l'utilisateur a sélectionné une suggestion BAN officielle,
   // sa localisation a déjà été obtenue sur l'accueil. Pas de deuxième
   // requête réseau. Une entrée absente/ancienne est toujours regéocodée.
   let selectedLocation=null;
   try{
    const memo=JSON.parse(sessionStorage.getItem('atlas-localisation-prechargee')||'null');
    sessionStorage.removeItem('atlas-localisation-prechargee');
    if(memo&&memo.search===requested&&
       Date.now()-memo.at<5*60*1000&&
       memo.localisation?.code_insee===selectedCode&&
       (!selectedBan||memo.localisation?.ban_id===selectedBan)&&
       Number.isFinite(memo.localisation?.longitude)&&
       Number.isFinite(memo.localisation?.latitude)){
      selectedLocation=memo.localisation;
    }
   }catch(_){}
   if(selectedLocation)locationData=selectedLocation;
   else{
    const geo=await request('/api/analyse?'+geoQuery,25000);
    locationData=geo.localisation;
   }
   if(!locationData?.code_insee)throw Error('Code INSEE introuvable pour cette adresse');
   $('progressAddress').textContent=locationData.adresse||requested;
   completeLightTask('localisation');
   // La sauvegarde est souhaitable, mais le refus d'IndexedDB ne doit
   // jamais rendre la recherche territoriale inaccessible.
   if(history){
    try{
     historyEntry=await history.remember(locationData,requested);
     Promise.resolve(history.requestPersistence()).catch(()=>{});
    }catch(e){
     historyEntry=null;
     // L'historique est facultatif : son quota ne doit pas faire échouer
     // une étude dont les réponses sont effectivement en cache.
     console.warn('[Atlas] Historique indisponible :',e);
    }
   }else console.warn('[Atlas] Historique du navigateur non disponible');
   phase='administratif';
   status('Identification de la commune et de l’intercommunalité…');
   let admin=null;
   // L'API Géo peut échouer indépendamment des autres données INSEE.
   // Deux essais courts évitent de bloquer la barre pendant 105 secondes.
   for(let attempt=0;attempt<2;attempt++){
    try{
     const answer=await request('/api/profil-administratif?code_insee='+
      encodeURIComponent(locationData.code_insee),14000,true);
     if(answer?.commune?.code===locationData.code_insee)admin=answer;
     if(admin?.epci?.code)break;
    }catch(e){console.warn('[Atlas] Référentiel administratif :',e.message)}
   }
   if(!admin?.commune?.code){
    admin={commune:{code:locationData.code_insee,nom:locationData.commune||''},epci:null};
    problems.push({label:'Référentiel administratif',
     reason:'Le référentiel communal ne répond pas. Les données EPCI seront réessayées dans le tableau de bord.'});
   }else if(!admin.epci?.code){
    problems.push({label:'Intercommunalité',
     reason:'Code EPCI non obtenu. Les rubriques communales restent consultables.'});
   }
   completeLightTask('administratif');
   phase='statistiques';
   buildDataTasks(admin);
   setTitle('Chargement complet des études');
   status('Récupération des statistiques des différentes rubriques avant affichage…');
   await pool();
   // Le manifeste n'est utilisable que pour CETTE recherche et une durée
   // limitée ; les erreurs ne sont jamais enregistrées comme données prêtes.
   sessionStorage.setItem(MANIFEST,JSON.stringify({
    code:locationData.code_insee,at:Date.now(),urls:[...preloadedUrls]
   }));
   if(historyEntry&&history){
    try{
     // Ne jamais attendre la copie intégrale des réponses avant l'ouverture
     // des études : les grandes réponses restent lisibles depuis le serveur.
     // Une opération IndexedDB légère suffit à marquer cette recherche.
     Promise.resolve(history.markComplete(problems,timings)).catch(e=>console.warn('[Atlas] Historique non finalisé',e));
    }catch(e){
     console.warn('[Atlas] Historique non finalisé (navigation maintenue) :',e);
    }
   }
   phase='complete';
   if(problems.length){
   }
   if(problems.length){
    setTitle('Certaines données ne sont pas encore disponibles');
    status('Des sources officielles n’ont pas répondu. Vous pouvez réessayer les sources indisponibles ou ouvrir les études avec les données prêtes.');
    $('retryButton').hidden=false;
    $('fallbackButton').hidden=false;
    $('retryButton').onclick=()=>location.reload();
    $('fallbackButton').onclick=goDashboard;
    update();
    return;
   }
   phase='complete';update();
   status('Toutes les données de l’étude ont été récupérées et conservées pour leur affichage.');
   goDashboard();
  }catch(e){
   setTitle('Chargement interrompu');
   status(String(e.message||e));
   $('retryButton').hidden=false;
   $('fallbackButton').hidden=!locationData;
   $('retryButton').onclick=()=>location.reload();
   $('fallbackButton').onclick=goDashboard;
  }
 }
 start();
})();