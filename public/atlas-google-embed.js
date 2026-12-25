/* Atlas — intégration officielle Maps Embed API (Maps / Street View).
 * Compatible avec la clé Google Cloud Maps Embed API uniquement.
 * La clé n'est pas écrite dans le dépôt. Elle est exposée par le navigateur
 * uniquement lors de l'ouverture d'une vue Google, comme l'exige cette API.
 * Les couches cadastrales restent sur une carte IGN/Leaflet indépendante.
 */
(function(root){
 'use strict';
 let configuration=null;
 let configPromise=null;
 async function config(){
  if(configuration)return configuration;
  if(configPromise)return configPromise;
  configPromise=fetch('/api/google-embed-config',{credentials:'same-origin',cache:'no-store',
   signal:AbortSignal.timeout(10000)})
   .then(response=>response.ok?response.json():null)
   .then(data=>{
    configuration=(data?.mapsEmbedEnabled===true&&
     /^AIza[0-9A-Za-z_-]{30,}$/.test(data.mapsEmbedKey||''))?
     {enabled:true,key:data.mapsEmbedKey}:{enabled:false};
    return configuration;
   }).catch(error=>{
    console.warn('[Atlas] Google Maps Embed indisponible :',error?.message||'connexion');
    return {enabled:false};
   });
  return configPromise;
 }
 function safePosition(lat,lon){
  const a=Number(lat),b=Number(lon);
  return Number.isFinite(a)&&Number.isFinite(b)&&a>=-90&&a<=90&&b>=-180&&b<=180
   ?{lat:a,lon:b}:null;
 }
 function embedUrl({key,position,mode}){
  if(!/^AIza[0-9A-Za-z_-]{30,}$/.test(key||''))throw Error('Clé Maps Embed API non configurée');
  const p=safePosition(position?.lat,position?.lon);
  if(!p)throw Error('Coordonnées de localisation invalides');
  const street=mode==='streetview';
  const base='https://www.google.com/maps/embed/v1/'+(street?'streetview':'place');
  const query=new URLSearchParams({key,
   ...(street?{location:p.lat+','+p.lon,heading:'0',pitch:'0',fov:'90'}:
    {q:p.lat+','+p.lon,zoom:'17',maptype:'roadmap'})});
  return base+'?'+query.toString();
 }
 function create(options){
  const container=options?.container;
  if(!container)throw Error('Conteneur Google Maps manquant');
  let position=null,mode=null,updateId=0;
  let iframe=null;
  const onStatus=typeof options.onStatus==='function'?options.onStatus:()=>{};
  function notice(msg){
   container.replaceChildren();
   const el=document.createElement('div');
   el.className='atlas-google-placeholder';
   el.style.cssText='display:flex;align-items:center;justify-content:center;text-align:center;padding:18px;height:100%;line-height:1.55;color:#6f5449;font-size:12px;background:#fcf9f5;';
   el.textContent=msg;
   container.append(el);
  }
  function displayFrame(key,requestedMode){
   if(!position){notice('Choisissez d’abord une adresse ou un point sur la carte Atlas.');return false}
   const src=embedUrl({key,position,mode:requestedMode});
   if(!iframe){
    iframe=document.createElement('iframe');
    iframe.className='atlas-google-iframe';
    iframe.style.cssText='display:block;width:100%;height:100%;border:0;';
    iframe.title='Google '+(requestedMode==='streetview'?'Street View':'Maps');
    iframe.loading='lazy';
    iframe.allowFullscreen=true;
    iframe.referrerPolicy='strict-origin-when-cross-origin';
    iframe.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
    iframe.setAttribute('allowfullscreen','');
   }
   iframe.title='Google '+(requestedMode==='streetview'?'Street View':'Maps');
   iframe.src=src;
   container.replaceChildren(iframe);
   return true;
  }
  async function show(requestedMode){
   mode=requestedMode==='streetview'?'streetview':'place';
   const current=++updateId;
   if(!position){notice('Indiquez une commune, une adresse ou un point pour afficher Google Maps.');return false}
   notice('Chargement de Google '+(mode==='streetview'?'Street View':'Maps')+'…');
   const settings=await config();
   if(current!==updateId||mode===null)return false;
   if(!settings.enabled){
    notice('La clé Maps Embed API n’est pas encore active sur Atlas. Le fond cadastral IGN reste disponible.');
    onStatus('Maps Embed API non configurée');
    return false;
   }
   try{
    const success=displayFrame(settings.key,mode);
    if(success)onStatus('Google '+(mode==='streetview'?'Street View':'Maps')+' chargé. Le cadastre reste disponible dans la vue Atlas.');
    return success;
   }catch(error){
    notice('Impossible d’afficher cette vue Google : '+error.message);
    return false;
   }
  }
  function setPosition(lat,lon){
   position=safePosition(lat,lon);
   if(mode){void show(mode)}
  }
  function hide(){
   updateId++;
   mode=null;
   if(iframe)iframe.removeAttribute('src');
   container.replaceChildren();
  }
  return {show,hide,setPosition,getPosition:()=>position,get mode(){return mode}};
 }

 // Vue Google par défaut sur les cartes dynamiques du tableau de bord.
 // Les isochrones, marqueurs et polygones officiels restent consultables
 // avec le bouton Données : une iframe Google ne supporte pas ces surcouches.
 function mountOnMap({host,lat,lon,analysisLabel='Données de l’étude',onAnalysis,onStatus}){
  if(!host)throw Error('Carte Atlas absente');
  const overlay=document.createElement('div');
  overlay.className='atlas-google-map-overlay';
  overlay.style.cssText='position:absolute;inset:0;z-index:2000;background:#fdfaf6;';
  const frame=document.createElement('div');
  frame.style.cssText='width:100%;height:100%;min-height:200px;';
  overlay.append(frame);
  const control=document.createElement('div');
  control.className='atlas-google-map-controls';
  control.style.cssText='position:absolute;top:10px;right:10px;z-index:2200;display:flex;flex-wrap:wrap;gap:5px;padding:5px;border:1px solid #ede9e2;border-radius:11px;background:#ffffff;box-shadow:0 6px 18px #4f252a20;max-width:calc(100% - 20px)';
  const view=create({container:frame,onStatus});
  view.setPosition(lat,lon);
  const buttons={};
  for(const [name,title] of [['place','Google Maps'],['streetview','Street View'],['analysis',analysisLabel]]){
   const b=document.createElement('button');
   b.type='button';b.textContent=title;
   b.style.cssText='border:0;border-radius:7px;background:#ffffff;color:#62473d;font-size:10px;font-weight:730;padding:8px 10px;cursor:pointer;';
   b.addEventListener('click',()=>{void select(name)});
   control.append(b);buttons[name]=b;
  }
  host.append(overlay,control);
  let mode='analysis',sequence=0;
  function active(name){
   mode=name;
   for(const [k,btn] of Object.entries(buttons)){
    btn.style.background=k===name?'#fbf8f3':'#ffffff';
    btn.style.color=k===name?'#993012':'#62473d';
    btn.setAttribute('aria-pressed',String(k===name));
   }
  }
  async function select(name){
   const current=++sequence;
   if(name==='analysis'){
    view.hide();overlay.hidden=true;active(name);
    if(typeof onAnalysis==='function')onAnalysis();
    return true;
   }
   overlay.hidden=false;active(name);
   const ok=await view.show(name);
   if(current!==sequence)return false;
   if(!ok){
    select('analysis');
    return false;
   }
   return true;
  }
  void select('place');
  return {
   select,
   setPosition(a,b){view.setPosition(a,b)},
   get mode(){return mode},
   remove(){view.hide();overlay.remove();control.remove()}
  };
 }

 root.AtlasGoogleEmbed={create,config,embedUrl,safePosition,mountOnMap};
})(window);
