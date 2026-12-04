'use strict';
/* Carte Atlas Contacts : fond IGN/Géoplateforme, 44/85 nets,
   régions voisines floutées et non interactives. */
(()=>{
 const element=document.getElementById('contactsMap');
 const status=document.getElementById('mapState');
 if(!element||!window.L){if(status)status.textContent='Bibliothèque cartographique indisponible.';return}
 const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[-’']/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
 const loadContacts=()=>{try{const v=JSON.parse(localStorage.getItem('atlas-contacts-local-v1')||'[]');return Array.isArray(v)?v:[]}catch{return[]}};
 const counts=()=>{const map=new Map();for(const c of loadContacts()){const k=String(c.departement||'')+'|'+normalize(c.commune);map.set(k,(map.get(k)||0)+1)}return map};
 const map=L.map(element,{zoomControl:false,preferCanvas:true,attributionControl:true,minZoom:6,maxZoom:15,scrollWheelZoom:true}).setView([47.05,-1.52],8);
 L.control.zoom({position:'topright'}).addTo(map);
 map.createPane('outside');map.getPane('outside').style.zIndex='200';map.getPane('outside').style.pointerEvents='none';
 map.createPane('territory');map.getPane('territory').style.zIndex='410';
 const outside=L.tileLayer.wms('https://data.geopf.fr/wms-r',{
  layers:'GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2',styles:'',format:'image/png',transparent:false,
  version:'1.3.0',attribution:'© IGN — Géoplateforme',maxZoom:17,pane:'outside'
 }).addTo(map);
 let errors=0,loaded=0;
 outside.on('tileload',()=>loaded++);
 outside.on('tileerror',()=>{if(++errors>=3&&!loaded){map.removeLayer(outside);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',{
   attribution:'© Esri',maxZoom:17,pane:'outside'
  }).addTo(map);
 }});
 let regions=null;
 const layers=[];
 let selected=null;
 const make=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e};
 function showPanel(){
  const title=document.getElementById('mapCityName');
  const subtitle=document.getElementById('mapCityCount');
  const list=document.getElementById('mapContactList');
  if(!title||!subtitle||!list)return;
  list.replaceChildren();
  if(!selected){
   title.textContent='Sélectionnez une commune';
   subtitle.textContent='Les communes avec contacts apparaissent en bleu-gris foncé.';
   list.append(make('p','city-empty','Cliquez sur une commune de Loire-Atlantique ou de Vendée pour consulter ses contacts ici, sans quitter la carte.'));
   return;
  }
  const people=loadContacts().filter(c=>String(c.departement||'')===selected.dep&&normalize(c.commune)===normalize(selected.name));
  title.textContent=selected.name;
  subtitle.textContent=people.length+' contact'+(people.length>1?'s':'')+' enregistré'+(people.length>1?'s':'');
  if(!people.length){list.append(make('p','city-empty','Aucun contact enregistré dans cette commune.'));return}
  for(const person of people){
   const item=make('article','city-contact');
   item.append(make('h3','city-contact-name',person.nom||'Contact sans nom'));
   if(person.organisation)item.append(make('p','city-contact-organization',person.organisation));
   if(person.telephone){const p=make('p','city-contact-info');const a=make('a','',person.telephone);a.href='tel:'+String(person.telephone).replace(/[^+0-9]/g,'');p.append(a);item.append(p)}
   if(person.email){const p=make('p','city-contact-info');const a=make('a','',person.email);a.href='mailto:'+person.email;p.append(a);item.append(p)}
   if(person.information)item.append(make('p','city-contact-info',person.information));
   const b=make('button','city-contact-edit','Modifier ce contact');b.type='button';
   b.addEventListener('click',()=>window.AtlasContactsUI?.edit(person.id));
   item.append(b);list.append(item);
  }
 }
 function openCity(f,n){
  if(!n)return;
  selected={name:f.properties.nom,dep:String(f.properties.code).slice(0,2),code:f.properties.code};
  showPanel();
  // La carte reste visible à gauche : aucun changement d'onglet ni redirection.
 }
 function refresh(){
  const index=counts();let active=0;
  for(const entry of layers){
   const f=entry.feature;
   const n=index.get(f.properties.code.slice(0,2)+'|'+normalize(f.properties.nom))||0;
   entry.count=n;if(n)active++;
   entry.layer.setStyle({color:'#fff',weight:n?1.6:0.85,opacity:1,
    fillColor:n?'#677c97':'#c3c6d0',fillOpacity:n?0.93:0.89});
   const label=f.properties.nom+(n?' · '+n+' contact'+(n>1?'s':''):' · aucun contact');
   entry.layer.bindTooltip(label,{sticky:true,direction:'auto'});
   if(n){entry.layer.options.interactive=true;}else{entry.layer.options.interactive=false;}
   const paths=entry.layer.getElement?.();
   if(paths){paths.style.cursor=n?'pointer':'default';paths.style.pointerEvents=n?'auto':'none'}
  }
  showPanel();
  const total=loadContacts().length;
  document.getElementById('mapCount').textContent=active+' commune'+(active>1?'s':'')+' avec contacts · '+total+' contact'+(total>1?'s':'');
 }
 function resize(){setTimeout(()=>map.invalidateSize(),80)}
 window.AtlasContactsMap={refresh,resize,selectedCity:()=>selected};
 const tabs=document.querySelectorAll('.tab');
 for(const tab of tabs)tab.addEventListener('click',()=>{if(tab.dataset.tab==='carte')resize()});
 async function init(){
  status.textContent='Chargement des contours communaux…';
  try{
   const all=await Promise.all(['44','85'].map(async dep=>{
    const url='https://geo.api.gouv.fr/departements/'+dep+'/communes?fields=nom,code&format=geojson&geometry=contour';
    const resp=await fetch(url);if(!resp.ok)throw Error('HTTP '+resp.status);
    const data=await resp.json();if(data.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Format non reconnu');
    return data.features.filter(f=>f.geometry&&f.properties?.code&&f.properties?.nom);
   }));
   const featureCollection={type:'FeatureCollection',features:all.flat()};
   regions=L.geoJSON(featureCollection,{pane:'territory',style:{color:'#fff',weight:.9,fillColor:'#c3c6d0',fillOpacity:.9},
    onEachFeature(f,layer){
     const entry={feature:f,layer,count:0};layers.push(entry);
     layer.on('click',()=>{if(entry.count>0)openCity(f,entry.count)});
     layer.on('mouseover',()=>{if(entry.count>0)layer.setStyle({fillColor:'#3e5877',weight:2.2})});
     layer.on('mouseout',()=>refresh());
    }}).addTo(map);
   refresh();
   const bbox=regions.getBounds();
   if(bbox.isValid()){
    const width=element.clientWidth||window.innerWidth;
    const mobile=window.innerWidth<=700;
    const panelWidth=mobile?0:Math.min(475,Math.max(310,width*.33));
    map.fitBounds(bbox.pad(.06),{
     paddingTopLeft:mobile?[20,50]:[40,50],
     paddingBottomRight:mobile?[20,Math.round((element.clientHeight||600)*.43)+20]:[panelWidth+34,50],
     maxZoom:9
    });
   }
   status.textContent='Cliquez sur une commune foncée pour consulter les contacts.';
   resize();
  }catch(e){status.textContent='Contours indisponibles pour le moment. Les fiches restent accessibles dans « Mes contacts ».'}
 }
 init();
 window.addEventListener('resize',resize);
})();