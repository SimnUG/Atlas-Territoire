'use strict';
(function(){
 const $=id=>document.getElementById(id);
 const form=$('search'),status=$('status'),summary=$('summary'),results=$('results'),more=$('more');
 let current=null,controller=null,next=null,seq=0,map=null,layer=null,active=null;
 if(window.L){
  map=L.map('map').setView([46.95,-1.45],9);
  const classic=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);
  const satellite=L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',{maxZoom:19,attribution:'© IGN Géoplateforme'});
  L.control.layers({'Plan':classic,'Orthophotographie IGN':satellite}).addTo(map);
  layer=L.featureGroup().addTo(map);
 }else $('map').textContent='Fond cartographique indisponible. Les fiches cadastrales restent consultables.';
 const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
 function add(c){
  const button=document.createElement('button');button.className='result';button.type='button';
  for(const [tag,value] of [['strong',c.rang+'. '+c.parcelles.join(' + ')],['span',fmt.format(c.surface_m2)+' m² — écart '+fmt.format(c.ecart_m2)+' m²'],['span',c.parcelles.length>1?'Assemblage à confirmer':'Parcelle individuelle']]){
   const e=document.createElement(tag);e.textContent=value;button.append(e);
  }
  results.append(button);
  let group=null;
  if(map&&layer){
   group=L.featureGroup().addTo(layer);
   for(const p of c.composants||[]){
    if(!p.geometry)continue;
    const shape=L.geoJSON(p.geometry,{style:{color:'#d80070',weight:2,fillOpacity:.1}}).addTo(group);
    shape.bindTooltip(String(c.rang),{permanent:true,direction:'center'});
   }
  }
  function select(){
   results.querySelectorAll('.active').forEach(e=>e.classList.remove('active'));button.classList.add('active');
   if(active)active.eachLayer(e=>e.setStyle?.({weight:2,fillOpacity:.1}));
   if(group&&group.getBounds().isValid()){group.eachLayer(e=>e.setStyle?.({weight:4,fillOpacity:.25}));active=group;map.fitBounds(group.getBounds(),{maxZoom:18,padding:[25,25]})}
  }
  button.addEventListener('click',select);group?.on('click',select);
 }
 async function load(offset=0){
  if(!current)return;
  controller?.abort();controller=new AbortController();const ticket=++seq;
  status.textContent='Interrogation du cadastre indexé…';more.disabled=true;
  const submit=form.querySelector('button');submit.disabled=true;
  try{
   const query=new URLSearchParams({...current,offset:String(offset),limit:'10'});
   const response=await fetch('/api/recherche-fonciere?'+query,{signal:controller.signal});
   const data=await response.json();if(ticket!==seq)return;
   if(!response.ok||data.statut!=='disponible')throw Error(data.erreur||'Cadastre indisponible');
   if(!offset){results.replaceChildren();layer?.clearLayers();active=null;}
   for(const c of data.candidats)add(c);
   next=data.offset_suivant;more.hidden=next===null;
   summary.textContent=fmt.format(data.total)+' candidats · '+fmt.format(data.cadastre_importe)+' parcelles indexées · '+data.millesime+' · '+data.duree_ms+' ms côté serveur'+(data.exhaustif?'':' · recherche partielle');
   status.textContent=data.avertissement;
   if(!offset&&layer?.getBounds().isValid())map.fitBounds(layer.getBounds(),{maxZoom:15,padding:[20,20]});
  }catch(e){if(ticket===seq&&e.name!=='AbortError'){status.textContent=e.message;more.hidden=true}}
  finally{if(ticket===seq){submit.disabled=false;more.disabled=false}}
 }
 form.addEventListener('submit',e=>{e.preventDefault();current={code_insee:$('commune').value.trim(),surface:$('surface').value,mode:$('mode').value};results.replaceChildren();layer?.clearLayers();summary.textContent='';more.hidden=true;load()});
 more.addEventListener('click',()=>{if(next!==null)load(next)});
})();
