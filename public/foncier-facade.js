/* Vue de façade du résultat actif. L'image et les attributions sont servies par Google. */
(function(root){
 'use strict';
 const maps=typeof module==='object'&&module.exports?require('./recherche-parcelles-google'):root.AtlasParcelGoogle;
 const rad=Math.PI/180;
 const valid=p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&p[0]>-4&&p[0]<1&&p[1]>45&&p[1]<49;
 function distance(a,b){
  return 111195*Math.hypot((a.lng-b.lng)*Math.cos((a.lat+b.lat)*rad/2),a.lat-b.lat);
 }
 function centroid(ring){
  if(!Array.isArray(ring)||ring.length<4||!ring.every(valid))return null;
  const [lon,lat]=ring[0];
  let area=0,cx=0,cy=0;
  for(let i=1;i<ring.length;i++){
   const ax=ring[i-1][0]-lon,ay=ring[i-1][1]-lat,bx=ring[i][0]-lon,by=ring[i][1]-lat;
   const cross=ax*by-bx*ay;
   area+=cross;cx+=(ax+bx)*cross;cy+=(ay+by)*cross;
  }
  if(Math.abs(area)<1e-14)return null;
  return {point:{lng:lon+cx/(3*area),lat:lat+cy/(3*area)},area:Math.abs(area)};
 }
 function target(candidate){
  const saved=candidate.cible_facade;
  if(!candidate.batiment&&valid([saved?.point?.lng,saved?.point?.lat])&&['bâtiment','adresse','parcelle'].includes(saved.kind))return saved;
  const address=candidate.diagnostics?.[0]?.position;
  const entrance=valid(address)?{lng:address[0],lat:address[1]}:null;
  const components=candidate.composants||[],linked=components.find(c=>c.id===candidate.parcelle_liee);
  const parcel=maps.center({composants:linked?[linked]:components});
  const shape=candidate.batiment;
  const polygons=shape?.type==='Polygon'?[shape.coordinates]:shape?.type==='MultiPolygon'?shape.coordinates:[];
  const buildings=polygons.map(p=>centroid(p[0])).filter(Boolean).sort((a,b)=>b.area-a.area);
  if(buildings.length){
   // Pour un groupe de bâtiments, privilégier le corps de bâtiment près de l'adresse.
   const main=buildings[0],anchor=entrance||parcel;
   const choice=anchor?buildings.filter(b=>b.area>=main.area*.25).sort((a,b)=>distance(a.point,anchor)-distance(b.point,anchor))[0]:main;
   return {point:choice.point,kind:'bâtiment'};
  }
  if(entrance&&(!parcel||distance(entrance,parcel)<=90))return {point:entrance,kind:'adresse'};
  return parcel?{point:parcel,kind:'parcelle'}:null;
 }
 function streetName(s){
  return ' '+String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ')
   .replace(/\bdr\b/g,'docteur').replace(/\bav\b/g,'avenue').replace(/\bbd\b/g,'boulevard').replace(/\bst\b/g,'saint').replace(/\bste\b/g,'sainte').trim()+' ';
 }
 function bearing(from,to){
  const delta=(to.lng-from.lng)*rad,a=from.lat*rad,b=to.lat*rad;
  return Math.round((Math.atan2(Math.sin(delta)*Math.cos(b),Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(delta))/rad+360)%360);
 }
 function viewpoint(subject,roads,address){
  const full=streetName(address);
  const ordered=(roads||[]).filter(r=>valid([r.lng,r.lat])&&r.distance>=0&&r.distance<=95).sort((a,b)=>a.distance-b.distance);
  if(!ordered.length)return {point:subject.point,heading:null};
  // Préférer la rue de l'adresse à une autre sur l'arrière du terrain.
  const selected=ordered.find(r=>r.distance<=ordered[0].distance+45&&r.names?.some(name=>{
   const n=streetName(name);return n.length>6&&full.includes(n);
  }))||ordered[0];
  const point={lat:selected.lat,lng:selected.lng};
  return {point,heading:distance(point,subject.point)>=3?bearing(point,subject.point):null};
 }
 function create(google){
  const get=id=>document.getElementById(id);
  const panel=get('facadePanel'),frame=get('facadeFrame'),link=get('facadeOpen'),status=get('facadeState');
  const media=matchMedia('(max-width:800px)');
  const dock=()=>{const slot=get(media.matches?'facadeMobile':'facadeDesktop');if(panel.parentElement!==slot)slot.append(panel)};
  dock();media.addEventListener('change',dock);
  let generation=0,identity='',request=null;
  function clear(){
   generation++;identity='';request?.abort();request=null;
   panel.hidden=true;frame.hidden=true;frame.removeAttribute('src');link.hidden=true;link.removeAttribute('href');
   status.hidden=false;status.textContent='Recherche du point de vue…';
  }
  frame.addEventListener('error',()=>{
   frame.hidden=true;status.hidden=false;status.textContent='Aperçu indisponible. Ouvrez Street View pour explorer la rue.';
  });
  async function select(candidate){
   const subject=target(candidate);
   if(!subject){clear();return}
   const id=[candidate.id,maps.coordinates(subject.point),candidate.adresse].join('|');
   get('facadeRef').textContent='Résultat '+candidate.rang;
   if(identity===id)return;
   clear();identity=id;panel.hidden=false;
   const ticket=generation;
   get('facadeAddress').textContent=candidate.adresse||candidate.parcelles.join(' + ');
   get('facadeSource').textContent='';
   const params=new URLSearchParams({lat:subject.point.lat.toFixed(6),lon:subject.point.lng.toFixed(6)});
   request=new AbortController();
   const controller=request,timer=setTimeout(()=>controller.abort(),3500);
   let roads=[];
   try{
    const response=await fetch('/api/foncier-vue-rue?'+params,{signal:controller.signal});
    if(response.ok)roads=(await response.json()).voies||[];
   }catch{/* La cible reste utilisable quand les tronçons routiers manquent. */}
   finally{clearTimeout(timer)}
   if(ticket!==generation)return;
   const view=viewpoint(subject,roads,candidate.adresse);
   const urls=maps.streetLinks(view.point,view.heading);
   if(!urls)return;
   google?.setStreet(view.point,view.heading);
   link.href=urls.external;link.hidden=false;
   link.setAttribute('aria-label','Ouvrir la vue de '+get('facadeAddress').textContent+' dans Google Street View, dans un nouvel onglet');
   frame.title='Vue de rue · '+get('facadeAddress').textContent;
   frame.src=urls.embed;frame.hidden=false;status.hidden=true;
   const towards={bâtiment:'le bâtiment',adresse:'l’adresse',parcelle:'la parcelle'}[subject.kind];
   get('facadeSource').textContent=view.heading!==null
    ?'Vue Google orientée vers '+towards+' depuis la voie repérée par l’IGN.'
    :'Point de vue Google le plus proche · position '+({bâtiment:'du bâtiment',adresse:'de l’adresse',parcelle:'de la parcelle'}[subject.kind])+'.';
  }
  return {select,clear};
 }
 const api={create,target,viewpoint,bearing};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.AtlasFacade=api;
})(typeof window==='undefined'?globalThis:window);
