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
 function createTasks(loc,admin){
  const c=loc.code_insee,e=admin?.epci?.code||admin?.commune?.code_epci||'';
  const d=admin?.departement?.code||admin?.commune?.code_departement||'';
  const query=new URLSearchParams({code_insee:c,adresse:loc.adresse||requested,
   code_postal:loc.code_postal||'',ban_id:loc.ban_id||''});
  const base='code_insee='+encodeURIComponent(c);
  const adminQuery=new URLSearchParams({code_insee:c});
  if(/^\d{9}$/.test(e))adminQuery.set('code_epci',e);
  const salaryQuery=new URLSearchParams(adminQuery);
  if(/^(?:\d{2,3}|2[AB])$/i.test(d))salaryQuery.set('code_departement',d);
  add('indicateurs','Indicateurs territoriaux et DVF à l’adresse','/api/indicateurs?'+query,100000);
  add('complements','Compléments territoriaux','/api/etude-complements?'+base,45000);
  add('logements-detail','Structure du parc de logements','/api/logements-detail?'+base,80000);
  add('loyers-commune','Loyers du parc privé','/api/loyers?'+base,75000);
  if(Number.isFinite(loc.longitude)&&Number.isFinite(loc.latitude))
   add('contexte','Risques et contexte foncier localisés','/api/contexte-foncier?'+base+
    '&lon='+loc.longitude+'&lat='+loc.latitude,35000);
  add('population','Population commune et intercommunalité','/api/population-insee?'+adminQuery,90000);
  add('familles','Familles et ménages','/api/familles-insee?'+adminQuery,90000);
  add('emploi','Emploi et activité','/api/emploi-insee?'+adminQuery,95000);
  add('salaires','Salaires nets','/api/salaires-insee?'+salaryQuery,115000);
  add('revenus','Revenus et niveau de vie','/api/revenus-insee?'+base,115000);
  add('migrations','Migrations résidentielles INSEE','/api/migrations-insee?'+base,110000);
  add('migrations-melodi','Migrations détaillées Melodi','/api/migrations-melodi?'+base,45000);
  add('migrations-detail','Origines et destinations des migrations','/api/migrations-detail-insee?'+base,255000);
  add('elections','Résultats électoraux officiels','/api/elections-officielles?'+base,110000);
  add('elections-persona','Profils électoraux','/api/elections-persona-insee?'+base,55000);
  add('elections-bureaux','Bureaux de vote','/api/elections-bureaux?'+base,95000);
  const h=new URLSearchParams({code_insee:c,nom_commune:loc.commune||''});
  if(/^\d{9}$/.test(e)){
   h.set('code_epci',e);
   if(admin?.epci?.nom)h.set('nom_epci',admin.epci.nom);
  }
  add('logements-insee','Logements historiques INSEE','/api/logements-insee-complet?'+h,85000);
  add('social','Parc locatif social','/api/parc-social-rpls?'+base,55000);
  add('social-points','Localisation du parc locatif social','/api/parc-social-rpls-points?'+base,100000);
  add('sru','Obligations loi SRU','/api/loi-sru?'+base,55000);
  add('zonage','Zonage ABC','/api/zonage-abc?'+base,60000);
  add('permis','Permis de construire Sitadel','/api/permis-sitadel?'+base,130000);
  add('prix','Prix immobiliers DVF','/api/prix-dvf?'+base,145000);
  add('prix-epci','Prix DVF dans l’EPCI','/api/prix-dvf-epci?'+base,205000);
  add('loyers-historiques','Historique des loyers','/api/loyers?historique=1&'+base,130000);
  add('loyers-epci','Loyers intercommunaux','/api/loyers-epci?'+base,110000);
  add('loyers-epci-historiques','Historique des loyers intercommunaux','/api/loyers-epci?historique=1&'+base,135000);
  add('rentabilite','Rendement locatif brut','/api/loyers-rendement?'+base,130000);
  add('batiments','Bâtiments et DPE BDNB','/api/batiments-bdnb?'+base,160000);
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
  await Promise.all([lane(heavy,2),lane(ordinary,5)]);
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
  setTitle('Recherche des données officielles');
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
   // La sauvegarde est souhaitable, mais le refus d'IndexedDB ne doit
   // jamais rendre la recherche territoriale inaccessible.
   if(history){
    try{
     historyEntry=await history.remember(locationData,requested);
     await history.requestPersistence();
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
   createTasks(locationData,admin);
   update();
   phase='statistiques';
   await pool(5);
   if(historyEntry&&history){
    try{
     // Ne jamais attendre la copie intégrale des réponses avant l'ouverture
     // des études : les grandes réponses restent lisibles depuis le serveur.
     // Une opération IndexedDB légère suffit à marquer cette recherche.
     await history.markComplete(problems,timings);
    }catch(e){
     console.warn('[Atlas] Historique non finalisé (navigation maintenue) :',e);
    }
   }
   phase='complete';
   if(problems.length){
    setTitle('Recherche terminée avec des données indisponibles');
    status(problems.length+' source(s) n’ont pas fourni toutes les données. Leur statut restera visible dans le tableau de bord.');
   }else{
    setTitle('Toutes les données accessibles sont chargées');
    status('Données enregistrées pour cette adresse. Choisissez maintenant votre type d’étude…');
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