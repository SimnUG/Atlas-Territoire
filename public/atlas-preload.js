'use strict';
(async function(){
 const params=new URLSearchParams(location.search);
 const requested=(params.get('adresse')||'').trim();
 if(!requested){location.replace('/recherche-adresse.html');return}
 const code=params.get('code_insee'),ban=params.get('ban_id');
 const field=id=>document.getElementById(id);
 field('progressAddress').textContent=requested;
 try{
  let loc;
  try{
   const memo=JSON.parse(sessionStorage.getItem('atlas-localisation-prechargee'));
   if(memo?.search===requested&&Date.now()-memo.at<300000&&memo.localisation?.code_insee===code&&
      (!ban||memo.localisation.ban_id===ban)&&Number.isFinite(memo.localisation.latitude)&&
      Number.isFinite(memo.localisation.longitude))loc=memo.localisation;
  }catch(_){}
  if(!loc){
   const query=new URLSearchParams({adresse:requested});
   if(code)query.set('code_insee',code);
   if(code&&ban)query.set('ban_id',ban);
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
   try{
    const response=await fetch('/api/analyse?'+query,{signal:controller.signal});
    if(!response.ok)throw Error('Le service de localisation ne répond pas.');
    loc=(await response.json()).localisation;
   }finally{clearTimeout(timer)}
  }
  if(!/^(44|85)\d{3}$/.test(loc?.code_insee)||code&&loc.code_insee!==code)
   throw Error('Adresse non identifiée en Loire-Atlantique ou en Vendée.');
  const next=new URLSearchParams({adresse:loc.adresse||requested,code_insee:loc.code_insee});
  if(loc.ban_id)next.set('ban_id',loc.ban_id);
  try{
   const history=window.AtlasHistorique;
   const entry=await history?.remember(loc,requested);
   if(entry){next.set('historique',entry.id);await history.markComplete()}
  }catch(_){}
  try{sessionStorage.setItem('atlas-etude-localisee',JSON.stringify({loc,at:Date.now()}))}catch(_){}
  field('progressBar').style.width='100%';
  field('progressBar').setAttribute('aria-valuenow','100');
  field('progressPercent').textContent='100 %';
  field('progressMessage').textContent='Adresse identifiée. Ouverture des études…';
  location.replace('/choix-etude.html?'+next);
 }catch(e){
  field('progressHeadline').textContent='Localisation à reprendre';
  field('progressMessage').textContent=e.name==='AbortError'?'Le géocodage a dépassé le délai de réponse.':e.message;
  field('retryButton').hidden=false;
  field('retryButton').onclick=()=>location.reload();
  field('fallbackButton').hidden=false;
  field('fallbackButton').textContent='Choisir une autre adresse';
  field('fallbackButton').onclick=()=>location.assign('/recherche-adresse.html');
 }
})();
