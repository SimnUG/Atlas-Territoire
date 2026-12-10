/* Google Maps Embed : affichage officiel, sans Maps JavaScript API.
 * La carte cadastrale Leaflet reste indépendante du contenu Google. */
(function(root){
 'use strict';
 function center(candidate){
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  function walk(coords){
   if(!Array.isArray(coords))return;
   if(typeof coords[0]==='number'&&typeof coords[1]==='number'){
    const [x,y]=coords;
    if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>180||Math.abs(y)>90)return;
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
   }else for(const c of coords)walk(c);
  }
  for(const p of candidate?.composants||[]){
   if(['Polygon','MultiPolygon'].includes(p.geometry?.type))walk(p.geometry.coordinates);
  }
  if(!Number.isFinite(minX))return null;
  return {lat:(minY+maxY)/2,lng:(minX+maxX)/2};
 }
 function coordinates(point){
  if(!point||!Number.isFinite(point.lat)||!Number.isFinite(point.lng)||Math.abs(point.lat)>90||Math.abs(point.lng)>180)return null;
  return point.lat.toFixed(7)+','+point.lng.toFixed(7);
 }
 function urls(point,mode,key){
  const pos=coordinates(point);
  if(!pos||!['plan','satellite','streetview'].includes(mode))return null;
  const external=new URL('https://www.google.com/maps/@');
  external.searchParams.set('api','1');
  if(mode==='streetview'){
   external.searchParams.set('map_action','pano');external.searchParams.set('viewpoint',pos);
  }else{
   external.searchParams.set('map_action','map');external.searchParams.set('center',pos);
   external.searchParams.set('zoom','19');
   external.searchParams.set('basemap',mode==='satellite'?'satellite':'roadmap');
  }
  let embed=null;
  if(typeof key==='string'&&/^AIza[0-9A-Za-z_-]{30,}$/.test(key)){
   const u=new URL('https://www.google.com/maps/embed/v1/'+(mode==='streetview'?'streetview':'view'));
   u.searchParams.set('key',key);
   u.searchParams.set('language','fr');
   if(mode==='streetview'){
    u.searchParams.set('location',pos);u.searchParams.set('radius','150');u.searchParams.set('source','outdoor');
   }else{
    u.searchParams.set('center',pos);u.searchParams.set('zoom','19');
    u.searchParams.set('maptype',mode==='satellite'?'satellite':'roadmap');
   }
   embed=u.href;
  }
  return {external:external.href,embed};
 }
 function create(){
  const $=id=>document.getElementById(id);
  const panel=$('googleViewer'),frame=$('googleFrame'),status=$('googleStatus'),target=$('googleTarget'),link=$('googleExternal');
  const controls=[...panel.querySelectorAll('[data-google-mode]')];
  let selected=null,mode=null,configPromise=null,seq=0;
  function config(){
   if(!configPromise)configPromise=fetch('/api/google-embed-config',{credentials:'same-origin',signal:AbortSignal.timeout(6500)})
    .then(r=>r.ok?r.json():null).then(c=>c?.mapsEmbedEnabled===true?c.mapsEmbedKey:null).catch(()=>null);
   return configPromise;
  }
  function clear(){
   seq++;selected=null;mode=null;frame.hidden=true;frame.removeAttribute('src');link.hidden=true;link.removeAttribute('href');
   target.textContent='Aucune parcelle sélectionnée';
   status.textContent='Sélectionnez un résultat pour accéder aux vues Google.';
   for(const b of controls){b.disabled=true;b.setAttribute('aria-pressed','false')}
  }
  async function show(next){
   if(!selected)return;
   mode=next;const ticket=++seq;
   for(const b of controls)b.setAttribute('aria-pressed',String(b.dataset.googleMode===mode));
   const fallback=urls(selected,mode,null);
   link.href=fallback.external;link.hidden=false;
   link.textContent=mode==='streetview'?'Ouvrir Street View dans Google':'Ouvrir dans Google Maps';
   frame.hidden=true;frame.removeAttribute('src');
   status.textContent='Chargement de la vue Google…';
   const key=await config();if(ticket!==seq)return;
   const result=urls(selected,mode,key);
   if(!result?.embed){
    status.textContent='Intégration Google non configurée ou indisponible. Le lien externe reste utilisable gratuitement.';
    return;
   }
   frame.src=result.embed;frame.hidden=false;
   frame.title=mode==='streetview'?'Panorama Street View à proximité de la parcelle':'Google Maps — vue '+mode;
   status.textContent=mode==='streetview'
    ?'Panorama extérieur le plus proche dans un rayon de 150 m, selon la couverture Google. Il peut être décalé par rapport à la parcelle.'
    :'Vue centrée sur la parcelle sélectionnée. Les limites officielles sont visibles sur la carte cadastrale ci-dessus.';
  }
  function select(candidate){
   const point=center(candidate);if(!point){clear();return}
   selected=point;
   target.textContent='Parcelle sélectionnée : '+(candidate.parcelles||[]).join(' + ');
   for(const b of controls)b.disabled=false;
   if(mode)show(mode);
   else status.textContent='Choisissez Google Maps, Satellite ou Street View pour visualiser le secteur.';
  }
  for(const b of controls)b.addEventListener('click',()=>show(b.dataset.googleMode));
  clear();
  return {select,clear};
 }
 const api={center,coordinates,urls,create};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.AtlasParcelGoogle=api;
})(typeof window==='undefined'?globalThis:window);
