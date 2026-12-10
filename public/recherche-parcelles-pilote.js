'use strict';
(function(){
 const $=id=>document.getElementById(id);
 const form=$('search'),status=$('status'),summary=$('summary'),results=$('results'),more=$('more');
 let current=null,controller=null,next=null,seq=0,map=null,layer=null,active=null,townTimer=null,townSeq=0;
 const fieldIds={type_bien:'type',surface_terrain:'surface',surface_habitable:'habitable',energie:'energy',ges:'ges',classe_dpe:'dpeClass',classe_ges:'gesClass',annee:'year',pieces:'rooms',etage:'floor',lots:'lots',piscine:'pool',garage:'garage'};
 if(window.L){
  map=L.map('map').setView([46.95,-1.45],9);
  const classic=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);
  const satellite=L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&VERSION=1.0.0&REQUEST=GetTile&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',{maxZoom:19,attribution:'© IGN Géoplateforme'});
  L.control.layers({'Plan':classic,'Orthophotographie IGN':satellite}).addTo(map);
  layer=L.featureGroup().addTo(map);
 }else $('map').textContent='Fond cartographique indisponible. Les fiches cadastrales restent consultables.';
 const googleViewer=window.AtlasParcelGoogle?.create();
 const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
 function add(c){
  const button=document.createElement('button');button.className='result';button.type='button';
  const items=[['strong',c.rang+'. '+c.parcelles.join(' + ')],['span',(c.surface_m2===null?'Contenance inconnue':fmt.format(c.surface_m2)+' m²')+(c.ecart_m2===null?'':' — écart '+fmt.format(c.ecart_m2)+' m²')],['span','Indice '+c.score+'/100 · couverture '+c.couverture+' %'],['span',c.parcelles.length>1?'Assemblage à confirmer':'Parcelle individuelle']];
  for(const d of c.diagnostics||[])items.push(['span','DPE '+(d.energie??'—')+' · GES '+(d.ges??'—')+' · '+(d.surface_m2??'—')+' m² · '+(d.date||'date inconnue')]);
  if(c.emprise_m2!==null&&c.emprise_m2!==undefined)items.push(['span','Emprise bâtie liée : '+fmt.format(c.emprise_m2)+' m²']);
  if(c.lien_ambigu)items.push(['span','Lien bâtiment/parcelle à confirmer']);
  if(c.concordants?.length)items.push(['span','✓ Concordances : '+c.concordants.join(', ')]);
  if(c.divergents?.length)items.push(['span','! Divergences : '+c.divergents.join(', ')]);
  if(c.manquants?.length)items.push(['span','Non vérifiés : '+c.manquants.join(', ')]);
  for(const [tag,value] of items){
   const e=document.createElement(tag);e.textContent=value;button.append(e);
  }
  const card=document.createElement('div');card.className='candidate';card.append(button);
  const actions=document.createElement('div');actions.className='decision';
  const copy=document.createElement('button');copy.type='button';copy.textContent='Copier la référence';
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(c.parcelles.join(' + '));copy.textContent='Copiée'}catch{copy.textContent='Copie indisponible'}};
  actions.append(copy);
  for(const label of ['Écarter','À vérifier','Confirmée par moi']){
   const action=document.createElement('button');action.type='button';action.textContent=label;
   action.onclick=()=>{try{const key='atlas-foncier-decisions-v1';const log=JSON.parse(localStorage.getItem(key)||'[]');
    log.unshift({references:c.parcelles,decision:label,date:new Date().toISOString(),commune:current?.code_insee});localStorage.setItem(key,JSON.stringify(log.slice(0,200)));action.textContent='✓ '+label;
    if(label==='Écarter')card.hidden=true;
   }catch{action.textContent='Stockage indisponible'}};
   actions.append(action);
  }
  card.append(actions);results.append(card);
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
   googleViewer?.select(c);
   results.querySelectorAll('.active').forEach(e=>e.classList.remove('active'));button.classList.add('active');
   if(active)active.eachLayer(e=>e.setStyle?.({weight:2,fillOpacity:.1}));
   if(group&&group.getBounds().isValid()){group.eachLayer(e=>e.setStyle?.({weight:4,fillOpacity:.25}));active=group;map.fitBounds(group.getBounds(),{maxZoom:18,padding:[25,25]})}
  }
  button.addEventListener('click',select);group?.on('click',select);
  const view=document.createElement('button');view.type='button';view.textContent='Maps / Street View';
  view.onclick=()=>{select();$('googleViewer').scrollIntoView({block:'nearest',behavior:'smooth'})};actions.append(view);
 }
 async function load(offset=0){
  if(!current)return;
  controller?.abort();controller=new AbortController();const ticket=++seq;
  status.textContent='Interrogation du cadastre indexé…';more.disabled=true;
  const submit=form.querySelector('button');submit.disabled=true;
  try{
   const response=await fetch('/api/recherche-fonciere',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...current,offset,limit:10}),signal:controller.signal});
   const data=await response.json();if(ticket!==seq)return;
   if(!response.ok||data.statut!=='disponible')throw Error(data.erreur||'Cadastre indisponible');
   if(!offset){results.replaceChildren();layer?.clearLayers();active=null;googleViewer?.clear();}
   for(const c of data.candidats)add(c);
   next=data.offset_suivant;more.hidden=next===null;
   summary.textContent=fmt.format(data.total)+' candidats · '+fmt.format(data.cadastre_importe)+' parcelles indexées · '+data.millesime+' · '+data.duree_ms+' ms côté serveur'+(data.exhaustif?'':' · recherche partielle');
   status.textContent=[data.avertissement,...(data.avertissements||[])].filter(Boolean).join(' ');
   if(!offset&&layer?.getBounds().isValid())map.fitBounds(layer.getBounds(),{maxZoom:15,padding:[20,20]});
  }catch(e){if(ticket===seq&&e.name!=='AbortError'){status.textContent=e.message;more.hidden=true}}
  finally{if(ticket===seq){submit.disabled=false;more.disabled=false}}
 }
 function profile(){
  const p={code_insee:$('commune').value.trim(),mode:$('mode').value};
  for(const [key,id] of Object.entries(fieldIds)){const value=$(id).value;if(value!=='')p[key]=value==='true'?true:value==='false'?false:value}
  return p;
 }
 async function extract(input){
  $('extractStatus').textContent='Lecture des informations publiques…';
  $('readLink').disabled=$('readText').disabled=true;
  try{
   const r=await fetch('/api/recherche-fonciere/extraction',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
   const data=await r.json();if(!r.ok)throw Error(data.erreur||'Lecture indisponible');
   for(const [key,id] of Object.entries(fieldIds)){
    const value=data.champs?.[key];if(value!==null&&value!==undefined&&value!=='')$(id).value=String(value);
   }
   if(data.champs?.commune){$('town').value=data.champs.commune;$('commune').value='';lookupTown();}
   $('extractStatus').textContent=(data.message||'Vérifiez les données.')+(data.conflits?.length?' Divergences à vérifier : '+data.conflits.map(c=>c.champ).join(', '):'')+(data.champs?.projet_construction?' Attention : l’annonce semble concerner une construction à réaliser.':'');
  }catch(e){$('extractStatus').textContent=e.message+' — utilisez le texte ou la saisie manuelle.'}
  finally{$('readLink').disabled=$('readText').disabled=false}
 }
 $('readLink').onclick=()=>extract({url:$('listing').value.trim()});
 $('readText').onclick=()=>extract({texte:$('listingText').value.trim()});
 async function lookupTown(){
  const q=$('town').value.trim();if(q.length<2)return;
  const ticket=++townSeq;
  try{
   const r=await fetch('/api/communes-recherche?nom='+encodeURIComponent(q));
   const data=await r.json();if(ticket!==townSeq)return;
   $('townList').replaceChildren();const exact=[];
   for(const c of data.resultats||[]){
    const code=c.code_insee||c.code,nom=c.commune||c.nom||c.adresse;
    if(!/^(44|85)\d{3}$/.test(String(code))||!nom)continue;
    const o=document.createElement('option');o.value=nom+' ('+code+')';$('townList').append(o);
    if(String(nom).toLowerCase()===q.toLowerCase())exact.push(code);
   }
   if(exact.length===1)$('commune').value=exact[0];
  }catch{}
 }
 $('town').addEventListener('input',()=>{
  clearTimeout(townTimer);const match=$('town').value.match(/\(((?:44|85)\d{3})\)$/);
  $('commune').value=match?match[1]:'';if(!match)townTimer=setTimeout(lookupTown,250);
 });
 form.addEventListener('submit',e=>{e.preventDefault();current=profile();googleViewer?.clear();results.replaceChildren();layer?.clearLayers();active=null;summary.textContent='';more.hidden=true;load()});
 more.addEventListener('click',()=>{if(next!==null)load(next)});
})();
