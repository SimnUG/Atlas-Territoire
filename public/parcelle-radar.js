/* ATLAS — Parcelle Radar
 * Le lien d'annonce n'est pas scrappé : seules la commune, le secteur et la
 * surface communiqués permettent une présélection de cadastre IGN.
 */
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const status=$('formStatus'),cityInput=$('communeInput'),suggestions=$('communeSuggestions');
 const form=$('radarForm'),submit=$('submitRadar'),results=$('results'),cards=$('candidates');
 const googlePanel=$('radarGooglePanel');
 const googleEmbed=window.AtlasGoogleEmbed?.create({container:$('googleEmbedContent'),
  onStatus:msg=>message(msg)})||null;
 function highlightView(mode){
  for(const [id,value] of [['radarAtlasView','atlas'],['radarGoogleMap','place'],
    ['radarStreetView','streetview']]){
   const el=$(id);if(el)el.classList.toggle('active-view',mode===value);
  }
 }
 function atlasView(){
  ensureTechnicalMap();
  googleEmbed?.hide();
  googlePanel.hidden=true;
  highlightView('atlas');
  setTimeout(()=>map?.invalidateSize(),130);
 }
 async function showGoogle(mode){
  if(!center||!selectedCity){message('Sélectionnez une commune pour afficher Google Maps ou Street View.','error');return}
  if(!googleEmbed){message('Google Maps Embed n’est pas disponible sur ce navigateur.','error');return}
  googlePanel.hidden=false;
  highlightView(mode);
  const ok=await googleEmbed.show(mode);
  if(!ok){
   atlasView();
   message('Google Maps indisponible : affichage de la carte technique en secours.','error');
  }
 }
 $('radarAtlasView').onclick=atlasView;
 $('radarGoogleMap').onclick=()=>showGoogle('place');
 $('radarStreetView').onclick=()=>showGoogle('streetview');

 // Une annonce bloquée ne doit jamais provoquer une recherche cadastrale
 // à partir de valeurs imaginées ou d’une commune devinée.
 const importBox=$('listingImportStatus');
 function importMessage(value,error=false){
  importBox.textContent=value;
  importBox.classList.toggle('error',error);
  importBox.classList.toggle('success',!error);
 }
 function applyExtracted(fields,sourceLabel){
  const c=fields||{},applied=[];
  const set=(id,k)=>{
   const val=c[k];
   if(val===null||val===undefined||val==='')return;
   const control=$(id);
   if(!control)return;
   control.value=String(val);
   applied.push(k);
  };
  if(c.commune){
   // La commune doit être confirmée par l’API officielle : aucun géocodage
   // fondé sur la carte de présentation Leboncoin n'est considéré exact.
   cityInput.value=String(c.commune).trim();
   selectedCity=null;
   applied.push('commune');
  }
  set('terrainInput','surface_terrain_m2');
  set('habitableInput','surface_habitable_m2');
  set('piecesInput','pieces');
  set('anneeInput','annee_construction');
  set('dpeInput','classe_dpe');
  set('gesInput','classe_ges');
  set('consoInput','consommation_kwh_m2_an');
  set('emissionsInput','emissions_kgco2_m2_an');
  if(typeof c.piscine==='boolean'){
   $('piscineInput').value=c.piscine?'oui':'non';
   applied.push('piscine');
  }
  if(['maison','appartement','terrain'].includes(c.type_bien)){
   const radio=document.querySelector('input[name="typeBien"][value="'+c.type_bien+'"]');
   if(radio){radio.checked=true;applied.push('type_bien')}
  }
  const msg=applied.length?applied.length+' champ(s) reconnus : '+applied.join(', ')+'.':
   'Aucune caractéristique vérifiable détectée.';
  importMessage(sourceLabel+' — '+msg+' Vérifiez les valeurs avant toute recherche.',!applied.length);
  return applied;
 }
 async function analyzeUrl(){
  const url=$('listingUrl').value.trim(),button=$('analyzeListingUrl');
  if(!url){importMessage('Collez d’abord un lien Leboncoin.',true);return}
  button.disabled=true;button.textContent='Lecture publique de l’annonce…';
  importMessage('Tentative de lecture de la page publique sans contournement de restriction.');
  try{
   const data=await request('/api/radar-annonce?url='+encodeURIComponent(url),16000);
   if(data.statut==='lecture_partielle'){
    applyExtracted(data.champs,'Annonce '+(data.identifiant||''));
    importMessage('Annonce '+data.identifiant+' : '+data.message+
     ' Vérifiez la commune et la surface du terrain.');
   }else{
    importMessage(data.message||'La lecture automatique n’a pas donné de caractéristiques. Collez le texte de l’annonce.',true);
   }
  }catch(error){importMessage(
   'Lecture impossible : '+error.message+'. Copiez-collez le texte de l’annonce ci-dessous.',true);
  }finally{button.disabled=false;button.textContent='↗ Lire les caractéristiques de l’annonce'}
 }
 async function analyzeText(){
  const text=$('listingText').value.trim(),button=$('analyzeListingText');
  if(text.length<15){importMessage('Collez au moins quinze caractères de la fiche du bien.',true);return}
  button.disabled=true;button.textContent='Analyse du texte…';
  try{
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),16000);
   let response;
   try{response=await fetch('/api/radar-analyse-texte',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({texte:text}),signal:ctrl.signal});
   }finally{clearTimeout(timer)}
   const data=await response.json();
   if(!response.ok)throw Error(data.erreur||'Lecture du texte impossible');
   applyExtracted(data.champs,'Texte copié');
  }catch(error){importMessage('Texte non analysé : '+error.message,true)}
  finally{button.disabled=false;button.textContent='↗ Analyser le texte collé'}
 }
 $('analyzeListingUrl').addEventListener('click',analyzeUrl);
 $('analyzeListingText').addEventListener('click',analyzeText);

 const maxSaved=8,storageKey='atlas-parcelle-radar-session-v1';
 const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0});
 let selectedCity=null,cityCenter=null,center=null,map=null,marker=null,radiusLayer=null,parcelsLayer=null;
 let listings=[],polygonMap=new Map(),history=[],debounce=null,queryId=0,ongoing=null,selectedIndex=-1;
 let technicalBase=null;
 function ensureTechnicalMap(){
  if(!map||technicalBase)return;
  if(window.AtlasMaps){
   technicalBase=window.AtlasMaps.create(map,{onNotice:notice=>{
    if(!document.getElementById('radarMapWarning')){
     const p=document.createElement('p');p.id='radarMapWarning';
     p.style.cssText='padding:7px 12px;color:#8a6030;font-size:10px;margin:0;';
     $('map').parentElement.append(p);
    }
    document.getElementById('radarMapWarning').textContent=notice;
   }});
  }else{
   technicalBase=window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',{
    maxZoom:19,attribution:'Fond de secours © Esri et fournisseurs'
   }).addTo(map);
  }
 }
 const cityValid=loc=>/^(44|85)\d{3}$/.test(loc?.code_insee||'')&&
  Number.isFinite(loc.longitude)&&Number.isFinite(loc.latitude);
 function message(value,type=''){
  status.textContent=value;
  status.classList.toggle('error',type==='error');
  status.classList.toggle('success',type==='success');
 }
 function pad(n){return fmt.format(n)}
 async function request(url,timeoutMs=16000){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeoutMs);
  try{
   const res=await fetch(url,{headers:{Accept:'application/json'},signal:ctrl.signal});
   const data=await res.json().catch(()=>({erreur:'Réponse du serveur invalide.'}));
   if(!res.ok)throw Error(data.erreur||data.message||'HTTP '+res.status);
   return data;
  }finally{clearTimeout(timer)}
 }
 function setCity(city,restore=false){
  if(!cityValid(city))return false;
  selectedCity=city;cityCenter=[city.latitude,city.longitude];
  cityInput.value=city.commune||city.adresse||city.code_insee;
  suggestions.hidden=true;suggestions.replaceChildren();
  $('sectorLabel').textContent=cityInput.value+' · secteur à choisir sur la carte';
  if(!restore||!center)center={lat:city.latitude,lon:city.longitude};
  moveCenter(center.lat,center.lon,!restore);
  if(map)map.setView([center.lat,center.lon],Math.max(map.getZoom(),14));
  message('Commune reconnue : '+cityInput.value+'. Affinez le secteur sur la carte ou indiquez une rue avant de rechercher.');
  return true;
 }
 function closeSuggestions(){suggestions.hidden=true;suggestions.replaceChildren()}
 function showSuggestions(items){
  suggestions.replaceChildren();
  if(!items.length){closeSuggestions();return}
  for(const city of items){
   if(!cityValid(city))continue;
   const btn=document.createElement('button');btn.type='button';
   btn.textContent=city.commune+' ('+city.code_insee+')';
   btn.addEventListener('click',()=>setCity(city));
   suggestions.append(btn);
  }
  suggestions.hidden=!suggestions.children.length;
 }
 cityInput.addEventListener('input',()=>{
  selectedCity=null;queryId++;
  clearTimeout(debounce);closeSuggestions();
  const q=cityInput.value.trim();if(q.length<2)return;
  const current=queryId;
  debounce=setTimeout(async()=>{
   try{
    const data=await request('/api/communes-recherche?nom='+encodeURIComponent(q),13000);
    if(current!==queryId)return;
    showSuggestions(data.resultats||[]);
   }catch(e){if(current===queryId)message('Recherche de commune momentanément indisponible : '+e.message,'error')}
  },320);
 });
 cityInput.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeSuggestions();
  if(e.key==='ArrowDown'&&!suggestions.hidden){
   const b=suggestions.querySelector('button');if(b){e.preventDefault();b.focus()}
  }
 });
 document.addEventListener('click',e=>{if(!e.target.closest('.autocomplete'))closeSuggestions()});
 async function resolveCity(){
  const q=cityInput.value.trim();
  if(selectedCity&&selectedCity.commune===q)return selectedCity;
  const data=await request('/api/communes-recherche?nom='+encodeURIComponent(q),13000);
  const items=(data.resultats||[]).filter(cityValid);
  const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const match=items.find(c=>norm(c.commune)===norm(q))||(items.length===1?items[0]:null);
  if(!match)throw Error('Sélectionnez une commune exacte parmi les suggestions.');
  setCity(match);
  return match;
 }
 function setupMap(){
  if(!window.L){message('Le fond cartographique n’est pas chargé. La recherche reste possible en saisissant une commune et une rue.','error');return}
  const L=window.L;
  map=L.map('map',{zoomControl:true,preferCanvas:true,minZoom:6,maxZoom:19})
   .setView([47.22,-1.56],10);
  // Le fond cadastral n’est demandé qu'en ouvrant « Plan cadastral » :
  // Google Maps est visible en premier, sans téléchargements IGN superflus.
  parcelsLayer=L.featureGroup().addTo(map);
  map.on('click',event=>{
   if(!selectedCity){
    message('Choisissez une commune avant de déplacer le centre de recherche.','error');return
   }
   moveCenter(event.latlng.lat,event.latlng.lng,true);
   $('sectorLabel').textContent=selectedCity.commune+' · point ajusté manuellement';
   message('Point déplacé. Relancez la recherche pour obtenir les parcelles autour du nouveau secteur.');
  });
  setTimeout(()=>map?.invalidateSize(),180);
 }
 function moveCenter(lat,lon,invalidate=true){
  if(!Number.isFinite(Number(lat))||!Number.isFinite(Number(lon)))return;
  center={lat:Number(lat),lon:Number(lon)};
  googleEmbed?.setPosition(center.lat,center.lon);
  const link=$('openGoogleMap');
  if(link){
   link.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(center.lat+','+center.lon);
   link.hidden=false;
  }
  if(!map)return;
  const L=window.L;
  if(marker)marker.setLatLng([center.lat,center.lon]);
  else marker=L.circleMarker([center.lat,center.lon],{
   radius:8,color:'#d60072',weight:3,fillColor:'#ffe36c',fillOpacity:1
  }).bindTooltip('Centre du secteur de recherche').addTo(map);
  const radius=Number($('radiusInput').value)||250;
  if(radiusLayer)radiusLayer.setLatLng([center.lat,center.lon]).setRadius(radius);
  else radiusLayer=L.circle([center.lat,center.lon],{
   radius,color:'#575ab1',weight:2,fillColor:'#a5a9ed',fillOpacity:.12,dashArray:'6,6'
  }).addTo(map);
  if(invalidate)clearCandidates();
 }
 function clearCandidates(){
  listings=[];polygonMap=new Map();selectedIndex=-1;
  if(parcelsLayer)parcelsLayer.clearLayers();
  results.classList.remove('visible');cards.replaceChildren();
  $('exportCandidates').disabled=true;
 }
 $('clearResults').addEventListener('click',()=>{clearCandidates();message('Résultats effacés. Les informations de l’annonce sont conservées.')});
 $('resetCenter').addEventListener('click',()=>{
  if(!selectedCity||!cityCenter){message('Sélectionnez une commune avant de recentrer.','error');return}
  moveCenter(cityCenter[0],cityCenter[1],true);map?.setView(cityCenter,14);
  $('sectorLabel').textContent=selectedCity.commune+' · centre communal';
  message('Carte recentrée sur la commune. Précisez le secteur pour affiner la recherche.');
 });
 $('radiusInput').addEventListener('change',()=>{
  if(center)moveCenter(center.lat,center.lon,true)
 });
 async function resolveSector(city){
  const hint=$('sectorInput').value.trim();
  if(!hint)return;
  const query=hint+', '+city.commune;
  const data=await request('/api/recherche?adresse='+encodeURIComponent(query),16000);
  const match=(data.resultats||[]).find(x=>
   x.code_insee===city.code_insee&&Number.isFinite(x.latitude)&&Number.isFinite(x.longitude));
  if(!match)throw Error('Secteur non retrouvé dans '+city.commune+'. Essayez une rue proche ou positionnez le point sur la carte.');
  moveCenter(match.latitude,match.longitude,true);
  $('sectorLabel').textContent=match.adresse||query;
  map?.setView([match.latitude,match.longitude],16);
 }
 function activateCandidate(index){
  selectedIndex=index;
  for(const [i,node] of [...cards.children].entries())node.classList.toggle('active',i===index);
  const f=polygonMap.get(index);
  if(f&&map){
   for(const layer of parcelsLayer.getLayers()){
    layer.setStyle({color:'#d60072',weight:2,fillColor:'#e35a9a',fillOpacity:.15})
   }
   f.setStyle({color:'#9c0054',weight:4,fillColor:'#e00079',fillOpacity:.38});
   f.bringToFront();
   const b=f.getBounds();if(b?.isValid())map.fitBounds(b.pad(.75),{maxZoom:18});
   f.openPopup();
  }
 }
 function renderCandidates(data){
  clearCandidates();
  listings=Array.isArray(data.candidats)?data.candidats:[];
  results.classList.add('visible');
  if(listings.length)atlasView(); // Les polygones sélectionnables exigent le mode cadastral.
  $('resultsTitle').textContent=listings.length+' parcelle'+(listings.length>1?'s':'')+' candidate'+(listings.length>1?'s':'');
  $('resultsMeta').textContent=pad(data.nombre_parcelles_analysees||0)+
   ' parcelles examinées autour du point • rayon '+pad(data.rayon_m)+' m • surface annonce '+pad(data.surface_annonce_m2)+' m².';
  $('exportCandidates').disabled=!listings.length;
  if(!listings.length){
   const p=document.createElement('p');p.className='empty';
   p.textContent='Aucune parcelle compatible retournée par l’IGN dans ce périmètre. Déplacez le point de recherche ou sélectionnez un autre secteur de la commune.';
   cards.append(p);
  }
  for(const [i,c] of listings.entries()){
   const button=document.createElement('button');button.type='button';button.className='candidate';
   const head=document.createElement('div');head.className='candidate-top';
   const name=document.createElement('strong');
   name.textContent=(i+1)+'. '+(c.section?'Section '+c.section:'Parcelle')+
    (c.numero?' · n° '+c.numero:'');
   const delta=document.createElement('span');delta.className='delta';
   delta.textContent='Écart '+c.ecart_surface_pourcent.toFixed(1)+' %';
   head.append(name,delta);
   const score=document.createElement('div');score.className='candidate-score';
   score.textContent='Indice surface et position : '+(c.indice_surface_et_position??'—')+'/100 · non assimilable à une probabilité';
   const detail=document.createElement('div');detail.className='candidate-metrics';
   const area=document.createElement('b');
   area.textContent=pad(c.surface_comparee_m2)+' m²';
   const distance=document.createElement('span');distance.textContent='~'+pad(c.distance_centre_m)+' m du point';
   detail.append(area,distance);
   const bottom=document.createElement('span');bottom.style.display='block';
   bottom.style.marginTop='9px';bottom.textContent='Réf. '+c.id+
    (c.contenance_officielle_m2?' · Contenance cadastrale':' · Surface graphique indicative');
   const checks=document.createElement('div');checks.className='candidate-checks';
   for(const crit of (c.criteres_verifies||[]).slice(0,3)){
    const row=document.createElement('div');row.textContent='✓ '+crit;checks.append(row);
   }
   const missing=document.createElement('span');missing.className='missing';
   missing.textContent='Non vérifié : bâtiment, DPE, photographies et correspondance réelle avec l’annonce.';
   checks.append(missing);
   button.append(head,score,detail,bottom,checks);
   button.addEventListener('click',()=>activateCandidate(i));
   cards.append(button);
   if(map&&window.L&&c.geometry){
    try{
     const feature=window.L.geoJSON(c.geometry,{
      style:{color:'#d60072',weight:2,fillColor:'#e35a9a',fillOpacity:.15}
     });
     const popup=document.createElement('div');
     const title=document.createElement('strong');title.textContent='Parcelle '+c.id;
     const info=document.createElement('p');
     info.textContent=pad(c.surface_comparee_m2)+' m² · écart '+c.ecart_surface_pourcent+' %';
     popup.append(title,info);
     feature.bindPopup(popup);feature.addTo(parcelsLayer);
     feature.on('click',()=>activateCandidate(i));
     polygonMap.set(i,feature);
    }catch(error){console.warn('Parcelle sans géométrie exploitable',error)}
   }
  }
  if(map&&listings.length&&polygonMap.size){
   const b=parcelsLayer.getBounds();if(b.isValid())map.fitBounds(b.pad(.25),{maxZoom:17});
  }
 }
 function saveForm(){
  try{
   if(!selectedCity||!center)return;
   const item={city:selectedCity,center,sector:$('sectorInput').value.trim(),
    terrain:$('terrainInput').value,rayon:$('radiusInput').value,
    url:$('listingUrl').value.trim(),habitable:$('habitableInput').value,pieces:$('piecesInput').value,
    annee:$('anneeInput').value,dpe:$('dpeInput').value,ges:$('gesInput').value,
    conso:$('consoInput').value,emissions:$('emissionsInput').value,
    piscine:$('piscineInput').value,
    type:document.querySelector('input[name="typeBien"]:checked')?.value||'maison',
    savedAt:Date.now()};
   localStorage.setItem(storageKey,JSON.stringify(item));
  }catch(_){}
 }
 function restoreForm(){
  try{
   const data=JSON.parse(localStorage.getItem(storageKey)||'null');
   if(!data||!cityValid(data.city)||!data.center)return;
   selectedCity=data.city;center=data.center;
   $('listingUrl').value=data.url||'';$('sectorInput').value=data.sector||'';
   $('terrainInput').value=data.terrain||'';$('radiusInput').value=data.rayon||'250';
   $('habitableInput').value=data.habitable||'';$('piecesInput').value=data.pieces||'';
   $('anneeInput').value=data.annee||'';$('dpeInput').value=data.dpe||'';
   $('gesInput').value=data.ges||'';$('consoInput').value=data.conso||'';
   $('emissionsInput').value=data.emissions||'';$('piscineInput').value=data.piscine||'';
   const radio=document.querySelector('input[name="typeBien"][value="'+(data.type||'maison')+'"]');
   if(radio)radio.checked=true;
   setCity(data.city,true);
   message('Dernière recherche retrouvée sur cet appareil. Vérifiez le secteur et relancez les résultats.');
  }catch(_){}
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(ongoing)return;
  const area=Number($('terrainInput').value);
  if(!Number.isInteger(area)||area<50||area>100000){
   message('Indiquez une surface de terrain comprise entre 50 et 100 000 m².','error');return}
  const listing=$('listingUrl').value.trim();
  if(listing){
   try{
    const u=new URL(listing);
    if(!['https:','http:'].includes(u.protocol))throw Error();
   }catch{message('L’URL de l’annonce doit commencer par https:// ou http://.','error');return}
  }
  submit.disabled=true;
  submit.textContent='Recherche dans le cadastre IGN…';
  ongoing=true;
  try{
   const city=await resolveCity();
   const sector=$('sectorInput').value.trim();
   // Conserver le centre manuel lorsqu'aucun repère textuel n'est saisi.
   if(sector)await resolveSector(city);
   if(!center)moveCenter(city.latitude,city.longitude);
   const params=new URLSearchParams({
    code_insee:city.code_insee,lon:String(center.lon),lat:String(center.lat),
    surface:String(area),rayon:$('radiusInput').value
   });
   message('Analyse des parcelles dans le secteur sélectionné. Les correspondances sont indicatives…');
   const data=await request('/api/radar-parcelles?'+params,27000);
   if(data.statut!=='disponible')throw Error(data.erreur||'Cadastre non disponible');
   renderCandidates(data);
   saveForm();
   message('Recherche terminée : '+pad(data.nombre_affiches??listings.length)+
    ' référence(s) cadastrale(s) réelle(s) proposée(s) parmi '+pad(data.nombre_parcelles_compatibles)+
    ' compatibles. La commune entière n’est pas encore examinée.','success');
  }catch(error){
   message(error.message||'La recherche a échoué. Vérifiez le secteur puis réessayez.','error');
  }finally{
   ongoing=false;submit.disabled=false;submit.textContent='Rechercher les parcelles compatibles ↗';
  }
 });
 function exportCsv(){
  if(!listings.length)return;
  const rows=[['Rang','Commune','Code INSEE','Référence cadastrale','Section','Numéro',
    'Surface annoncée m²','Surface parcelle m²','Contenance cadastrale m²','Écart %',
    'Distance du point m','Annonce URL','Source']];
  const terrain=Number($('terrainInput').value)||'';
  for(const [i,c] of listings.entries())rows.push([
   i+1,selectedCity?.commune||'',selectedCity?.code_insee||'',c.id,c.section,c.numero,
   terrain,c.surface_comparee_m2,c.contenance_officielle_m2||'',c.ecart_surface_pourcent,
   c.distance_centre_m,$('listingUrl').value.trim(),'IGN API Carto — Cadastre'
  ]);
  const escape=v=>{
   let text=String(v??'');
   if(/^[=+\-@]/.test(text))text="'"+text;
   return '"'+text.replace(/"/g,'""')+'"';
  };
  const csv='\ufeff'+rows.map(row=>row.map(escape).join(';')).join('\r\n');
  const obj=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=obj;link.download='Atlas-Parcelle-Radar-'+(selectedCity?.code_insee||'parcelles')+'.csv';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(obj),2000);
 }
 $('exportCandidates').addEventListener('click',exportCsv);
 setupMap();restoreForm();
 const announceParam=new URLSearchParams(location.search).get('annonce');
 if(announceParam&&/^https:\/\/www\.leboncoin\.fr\/ad\/ventes_immobilieres\/\d{8,12}$/.test(announceParam)){
  $('listingUrl').value=announceParam;
  void analyzeUrl();
 }
 // Afficher Google Maps à l’ouverture, même avant le choix de la commune.
 // L'aperçu initial est centré sur Nantes ; il se repositionne après recherche.
 if(googleEmbed){
  if(!center)googleEmbed.setPosition(47.22,-1.56);
  googlePanel.hidden=false;
  highlightView('place');
  void googleEmbed.show('place').then(ok=>{
   if(!ok){
    atlasView();
    message('Google Maps non disponible : fond technique affiché à la place.','error');
   }
  });
 }else atlasView();
})();
