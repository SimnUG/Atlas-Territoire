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
 const done=new Set(),problems=[],timings=[];
 let tasks=[],completed=0,stopped=false,locationData=null,historyEntry=null,phase='initialisation';
 const percent=()=>tasks.length?Math.round(completed/tasks.length*100):0;
 function setTitle(t){$('progressHeadline').textContent=t}
 function status(t){$('progressMessage').textContent=t}
 function update(){
  const p=Math.min(100,percent());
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
 async function request(url,timeout=90000,preloadOnly=false){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeout);
  try{
   const response=await fetch(url,{headers:{Accept:'application/json'},signal:controller.signal});
   if(!response.ok)throw Error('HTTP '+response.status);
   // Les tableaux DVF, BDNB et les migrations peuvent dépasser plusieurs Mo.
   // Le préchargement n'utilise pas leurs objets JavaScript : lire le flux
   // progressivement évite de doubler la mémoire à chaque requête.
   if(preloadOnly&&response.body?.getReader){
    const reader=response.body.getReader(),decoder=new TextDecoder();
    let preview='',bytes=0,tooLarge=false;
    try{
     while(true){
      const chunk=await reader.read();
      if(chunk.done)break;
      bytes+=chunk.value.byteLength;
      if(!tooLarge&&bytes<=128*1024)preview+=decoder.decode(chunk.value,{stream:true});
      else{tooLarge=true;preview=''}
     }
    }finally{reader.releaseLock()}
    if(!tooLarge){
     const payload=JSON.parse(preview+decoder.decode());
     if(!payload||payload.statut==='indisponible'||payload.statut==='invalide'||payload.erreur)
      throw Error(payload?.erreur||payload?.raison||'Données officielles indisponibles');
     return payload;
    }
    return {preloaded:true};
   }
   const payload=await response.json();
   if(!payload||payload.statut==='indisponible'||payload.statut==='invalide'||payload.erreur)
    throw Error(payload?.erreur||payload?.raison||'Données officielles indisponibles');
   return payload;
  }finally{clearTimeout(timer)}
 }
 // Le chargement initial ne déclenche plus les traitements volumineux
 // (DVF, BDNB, MIGCOM, Sitadel, élections, etc.) : ils sont chargés
 // à la demande dans les onglets et la synthèse. Deux contrôles réels
 // suffisent à ouvrir le choix des études sans épuiser la mémoire.
 function createTasks(){
  tasks=[
   {id:'localisation',label:'Adresse et code INSEE identifiés'},
   {id:'administratif',label:'Commune et intercommunalité vérifiées'}
  ];
  completed=0;update();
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
  if(stopped)return;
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
  const heavy=tasks.filter(t=>heavyIds.has(t.id));
  const ordinary=tasks.filter(t=>!heavyIds.has(t.id));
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
     problems.push({label:'Sauvegarde locale',reason:String(e.message||e)});
     console.warn('[Atlas] Historique indisponible :',e);
    }
   }else problems.push({label:'Sauvegarde locale',reason:'Stockage du navigateur indisponible'});
   phase='administratif';
   status('Identification de la commune et de l’intercommunalité…');
   let admin=null;
   // L'API Géo peut échouer indépendamment des autres données INSEE.
   // Deux essais courts évitent de bloquer la barre pendant 105 secondes.
   for(let attempt=0;attempt<2;attempt++){
    try{
     const answer=await request('/api/profil-administratif?code_insee='+
      encodeURIComponent(locationData.code_insee),14000);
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
   // Aucun préchargement massif avant l'ouverture de l'étude.
   // Chaque rubrique récupérera ses propres données dans le dashboard.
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
    setTitle('Recherche terminée avec des données indisponibles');
    status(problems.length+' source(s) n’ont pas fourni toutes les données. Leur statut restera visible dans le tableau de bord.');
   }else{
    setTitle('Territoire prêt pour l’étude');
    status('Commune identifiée. Les données détaillées se chargeront à l’ouverture des rubriques.');
   }
   $('progressBar').style.width='100%';
   $('progressBar').setAttribute('aria-valuenow','100');
   $('progressPercent').textContent='100 %';
   update();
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