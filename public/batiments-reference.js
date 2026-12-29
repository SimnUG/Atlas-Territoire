'use strict';
(function(){
 const COLORS={A:'#4f6c1f',B:'#7f9f53',C:'#a0da1a',D:'#f6dd20',E:'#f6a112',F:'#e65c16',G:'#c92320',NR:'#775c51'};
 const CATEGORIES=[
  ['dpe','DPE représentatifs',Object.keys(COLORS).map(k=>[k,k==='NR'?'Non renseigné':k])],
  ['surface','Emprise au sol (BDNB)',[['lt250','< 250 m²'],['250-500','251 à 500 m²'],['500-1000','501 à 1 000 m²'],['1000-1500','1001 à 1500 m²'],['1500-2000','1501 à 2000 m²'],['2000-2500','2001 à 2500 m²'],['gt2500','> 2500 m²'],['unknown','Non renseigné']]],
  ['parc','Nature du bâtiment',[['prive','Parc privé'],['social','Parc social'],['unknown','Non renseigné']]],
  ['owner','Type de propriétaires',[['physique','Pers. physique'],['morale','Pers. morale'],['unknown','Non renseigné']]],
  ['usage','Type de bâtiment',[['residentiel','Résidentiel'],['tertiaire','Tertiaire / autre'],['unknown','Non renseigné']]],
  ['annee','Périodes de construction',[['pre1949','< 1949'],['1949-1959','1949 à 1959'],['1960-1974','1960 à 1974'],['1975-1993','1975 à 1993'],['1994-2000','1994 à 2000'],['2001-2010','2001 à 2010'],['post2010','> 2010'],['unknown','Non renseigné']]]
 ];
 let data=null,selected=null,map=null,markers=null,loadPromise=null,rootEl=null,draw=0;
 const enabled={};CATEGORIES.forEach(([key,,opts])=>enabled[key]=new Set(opts.map(x=>x[0])));
 const layers={points:true,emprises:true,addresses:false,parcelles:false};
 let parcelLayer=null,outlineLayer=null,vectorGridPromise=null;
 const make=(tag,cls,label)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(label!==undefined)e.textContent=label;return e};
 const format=n=>Number.isFinite(n)?new Intl.NumberFormat('fr-FR').format(n):'—';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function band(r,key){
  const n=key==='surface'?r.surface:r.annee_construction;
  if(!Number.isFinite(n))return 'unknown';
  if(key==='surface')return n<250?'lt250':n<=500?'250-500':n<=1000?'500-1000':n<=1500?'1000-1500':n<=2000?'1500-2000':n<=2500?'2000-2500':'gt2500';
  return n<1949?'pre1949':n<=1959?'1949-1959':n<=1974?'1960-1974':n<=1993?'1975-1993':n<=2000?'1994-2000':n<=2010?'2001-2010':'post2010';
 }
 function category(r,key){
  if(key==='dpe')return r.dpe||'NR';
  if(key==='surface'||key==='annee')return band(r,key);
  if(key==='parc')return r.parc_social===true?'social':r.parc_prive===true?'prive':'unknown';
  if(key==='owner'){const s=(r.proprietaire_type||'').toLowerCase();return s.includes('morale')?'morale':s.includes('physique')?'physique':'unknown'}
  if(key==='usage'){const s=(r.usage||r.type_batiment||'').toLowerCase();return !s?'unknown':/(résiden|residen|logement|habitation|maison|collectif)/.test(s)?'residentiel':'tertiaire'}
  return 'unknown';
 }
 function visible(r){return CATEGORIES.every(([key])=>enabled[key].has(category(r,key)))}
 // Un filtre où rien n'est renseigné n'apprend rien : il ne s'affiche pas.
 const utile=(rows,key)=>rows.some(r=>!['unknown','NR'].includes(category(r,key)));
 function totals(rows,key){const result={};for(const r of rows){const val=category(r,key);result[val]=(result[val]||0)+1}return result}
 function sidebar(all){
  const aside=make('aside','bd-filters');
  for(const [key,title,opts] of CATEGORIES){
   if(!utile(all,key))continue;
   const section=make('section','bd-filter-group');
   section.append(make('h3',null,title));const counts=totals(all,key);
   for(const [value,label] of opts){
    const count=counts[value]||0;
    if(!count&&value==='unknown')continue;
    const row=make('label','bd-filter-row');
    const input=make('input');input.type='checkbox';input.checked=enabled[key].has(value);
    input.onchange=()=>{input.checked?enabled[key].add(value):enabled[key].delete(value);update()};
    const square=make('span','bd-color');square.style.background=key==='dpe'?COLORS[value]:'#cfb8a0';
    const name=make('span','bd-filter-name',label),n=make('span','bd-count',format(count));
    row.append(input,square,name,n);
    // Une part n'a de sens que sur une lecture terminée et complète.
    if(data.exhaustif&&!data.enCours)row.append(make('span','bd-percent',(100*count/all.length).toLocaleString('fr-FR',{maximumFractionDigits:1})+' %'));
    section.append(row);
   }
   aside.append(section);
  }
  const exportButton=make('button','bd-export','▦ Export CSV');exportButton.type='button';
  exportButton.onclick=()=>{
   const head=['ID BDNB','Adresse','DPE représentatif','Surface emprise','Construction','Latitude','Longitude','Usage','Logements'];
   const csv=[head,...data.batiments.filter(visible).map(r=>[r.id,r.adresse,r.dpe,r.surface,r.annee_construction,r.latitude,r.longitude,r.usage,r.logements])]
    .map(a=>a.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(';')).join('\r\n');
   const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=make('a');
   a.href=url;a.download='batiments-bdnb-'+data.code_insee+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
  aside.append(exportButton);
  const source=make('p','bd-small','Sources : BDNB / CSTB pour les groupes et caractéristiques ; ADEME pour les diagnostics lorsqu’ils sont disponibles. Les absences ne sont pas estimées.');
  aside.append(source);return aside;
 }
 function loadLeaflet(){
  if(window.L)return Promise.resolve(window.L);
  if(loadPromise)return loadPromise;
  loadPromise=new Promise((resolve,reject)=>{
   if(!document.querySelector('link[data-bd-leaflet]')){const link=make('link');link.rel='stylesheet';link.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';link.dataset.bdLeaflet='1';document.head.append(link)}
   const script=make('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
   script.onload=()=>window.L?resolve(window.L):reject(Error('Carte indisponible'));
   script.onerror=()=>reject(Error('Le module de carte ne se charge pas'));document.head.append(script);
  }).catch(e=>{loadPromise=null;throw e});return loadPromise;
 }
 function loadVectorGrid(){
  if(window.L?.vectorGrid?.protobuf)return Promise.resolve(window.L);
  if(vectorGridPromise)return vectorGridPromise;
  vectorGridPromise=loadLeaflet().then(()=>new Promise((resolve,reject)=>{
   const script=make('script');
   script.src='https://unpkg.com/leaflet.vectorgrid@1.3.0/dist/Leaflet.VectorGrid.bundled.js';
   script.onload=()=>window.L?.vectorGrid?.protobuf?resolve(window.L):reject(Error('Module emprises BDNB indisponible'));
   script.onerror=()=>reject(Error('Impossible de charger le module vectoriel BDNB'));
   document.head.append(script);
  })).catch(e=>{vectorGridPromise=null;throw e});
  return vectorGridPromise;
 }
 function updateOutlines(){
  if(!map)return;
  if(outlineLayer){map.removeLayer(outlineLayer);outlineLayer=null}
  if(!layers.emprises)return;
  const currentMap=map,connus=new Set((data?.batiments||[]).map(b=>b.id));
  loadVectorGrid().then(L=>{
   if(currentMap!==map||!layers.emprises)return;
   outlineLayer=L.vectorGrid.protobuf('https://api.bdnb.io/v1/bdnb/tuiles/batiment_groupe/{z}/{x}/{y}.pbf',{
    minZoom:14,maxNativeZoom:14,maxZoom:20,
    interactive:true,
    vectorTileLayerStyles:{
     sql_statement:props=>{
      const clas=String(props.classe_bilan_dpe||'').toUpperCase();
      if(!connus.has(String(props.batiment_groupe_id||''))||!enabled.dpe.has(COLORS[clas]?clas:'NR'))return {fill:false,stroke:false,weight:0};
      return {fill:true,fillColor:COLORS[clas]||COLORS.NR,fillOpacity:.35,color:'#562a2f',weight:.7};
     }
    },attribution:'© BDNB / CSTB'
   });
   outlineLayer.on('click',e=>{
    const props=e.layer?.properties||{};
    const id=String(props.batiment_groupe_id||'');
    const b=(data?.batiments||[]).find(x=>x.id===id)||{id,code_insee:props.code_commune_insee||null,adresse:props.l_libelle_adr?.[0]||null,dpe:props.classe_bilan_dpe||null};
    if(id)select(b);
   });
   outlineLayer.addTo(map);
  }).catch(e=>{const target=rootEl?.querySelector('.bd-summary');if(target)target.textContent+=' · Emprises non accessibles : '+e.message});
 }
 function closeMap(){if(map){try{map.remove()}catch(_){}map=null;markers=null;parcelLayer=null;outlineLayer=null}}
 function drawMap(container,state){
  const current=++draw;
  loadLeaflet().then(L=>{
   if(current!==draw||!container.isConnected)return;
   const loc=state.loc||{},[lat,lon]=data.centre,carre=L.latLng(lat,lon).toBounds(500);
   map=L.map(container,{preferCanvas:true,scrollWheelZoom:false}).fitBounds(carre);
   const ign='https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/png';
   const primary=L.tileLayer(ign,{maxZoom:19,attribution:'© IGN'});
   const backup=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'});
   primary.on('tileerror',()=>{if(map&&map.hasLayer(primary)){map.removeLayer(primary);backup.addTo(map)}});
   primary.addTo(map);L.control.layers({'Plan IGN':primary,'OpenStreetMap':backup}).addTo(map);
   const parcelles='https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=CADASTRALPARCELS.PARCELLAIRE_EXPRESS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/png';
   parcelLayer=L.tileLayer(parcelles,{maxZoom:19,opacity:.65,attribution:'© IGN / DGFiP – Parcellaire Express'});
   if(layers.parcelles)parcelLayer.addTo(map);
   markers=L.layerGroup().addTo(map);
   map.on('zoomend',()=>{if(layers.emprises&&map.getZoom()>=14&&!outlineLayer)updateOutlines()});
   map.on('zoomend',()=>{if(map&&layers.addresses)showPoints()});
   L.rectangle(carre,{color:'#421d22',weight:1.5,dashArray:'6 5',fill:false,interactive:false}).addTo(map);
   {
    const location=L.circleMarker([lat,lon],{radius:9,color:'#ffc400',weight:4,fillColor:'#d2471f',fillOpacity:1}).addTo(map);
    location.bindPopup('Adresse étudiée : '+esc(loc.adresse||loc.commune||''));
   }
   showPoints();
   if(layers.emprises)updateOutlines();
  }).catch(e=>container.append(make('p','bd-error',e.message)));
 }
 function showPoints(){
  if(!map||!markers)return;
  markers.clearLayers();
  if(!layers.points)return;
  const L=window.L;
  const all=data?.batiments||[],filtered=all.filter(visible),fg=L.featureGroup();
  for(const b of filtered){
   if(!Number.isFinite(b.latitude)||!Number.isFinite(b.longitude))continue;
   const layer=L.circleMarker([b.latitude,b.longitude],{radius:5,color:'#3c1b1e',weight:.8,fillColor:COLORS[b.dpe||'NR'],fillOpacity:.85});
   layer.bindPopup('<strong>'+esc(b.adresse||'Groupe BDNB')+'</strong><p>Classe DPE représentative : '+esc(b.dpe||'non renseignée')+'</p><p>Emprise : '+esc(format(b.surface))+' m²</p>');
   if(layers.addresses&&map.getZoom()>=16&&filtered.length<=300&&b.adresse)
    layer.bindTooltip(esc(b.adresse),{permanent:true,direction:'top',opacity:.8});
   layer.on('click',()=>select(b));layer.addTo(fg);
  }
  fg.addTo(markers);
 }
 let openPanel=null,activeTab='batiments',detailRequest=0,detailData=null,saleData=null;
 const sireneCache=new Map();
 const detailValue=v=>v===null||v===undefined||v===''?'Non renseigné':String(v);
 function detailRow(parent,label,value){
  const line=make('div','bd-fiche-row');
  line.append(make('span',null,label),make('strong',null,detailValue(value)));
  parent.append(line);return line;
 }
 function section(parent,title,entries){
  const box=make('section','bd-fiche-section');box.append(make('h3',null,title));
  for(const [label,value] of entries)detailRow(box,label,value);
  parent.append(box);return box;
 }
 function closePanel(){
  if(!openPanel)return;
  openPanel.remove();openPanel=null;
  document.body.classList.remove('bd-panel-open');
 }
 function select(b){
  selected=b;activeTab='batiments';detailData=null;saleData=null;
  const token=++detailRequest;
  closePanel();
  const backdrop=make('div','bd-backdrop'),panel=make('aside','bd-side-panel');
  panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Fiche bâtiment détaillée');
  const top=make('div','bd-side-head'),name=make('div');
  name.append(make('strong',null,b.adresse||'Groupe de bâtiments'),make('small',null,b.id));
  const close=make('button','bd-side-close','×');close.type='button';close.setAttribute('aria-label','Fermer');close.onclick=closePanel;
  top.append(name,close);panel.append(top);
  const content=make('div','bd-side-content');
  content.append(make('p','bd-info','Chargement des données officielles de ce groupe BDNB…'));
  panel.append(content);backdrop.onclick=e=>{if(e.target===backdrop)closePanel()};
  backdrop.append(panel);document.body.append(backdrop);openPanel=backdrop;
  fetch('/api/batiments-fiche?'+new URLSearchParams({code_insee:b.code_insee||data.code_insee,id:b.id}),{headers:{Accept:'application/json'}})
   .then(async response=>{
    const d=await response.json();
    if(!response.ok||d.statut!=='disponible')throw Error(d.erreur||d.raison||'Fiche non disponible');
    return d;
   }).then(d=>{if(token!==detailRequest||!openPanel)return;detailData=d;paintPanel(content,b)})
   .catch(e=>{if(token===detailRequest&&openPanel){content.replaceChildren();content.append(make('p','bd-error',e.message))}});
 }
 function paintPanel(content,b){
  if(!detailData)return;
  const d=detailData.batiment;
  content.replaceChildren();
  section(content,'Références administratives',[
   ['Adresses regroupées',d.adresses?.length?d.adresses.join(' ; '):null],
   ['Parcelle cadastrale principale',d.parcelle_principale],
   ['Autres parcelles',d.parcelles?.filter(x=>x!==d.parcelle_principale).join(' · ')||null],
   ['Emprise au sol',Number.isFinite(d.emprise)?format(d.emprise)+' m²':null],
   ['Surface utile estimée',Number.isFinite(d.surface_utile_estimee)?format(d.surface_utile_estimee)+' m²':null],
   ['Année de construction',d.annee_construction],
   ['Hauteur',Number.isFinite(d.hauteur)?format(d.hauteur)+' m':null],
   ['Niveaux',d.niveaux]
  ]);
  if(d.methode_surface_utile)content.append(make('p','bd-small',d.methode_surface_utile));
  const tabs=make('div','bd-detail-tabs');
  for(const [id,label] of [['batiments','Bâtiments'],['proprietaires','Propriétaires personnes morales'],['copro','Copropriétés'],['dpe','DPE'],['dvf','DVF']]){
   const tab=make('button',activeTab===id?'bd-tab-active':'',label);
   tab.type='button';tab.onclick=()=>{activeTab=id;paintPanel(content,b)};
   tabs.append(tab);
  }
  content.append(tabs);
  const body=make('div','bd-tab-body');content.append(body);
  if(activeTab==='batiments'){
   section(body,'Description des constructions',[
    ['Usage principal',d.usage],['Logements',d.logements],['Étages',d.niveaux],
    ['Hauteur',Number.isFinite(d.hauteur)?d.hauteur+' m':null],
    ['Emprise au sol',Number.isFinite(d.emprise)?d.emprise+' m²':null],
    ['Surface utile estimée',Number.isFinite(d.surface_utile_estimee)?format(d.surface_utile_estimee)+' m²':null],
    ['Toiture',d.toiture],['Matériaux de murs',d.murs],
    ['Stationnements',d.stationnements]
   ]);
   body.append(make('p','bd-small',d.methodologie));
  }else if(activeTab==='proprietaires'){
   const list=d.personnes_morales||[];
   if(!list.length)body.append(make('p','bd-info','Aucune personne morale liée à ce groupe n’est publiée dans la réponse BDNB Open. Cela ne signifie pas que le bâtiment est détenu par une personne physique.'));
   for(const p of list){
    const block=section(body,'Personne morale publiée BDNB / DGFiP',[['Dénomination',p.nom],['SIREN',p.siren]]);
    if(!/^\d{9}$/.test(String(p.siren||'')))continue;
    const existing=sireneCache.get(p.siren);
    if(existing?.statut==='disponible')detailRow(block,'SIRENE — dénomination',existing.entreprise?.denomination);
    else if(existing?.statut==='non_trouve')detailRow(block,'SIRENE','Entreprise non trouvée');
    else if(!existing){
     sireneCache.set(p.siren,{statut:'chargement'});
     fetch('/api/batiments-sirene?siren='+encodeURIComponent(p.siren))
      .then(async r=>{const x=await r.json();if(!r.ok)throw Error(x.erreur||'SIRENE indisponible');return x})
      .then(x=>{sireneCache.set(p.siren,x);if(openPanel&&activeTab==='proprietaires')paintPanel(content,b)})
      .catch(()=>{sireneCache.set(p.siren,{statut:'indisponible'});if(openPanel&&activeTab==='proprietaires')paintPanel(content,b)});
    }else if(existing.statut==='chargement')detailRow(block,'SIRENE','Vérification en cours…');
    else detailRow(block,'SIRENE','Service indisponible');
   }
   body.append(make('p','bd-small','Données publiques DGFiP reprises dans la BDNB. Les personnes physiques ne sont jamais identifiées nominativement.'));
  }else if(activeTab==='copro'){
   if(!d.coproprietes?.length)body.append(make('p','bd-info','Aucun numéro RNIC renseigné dans la BDNB : absence d’information, pas preuve d’absence de copropriété.'));
   for(const id of d.coproprietes||[])section(body,'Immatriculation RNIC',[['Numéro',id],['Logements (BDNB)',d.logements],['Stationnements (RNIC/BDNB)',d.stationnements]]);
   if(detailData.fiabilite?.rnic!=='disponible')body.append(make('p','bd-error','Relation BDNB–RNIC temporairement indisponible.'));
  }else if(activeTab==='dpe'){
   section(body,'Diagnostic énergétique publié',[
    ['Classe représentative',d.dpe.classe],['Identifiant du DPE',d.dpe.numero],
    ['Date de réception',d.dpe.date],['Type de DPE',d.dpe.type],
    ['Énergie primaire',Number.isFinite(d.dpe.consommation)?d.dpe.consommation+' kWhEP/m²/an':null],
    ['GES',Number.isFinite(d.dpe.emission_ges)?d.dpe.emission_ges+' kgCO₂e/m²/an':null]
   ]);
   const known=Object.entries(d.dpe.nb_classes||{}).filter(([,n])=>Number.isFinite(n));
   if(known.length)section(body,'Répartition des DPE publiés',known.map(([classe,n])=>['Classe '+classe,n+' diagnostic(s)']));
   body.append(make('p','bd-small','Les DPE rapprochés par BDNB/ADEME ne garantissent pas la performance de tous les logements. En l’absence de diagnostic, aucune classe n’est calculée.'));
  }else if(activeTab==='dvf'){
   if(!saleData){
    const status=make('p','bd-info','Recherche des mutations sur les parcelles cadastrales reliées (2024–2026)…');body.append(status);
    if(!(d.parcelles||[]).length){status.textContent='Aucune parcelle connue : rapprochement DVF impossible.'}
    else fetch('/api/batiments-mutations?'+new URLSearchParams({code_insee:b.code_insee||data.code_insee,parcelles:d.parcelles.join(',')}))
    .then(async r=>{const x=await r.json();if(!r.ok)throw Error(x.erreur||'Service DVF indisponible');return x})
    .then(x=>{saleData=x;if(openPanel&&activeTab==='dvf')paintPanel(content,b)})
    .catch(e=>{status.className='bd-error';status.textContent=e.message});
   }else{
    const rows=saleData.ventes||[];
    if(!rows.length)body.append(make('p','bd-info','Aucune mutation de logement unique identifiée sur les parcelles dans la période publiée.'));
    for(const v of rows.slice(0,40))section(body,'Mutation du '+v.date,[
     ['Type',v.type],['Prix de vente',format(v.valeur)+' €'],['Surface',v.surface+' m²'],
     ['Prix au m²',format(v.prix_m2)+' €/m²'],['Parcelle',v.parcelle],['Adresse',v.adresse]
    ]);
    body.append(make('p','bd-small',saleData.avertissement||'Données DGFiP – DVF géolocalisées.'));
   }
  }
  section(content,'Risques environnementaux — BDNB / Géorisques',[
   ['Retrait-gonflement des argiles',d.risques.argile],
   ['Radon',d.risques.radon],['Sismicité',d.risques.sismique],
   ['Débordement',d.risques.inondation],['Submersion marine',d.risques.submersion],
   ['Ruissellement',d.risques.ruissellement]
  ]);
  const credits=make('p','bd-small');
  credits.append(document.createTextNode('Sources : '));
  for(const [label,url] of [['BDNB – CSTB',d.sources.bdnb],['BAN',d.sources.ban],
   ['Cadastre DGFiP',d.sources.cadastre],['RNIC',d.sources.rnic],
   ['ADEME',d.sources.ademe],['DVF',d.sources.dvf],['Géorisques',d.sources.georisques]]){
   const a=make('a',null,label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
   credits.append(a,document.createTextNode(' · '));
  }
  content.append(credits);
 }
 function resume(){
  const p=rootEl.querySelector('.bd-summary');if(!p)return;
  const n=data.batiments.length,vus=data.batiments.filter(visible).length;
  if(!n&&!data.enCours){p.textContent=data.exhaustif?'Aucun bâtiment recensé dans ce carré':'Lecture incomplète';return}
  p.textContent=format(vus)+(vus>1?' bâtiments affichés':' bâtiment affiché')+(vus<n?' sur '+format(n):'')
   +(data.enCours?' · lecture en cours…':data.exhaustif?'':' · lecture incomplète');
 }
 const INCOMPLET='La Base nationale des bâtiments n’a pas tout renvoyé : des bâtiments manquent autour de l’adresse. Les pourcentages ne sont donc pas affichés.';
 function avertir(){
  const zone=rootEl.querySelector('.bd-lecture');if(!zone)return;
  zone.replaceChildren();
  if(data.enCours||data.exhaustif)return;
  const btn=make('button','bd-export','Relire les bâtiments');btn.type='button';btn.onclick=()=>window.atlasReloadBatiments?.();
  zone.append(make('p','bd-error',INCOMPLET),btn);
 }
 function update(){
  if(!rootEl)return;
  resume();showPoints();
  if(layers.emprises)updateOutlines();
 }
 // Un lot de plus : compléter les filtres et les points sans refaire la carte.
 function suite(d){
  if(!rootEl?.isConnected||!rootEl.querySelector('.bd-filters')||d.batiments!==data?.batiments)return false;
  data=d;rootEl.querySelector('.bd-filters').replaceWith(sidebar(d.batiments));
  avertir();
  if(d.enCours){resume();showPoints()}else update();
  return true;
 }
 function render(root,state,options={}){
  if(!state?.loc?.code_insee)return false;
  if(openPanel&&data?.code_insee!==state.loc.code_insee)closePanel();
  closeMap();rootEl=root;root.replaceChildren();root.classList.add('bd-root');
  const d=state.batimentsData;
  const intro=make('div','bd-intro');
  intro.append(make('h2',null,'Bâtiments autour de l’adresse, environ 250 mètres'),
   make('p',null,'Carré de 500 mètres de côté centré sur '+(state.loc.adresse||state.loc.commune||'l’adresse')+'. Les chiffres portent sur ce carré, pas sur la commune.'));
  root.append(intro);
  if(!d){root.append(make('p','bd-info','Lecture des bâtiments autour de l’adresse… Les premiers points s’affichent en quelques secondes.'));return true}
  if(d.statut==='adresse'){
   root.append(make('p','bd-info','Choisissez une adresse précise, avec sa rue, pour voir les bâtiments qui l’entourent.'));
   const lien=make('a','bd-export','Choisir une adresse');lien.href='/recherche-adresse.html';root.append(lien);return true;
  }
  if(d.statut!=='disponible'){
   root.append(make('p','bd-error','La Base nationale des bâtiments ne répond pas pour le moment. Aucun bâtiment n’est affiché.'));
   const btn=make('button','bd-export','Réessayer');btn.onclick=()=>window.atlasReloadBatiments?.();root.append(btn);return true;
  }
  data=d;
  const toolbar=make('div','bd-toolbar');
  for(const [key,title] of [['points','Pastilles BDNB'],['emprises','Emprises BDNB'],['parcelles','Parcelles (cadastre)'],['addresses','Adresses (BAN)']]){
   const label=make('label');const checkbox=make('input');checkbox.type='checkbox';checkbox.checked=layers[key];
   checkbox.onchange=()=>{layers[key]=checkbox.checked;if(key==='parcelles'&&map&&parcelLayer){layers.parcelles?parcelLayer.addTo(map):map.removeLayer(parcelLayer)}else if(key==='emprises')updateOutlines();else showPoints()};label.append(checkbox,document.createTextNode(' '+title));toolbar.append(label);
  }
  toolbar.append(make('span','bd-summary',''));root.append(toolbar);
  const layout=make('div','bd-layout'),filterPanel=sidebar(d.batiments),mapHolder=make('div','bd-map');
  layout.append(filterPanel,mapHolder);root.append(layout);
  const detail=make('div','bd-detail');detail.append(make('strong',null,'Cliquez sur une pastille pour afficher la fiche du bâtiment.'));root.append(detail);
  const ade=Array.isArray(state.analysis?.dpe?.enregistrements)?state.analysis.dpe.enregistrements.filter(x=>x?.numero):[];
  if(ade.length){
   const section=make('section','bd-ademe');
   section.append(make('h3',null,'Diagnostics ADEME associés à l’adresse recherchée'));
   section.append(make('p','bd-small','DPE à la maille adresse, distincts des groupes de bâtiments BDNB. Vérifier la correspondance avec le lot ou logement étudié.'));
   const tab=make('table','bd-ademe-table'),thead=make('thead'),tr=make('tr');
   for(const name of ['Date','DPE','GES','Surface','Numéro DPE'])tr.append(make('th',null,name));
   thead.append(tr);tab.append(thead);const tbody=make('tbody');
   for(const x of ade.slice(0,100)){
    const row=make('tr');
    for(const val of [x.date||'—',x.dpe||'—',x.ges||'—',x.surface||'—',x.numero])
     row.append(make('td',null,String(val??'—')));
    tbody.append(row);
   }
   tab.append(tbody);section.append(tab);
   if(ade.length>100)section.append(make('p','bd-small','Liste limitée à 100 DPE sur '+format(ade.length)+' diagnostics rapprochés.'));
   root.append(section);
  }
  root.append(make('p','bd-small','Les pastilles grises indiquent un DPE représentatif non renseigné. La présence d’un DPE dans l’ADEME à l’adresse ne constitue pas un DPE vérifié de l’ensemble du groupe BDNB.'));
  root.append(make('div','bd-lecture'));
  const source=make('p','bd-small','Sources officielles : BDNB — CSTB (bâtiments et caractéristiques), ADEME — Observatoire DPE. Licence : se référer aux licences des jeux publiés.');root.append(source);
  avertir();update();if(!options.synthese)drawMap(mapHolder,state);return true;
 }
 window.AtlasBatimentsPage={render,suite,closePanel};
})();
