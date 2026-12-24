/* Atlas — fonds cartographiques communs.
 * Fond gratuit IGN WMTS documenté, avec bascule automatique sur un secours.
 * Google Maps est proposé UNIQUEMENT si l'administrateur active explicitement
 * Maps JavaScript API avec GOOGLE_MAPS_ENABLED et GOOGLE_MAPS_BROWSER_KEY.
 * La clé est publique par nature : impérativement restreindre le référent HTTP
 * et l'API sur Google Cloud. Aucun téléchargement illégal de tuiles Google.
 */
(function(root){
 'use strict';
 const PLAN='https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/png';
 const ORTHO='https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/jpeg';
 const FALLBACK={
  plan:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
  satellite:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
 };
 const SOURCES={
  plan:'Plan IGN © IGN — Géoplateforme',
  satellite:'Photographies aériennes © IGN — Géoplateforme',
  fallbackPlan:'Fond de secours © Esri, HERE, Garmin, OpenStreetMap et contributeurs',
  fallbackSatellite:'Photographies de secours © Esri et fournisseurs'
 };
 const cache=new Map();
 let googlePromise=null;
 function loadScript(src){
  if(cache.has(src))return cache.get(src);
  const p=new Promise((resolve,reject)=>{
   const s=document.createElement('script');
   s.src=src;s.async=true;s.referrerPolicy='strict-origin-when-cross-origin';
   s.onload=()=>resolve();
   s.onerror=()=>reject(Error('Bibliothèque cartographique externe inaccessible'));
   document.head.append(s);
  });
  cache.set(src,p);return p;
 }
 async function google(){
  if(googlePromise)return googlePromise;
  googlePromise=(async()=>{
   const signal=AbortSignal.timeout(6500);
   const response=await fetch('/api/map-config',{credentials:'same-origin',signal});
   if(!response.ok)return null;
   const config=await response.json();
   if(config.googleMapsEnabled!==true||typeof config.googleMapsKey!=='string'||!/^AIza[0-9A-Za-z_-]{30,}$/.test(config.googleMapsKey))return null;
   if(!root.google?.maps?.Map){
    const src='https://maps.googleapis.com/maps/api/js?v=quarterly&key='+encodeURIComponent(config.googleMapsKey);
    await loadScript(src);
   }
   if(!root.L?.gridLayer?.googleMutant){
    await loadScript('https://cdn.jsdelivr.net/npm/leaflet.gridlayer.googlemutant@0.16.0/dist/Leaflet.GoogleMutant.js');
   }
   if(!root.google?.maps?.Map||!root.L?.gridLayer?.googleMutant)
    throw Error('Google Maps chargé sans moteur de rendu compatible');
   return root.L.gridLayer.googleMutant;
  })().catch(error=>{
   console.warn('[Atlas Maps] Google Maps non disponible ; fond IGN conservé.',error?.message||error);
   return null;
  });
  return googlePromise;
 }
 function create(map,options={}){
  if(!map||!root.L)throw Error('Leaflet non disponible');
  const L=root.L;
  const onNotice=typeof options.onNotice==='function'?options.onNotice:()=>{};
  const maxZoom=Number.isFinite(options.maxZoom)?options.maxZoom:19;
  const state={map,mode:options.mode==='satellite'?'satellite':'plan',provider:'ign',
   active:null,disposed:false};
  const layers=new Map();
  function candidates(mode){
   return mode==='satellite'
    ?{ign:ORTHO,fallback:FALLBACK.satellite,attr:SOURCES.satellite,backup:SOURCES.fallbackSatellite}
    :{ign:PLAN,fallback:FALLBACK.plan,attr:SOURCES.plan,backup:SOURCES.fallbackPlan};
  }
  function makeFallback(mode){
   const c=candidates(mode);
   return L.tileLayer(c.fallback,{attribution:c.backup,maxZoom,maxNativeZoom:19,
     updateWhenIdle:true,crossOrigin:false});
  }
  function makeIgn(mode){
   const c=candidates(mode);
   const layer=L.tileLayer(c.ign,{attribution:c.attr,maxZoom,maxNativeZoom:19,updateWhenIdle:true});
   let fails=0,loads=0,switched=false;
   layer.on('tileload',()=>{loads++});
   layer.on('tileerror',()=>{
    fails++;
    if(switched||state.disposed||fails<3||fails<=loads*2)return;
    switched=true;
    const fallback=makeFallback(mode);
    layers.set('fallback-'+mode,fallback);
    // Ne jamais remplacer Google Maps actif par le secours IGN/Esri.
    if(state.mode===mode&&state.provider==='ign'&&state.active===layer)swap(fallback,'secours');
    onNotice('Le fond IGN ne répond pas. Un fond cartographique de secours a été chargé.');
   });
   return layer;
  }
  function swap(layer,provider){
   if(state.disposed||!map._container)return;
   if(state.active===layer)return;
   // Le fond est ajouté sous les marqueurs, polygones et couches cadastre.
   if(state.active&&map.hasLayer(state.active))map.removeLayer(state.active);
   state.active=layer;state.provider=provider;
   layer.addTo(map);
   if(typeof layer.bringToBack==='function')layer.bringToBack();
  }
  function fallback(mode){
   const key='fallback-'+mode;
   if(!layers.has(key))layers.set(key,makeFallback(mode));
   return layers.get(key);
  }
  function ign(mode){
   const key='ign-'+mode;
   if(!layers.has(key))layers.set(key,makeIgn(mode));
   return layers.get(key);
  }
  function choose(mode){
   if(!['plan','satellite'].includes(mode))return;
   state.mode=mode;
   const key=(state.provider==='google'?'google-':'ign-')+mode;
   if(state.provider==='google'){
    const existing=layers.get(key);
    if(existing){swap(existing,'google');return;}
    const makeGoogle=root.L?.gridLayer?.googleMutant;
    if(makeGoogle){
     try{
      const layer=makeGoogle({type:mode==='plan'?'roadmap':'satellite',maxZoom,maxNativeZoom:21});
      layers.set(key,layer);swap(layer,'google');return;
     }catch(error){console.warn('[Atlas Maps] Google layer:',error)}
    }
    state.provider='ign';
   }
   const backup=layers.get('fallback-'+mode);
   if(backup){swap(backup,'secours');return}
   swap(ign(mode),'ign');
  }
  // Le Radar attend Google avant de demander des images à un autre fournisseur.
  if(!options.preferGoogle)choose(state.mode);
  // google:false : écran qui doit rester sans Google Maps (maquette 3D), même si la clé est activée.
  const ready=(options.google===false?Promise.resolve(null):google()).then(makeGoogle=>{
   if(state.disposed||!map._container)return false;
   if(!makeGoogle){if(!state.active)choose(state.mode);return false}
   try{
    const mode=state.mode;
    const layer=makeGoogle({type:mode==='plan'?'roadmap':'satellite',maxZoom,maxNativeZoom:21});
    layers.set('google-'+mode,layer);
    swap(layer,'google');
    onNotice('Fond Google Maps chargé via l’API officielle. Les données cadastrales IGN restent indépendantes.');
    return true;
   }catch(error){
    if(!state.active)choose(state.mode);
    console.warn('[Atlas Maps] Google indisponible :',error);
    return false;
   }
  });
  const control={
   state,
   get mode(){return state.mode},
   get provider(){return state.provider},
   setMode:choose,
   ready,
   remove(){
    state.disposed=true;
    for(const layer of layers.values())if(map.hasLayer(layer))map.removeLayer(layer);
   }
  };
  return control;
 }
 root.AtlasMaps={create,google,PLAN,ORTHO,FALLBACK};
})(window);
