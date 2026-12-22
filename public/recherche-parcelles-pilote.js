'use strict';
(()=>{
 const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)];
 const fmt=n=>n==null?'—':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(n);
 const unit=(n,u)=>n==null?'—':fmt(n)+' '+u;
 const clean=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const show=(id,b=true)=>$(id).hidden=!b;
 const set=(id,v)=>$(id).textContent=v;
 const node=(tag,s,cls)=>{const a=document.createElement(tag);if(s!=null)a.textContent=s;if(cls)a.className=cls;return a};
 const button=(s,fn,cls)=>{const b=node('button',s,cls);b.type='button';b.onclick=fn;return b};
 const tag=(s,cls='')=>node('span',s,'tag '+cls);
 const area=n=>unit(n,'m²');
 const ref=id=>id.slice(8,10).replace(/^0/,'')+' '+Number(id.slice(-4));
 const short=c=>c.parcelles.map(ref).join(' + ');
 const has=v=>v!=null&&v!=='';
 const f=$('search'),googleViewer=window.AtlasParcelGoogle?.create();
 const facade=window.AtlasFacade.create(googleViewer);
 const apprentissage=window.AtlasApprentissage,retours=window.AtlasRetours;
 let classement=null,retourDisponible=false,retourComplet=false;
 const phone=()=>matchMedia('(max-width:800px)').matches;
 const aside=document.querySelector('aside');
 let towns=[],partialTowns=false,place=null,entry='url',read=null,referenceUrl='',extractNo=0;
 let linkLocation=null,lecture=null;
 const locale=source=>source?.apprentissage===false||source?.source==='Fluximmo';
 const veille=window.AtlasVeille?.creer();
 let current=null,runId=0,controller=null,streams=[],ranked=[],count=10,selected=null,tab='parcel',reveal=false;
 let anchor=null,zone=null,tool=null,path=[],map=null,base=null,cad=null,pins=null,overlay=null,drawings=null;
 const names={type_bien:'Type',secteur:'Secteur',surface_terrain:'Terrain',surface_habitable:'Habitable',pieces:'Pièces',annee:'Année',lots:'Lots',etage:'Étage',energie:'DPE',ges:'GES',classe_dpe:'Classe DPE',classe_ges:'Classe GES',chauffage:'Chauffage',numero_dpe:'N° DPE',cout_min:'Coût min.',cout_max:'Coût max.',date_dpe:'Date DPE',orientation:'Orientation',hauteur:'Hauteur',emprise_m2:'Emprise',chambres:'Chambres',logements:'Logements',niveaux:'Niveaux',reference:'Parcelle',code_postal:'Code postal',commune:'Commune',indices:'Repères',projet_construction:'Projet de construction'};
 const checks={garage:'Garage',piscine:'Piscine',plain_pied:'Plain-pied',sous_sol:'Sous-sol',dependance:'Dépendance',mitoyenne:'Mitoyenneté'};
 for(const [k,v] of Object.entries(checks)){
  const label=node('label',v),s=node('select');s.dataset.field=k;names[k]=v;
  for(const [text,value] of [['Inconnu',''],['Oui','true'],['Non','false']])s.add(new Option(text,value));
  label.append(s);$('extras').insertBefore(label,$('extras').lastElementChild);
 }
 const fields=Object.fromEntries(all('[data-field]').map(x=>[x.dataset.field,x]));
 for(const el of [fields.classe_dpe,fields.classe_ges])for(const x of ['','A','B','C','D','E','F','G'])el.add(new Option(x||'—',x));
 for(const opt of $('mode').options)$('sort').add(new Option(opt.text,opt.value));
 function textValue(v){return v===true?'Oui':v===false?'Non':String(v)}
 function notify(message,busy=false,problem=false){
  show('feedback',!!message);set('status',message||'');show('cancel',busy);
  $('feedback').className=busy?'busy':problem?'problem':'';
  $('submit').disabled=busy;$('more').disabled=busy;
 }
 async function request(url,body,signal){
  const init=body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{};
  const r=await fetch(url,{...init,signal:signal||AbortSignal.timeout(18000)});
  if(r.status===401)throw Error('La connexion à Atlas a expiré. Rechargez la page.');
  const d=await r.json();if(!r.ok)throw Object.assign(Error(d.erreur||'Service momentanément indisponible.'),{status:r.status});
  return d;
 }
 async function bilanLocal(){
  const b=await veille.bilan();
  set('veilleLocale',b.indisponible?'Stockage de ce navigateur indisponible.':
   fmt(b.actives)+' fiche'+(b.actives>1?'s':'')+' disponible'+(b.actives>1?'s':'')+' sur cet appareil · '+fmt(b.a_verifier)+' à vérifier');
 }
 async function bilanVeille(){
  const box=$('veilleMarche');
  box.replaceChildren(node('p','Lecture du dernier relevé…','hint'));
  void bilanLocal();
  const {volumes,flux,prive}=await request('/api/foncier-veille').catch(e=>({prive:e.status===403}));
  if(prive){
   const link=node('a','Se connecter à l’espace privé');
   link.href='/prive';
   box.replaceChildren(node('p','La veille partagée et la synchronisation des retours sont réservées à l’équipe Atlas.','hint'),link);
   return;
  }
  const date=d=>d.split('-').reverse().join('/');
  box.replaceChildren();
  if(flux&&!flux.perime)box.append(node('p','Base partagée du '+date(flux.date)+' · '+fmt(flux.actives)+' fiches · '+
   fmt(flux.nouvelles)+' nouvelles · '+fmt(flux.retirees)+' retirées'));
  else box.append(node('p',flux?'Flux de fiches en attente de mise à jour.':'Le suivi des nouvelles annonces et des retraits individuels n’est pas connecté.','hint'));
  if(!volumes){box.append(node('p','Relevé de marché indisponible.','hint'));return}
  const {dernier,avant,ancien}=volumes;
  const table=node('table'),entete=node('tr');
  table.append(node('caption','Volumes Leboncoin du '+date(dernier.date)+(ancien?' · ancien relevé':'')),entete);
  for(const s of ['Secteur','Maisons','Terrains'])entete.append(node('th',s));
  for(const dep of ['44','85']){
   const ligne=node('tr');ligne.append(node('th',dep==='44'?'Loire-Atlantique':'Vendée'));
   for(const colonne of ['maisons','terrains']){
    const k=colonne+dep,v=dernier[k],diff=avant?v-avant[k]:0;
    ligne.append(node('td',fmt(v)+(avant?' ('+(diff>0?'+':'')+fmt(diff)+')':'')));
   }
   table.append(ligne);
  }
  box.append(table,node('p','Ces volumes indicatifs ne comptent pas les fiches enregistrées. '+
   (avant?'Les écarts indiquent le solde depuis le '+date(avant.date)+'. ':'')+
   'Les terrains nus sont recherchés sans filtre DPE.','hint'));
 }
 if(veille&&$('veille')){
  $('veille').ontoggle=()=>{if($('veille').open)void bilanVeille()};
 }
 function switchEntry(id){
  entry=id;
  const link=$('openListing');
  link.removeAttribute('href');
  try{
   const u=new URL(referenceUrl);
   if(id==='text'&&u.protocol==='https:'&&!u.username&&!u.password)link.href=u.href;
  }catch{}
  link.hidden=!link.hasAttribute('href');
  for(const b of all('[data-entry]'))b.setAttribute('aria-pressed',String(b.dataset.entry===id));
  show('urlBox',id==='url');show('textBox',id==='text');show('search',id==='manual');show('clarify',false);
  set('extractStatus',id==='manual'?'Renseignez les critères connus.':id==='text'?'Collez le titre et le descriptif du bien pour le localiser.':'Collez le lien pour localiser le bien en Loire-Atlantique ou en Vendée.');
 }
 function cancelRead(){
  extractNo++;lecture?.abort();lecture=null;$('readText').disabled=$('readLink').disabled=false;
  stop();show('clarify',false);
 }
 function oublierFiche(){
  // Ne pas réutiliser les critères d'une fiche privée en saisie libre après effacement du lien.
  if(locale(read)){f.reset();place=anchor=zone=null;typeChanged();mode(null)}
  read=null;observations();
 }
 all('[data-entry]').forEach(b=>b.onclick=()=>{
  cancelRead();
  if(b.dataset.entry==='text'&&entry!=='text'){$('listing').value=referenceUrl='';linkLocation=null}
  switchEntry(b.dataset.entry);
 });
 $('listing').oninput=()=>{cancelRead();linkLocation=null;$('listingText').value='';oublierFiche();switchEntry('url')};
 $('listingText').oninput=()=>{cancelRead();oublierFiche();switchEntry('text')};
 function typeChanged(){
  for(const x of all('[data-hides]')){
   x.hidden=x.dataset.hides.split(' ').includes($('type').value);
   for(const el of x.querySelectorAll('input,select'))el.disabled=x.hidden;
  }
  for(const id of ['mode','sort']){
   const apt=$('type').value==='appartement';
   if(apt)$(id).value='pertinence';
   for(const o of $(id).options)o.disabled=apt&&o.value!=='pertinence';
  }
  hints();
 }
 $('type').onchange=typeChanged;
 function hints(){
  set('boundsInfo',$('mode').value==='voisines'?'Recherche de 1 à 4 parcelles ayant une limite commune.':$('mode').value==='pertinence'&&$('surface').value?'La tolérance filtre le terrain. Un DPE proche peut proposer une piste hors de cet écart.':'');
 }
 $('mode').onchange=hints;$('surface').oninput=hints;
 const label=t=>t.nom+' ('+t.code.slice(0,2)+')';
 function townFor(value){
  const key=clean(value);if(!key)return null;
  const exact=towns.find(t=>t.code===key||clean(t.nom)===key||clean(label(t))===key);
  if(exact)return exact;
  const postal=towns.filter(t=>t.cp?.includes(value));
  return postal.length===1?postal[0]:null;
 }
 function city(value,center=true){
  place=value;if(!place)return;
  $('town').value=label(place);show('guide',false);
  if(center&&place.centre)map?.setView([...place.centre].reverse(),13);
  redraw();
 }
 function suggestions(value=$('town').value){
  const q=clean(value),list=$('townList');list.replaceChildren();
  const options=towns.filter(t=>!q||clean(t.nom).includes(q)||t.code.startsWith(q)||t.cp?.some(x=>x.startsWith(q)));
  for(const t of options.slice(0,40)){const o=new Option((t.cp||[]).join(', '),label(t));list.append(o)}
 }
 const ready=request('/api/foncier-communes').then(d=>{towns=d.items||[];partialTowns=!!d.partiel;suggestions();if(d.partiel)set('scopeHint','Liste communale partielle. Vérifiez le périmètre avant d’étendre la recherche.')}).catch(()=>{});
 $('answerTown').oninput=()=>suggestions($('answerTown').value);
 async function resolve(value){
  await ready;
  let p=townFor(value);if(p)return p;
  try{
   const d=await request('/api/communes-recherche?nom='+encodeURIComponent(value));
   const newRows=(d.resultats||[]).map(t=>({nom:t.commune,code:t.code_insee,cp:[t.code_postal],centre:t.longitude!=null?[t.longitude,t.latitude]:null}));
   for(const t of newRows)if(!towns.some(a=>a.code===t.code))towns.push(t);
   suggestions();p=townFor(value);
  }catch{}
  return p;
 }
 function mentionedTown(text){
  const title=' '+clean(String(text||'').split(/\b(?:proche de|à proximité de|à \d+ (?:min|km))\b/i)[0])+' ';
  const found=towns.filter(t=>title.includes(' '+clean(t.nom)+' '));
  const distinct=found.filter(t=>!found.some(other=>other!==t&&(' '+clean(other.nom)+' ').includes(' '+clean(t.nom)+' ')));
  return distinct.length===1?distinct[0]:null;
 }
 async function listingTown(data){
  await ready;
  const a=data.champs||{},hint=data.localite_lien||linkLocation||{};
  const named=mentionedTown(a.commune),linked=towns.find(t=>clean(t.nom)===clean(hint.commune));
  const postcode=String(a.code_postal||hint.code_postal||'');
  if(postcode&&!/^(44|85)\d{3}$/.test(postcode))return null;
  if((data.source==='Fluximmo'||data.source==='Flux autorisé'||data.locale_veille)&&hint.code_insee){
   const officielle=towns.find(t=>t.code===hint.code_insee);
   if(officielle){
    if(named&&named.code!==officielle.code)return null;
    return !postcode||!officielle.cp?.length||officielle.cp.includes(postcode)?officielle:null;
   }
  }
  if(named&&linked&&named.code!==linked.code)return null;
  if(linked&&hint.code_insee&&hint.code_insee!==linked.code)return null;
  const match=named||linked;
  if(match)return !postcode||!match.cp?.length||match.cp.includes(postcode)?match:null;
  const title=mentionedTown(data.titre||(entry==='text'?$('listingText').value.split('\n')[0].slice(0,160):''));
  if(title&&(!postcode||title.cp?.includes(postcode)))return title;
  const postal=towns.filter(t=>t.cp?.includes(postcode));
  if(!partialTowns&&postal.length===1)return postal[0];
  const name=hint.commune||a.commune;
  return name&&/[\p{L}]/u.test(name)&&(!towns.length||partialTowns)?resolve(name):null;
 }
 $('town').oninput=()=>{
  place=null;anchor=null;zone=null;redraw();suggestions();
  const q=townFor($('town').value);if(q&&$('town').value===label(q))city(q);
 };
 $('town').onchange=async()=>{const v=$('town').value;if(!v)return;const t=await resolve(v);if(v===$('town').value&&t)city(t)};
 $('ref').onchange=()=>{const ref=$('ref').value.replace(/\s+/g,'');if(ref.length===14&&townFor(ref.slice(0,5)))city(townFor(ref.slice(0,5)))};
 function fill(data){
  for(const [k,el] of Object.entries(fields))el.value=String(data[k]??(k==='type_bien'?'maison':''));
  typeChanged();
 }
 function observations(){
  const box=$('evidence');box.replaceChildren();show('observations',!!read);
  if(!read)return;
  const table=node('table');box.append(node('p',read.titre||read.source,'hint'),table);
  if(read.date_index)box.prepend(node('p','Caractéristiques enregistrées le '+new Date(read.date_index).toLocaleDateString('fr-FR')+'.','hint'));
  for(const [k,v] of Object.entries(read.champs||{})){
   if(!has(v)||!names[k]||k==='projet_construction'&&!v)continue;
   const tr=node('tr');tr.append(node('td',names[k]),node('td',textValue(v)),node('td',read.provenance?.[k]||read.source));table.append(tr);
  }
  for(const c of read.conflits||[])box.append(node('p',(names[c.champ]||c.champ)+' · '+textValue(c.meta)+' ou '+textValue(c.texte),'hint'));
  box.append(button('Rétablir les valeurs extraites',()=>applyRead(read)));
 }
 async function applyRead(data){
  const a=data.champs||{};
  f.reset();fill(a);anchor=null;zone=null;place=null;mode(null);redraw();
  $('town').value=a.commune||a.code_postal||'';
  const ticket=extractNo;
  const t=await listingTown(data);
  if(ticket!==extractNo)return;
  if(read!==data)return;
  if(t)city(t);
  if(a.projet_construction){$('type').value='terrain';typeChanged()}
  for(const field of Object.values(fields))if(!field.disabled&&!field.validity.valid)field.value='';
  observations();
 }
 function hasClue(p){
  return ['surface_terrain','surface_habitable','energie','ges','classe_dpe','numero_dpe','date_dpe','annee','reference','centre','zone'].some(k=>has(p[k]));
 }
 function askOnly(needTown,needArea){
  const living=$('type').value!=='terrain';
  show('askTown',needTown);show('askArea',needArea);show('clarify');
  $('answerTown').required=needTown;$('answerTown').disabled=!needTown;
  $('answerArea').required=needArea;$('answerArea').disabled=!needArea;
  $('answerArea').min=living?'5':'1';$('answerArea').max=living?'5000':'2000000';
  set('areaLabel',living?'Quelle est la surface habitable en m² ?':'Quelle est la surface du terrain en m² ?');
  set('extractStatus','La fiche ne permet pas de lancer la recherche avec les seules informations disponibles.');
  if(needTown)suggestions($('answerTown').value);
  (needTown?$('answerTown'):$('answerArea')).focus();
 }
 async function locateRead(){
  const p=profile(),needArea=!hasClue(p)&&!p.secteur;
  if(!place||needArea){askOnly(!place,needArea);return}
  show('clarify',false);await startSearch(true);
 }
 $('clarify').onsubmit=async e=>{
  e.preventDefault();
  const ticket=extractNo;
  if(!$('answerTown').disabled){
   const name=$('answerTown').value.trim(),t=await resolve(name);
   if(ticket!==extractNo)return;
   if(!t){set('extractStatus','Choisissez une commune de Loire-Atlantique ou de Vendée dans la liste.');return}
   city(t);
  }
  if(!$('answerArea').disabled){
   const field=$('type').value==='terrain'?fields.surface_terrain:fields.surface_habitable;
   field.value=$('answerArea').value;
  }
  await locateRead();
 };
 async function lireFiche(payload,job){
  const {signal}=job;
  function progression(message){
   set('extractStatus',message);
   if(payload.url)$('extractStatus').append(' ',button('Arrêter',()=>{cancelRead();set('extractStatus','Analyse arrêtée.')}));
  }
  for(let essai=0;!signal.aborted;essai++){
   progression(essai?'Nouvelle vérification de la fiche…':'Analyse de la fiche…');
   // La collecte d'une nouvelle annonce peut prendre 45 s, en plus de la lecture directe.
   const timer=setTimeout(()=>job.abort(),payload.url?70000:18000);
   let data;
   try{data=await request('/api/recherche-fonciere/extraction',payload,signal)}finally{clearTimeout(timer)}
   if(signal.aborted)return;
   if(data.statut!=='indexation_en_cours')return data;
   const secondes=Math.ceil(Number(data.retry_after_s));
   if(!payload.url||essai>=2||!(secondes>0&&secondes<=600)){
    set('extractStatus','Cette fiche est encore en cours de préparation. Réessayez plus tard avec le même lien.');
    return;
   }
   progression('Annonce en cours de préparation. Nouvelle vérification automatique dans '+secondes+' s.');
   await new Promise(resolve=>{
    const timer=setTimeout(resolve,secondes*1000);
    signal.addEventListener('abort',()=>{clearTimeout(timer);resolve()},{once:true});
   });
  }
 }
 async function extract(saved){
  if($('readLink').disabled)return;
  const id=++extractNo,url=entry==='url';
  stop();oublierFiche();show('clarify',false);$('clarify').reset();
  referenceUrl=$('listing').value.trim();
  if(url){
   linkLocation=null;
   const shared=referenceUrl.match(/(?:https?:\/\/|www\.)[^\s<>"]+/gi);
   if(shared?.length===1){
    const link=shared[0].replace(/[).,;]+$/,'').replace(/^http:\/\//i,'https://');
    referenceUrl=/^www\./i.test(link)?'https://'+link:link;
    $('listing').value=referenceUrl;
   }
   if(!referenceUrl||!$('listing').validity.valid){set('extractStatus','Collez le lien complet de l’annonce.');$('listing').focus();return}
  }
  const leboncoin=url&&/^https?:\/\/(?:www\.|m\.)?leboncoin\.fr(?:[/?#:]|$)/i.test(referenceUrl);
  $('readText').disabled=$('readLink').disabled=true;
  const job=lecture=new AbortController();
  try{
   const lien=referenceUrl;
   let data=saved?.statut?saved:null;
   if(!data&&leboncoin&&veille){
    set('extractStatus','Recherche dans les fiches enregistrées…');
    data=await veille.lire(lien);
    if(id!==extractNo||job.signal.aborted)return;
   }
   if(!data)data=await lireFiche(url?{url:lien}:{texte:$('listingText').value},job);
   if(id!==extractNo||!data)return;
   if(veille&&leboncoin&&!data.locale_veille){
    void veille.noter(lien,data).then(()=>{if($('veille')?.open)void bilanLocal()});
   }
   lecture=null;set('extractStatus','');
   if(url)linkLocation=data.localite_lien||null;
   if(data.statut==='selection_annonce'||data.statut==='acces_refuse'){
    set('extractStatus',data.message+(data.date_index?' Liste enregistrée le '+new Date(data.date_index).toLocaleDateString('fr-FR')+'.':''));
    for(const annonce of data.annonces||[]){
     const label=[annonce.titre,annonce.commune,annonce.prix?fmt(annonce.prix)+' €':''].filter(Boolean).join(' · ');
     const choice=button(label,()=>{$('listing').value=annonce.url;extract(annonce.fiche?.champs.commune&&(annonce.fiche.champs.surface_terrain||annonce.fiche.champs.surface_habitable)?annonce.fiche:null)});
     $('extractStatus').append(document.createElement('br'),choice);
    }
    const original=node('a','Ouvrir le lien d’origine');
    original.href=referenceUrl;original.target='_blank';original.rel='noopener noreferrer';
    $('extractStatus').append(document.createElement('br'),original);
    return;
   }
   if(data.statut==='lecture_indisponible'){
    if(leboncoin){set('extractStatus','Impossible de vérifier cette annonce. Réessayez avec son lien individuel.');return}
    switchEntry('text');set('extractStatus',data.message);$('listingText').focus();return;
   }
   read=data;await applyRead(data);
   if(id!==extractNo)return;
   const zip=String(data.champs?.code_postal||linkLocation?.code_postal||'');
   if(/^\d{5}$/.test(zip)&&!/^(44|85)/.test(zip)){set('extractStatus','Ce bien se situe hors de Loire-Atlantique et de Vendée, les deux départements couverts.');return}
   await locateRead();
  }catch(e){
   if(id!==extractNo)return;
   if(url&&!leboncoin&&e.status===422){switchEntry('text');$('listingText').focus()}
   if(job.signal.aborted)set('extractStatus','Le délai de lecture est dépassé. Réessayez dans quelques instants.');
   else set('extractStatus',e.message);
  }
  finally{if(id===extractNo){lecture=null;$('readText').disabled=$('readLink').disabled=false}}
 }
 $('readLink').onclick=$('readText').onclick=extract;
 $('listing').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();extract()}};
 function profile(){
  const p={mode:$('mode').value,tolerance:$('tolerance').value,rayon:+$('radius').value||undefined};
  for(const [k,el] of Object.entries(fields))if(!el.disabled&&el.value.trim()){
   p[k]=el.type==='number'?Number(el.value):k in checks?el.value==='true':el.value.trim();
  }
  if(anchor)p.centre=anchor;
  if(zone)p.zone=zone;
  return p;
 }
 function redraw(){
  if(!drawings)return;
  drawings.clearLayers();
  const latlng=p=>[p[1],p[0]],v=anchor||place?.centre;
  if(v&&($('radius').value!=='0'||anchor)){
   L.circleMarker(latlng(v),{color:'#152b55',fillColor:'#fff',fillOpacity:1,radius:7}).addTo(drawings);
   if(+$('radius').value)L.circle(latlng(v),{color:'#264d98',fillOpacity:.04,weight:2,dashArray:'6 5',radius:+$('radius').value}).addTo(drawings);
  }
  if(zone)L.polygon(zone.map(latlng),{color:'#244d9e',weight:2,fillOpacity:.09,interactive:false}).addTo(drawings);
  if(path.length){
   L.polyline(path.map(latlng),{weight:3,color:'#ce006e',interactive:false}).addTo(drawings);
   path.forEach(x=>L.circleMarker(latlng(x),{radius:4,color:'#ce006e',interactive:false}).addTo(drawings));
  }
  show('clear',!!(zone||anchor||path.length||$('radius').value!=='0'));
 }
 function mapMessage(msg,action=false){
  show('mapHint',!!msg);$('mapHint').querySelector('span').textContent=msg;show('finish',action);
 }
 function mode(next){
  tool=next;path=[];redraw();mapMessage('');
  for(const id of ['draw','measure','locate'])$(id).setAttribute('aria-pressed',String(next===id));
  if(map)$('map').style.cursor=tool?'crosshair':'';
  if(tool)mapMessage(({draw:'Cliquez sur les sommets de la zone à inclure.',locate:'Cliquez sur la carte pour placer le repère.',measure:'Placez deux points ou plus pour mesurer une distance.'})[tool]);
 }
 function initializeMap(){
  if(!window.L){set('map','Fond indisponible. La liste et les fiches restent utilisables.');return}
  map=L.map('map',{zoomControl:false,preferCanvas:true}).setView([46.93,-1.49],9);
  L.control.zoom({position:'bottomright'}).addTo(map);L.control.scale({imperial:false}).addTo(map);
  base=window.AtlasMaps.create(map,{maxZoom:21,mode:'satellite',preferGoogle:true});
  cad=L.tileLayer.wms('https://data.geopf.fr/wms-r/wms',{layers:'CADASTRALPARCELS.PARCELLAIRE_EXPRESS',format:'image/png',transparent:true,version:'1.3.0',minZoom:15,maxZoom:21,opacity:.8,attribution:'Cadastre © DGFiP / IGN'}).addTo(map);
  drawings=L.featureGroup().addTo(map);overlay=L.featureGroup().addTo(map);pins=L.featureGroup().addTo(map);
  for(const id of ['plan','aerial'])$(id).onclick=()=>{
   base.setMode(id==='plan'?'plan':'satellite');
   for(const x of ['plan','aerial'])$(x).setAttribute('aria-pressed',String(id===x));
  };
  $('boundaries').onclick=()=>{
   map.hasLayer(cad)?map.removeLayer(cad):cad.addTo(map);
   $('boundaries').setAttribute('aria-pressed',String(map.hasLayer(cad)));
   if(map.hasLayer(cad)&&map.getZoom()<15)map.setZoom(15);
  };
  $('radius').onchange=()=>{redraw();if(drawings.getBounds().isValid()&&+$('radius').value)map.fitBounds(drawings.getBounds(),{padding:[35,35],maxZoom:18})};
  for(const id of ['draw','measure','locate'])$(id).onclick=()=>{
   if(id!=='measure'&&current&&!$('matches').hidden)edit();
   mode(tool===id?null:id);if(phone())$('map').scrollIntoView();
  };
  $('clear').onclick=()=>{if(!$('matches').hidden&&(zone||anchor))edit();anchor=null;zone=null;$('radius').value='0';mode(null)};
  map.on('click',e=>{
   if(!tool)return;
   const coord=[e.latlng.lng,e.latlng.lat];
   if(tool==='locate'){anchor=coord;mode(null);mapMessage('Repère placé. Vous pouvez préciser le rayon.');$('perimeter').open=true;return}
   if(path.length>=120)return;
   path.push(coord);redraw();
   if(tool==='draw')mapMessage(path.length+' sommets · La recherche utilise le centre de chaque parcelle.',path.length>=3);
   else{
    const dist=path.slice(1).reduce((s,c,i)=>s+map.distance([c[1],c[0]],[path[i][1],path[i][0]]),0);
    mapMessage('Distance cumulée · '+unit(Math.round(dist*10)/10,'m'),path.length>=2);
   }
  });
  $('finish').onclick=()=>{
   if(tool==='draw'){zone=path.slice();mode(null);mapMessage('Zone sélectionnée. Relancez la recherche pour l’appliquer.')}
   else{tool=null;$('measure').setAttribute('aria-pressed','false');$('map').style.cursor='';show('finish',false)}
  };
 }
 initializeMap();typeChanged();
// Conserver les dossiers et annotations dans ce navigateur uniquement.
 const storeKey='atlas.parcelles.dossiers.2';
 function records(){try{const rows=JSON.parse(localStorage.getItem(storeKey)||'[]');return Array.isArray(rows)?rows:[]}catch{return []}}
 // Reprendre uniquement les lectures datées, jamais les critères corrigés à la main.
 // L'ouverture d'un dossier historique ne prolonge pas la validité d'une fiche.
 if(veille&&window.AtlasLeboncoin){
  const anciennes=records().slice(0,45).filter(r=>r?.source&&!r.source.locale_veille&&
   window.AtlasLeboncoin.idFiche(r.listing)&&r.source.statut==='lecture_partielle'&&
   ['www.leboncoin.fr','leboncoin.fr','m.leboncoin.fr','Fluximmo','Caractéristiques publiées sur Leboncoin','Flux autorisé'].includes(r.source.source)&&
   Date.parse(r.source.date_index||r.source.date)>Date.now()-86400000);
  void Promise.all(anciennes.map(r=>veille.noter(r.listing,r.source))).then(bilanLocal);
 }
 function save(){
  if(!current)return;
  const old=records().filter(r=>r.id!==current.id);
  const rec={...current,time:Date.now(),listing:current.listing?.slice(0,1200),source:current.source};
  const snapshots=withChoice(10);
  const keep=[rec,...old].slice(0,45);
  try{
   localStorage.setItem(storeKey,JSON.stringify(keep));
   if(snapshots.length){
    const trimmed=snapshots.map(c=>({...c,cible_facade:window.AtlasFacade.target(c),batiment:null}));
    const data=JSON.stringify(trimmed);
    if(data.length<300000)sessionStorage.setItem('atlas.fiches.'+current.id,data);
   }
  }catch{set('chosenStatus','Espace de sauvegarde du navigateur insuffisant.')}
 }
 function reportDecision(c){
  if(choixActuel()===c.id)return 'Confirmée';
  const r=current?.decisions?.[c.id];
  return r?.status||'';
 }
 function choixActuel(r=current){
  return locale(r?.source)?r.lotLocal||null:retours.bilan().sessions.get(r?.enquete)?.action?.lot||null;
 }
 function valider(r,lot){
  if(!locale(r.source))return retours.choisir(r,lot);
  r.lotLocal=lot;
  if(lot&&r.decisions[lot]?.status==='Écartée')delete r.decisions[lot];
 }
 function actualiserBouton(){
  const c=selected;if(!c)return;
  const choix=choixActuel(),actif=choix===c.id;
  $('lotOk').disabled=!retourDisponible;
  $('lotOk').setAttribute('aria-pressed',String(actif));
  set('lotOk',actif?'✓ Terrain confirmé':'OK, c’est le bon terrain');
  let message='Sans clic, cette recherche compte comme « aucun terrain trouvé ».';
  if(!retourComplet)message='Recherche partielle. Vous pouvez valider un terrain affiché.';
  if(locale(current.source))message='La validation reste dans ce navigateur et ne sert pas à l’apprentissage.';
  if(choix)message=actif?'Cliquez de nouveau pour annuler cette validation.':'Cette validation remplacera le terrain '+choix.split('+').map(ref).join(' + ')+'.';
  if(choix&&locale(current.source))message='Validation locale, sans apprentissage. '+message;
  if(!retourDisponible)message='Chargement de la fiche en cours.';
  set('lotHint',message);
 }
 function relever(complete){
  retourDisponible=true;retourComplet=complete;
  if(!locale(current.source))retours.voir(current,visible(),complete);
  actualiserBouton();
 }
 $('lotOk').onclick=async()=>{
  const c=selected,r=current;
  if(!c||!r||!retourDisponible)return;
  const shown=visible();
  if(!locale(r.source))retours.voir(r,shown.includes(c)?shown:[...shown,c],retourComplet);
  const lot=choixActuel()===c.id?null:c.id;
  const enregistrement=valider(r,lot);
  save();render();select(c,false);
  if(locale(r.source))return;
  await enregistrement;
  if(current===r&&selected===c&&!retours.etat().stockageLocal&&!retours.etat().distante)
   set('lotHint','Sauvegarde en attente. Gardez cette page ouverte ou exportez vos retours depuis l’historique.');
 };
 async function restore(r,rerun=false){
  cancelRead();const seq=runId;
  await retours.pret;
  const cle=locale(r.source)?null:r.cleRetour||await apprentissage.identite(r.listing,'',r.p);
  if(seq!==runId)return;
  r={...r,cleRetour:cle,enquete:locale(r.source)?null:r.enquete||crypto.randomUUID()};
  current=r;place=r.city;city(place);fill(r.p);
  $('listing').value=referenceUrl=r.listing||'';$('listingText').value='';
  read=r.source||null;observations();switchEntry(referenceUrl?'url':'manual');
  $('mode').value=r.p.mode;$('tolerance').value=r.p.tolerance;$('scope').value=String(r.scope||0);
  $('radius').value=String(r.p.rayon||0);anchor=r.p.centre||null;zone=r.p.zone||null;mode(null);
  let rows=[];
  try{rows=JSON.parse(sessionStorage.getItem('atlas.fiches.'+r.id)||'[]')}catch{}
  if(!rerun&&rows?.length){
   streams=[];count=10;ranked=rows;reveal=false;selected=null;tab='parcel';openList();
   set('summary','Aperçu enregistré · '+new Date(r.time).toLocaleString('fr-FR'));
   $('info').replaceChildren(node('p','Fiches conservées dans cette session. Relancez pour actualiser les sources, les bâtiments et les rangs.'));
   $('info').append(button('Actualiser les résultats',()=>search(r)));
   retourDisponible=true;retourComplet=!locale(r.source)&&!!retours.bilan().sessions.get(r.enquete)?.complete;
   render();if(visible()[0])select(visible()[0]);else clearSelection();show('more',false);$('sources').open=true;
  }else search(r,true);
 }
 function resumeRetours(message){
  const b=retours.bilan(),pl=(n,s)=>n+' '+s+(n>1?'s':'');
  set('retoursTotal',pl(b.confirmes,'recherche')+' avec terrain confirmé · '+b.sans+' sans terrain trouvé'+(b.partiels?' · '+b.partiels+' partielle(s)':''));
  const etat=retours.etat();
  set('retoursEtat',message||(!etat.stockageLocal?'Sauvegarde du navigateur indisponible. Exportez vos retours pour en garder une copie.':etat.distante?'Retours conservés dans ce navigateur et synchronisés avec le Radar.':etat.localUniquement?'Accès public. Les retours sont conservés dans ce navigateur uniquement.':'Retours conservés dans ce navigateur. Synchronisation en attente.'));
 }
 $('exportRetours').onclick=()=>{
  const blob=new Blob([retours.exporter()],{type:'application/json'}),url=URL.createObjectURL(blob),a=node('a');
  a.href=url;a.download='atlas-radar-retours.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 };
 $('importRetours').onclick=()=>$('fichierRetours').click();
 $('fichierRetours').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
   const n=await retours.importer(JSON.parse(await file.text()));
   resumeRetours(n+' retour(s) ajouté(s).');if(selected){render();select(selected,false)}
  }catch{resumeRetours('Restauration impossible. Choisissez un export JSON du Radar.')}
  e.target.value='';
 };
 $('recent').onclick=async()=>{
  await retours.pret;resumeRetours();
  const box=$('records');box.replaceChildren();
  for(const rec of records()){
   const p=rec.p;
   const b=button([rec.city.nom,p.type_bien,p.surface_terrain?area(p.surface_terrain):area(p.surface_habitable)].join(' · '),()=>{
    $('history').close();restore(rec);
   });
   const session=retours.bilan().sessions.get(rec.enquete);
   const lot=choixActuel(rec);
   const retour=lot?'Terrain confirmé · '+lot:session?.complete?'Aucun terrain trouvé':session?'Recherche partielle':'';
   b.append(node('span',[new Date(rec.time).toLocaleString('fr-FR'),retour].filter(Boolean).join(' · ')));
   for(const [id,d] of Object.entries(rec.decisions||{}))b.append(node('span',id+' · '+d.status+(d.note?' · '+d.note:'')));
   box.append(b);
  }
  if(!box.children.length)box.append(node('p','Les recherches apparaîtront ici.'));
  $('history').showModal();
 };
 $('closeHistory').onclick=()=>$('history').close();
 function decide(status){
  const c=selected,prev=current.decisions[c.id],dialog=$('decision');
  set('decisionTitle',status==='Écartée'?'Écarter cette piste':'Marquer pour vérification');
  set('decisionRef',c.parcelles.join(' + '));$('reason').value=prev?.note||'';dialog.returnValue='';
  dialog.onclose=()=>{
   if(!['save','clear'].includes(dialog.returnValue))return;
   if(dialog.returnValue==='clear')delete current.decisions[c.id];
   else{
    if(choixActuel()===c.id)valider(current,null);
    current.decisions[c.id]={status,note:$('reason').value.trim(),at:Date.now()};
   }
   save();render();
   if(reportDecision(c)==='Écartée'&&!reveal){
    const next=visible()[0];if(next)select(next);else{clearSelection();notify('Aucune autre fiche visible. Affichez les fiches écartées ou chargez la suite.')}
   }else select(c,false);
  };
  dialog.showModal();
 }
 all('[data-status]').forEach(b=>b.onclick=()=>decide(b.dataset.status));
 $('discarded').onclick=()=>{reveal=!reveal;notify();render();if(retourDisponible)relever(retourComplet);if(!selected||!visible().includes(selected)){if(visible().length)select(visible()[0]);else clearSelection()}};
 function stop(){
  runId++;controller?.abort();controller=null;notify();
 }
 function clearSelection(){
  selected=null;facade.clear();googleViewer?.clear();overlay?.clearLayers();show('selected',false);show('pager',false);show('listingGallery',false);
  $('workspace').classList.remove('has-selection');map?.invalidateSize();
 }
 function edit(manual=true){
  stop();clearSelection();pins?.clearLayers();show('matches',false);show('editor');document.body.classList.remove('found');
  if(manual)switchEntry('manual');
  aside.scrollTop=0;map?.invalidateSize();if(phone())aside.scrollIntoView();
 }
 $('edit').onclick=()=>edit();
 $('cancel').onclick=()=>{stop();if(!ranked.length)edit();else{relever(retourComplet);save();notify('Recherche arrêtée. Seules les communes déjà chargées sont affichées.')}};
 $('reset').onclick=()=>{
  cancelRead();
  f.reset();$('town').value=$('listing').value=$('listingText').value=referenceUrl='';
  read=current=place=anchor=zone=linkLocation=null;streams=[];ranked=[];f.querySelectorAll('details').forEach(d=>d.open=false);
  switchEntry('url');observations();typeChanged();mode(null);edit(false);map?.setView([46.93,-1.49],9);show('guide');$('listing').focus();
 };
 function openList(){
  show('editor',false);show('matches');show('guide',false);document.body.classList.add('found');
  set('matchTown',current.city.nom);$('sort').value=current.p.mode;
  const box=$('chips');box.replaceChildren();
  if(current.source?.locale_veille)box.append(tag('Fiche de ce navigateur'));
  else if(current.source?.veille_serveur||current.source?.source==='Flux autorisé')box.append(tag('Fiche de la base Atlas'));
  else if(current.source?.source==='Fluximmo')box.append(tag('Annonce via Fluximmo'));
  for(const [k,value] of Object.entries(current.p)){
   if(!fields[k]||!has(value))continue;
   const b=button((k==='type_bien'?'':names[k]+' ')+textValue(value)+(/^surface/.test(k)?' m²':'')+(k==='type_bien'?'':' ×'),()=>{
    edit();
    if(k!=='type_bien')fields[k].value='';
    const details=fields[k].closest('details');if(details)details.open=true;
    fields[k].focus();
   });
   b.title=k==='type_bien'?'Modifier le type':'Retirer ce critère et modifier la recherche';box.append(b);
  }
  if(current.p.zone)box.append(tag('Zone délimitée'));
  if(current.p.rayon)box.append(tag(unit(current.p.rayon,'m')));
  if(current.scope)box.append(tag('Voisines · '+current.scope+' km'));
  aside.scrollTop=0;map?.invalidateSize();
 }
 function withChoice(limit){
  const rows=ranked.slice(0,limit),confirmed=choixActuel();
  if(confirmed&&!rows.some(c=>c.id===confirmed)){
   const chosen=ranked.find(c=>c.id===confirmed);
   if(chosen)rows.push(chosen);
  }
  return rows;
 }
 const visible=()=>withChoice(count).filter(c=>reveal||reportDecision(c)!=='Écartée');
 function total(){return streams.reduce((s,t)=>s+t.total,0)}
 function merge(){
  ranked=streams.flatMap(s=>s.rows).sort(apprentissage.comparer(current.p.mode));
  ranked.forEach((c,i)=>c.rang=i+1);
 }
 async function page(town,signal,stream){
  const d=await request('/api/recherche-fonciere',{...current.p,code_insee:town.code,offset:stream?.next||0,limit:10,retour_classement:classement},signal);
  if(signal.aborted)return;
  const s=stream||{town,rows:[]};
  const known=new Set(s.rows.map(c=>c.id));
  s.rows.push(...d.candidats.filter(c=>!known.has(c.id)).map(c=>({...c,ville:town.nom})));
  Object.assign(s,{total:d.total,next:d.offset_suivant,meta:d});
  if(!stream)streams.push(s);
 }
 function explain(failed=[]){
  const data=streams.map(s=>s.meta),msgs=new Set(data.flatMap(r=>r.avertissements||[]));
  const sources=new Set(data.flatMap(r=>r.sources||[]));
  const num=key=>data.reduce((s,x)=>s+x[key],0);
  if(selected&&ranked.some(x=>x.id===selected.id))highlight();
  set('summary',fmt(total())+' piste'+(total()>1?'s':'')+' · '+streams.length+' commune'+(streams.length>1?'s':'')+' · '+fmt(num('duree_ms')/1000)+' s côté serveur');
  const box=$('info');box.replaceChildren();
  for(const txt of [[...sources].join(' · '),fmt(num('cadastre_importe'))+' parcelles indexées · '+fmt(num('diagnostics_lus'))+' DPE lus · '+num('liaisons')+' parcelles reliées',
   'Cadastre chargé le '+(data[0]?.charge||'—')+'.',...msgs,failed.length?'Communes indisponibles · '+failed.join(', '):'',current.warning||'',
   'La pertinence combine la concordance et la couverture. Les données manquantes réduisent la couverture. Une zone ou un rayon s’applique au centre des parcelles.']){
   if(txt)box.append(node('p',txt,'hint'));
  }
  $('sources').open=!!failed.length||!!current.warning||!ranked.length;
 }
 function neighbours(r){
  const origin=r.p.centre||r.city.centre;
  if(!r.scope||!origin||r.p.reference)return [r.city];
  const distance=c=>111.195*Math.hypot((c.centre[0]-origin[0])*Math.cos(origin[1]*Math.PI/180),c.centre[1]-origin[1]);
  return [r.city,...towns.filter(c=>c.centre&&c.code!==r.city.code&&distance(c)<=r.scope).sort((a,b)=>distance(a)-distance(b))];
 }
 async function search(r,conserver=false){
  stop();const seq=runId;
  r={...r,enquete:locale(r.source)?null:conserver&&r.enquete?r.enquete:crypto.randomUUID()};
  retourDisponible=false;retourComplet=false;
  current=r;streams=[];ranked=[];count=10;reveal=false;tab='parcel';clearSelection();pins?.clearLayers();
  controller=new AbortController();const {signal}=controller;
  const cities=neighbours(r),failed=[];
  openList();$('results').replaceChildren();set('summary','');$('info').replaceChildren();show('more',false);show('discarded',false);
  const politique=locale(r.source)?null:await retours.politique(r);
  if(seq!==runId)return;
  classement=politique;
  let firstError;
  for(const [i,town] of cities.entries()){
   if(seq!==runId)return;
   notify('Cadastre et diagnostics · '+town.nom+(cities.length>1?' ('+(i+1)+'/'+cities.length+')':''),true);
   try{
    await page(town,signal);
    if(seq!==runId)return;
    merge();explain(failed);render();
    // Un clic peut valider dès la première commune. Seul le bilan final
    // peut comptabiliser une recherche complète sans confirmation.
    if(!retourDisponible&&visible().length)retourDisponible=true;
    if(!selected&&visible().length)select(visible()[0]);
   }catch(e){if(signal.aborted)return;firstError??=e;failed.push(town.nom)}
  }
  if(seq!==runId)return;
  if(!streams.length){edit(false);notify(firstError?.message||'Recherche indisponible.',false,true);return}
  explain(failed);notify();
  relever(!failed.length);
  if(!ranked.length)notify('Aucune piste exploitable. Modifiez le périmètre, la surface ou les valeurs du diagnostic.',false,true);
  else if(visible().length){
   const chosen=choixActuel(),target=visible().find(c=>c.id===chosen)||visible()[0];
   if(selected!==target)select(target);
   if(phone())$('workspace').scrollIntoView();
  }
  save();
 }
 f.onsubmit=e=>{e.preventDefault();return startSearch(false)};
 async function startSearch(automatic){
  if(lecture)cancelRead();
  stop();const seq=runId;
  const value=$('town').value.trim();
  notify('Vérification de la commune…',true);
  try{
   const t=place||await resolve(value);if(seq!==runId)return;
   if(!t)throw Error('Choisissez une commune de la liste. Plusieurs villes peuvent partager un code postal.');
   city(t,false);
   if(tool==='draw'&&path.length)throw Error('Terminez le tracé de la zone sur la carte.');
   mode(null);const p=profile();let warning='';
   if(p.secteur&&!p.centre){
    try{
     const d=await request('/api/recherche?adresse='+encodeURIComponent(p.secteur+' '+t.nom));
     const g=d.resultats?.find(x=>x.code_insee===t.code&&x.type!=='municipality'&&x.longitude!=null&&x.latitude!=null);
     if(g){anchor=p.centre=[g.longitude,g.latitude];redraw()}
     else warning='Secteur non localisé précisément. Vérifiez le repère sur la carte.';
    }catch{warning='Géocodage du secteur indisponible.'}
   }
   if(seq!==runId)return;
   if(automatic&&!hasClue(p)){notify();askOnly(false,true);return}
   if(p.rayon&&!p.centre)p.centre=t.centre;
   if(p.reference&&p.mode!=='pertinence')p.mode='pertinence';
   p.code_insee=t.code;
   const scope=+$('scope').value;
   if(scope&&partialTowns)warning+=' La liste de communes est partielle. Certaines communes proches ne seront pas explorées.';
   if(scope&&!towns.length)throw Error('Liste des communes indisponible. Relancez avec la commune seule.');
   const listing=$('listing').value.trim();
   const source=read?{...read,photos:(read.photos||[]).filter(s=>typeof s==='string'&&s.startsWith('https://')&&s.length<=1600).slice(0,8)}:null;
   const texte=entry==='text'||read?.statut==='lecture_texte'?$('listingText').value:'';
   const cleRetour=locale(source)?null:!listing&&!texte&&read&&read===current?.source&&current.cleRetour?current.cleRetour:await apprentissage.identite(listing,texte,p);
   if(seq!==runId)return;
   const memeProfil=x=>x?.cleRetour===cleRetour&&(!locale(source)||locale(x.source)&&x.listing===listing)&&JSON.stringify({...x.p,mode:null})===JSON.stringify({...p,mode:null})&&x.scope===scope;
   const existing=memeProfil(current)?current:records().find(memeProfil);
   await search({p,city:t,scope,warning,listing,source,cleRetour,lotLocal:existing?.lotLocal,id:crypto.randomUUID(),decisions:{...existing?.decisions}});
  }catch(err){if(seq===runId)notify(err.message,false,true)}
 }
 $('sort').onchange=()=>{
  const mode=$('sort').value;$('mode').value=mode;
  search({...current,p:{...current.p,mode}},true);
 };
 $('more').onclick=async()=>{
  if(!controller)controller=new AbortController();
  const signal=controller.signal;notify('Chargement des fiches suivantes…',true);
  try{
   const required=count+10;
   // Chaque commune a son propre curseur. Ne pas sauter une fiche entre deux pages.
   for(const s of streams)while(s.next!=null&&s.rows.length<required){
    const before=s.next;await page(s.town,signal,s);if(signal.aborted)return;
    if(s.next===before)break;
   }
   merge();count=required;render();if(retourDisponible)relever(retourComplet);notify();
  }catch(e){if(!signal.aborted)notify(e.message,false,true)}
 };
function render(){
  const target=$('results');target.replaceChildren();pins?.clearLayers();
  const candidates=visible();
  for(const c of candidates){
   const b=button('',()=>{select(c);if(phone())$('workspace').scrollIntoView()},'card');
   b.dataset.id=c.id;
   const title=node('span',null,'row');
   title.append(node('span',c.rang,'position'),node('span',c.adresse||short(c)+' · '+c.ville,'address'),node('strong',current.p.reference?'Référence exacte':fmt(c.score)+'/100'));
   const main=node('span',null,'row spread');
   main.append(node('strong',area(c.surface_m2)+(c.assemblage?' cumulés':'')),node('span','Couverture '+fmt(c.couverture)+' %'));
   b.append(title,node('span',c.parcelles.join(' + '),'idline'),main);
   const tags=node('span',null,'row');
   if(reportDecision(c))tags.append(tag(reportDecision(c),'good'));
   if(c.deja_confirme&&choixActuel()!==c.id)tags.append(tag('Déjà validé pour cette annonce','good'));
   if(c.ecart_m2!=null)tags.append(tag(c.ecart_m2===0?'Terrain exact':'Écart '+area(c.ecart_m2),c.ecart_m2===0?'good':''));
   const d=c.diagnostics[0];if(d)tags.append(tag('DPE '+(d.classe_dpe||'')+' '+(d.energie??'—')+' · GES '+(d.ges??'—')));
   if(c.divergents.length)tags.append(tag(c.divergents.length+' écart'+(c.divergents.length>1?'s':''),'warn'));
   if(c.assemblage)tags.append(tag(c.parcelles.length+' parcelles'));
   b.append(tags);target.append(b);
  }
  show('more',streams.length&&withChoice(count).length<total());
  const hidden=ranked.slice(0,count).filter(c=>reportDecision(c)==='Écartée').length;
  show('discarded',hidden>0);set('discarded',reveal?'Masquer les fiches écartées':'Afficher les fiches écartées ('+hidden+')');
  if(map){
   for(const c of candidates){
    const center=window.AtlasParcelGoogle.center(c);if(!center)continue;
    const icon=L.divIcon({className:'pin'+(selected?.id===c.id?' chosen':''),iconSize:[29,29],html:String(c.rang)});
    const pin=L.marker(center,{icon,title:short(c),keyboard:true}).addTo(pins);
    pin.atlasId=c.id;
    pin.on('click',()=>{if(tool)return;select(c);showCard(c)});
   }
  }
  highlight();
 }
 function highlight(){
  const items=visible(),i=items.findIndex(c=>c.id===selected?.id);
  for(const b of all('.card')){const active=b.dataset.id===selected?.id;b.classList.toggle('active',active);b.setAttribute('aria-current',String(active))}
  pins?.eachLayer(m=>m.getElement()?.classList.toggle('chosen',m.atlasId===selected?.id));
  show('pager',i>=0);set('rank',(i+1)+' / '+items.length);$('prev').disabled=i<=0;$('next').disabled=i>=items.length-1;
 }
 function showCard(){
  if(phone())return;
  aside.scrollTop=0;
 }
 function step(delta){
  const list=visible(),i=list.findIndex(x=>x.id===selected?.id);
  if(list[i+delta]){select(list[i+delta]);showCard(list[i+delta])}
 }
 $('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
 $('all').onclick=()=>{
  if(!map)return;
  mode(null);overlay.clearLayers();
  for(const c of visible())for(const p of c.composants)if(p.geometry)L.geoJSON(p.geometry,{style:{weight:2,fillOpacity:.14,color:c.id===selected?.id?'#d0006d':'#254a88'}}).addTo(overlay).on('click',()=>select(c));
  const b=overlay.getBounds();if(b.isValid())map.fitBounds(b,{maxZoom:17,padding:[45,75]});
  if(phone())$('map').scrollIntoView();else $('workspace').scrollTop=0;
 };
 function focus(c){
  if(!map)return;
  map.invalidateSize();overlay.clearLayers();
  const group=L.featureGroup().addTo(overlay);
  for(const a of c.composants){
   if(!a.geometry)continue;
   L.geoJSON(a.geometry,{style:{color:'#d10068',weight:3,fillColor:'#f41382',fillOpacity:.16}}).addTo(group)
    .bindTooltip(ref(a.id)+' · '+area(a.surface_m2),{direction:'bottom',offset:[0,14],permanent:c.composants.length>1});
  }
  if(c.batiment)L.geoJSON(c.batiment,{interactive:false,style:{weight:2,color:'#153763',fillColor:'#355881',fillOpacity:.4}}).addTo(overlay);
  const bounds=group.getBounds();
  if(bounds.isValid())map.fitBounds(bounds,{animate:false,paddingTopLeft:[32,85],paddingBottomRight:[52,70],maxZoom:19});
 }
 function showStats(c){
  const summaries=$('stats'),badges=$('badges'),parts=$('parts');summaries.replaceChildren();badges.replaceChildren();parts.replaceChildren();
  const d=c.diagnostics[0];
  const cells=[[c.assemblage?'Terrain cumulé':'Terrain',area(c.surface_m2)],['Emprise bâtie',area(c.emprise_m2)],['CES indicatif',unit(c.ces,'%')],['Construction',c.annee||'—'],['DPE / GES',d?(d.classe_dpe||'—')+' / '+(d.classe_ges||'—'):'—']];
  for(const [name,value] of cells){const el=node('div');el.append(node('span',name),node('strong',value));summaries.append(el)}
  if(c.assemblage)parts.append(node('p',c.composants.map(v=>ref(v.id)+' · '+area(v.surface_m2)).join('  +  ')+' — Assemblage à confirmer.'));
  if(c.parcelles_batiment?.length>1)parts.append(node('p','Groupe bâti sur plusieurs parcelles · '+c.parcelles_batiment.join(', ')));
  if(c.batiment)parts.append(node('p','Le contour bleu représente le groupe bâti lié. Le rose indique les limites cadastrales.'));
  if(c.lien_ambigu)parts.append(node('p',c.methode_lien==='proximite'?'Point BAN situé dans cette parcelle. Lien avec le bien à contrôler.':'Le rattachement à cette parcelle est à vérifier.'));
  if(d)parts.append(node('p','DPE '+d.id+' · '+(d.date||'Date inconnue')+' · '+area(d.surface_m2)+' · '+unit(d.energie,'kWh/m²/an')+' · '+unit(d.ges,'kgCO₂/m²/an')));
  if(current.p.type_bien==='appartement')parts.append(node('p','Identification à l’échelle de l’immeuble. Lot à confirmer.'));
  for(const v of c.concordants.slice(0,5))badges.append(tag(v,'good'));
  for(const v of c.divergents.slice(0,5))badges.append(tag(v,'warn'));
  if(c.manquants.length)badges.append(tag(c.manquants.length+' critères à vérifier'));
  const box=$('proof'),table=node('table'),h=node('tr');
  box.replaceChildren(node('p','Concordance '+fmt(c.concordance)+' % · couverture '+fmt(c.couverture)+' % · indice '+fmt(c.score)+'/100','hint'));
  for(const s of ['Critère','Annonce','Source','Écart'])h.append(node('th',s));table.append(h);
  for(const r of c.preuves){
   const tr=node('tr'),a=r.annonce,b=r.reference,diff=typeof b==='number'&&typeof a==='number'?Math.round(100*(b-a))/100:null;
   const val=v=>typeof v==='number'?fmt(v):textValue(v);
   for(const v of [r.critere+(r.unite?' ('+r.unite+')':''),val(a),val(b),diff==null?r.concordance===1?'Accord':'À vérifier':(diff>0?'+':'')+fmt(diff)])tr.append(node('td',v));table.append(tr);
  }
  if(c.preuves.length)box.append(table);
  if(c.manquants.length)box.append(node('p','Sans comparaison · '+c.manquants.join(', '),'hint'));
  if(read?.date_index)box.append(node('p','Fiche enregistrée le '+new Date(read.date_index).toLocaleString('fr-FR')+' · Vérifie la disponibilité sur le portail.','hint'));
  else if(read?.date)box.append(node('p','Profil lu le '+new Date(read.date).toLocaleString('fr-FR')+' · '+(read.source||'annonce'),'hint'));
  if(current.p.indices)box.append(node('p','À vérifier sur la carte · '+current.p.indices,'hint'));
 }
 async function enrichment(c){
  const box=$('data');box.replaceChildren(node('p','Lecture des données disponibles…'));
  const params=new URLSearchParams({code_insee:c.code_insee,parcelles:c.parcelles.join(',')});
  const get=path=>request(path).catch(()=>null);
  const a=get('/api/batiments-mutations?'+params),b=c.batiment_id?get('/api/batiments-fiche?'+new URLSearchParams({code_insee:c.code_insee,id:c.batiment_id})):null;
  const g=(await b)?.batiment;
  if(selected!==c||tab!=='data')return;
  box.replaceChildren(node('h3','Groupe de bâtiments'));
  const info=[['Logements',c.logements??g?.logements],['Lots RNIC',c.lots],['Hauteur',c.hauteur?unit(c.hauteur,'m'):null],['Niveaux',c.niveaux],['Copropriété',c.copro],['Usage',g?.usage],['Toiture',g?.toiture]].filter(x=>has(x[1]));
  box.append(node('p',info.map(([k,v])=>k+' · '+v).join('   /   ')||'Aucune caractéristique vérifiée sur ce bâtiment.'));
  for(const entity of g?.personnes_morales||[]){
   const para=node('p','Personne morale liée au bâtiment · '+(entity.nom||entity.siren));
   if(entity.siren)para.append(button('Consulter SIRENE',async()=>{
    const r=await get('/api/batiments-sirene?siren='+encodeURIComponent(entity.siren));
    para.append(node('span',r?.entreprise?' '+[r.entreprise.denomination,r.entreprise.forme_juridique,r.entreprise.etat].filter(Boolean).join(' · '):' Fiche indisponible.'));
   }));
   box.append(para);
  }
  const sales=node('p','Chargement des mutations…');box.append(node('h3','Ventes DVF'),sales);
  const res=await a;if(selected!==c||tab!=='data')return;
  sales.replaceChildren();const list=res?.ventes||[];
  if(!list.length)sales.textContent=res?.couverture?.every(x=>x.statut==='disponible')?'Aucune vente individuelle trouvée sur cette sélection.':'Historique incomplet ou indisponible.';
  else for(const s of list.slice(0,12))box.append(node('p',[s.date,s.type,area(s.surface),unit(s.valeur,'€'),s.parcelle].join(' · ')));
  box.append(node('p','DVF 2024 à 2026 selon disponibilité. Une transaction peut concerner un autre local de la même parcelle.','hint'));
 }
 let galleryKey=null;
 function listingGallery(){
  const photos=$('photos'),srcs=(read?.photos||current?.source?.photos||[]).filter(s=>typeof s==='string'&&s.startsWith('https://')).slice(0,8);
  const listing=$('original').hidden?'':$('original').href;
  show('listingGallery',true);
  const key=JSON.stringify([listing,srcs]);
  if(galleryKey===key)return;
  galleryKey=key;photos.replaceChildren();show('galleryListing',!!listing);
  if(listing)$('galleryListing').href=listing;else $('galleryListing').removeAttribute('href');
  const empty=()=>{if(!photos.children.length)photos.append(node('span',listing?'Photos indisponibles ici. Elles peuvent être consultées dans l’annonce.':'Aucune photo fournie avec ces critères.','hint'))};
  for(const [index,url] of srcs.entries()){
   const a=node('a'),img=node('img');a.href=url;a.target='_blank';a.rel='noopener noreferrer';
   img.loading='lazy';img.referrerPolicy='no-referrer';img.alt='Photo '+(index+1)+' de l’annonce';
   img.onerror=()=>{if(key===galleryKey){a.remove();empty()}};
   a.append(img);photos.append(a);img.src=url;
  }
  empty();
 }
 function views(){
  const mode=document.querySelector('[data-google-mode][aria-pressed="true"]');
  if(!mode)document.querySelector('[data-google-mode="plan"]').click();
 }
 function display(next){
  tab=next;
  for(const b of all('[data-display]')){const active=b.dataset.display===tab;b.setAttribute('aria-pressed',String(active));show(b.dataset.display,active)}
  if(tab==='views')views();
  if(tab==='data'&&selected)enrichment(selected);
 }
 all('[data-display]').forEach(b=>b.onclick=()=>{
  display(b.dataset.display);if(tab==='views'||tab==='data')$('tabs').scrollIntoView({block:'start'});
 });
 function select(c,zoom=true){
  if(!c)return;
  selected=c;googleViewer?.select(c);
  show('selected');$('workspace').classList.add('has-selection');
  if(zoom){mode(null);if(!phone())aside.scrollTop=0;if(tab!=='views'&&tab!=='data')$('workspace').scrollTop=0;focus(c)}
  highlight();
  set('selectedName',c.adresse||short(c)+' · '+c.ville);
  set('identity',c.parcelles.join(' + ')+' · '+(c.adresse?c.ville+' · ':'')+(current.p.reference?'Référence exacte':'Indice '+fmt(c.score)+'/100')+(c.distance_m!=null?' · '+unit(c.distance_m,'m')+' du repère':''));
  set('copy','Copier la référence');actualiserBouton();
  const q=new URLSearchParams({adresse:c.adresse||c.ville,code_insee:c.code_insee});
  $('market').href='/dashboard.html?'+q;
  q.set('parcelles',c.parcelles.join(','));q.set('commune',c.ville);
  $('graphic').href='/etude-graphique.html?'+q;
  show('original',false);
  try{
   const url=new URL(current.listing);
   if(url.protocol==='https:'&&!url.username&&!url.password){$('original').href=url.href;show('original')}
  }catch{}
  const d=current.decisions[c.id];
  set('chosenStatus',d?d.status+' · '+new Date(d.at).toLocaleDateString('fr-FR')+(d.note?' · '+d.note:''):'');
  for(const b of all('[data-status]'))b.setAttribute('aria-pressed',String(b.dataset.status===d?.status));
  facade.select(c);listingGallery();showStats(c);display(tab);
 }
 $('copy').onclick=async()=>{
  if(!selected)return;
  const s=selected.parcelles.join(' + ');
  try{await navigator.clipboard.writeText(s);set('copy','Référence copiée')}catch{set('copy',s)}
 };
})();
