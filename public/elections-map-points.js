'use strict';
/*
 * Atlas — Plan et points d'adresses BAN.
 * Les points ne représentent ni des électeurs, ni un vote à l'adresse.
 * Google Maps (ROADMAP) uniquement si une clé navigateur autorisée est configurée.
 * Sinon, fond Plan OpenStreetMap interactif via Leaflet.
 */
(function(){
 // Codes exacts du ministère de l'Intérieur, avec leur nom officiel. Aucun rapprochement par lettres.
 const SANS='Pas de nuance publiée',GRIS='#dcdcdc',NUANCES={
  LEXG:['Extrême gauche','#8f2f2f'],LCOM:['Parti communiste français','#b5443a'],LFI:['La France insoumise','#c4544f'],
  LSOC:['Parti socialiste','#d3737a'],LVEC:['Les Écologistes','#7ba05b'],LECO:['Écologiste','#93b56f'],
  LUG:['Union à gauche','#c96a55'],LDVG:['Divers gauche','#dc9987'],LREG:['Régionaliste','#6f9a94'],LDIV:['Divers','#8fa3ad'],
  LREN:['Renaissance','#e0b84a'],LMDM:['Modem','#e8a33a'],LHOR:['Horizons','#c9b35a'],LUDI:['Union des démocrates et indépendants','#f2d27a'],
  LUC:['Union au centre','#d9a520'],LDVC:['Divers centre','#e5ac15'],LLR:['Les Républicains','#465b69'],LUD:['Union à droite','#2f4859'],
  LDVD:['Divers droite','#8f6326'],LDSV:['Droite souverainiste','#5b5578'],LUDR:['Union des droites pour la République','#4f4a72'],
  LRN:['Rassemblement national','#46506f'],LREC:['Reconquête','#39415c'],LUXD:['Union de l’extrême droite','#3c4560'],LEXD:['Extrême droite','#2f3449']};
 const nuanceDe=code=>NUANCES[String(code||'').trim().toUpperCase()];
 window.AtlasNuances={
  nom:code=>nuanceDe(code)?.[0]||(code?String(code):SANS),
  couleur:code=>nuanceDe(code)?.[1]||GRIS,
  // Un nom et une couleur par nuance présente, puis les communes sans nuance.
  legende:codes=>[...new Set(codes.map(c=>nuanceDe(c)?String(c).trim().toUpperCase():''))]
   .sort((a,b)=>!a-!b||Object.keys(NUANCES).indexOf(a)-Object.keys(NUANCES).indexOf(b)).map(c=>[c?NUANCES[c][0]:SANS,c?NUANCES[c][1]:GRIS])};
 const urlPoints=code=>'/api/elections-address-points?code_insee='+encodeURIComponent(code);
 let pointsCache=new Map(),configPromise=null,googlePromise=null,leafletPromise=null;
 const num=x=>typeof x==='number'&&Number.isFinite(x);
 const add=(p,tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;p.append(e);return e};
 async function getPoints(code){
  if(!/^(?:\d{5}|2[AB]\d{3})$/i.test(code||''))return [];
  if(!pointsCache.has(code))pointsCache.set(code,fetch(urlPoints(code)).then(r=>r.ok?r.json():null).then(d=>
   Array.isArray(d?.points)?d.points.filter(p=>num(p.lat)&&num(p.lng)):[]).catch(()=>[]));
  return pointsCache.get(code);
 }
 function getConfig(){
  if(!configPromise)configPromise=fetch('/api/google-maps-config').then(r=>r.ok?r.json():{}).catch(()=>({}));
  return configPromise;
 }
 function getGoogle(key){
  if(window.google?.maps?.Map)return Promise.resolve(window.google);
  if(!key)return Promise.reject(new Error('Clé Google absente'));
  if(googlePromise)return googlePromise;
  googlePromise=new Promise((resolve,reject)=>{
   const callback='__atlasMapsReady';
   const script=document.createElement('script');
   let settled=false;
   const t=setTimeout(()=>{if(!settled){settled=true;reject(Error('Délai Google Maps dépassé'))}},14000);
   window[callback]=()=>{if(settled)return;settled=true;clearTimeout(t);resolve(window.google);delete window[callback]};
   script.onerror=()=>{if(settled)return;settled=true;clearTimeout(t);reject(Error('Google Maps inaccessible'))};
   script.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(key)+'&v=weekly&loading=async&callback='+callback;
   script.async=true;document.head.append(script);
  });
  return googlePromise;
 }
 function loadLeaflet(){
  if(window.L?.map)return Promise.resolve(window.L);
  if(leafletPromise)return leafletPromise;
  leafletPromise=new Promise((resolve,reject)=>{
   if(!document.querySelector('link[data-atlas-leaflet]')){
    const css=document.createElement('link');css.rel='stylesheet';css.dataset.atlasLeaflet='1';
    css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.append(css);
   }
   const script=document.createElement('script');
   script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
   script.onload=()=>window.L?.map?resolve(window.L):reject(Error('Leaflet non initialisé'));
   script.onerror=()=>reject(Error('Le fond de plan ne peut pas être chargé'));
   document.head.append(script);
  });
  return leafletPromise;
 }
 // Plan IGN (Géoplateforme), sans clé ni facturation, avec secours OSM.
 function addReadableBaseMap(L,map){
  const ign='https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0'+
   '&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM'+
   '&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/png';
  const ignLayer=L.tileLayer(ign,{maxZoom:19,maxNativeZoom:19,
   attribution:'© <a href="https://www.ign.fr/" target="_blank" rel="noopener">IGN</a> — Plan IGN'});
  const osmLayer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
   maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
  });
  ignLayer.on('tileerror',()=>{if(map.hasLayer(ignLayer)){map.removeLayer(ignLayer);osmLayer.addTo(map)}});
  ignLayer.addTo(map);
  L.control.layers({'Plan IGN':ignLayer,'Plan OpenStreetMap':osmLayer},null,{collapsed:true,position:'topright'}).addTo(map);
 }
 function addPointLayers(L,map,points,color,visibleFrom=14){
  const renderer=L.canvas({padding:.5});
  const layer=L.layerGroup();
  for(const p of points){
   const dot=L.circleMarker([p.lat,p.lng],{renderer,radius:2,color:'#f9fdff',
    weight:.4,opacity:.9,fillColor:color,fillOpacity:.72});
   // Never insert an untrusted BAN address using an HTML parser.
   const text=document.createElement('span');
   text.textContent=(p.adresse||'Adresse BAN')+' — point géographique, pas un électeur';
   dot.bindPopup(text);
   layer.addLayer(dot);
  }
  const apply=()=>{if(map.getZoom()>=visibleFrom){if(!map.hasLayer(layer))layer.addTo(map)}
   else if(map.hasLayer(layer))map.removeLayer(layer)};
  map.on('zoomend',apply);apply();
  return layer;
 }
 function overlayMessage(container,number,color){
  const legend=add(container,'div','atlas-map-overlays');
  const pill=add(legend,'span','atlas-map-point-pill',number.toLocaleString('fr-FR')+' points d’adresses réels');
  pill.style.borderLeftColor=color;
  add(legend,'span','atlas-map-point-label','Source : Base Adresse Nationale (IGN / data.gouv.fr)');
  return legend;
 }
 async function drawGoogle(div,points,lat,lng,color,key){
  const maps=(await getGoogle(key)).maps;
  if(!div.isConnected)throw Error('Carte retirée');
  const base={lat,lng};
  const map=new maps.Map(div,{center:base,zoom:13,mapTypeId:'roadmap',streetViewControl:false,
   fullscreenControl:true,clickableIcons:false,mapTypeControl:true,mapTypeControlOptions:{mapTypeIds:['roadmap','satellite']}});
  const features=points.map((p,i)=>({type:'Feature',id:String(i),geometry:{type:'Point',coordinates:[p.lng,p.lat]},properties:{adresse:p.adresse||'Adresse BAN'}}));
  map.data.addGeoJson({type:'FeatureCollection',features});
  const pin={path:maps.SymbolPath.CIRCLE,scale:2.4,fillColor:color,fillOpacity:.85,
   strokeColor:'#f9fdff',strokeOpacity:.55,strokeWeight:.6};
  map.data.setStyle({icon:pin,clickable:true});
  const info=new maps.InfoWindow();
  map.data.addListener('click',e=>{
   const name=e.feature.getProperty('adresse')||'Point BAN';
   const node=document.createElement('div');node.style.fontSize='12px';node.textContent=name+' · Adresse BAN (pas un électeur)';
   info.setContent(node);info.setPosition(e.latLng);info.open({map});
  });
  if(points.length){const bounds=new maps.LatLngBounds();points.forEach(p=>bounds.extend({lat:p.lat,lng:p.lng}));map.fitBounds(bounds,22)}
 }
 async function drawLeaflet(div,points,lat,lng,color){
  const L=await loadLeaflet();
  if(!div.isConnected)throw Error('Carte retirée');
  const m=L.map(div,{preferCanvas:true,zoomControl:true,scrollWheelZoom:false}).setView([lat,lng],14);
  addReadableBaseMap(L,m);
  const layer=addPointLayers(L,m,points,color,14);
  if(points.length){
   const bounds=L.latLngBounds(points.map(p=>[p.lat,p.lng]));
   m.fitBounds(bounds.pad(.025),{maxZoom:15});
  }
  requestAnimationFrame(()=>{if(div.isConnected)m.invalidateSize()});
 }
 async function render(root,options={}){
  const code=options.code,lat=num(options.lat)?options.lat:46.739,lng=num(options.lng)?options.lng:-1.385;
  const color=options.color||'#d68873';
  const box=add(root,'div','atlas-point-map');
  const heading=add(box,'div','atlas-point-map-toolbar');
  add(heading,'strong',null,'Plan et points géographiques');
  add(heading,'small',null,'Plan IGN gratuit · noms de rues · points visibles en zoomant');
  const div=add(box,'div','atlas-point-map-canvas');
  div.setAttribute('aria-label','Carte des points géolocalisés d’adresses BAN, sans information sur les électeurs');
  add(box,'div','atlas-point-map-disclaimer',
   'Chaque point correspond à une adresse géographique BAN, et non à un électeur ou à un bulletin de vote. '+
   'Les scores électoraux restent agrégés au bureau de vote, sans attribution à une adresse.');
  try{
   const points=await getPoints(code);
   if(!box.isConnected)return;
   if(!points.length){div.replaceChildren();add(div,'p','atlas-map-unavailable',
    'Points BAN non disponibles pour cette commune.');return}
   await drawLeaflet(div,points,lat,lng,color);
   if(box.isConnected)overlayMessage(box,points.length,color);
  }catch(e){
   if(box.isConnected){div.replaceChildren();add(div,'p','atlas-map-unavailable',
    'Impossible de charger le fond de plan : '+e.message)}
  }
 }

 async function renderEpci(root,options={}){
  const code=options.code,city=options.city||'Commune',colorByNuance=options.colorByNuance||{};
  const wrapper=add(root,'div','atlas-point-map atlas-epci-roadmap');
  const heading=add(wrapper,'div','atlas-point-map-toolbar');
  add(heading,'strong',null,'Situation de la commune au sein de son EPCI');
  add(heading,'small',null,'Plan IGN · communes et rues lisibles');
  const div=add(wrapper,'div','atlas-point-map-canvas');
  const legend=add(wrapper,'div','atlas-epci-map-legend');
  const nuanceCommune=f=>colorByNuance[f?.properties?.code]?.nuance||'';
  const legender=features=>{for(const [label,color] of window.AtlasNuances.legende(features.map(nuanceCommune))){
   const span=add(legend,'span',null);
   add(span,'i',null).style.background=color;
   add(span,'small',null,label);
  }};
  add(wrapper,'div','atlas-point-map-disclaimer',
   'Couleurs : nuance de la liste arrivée en tête aux municipales de 2026 (ministère de l’Intérieur). '+
   'Points : adresses BAN non nominatives, pas des électeurs. Aucun vote n’est attribué à une adresse.');
  try{
   let epci=options.epci;
   if(!epci){
    const res=await fetch('https://geo.api.gouv.fr/communes/'+encodeURIComponent(code)+'?fields=codeEpci,nom');
    if(!res.ok)throw Error('EPCI indisponible');
    epci=(await res.json()).codeEpci;
   }
   if(!/^\d{9}$/.test(epci||''))throw Error('Code EPCI indisponible');
   const response=await fetch('https://geo.api.gouv.fr/epcis/'+epci+'/communes?geometry=contour&format=geojson');
   if(!response.ok)throw Error('Contours indisponibles');
   const featureCollection=await response.json();
   const features=featureCollection.features||[];
   if(!features.length)throw Error('Absence de contours');
   const addressPoints=await getPoints(code);
   if(!wrapper.isConnected)return;
   const districtInfo=feature=>{
    const id=feature?.properties?.code||'',win=colorByNuance[id]||null;
    return (feature?.properties?.nom||'Commune')+' : '+(win?win.liste+' ('+window.AtlasNuances.nom(win.nuance)+')':'résultat non publié');
   };
   const polygonColor=feature=>window.AtlasNuances.couleur(nuanceCommune(feature));
   legender(features);
   async function googleMap(){
    const google=await getGoogle(key);
    const map=new google.maps.Map(div,{center:{lat:options.lat||46.73,lng:options.lng||-1.4},
     zoom:10,mapTypeId:'roadmap',mapTypeControl:true,streetViewControl:false,fullscreenControl:true});
    const bounds=new google.maps.LatLngBounds();
    const data=featureCollection.features.filter(f=>f.geometry&&f.properties);
    map.data.addGeoJson({type:'FeatureCollection',features:data});
    map.data.setStyle(f=>({fillColor:polygonColor({properties:{code:f.getProperty('code')}}),
     fillOpacity:.55,strokeColor:f.getProperty('code')===code?'#1f3848':'#f9fdff',
     strokeWeight:f.getProperty('code')===code?3:1.3}));
    const popup=new google.maps.InfoWindow();
    map.data.addListener('click',ev=>{
     const message=document.createElement('span');
     message.textContent=districtInfo({properties:{code:ev.feature.getProperty('code'),nom:ev.feature.getProperty('nom')}});
     popup.setContent(message);popup.setPosition(ev.latLng);popup.open({map});
    });
    const overlay=map.data.toGeoJson; // polygons drawn natively by Google Maps
    for(const f of features){
     const each=coords=>{if(Array.isArray(coords)&&coords.length===2&&num(coords[0])&&num(coords[1]))bounds.extend({lat:coords[1],lng:coords[0]});
       else if(Array.isArray(coords))coords.forEach(each)};
     each(f.geometry.coordinates);
    }
    map.fitBounds(bounds);
    if(addressPoints.length){
     const dots=new google.maps.Data({map});
     dots.addGeoJson({type:'FeatureCollection',features:addressPoints.map((p,i)=>({
      type:'Feature',id:String(i),geometry:{type:'Point',coordinates:[p.lng,p.lat]},
      properties:{adresse:p.adresse}}))});
     dots.setStyle({icon:{path:google.maps.SymbolPath.CIRCLE,scale:1.9,fillColor:'#db9c8b',
      fillOpacity:.8,strokeOpacity:0}});
     dots.addListener('click',ev=>{
      const text=document.createElement('span');text.textContent=(ev.feature.getProperty('adresse')||'Adresse BAN')+
       ' — adresse géographique, pas un électeur';
      popup.setContent(text);popup.setPosition(ev.latLng);popup.open({map});
     });
    }
   }
   async function leafletMap(){
    const L=await loadLeaflet();
    if(!wrapper.isConnected)return;
    const map=L.map(div,{preferCanvas:true,scrollWheelZoom:false}).setView([options.lat||46.73,options.lng||-1.4],11);
    addReadableBaseMap(L,map);
    const polygons=L.geoJSON(featureCollection,{style:f=>({
     color:f.properties?.code===code?'#213a4a':'#465b69',weight:f.properties?.code===code?2.7:1.1,
     fillColor:polygonColor(f),fillOpacity:.5
    }),onEachFeature:(f,l)=>l.bindPopup(districtInfo(f))}).addTo(map);
    map.fitBounds(polygons.getBounds().pad(.03));
    addPointLayers(L,map,addressPoints,'#d07d67',14);
    requestAnimationFrame(()=>map.invalidateSize());
   }
   await leafletMap()
  }catch(error){
   div.replaceChildren();add(div,'p','atlas-map-unavailable','Carte des communes indisponible : '+error.message);
  }
 }

 window.AtlasElectionPointMaps={render,renderEpci};
})();
