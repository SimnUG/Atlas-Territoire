'use strict';
/* Equipements et transports : BPE 2025 INSEE, isochrones IGN et GTFS du PAN.
 * Pas de marqueurs inventés : les dénombrements BPE sont communaux.
 */
(function(){
 const COLORS={A:'#52272c',B:'#ba3d19',C:'#a0690d',D:'#4f6c1f',E:'#974e60',F:'#be781e',G:'#788c5f'};
 const DOMAINS=[
  ['A','Services pour les particuliers'],['B','Commerces'],['C','Enseignement'],
  ['D','Santé et action sociale'],['E','Transports et déplacements'],
  ['F','Sports, loisirs et culture'],['G','Tourisme']
 ];
 const SETTINGS={mode:'pedestrian',minutes:15,essentials:true,domains:new Set(['A','B','C','D','E','F','G']),
  train:true,bus:true,expanded:false};
 const number=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0});
 const ui=(tag,cls,value)=>{const x=document.createElement(tag);if(cls)x.className=cls;
  if(value!==undefined)x.textContent=String(value);return x};
 const text=(x,v)=>{x.textContent=String(v??'');return x};
 const n=v=>typeof v==='number'&&Number.isFinite(v)?number.format(v):'—';
 let lastRoot=null,map=null,boundary=null,isoLayer=null,stopsLayer=null,pointMarker=null,mapStatus=null,
  stopCount=null,markerText=null,localPoint=null,mapGeneration=0,panCache=new Map();
 const waitLeaflet=()=>new Promise(resolve=>{
  if(window.L?.map)return resolve(window.L);
  let count=0;const ticker=()=>{if(window.L?.map)return resolve(window.L);
   if(++count>40)return resolve(null);setTimeout(ticker,150)};
  ticker();
 });
 const validPoint=(lon,lat)=>Number.isFinite(lon)&&Number.isFinite(lat)&&lon>=-3.5&&lon<=-.7&&lat>=45.7&&lat<=48.4;
 const status=(s)=>{if(mapStatus)text(mapStatus,s)};
 function summaryBars(root,data){
  const card=ui('section','eq-card eq-domains-card');
  const top=ui('div','eq-card-head'),title=ui('div');
  title.append(ui('h3',null,'Répartition par domaine'),ui('p','eq-subtitle','Les 7 familles de la nomenclature BPE'));
  top.append(title,ui('span','eq-pill','BPE 2025'));card.append(top);
  const city=ui('div','eq-eyebrow',String(data?.commune||'Équipements recensés').toUpperCase());card.append(city);
  if(data?.statut!=='disponible'){
   card.append(ui('p','eq-empty',data?.erreur||'Récupération des dénombrements BPE 2025 en cours…'));root.append(card);return;
  }
  const active=data.domains.filter(d=>SETTINGS.domains.has(d.id));
  const max=Math.max(1,...active.map(d=>d.count));
  const rows=ui('div','eq-domain-list');
  if(!active.length)rows.append(ui('p','eq-empty','Sélectionnez un ou plusieurs domaines dans les filtres.'));
  for(const d of active){
   const item=ui('div','eq-domain-row'),title=ui('span','eq-row-label',d.label),bar=ui('div','eq-bar-track'),
    fill=ui('div','eq-bar-fill'),value=ui('span','eq-row-number',n(d.count));
   fill.style.width=(100*d.count/max)+'%';fill.style.background=COLORS[d.id];bar.append(fill);
   item.append(title,bar,value);rows.append(item);
  }
  card.append(rows,ui('p','eq-scope-note','Total des équipements par domaine — nombre d’équipements, non nombre d’établissements distincts.'));root.append(card);
 }
 function detailBars(root,data){
  const card=ui('section','eq-card eq-structural-card');
  const top=ui('div','eq-card-head'),title=ui('div');
  title.append(ui('h3',null,'Équipements structurants'),
   ui('p','eq-subtitle','Gamme de proximité INSEE et principaux équipements par domaine'));
  top.append(title,ui('span','eq-pill','BPE 2025'));card.append(top);
  if(data?.statut!=='disponible'){card.append(ui('p','eq-empty','Les équipements détaillés seront affichés après chargement de la BPE.'));root.append(card);return}
  card.append(ui('div','eq-eyebrow',(data.commune||'COMMUNE').toUpperCase()));
  const visible=data.domains.filter(d=>d.count>0&&SETTINGS.domains.has(d.id));
  for(const domain of visible){
   const group=ui('div','eq-group-title'),dot=ui('span');dot.style.background=COLORS[domain.id];
   group.append(dot,document.createTextNode(domain.label));card.append(group);
   const usable=domain.types.filter(t=>t.count>0);
   const sorted=[...usable].sort((a,b)=>b.count-a.count);
   const rows=ui('div','eq-type-list'),max=Math.max(1,...sorted.map(t=>t.count));
   const limited=SETTINGS.expanded?sorted:sorted.slice(0,12);
   for(const t of limited){
    const row=ui('div','eq-type-row'),label=ui('span','eq-row-label',t.label),
     track=ui('div','eq-bar-track'),fill=ui('div','eq-bar-fill'),value=ui('span','eq-row-number',n(t.count));
    fill.style.width=(t.count/max*100)+'%';fill.style.background=COLORS[domain.id];
    track.append(fill);row.append(label,track,value);rows.append(row);
   }
   card.append(rows);
  }
  const more=ui('button','eq-retry',SETTINGS.expanded?'Afficher les principales catégories':'Afficher tous les types d’équipements');
  more.type='button';more.style.marginTop='18px';more.addEventListener('click',()=>{
   SETTINGS.expanded=!SETTINGS.expanded;
   // Recréer uniquement les barres, sans recharger l'API ni la carte.
   detailBars(root,data);card.remove();
  });card.append(more);
  card.append(ui('p','eq-scope-note','Source : INSEE, BPE 2025. Les libellés sans correspondance affichent le code de la nomenclature à vérifier. Les données ne sont pas simulées.'));
  root.append(card);
 }
 function updateCharts(){
  if(!lastRoot?.isConnected)return;
  const data=window.AtlasEquipementsPage?._bpeData;
  if(!data)return;
  const oldDomain=lastRoot.querySelector('.eq-domains-card');
  const oldTypes=lastRoot.querySelector('.eq-structural-card');
  if(!oldDomain||!oldTypes)return;
  const holder=document.createElement('div');
  summaryBars(holder,data);detailBars(holder,data);
  if(holder.children.length===2){
   oldDomain.replaceWith(holder.children[0]);
   oldTypes.replaceWith(holder.children[0]);
  }
 }
 const seg=(items,value,change,extra='')=>{
  const box=ui('div','eq-segments '+extra);
  for(const [key,label] of items){
   const btn=ui('button',key===value?'selected':'',label);btn.type='button';
   btn.addEventListener('click',()=>{if(key===value)return;change(key)});
   box.append(btn);
  }
  return box;
 };
 function mapControls(container,state){
  const heading=ui('div','eq-smallhead','Adresse étudiée'),loc=ui('div','eq-location');
  loc.append(ui('strong',null,state.loc?.adresse||'Adresse non renseignée'),
   ui('span',null,(state.loc?.commune||'Commune')+' · '+(state.loc?.code_insee||'')));
  markerText=ui('span',null,'Périmètre calculé depuis le point choisi sur la carte.');
  loc.append(markerText);container.append(heading,loc);
  container.append(ui('div','eq-smallhead','Périmètre'),
   seg([['pedestrian','À pied'],['car','En voiture']],SETTINGS.mode,mode=>{
     SETTINGS.mode=mode;rerenderMapRadius(state);
   }),
   seg([[5,'5 min'],[10,'10 min'],[15,'15 min'],[30,'30 min']],SETTINGS.minutes,minutes=>{
     SETTINGS.minutes=minutes;rerenderMapRadius(state);
   },'eq-time'));
  container.append(ui('div','eq-smallhead','Affichage des équipements'),
   seg([[true,'Essentiels'],[false,'Tous les équipements']],SETTINGS.essentials,essential=>{
    SETTINGS.essentials=essential;updateMapCount();
   }));
  container.append(ui('div','eq-smallhead','Domaines'));
  for(const [id,label] of DOMAINS){
   const row=ui('label','eq-checkrow'),check=document.createElement('input');
   check.type='checkbox';check.checked=SETTINGS.domains.has(id);
   check.addEventListener('change',()=>{if(check.checked)SETTINGS.domains.add(id);else SETTINGS.domains.delete(id);
    updateCharts();updateMapCount()});
   const dot=ui('span','');dot.style.background=COLORS[id];dot.style.width='7px';dot.style.height='7px';dot.style.borderRadius='50%';dot.style.flex='0 0 7px';
   row.append(check,dot,ui('span',null,label));container.append(row);
  }
  container.append(ui('p','eq-scope-note','Filtres de domaines : application aux graphiques communaux. Les équipements BPE ne sont pas géolocalisés par cette API.'));
  container.append(ui('div','eq-smallhead','Transports en commun'));
  for(const [key,label] of [['train','Train'],['bus','Bus']]){
   const row=ui('label','eq-checkrow'),check=document.createElement('input');
   check.type='checkbox';check.checked=SETTINGS[key];
   check.addEventListener('change',()=>{SETTINGS[key]=check.checked;updateMapCount()});
   row.append(check,ui('span',null,label));container.append(row);
  }
 }
 function updateMapCount(){
  if(!stopsLayer)return;
  stopsLayer.clearLayers();
  const mapData=window.AtlasEquipementsPage._stopData;
  let visible=0;
  if(map&&mapData?.statut==='disponible'){
   const L=window.L;
   for(const stop of (mapData.stops||[]).slice(0,400)){
    const modeUnknown=!stop.train&&!stop.bus;
    const selected=(SETTINGS.train&&stop.train)||(SETTINGS.bus&&stop.bus)||
      (modeUnknown&&(SETTINGS.train||SETTINGS.bus));
    if(!selected)continue;
    const type=stop.train?'Train':stop.bus?'Bus':'Transport en commun (mode non précisé)';
    const color=stop.train?'#4d2227':stop.bus?'#964d60':'#7e6257';
    L.circleMarker([stop.lat,stop.lon],{radius:5,weight:1,color:'#fffcf5',fillColor:color,fillOpacity:.9})
     .bindPopup('<strong>'+escapeHtml(stop.name)+'</strong><br>'+type+
      (stop.routes?.length?'<br>Lignes : '+stop.routes.map(escapeHtml).join(', '):''))
     .addTo(stopsLayer);visible++;
   }
  }
  if(stopCount)text(stopCount,visible+' arrêt'+(visible>1?'s':'')+' affiché'+(visible>1?'s':''));
 }
 const escapeHtml=v=>String(v||'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
 function rerenderMapRadius(state){
  if(lastRoot?.isConnected){
   const controls=lastRoot.querySelector('.eq-map-controls');
   if(controls){controls.replaceChildren();mapControls(controls,state)}
  }
  updateIsochrone(state);
 }
 async function updateIsochrone(state){
  if(!map||!localPoint)return;
  const gen=++mapGeneration;
  status('Calcul de l’isochrone réel sur le réseau routier IGN…');
  if(isoLayer){map.removeLayer(isoLayer);isoLayer=null}
  try{
   const q=new URLSearchParams({lon:String(localPoint.lon),lat:String(localPoint.lat),
    minutes:String(SETTINGS.minutes),mode:SETTINGS.mode});
   const resp=await fetch('/api/equipements-isochrone?'+q,{headers:{Accept:'application/json'}});
   const data=await resp.json();
   if(gen!==mapGeneration||!map)return;
   if(!resp.ok||data.statut!=='disponible'||!data.geometry)throw Error(data.erreur||'Aucune géométrie IGN');
   const L=window.L;
   isoLayer=L.geoJSON(data.geometry,{style:{color:'#90475a',weight:2,fillColor:'#c07284',fillOpacity:.16}});
   isoLayer.addTo(map);
   status('Isochrone IGN : '+SETTINGS.minutes+' minutes '+(SETTINGS.mode==='car'?'en voiture':'à pied')+'.');
  }catch(e){if(gen!==mapGeneration)return;status('Isochrone IGN indisponible : '+(e.message||'source externe en erreur'))}
 }
 async function updateTransport(state){
  if(!localPoint||!map)return;
  const code=state.loc?.code_insee;
  try{
   const q=new URLSearchParams({lon:String(localPoint.lon),lat:String(localPoint.lat)});
   const r=await fetch('/api/equipements-gtfs?'+q);
   const d=await r.json();
   if(state.loc?.code_insee!==code)return;
   window.AtlasEquipementsPage._stopData=r.ok&&d.statut==='disponible'?d:null;
  }catch(_){window.AtlasEquipementsPage._stopData=null}
  updateMapCount();
 }
 async function initMap(stage,state){
  const generation=++mapGeneration;
  const L=await waitLeaflet();
  if(!stage.isConnected||generation!==mapGeneration)return;
  if(!L){status('Fond cartographique non chargé : Leaflet indisponible.');return}
  if(map){map.remove();map=null}
  map=L.map(stage,{zoomControl:true,preferCanvas:true,attributionControl:true,minZoom:6,maxZoom:18});
  const lat=Number(state.loc?.latitude),lon=Number(state.loc?.longitude);
  if(!validPoint(lon,lat)){status('Coordonnées de l’adresse indisponibles pour la carte.');return}
  localPoint={lon,lat};
  map.setView([lat,lon],12);
  // Google Maps est visible en premier. Le fond cadastral technique n'est
  // chargé qu'après sélection explicite du mode isochrones / arrêts.
  let technicalBase=null;
  function showTechnicalBase(){
   if(technicalBase||!map)return;
   technicalBase=window.AtlasMaps?
    window.AtlasMaps.create(map,{maxZoom:18,onNotice:msg=>status(msg)}):
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',{
     maxZoom:18,attribution:'© Esri et fournisseurs'
    }).addTo(map);
  }
  const googleSwitcher=window.AtlasGoogleEmbed?.mountOnMap({
   host:stage.parentElement,lat,lon,
   analysisLabel:'Isochrones / arrêts',
   onAnalysis:()=>{showTechnicalBase();if(stage.isConnected)map?.invalidateSize()},
   onStatus:msg=>status(msg)
  });
  if(!googleSwitcher)showTechnicalBase();
  pointMarker=L.circleMarker([lat,lon],{radius:8,color:'#ba3d19',weight:2,fillColor:'#ffdf44',fillOpacity:1})
    .bindTooltip('Adresse étudiée').addTo(map);
  stopsLayer=L.layerGroup().addTo(map);
  map.on('click',ev=>{
   if(!ev?.latlng||!validPoint(ev.latlng.lng,ev.latlng.lat))return;
   localPoint={lon:Number(ev.latlng.lng.toFixed(5)),lat:Number(ev.latlng.lat.toFixed(5))};
   googleSwitcher?.setPosition(localPoint.lat,localPoint.lon);
   pointMarker.setLatLng(ev.latlng);
   if(markerText)text(markerText,'Point personnalisé sur la carte : '+localPoint.lat.toFixed(5)+', '+localPoint.lon.toFixed(5));
   updateIsochrone(state);updateTransport(state);
  });
  try{
   const r=await fetch('/api/commune-contour?code_insee='+encodeURIComponent(state.loc?.code_insee||''));
   if(r.ok){const f=await r.json();
    if(map&&stage.isConnected&&generation===mapGeneration){
     boundary=L.geoJSON(f,{style:{color:'#52272c',weight:2,fillOpacity:0,interactive:false}}).addTo(map);
     const bounds=boundary.getBounds();
     if(bounds.isValid())map.fitBounds(bounds.pad(.08),{maxZoom:13});
    }
   }
  }catch(_){}
  if(stage.isConnected&&generation===mapGeneration){
   updateIsochrone(state);updateTransport(state);
   setTimeout(()=>{if(map&&stage.isConnected)map.invalidateSize()},250);
  }
 }
 function buildMap(root,state,data,opts={}){
  const card=ui('section','eq-card eq-map-card');
  card.append(ui('h3',null,'Carte des équipements et de l’accessibilité'),ui('p','eq-subtitle',
   'Google Maps par défaut. Cliquez sur « Isochrones / arrêts » pour consulter les contours et les transports issus des données officielles.'));
  const shell=ui('div','eq-map-shell'),controls=ui('aside','eq-map-controls'),stage=ui('div','eq-map-stage'),
   mapElement=ui('div','eq-map'),count=ui('div','eq-map-count','0 arrêt affiché');
  const warning=ui('div','eq-map-warning');
  mapStatus=warning;stopCount=count;
  text(warning,'Carte officielle IGN — calcul de l’accessibilité en cours…');
  mapControls(controls,state);stage.append(mapElement,count,warning);shell.append(controls,stage);card.append(shell);
  const legend=ui('div','eq-legend');
  for(const [name,style] of [['Limite communale',''],['Isochrone IGN','iso'],['Arrêts GTFS','bus']]){
   const key=ui('span','eq-key '+style),item=ui('span');item.append(key,document.createTextNode(name));legend.append(item);
  }
  card.append(legend);
  card.append(ui('p','eq-source-note',
   'Cartographie : IGN Géoplateforme (BD TOPO / Plan IGN). Isochrone piéton ou voiture calculé sur le réseau réel. '+
   'Arrêts GTFS : transport.data.gouv.fr (bêta, si disponibles). '+
   'Les chiffres BPE 2025 sont calculés à l’échelle de la commune ; les emplacements des établissements ne sont pas fournis par cet endpoint de dénombrement.'));
  root.append(card);
  if(state.loc?.code_insee&&root.isConnected&&!opts.synthese){
   Promise.resolve().then(()=>initMap(mapElement,state));
  }else if(!state.loc?.code_insee){
   text(warning,'Sélectionnez une adresse pour afficher son isochrone.');
  }
 }
 function render(root,state,opts={}){
  if(!root)return false;
  root.classList.add('eq-page');
  if(!opts.synthese)lastRoot=root;
  if(map&&!map.getContainer().isConnected){map.remove();map=null}
  const data=state.equipementsBpeData;
  if(!opts.synthese)window.AtlasEquipementsPage._bpeData=data?{...data,commune:state.loc?.commune}:null;
  const intro=ui('div','eq-intro');
  intro.append(ui('p','eq-credit-line','INSEE — Licence Ouverte 2.0 · BPE 2025 · IGN Géoplateforme · PAN GTFS'),
   ui('h2',null,'Équipements et transports'),
   ui('p',null,'Commerces, écoles, santé, transports et services — '+(state.loc?.commune||'Commune étudiée')+' (2025)'));
  intro.append(ui('p','eq-tip','Pour analyser l’accessibilité depuis l’adresse, choisissez une durée et un mode de déplacement. Les barres recensent les équipements de toute la commune.'));
  root.append(intro);
  if(!opts.synthese)buildMap(root,state,data,opts);
  if(!data||data.statut!=='disponible'){
   const row=ui('div','eq-status'+(data?.statut==='indisponible'?' error':''),data?.erreur||
    'Lecture des données BPE 2025 de l’INSEE en cours…');
   if(data?.statut==='indisponible'){
    const button=ui('button','eq-retry','↻ Réessayer BPE 2025');
    button.type='button';button.addEventListener('click',()=>window.AtlasReloadEquipements?.());row.append(button);
   }
   root.append(row);
  }
  summaryBars(root,{...data,commune:state.loc?.commune});
  detailBars(root,{...data,commune:state.loc?.commune});
  const note=ui('section','eq-card eq-source-note');
  note.append(ui('strong',null,'Sources et limites méthodologiques'),
   ui('p',null,'INSEE BPE 2025, répartition officielle de 235 types possibles en sept domaines. Le nombre d’équipements ne doit pas être interprété comme un nombre d’établissements accessibles à 15 minutes. '+
    'Isochrones : IGN Géoplateforme — BD TOPO. Arrêts : données GTFS du Point d’Accès National si le service expérimental répond.'));
  root.append(note);
  return true;
 }
 window.AtlasEquipementsPage={render,renderForSummary:(root,state)=>render(root,state,{synthese:true}),dataReady:state=>state?.equipementsBpeData?.statut==='disponible'};
})();
