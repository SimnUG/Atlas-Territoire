'use strict';
/* Projection des graphiques et tableaux existants vers la synthèse.
 * Une rubrique sélectionnée n'est jamais remplie par des nombres simulés.
 * Les fragments sont obtenus à partir des mêmes renderers et du même state
 * que les pages normales d'Atlas.
 */
(function(){
 const RENDERERS={
  population:'AtlasPopulationPage',familles:'AtlasFamiliesPage',
  emploi:'AtlasEmploymentPage',salaires:'AtlasSalariesPage',
  revenus:'AtlasRevenusPage',migrations:'AtlasMigrationsPage',
  elections:'AtlasElectionsPage',equipements:'AtlasEquipementsPage',logements:'AtlasLogementsPage',
  social:'AtlasSocialPage',sru:'AtlasSruPage',zonage:'AtlasZonagePage',
  permis:'AtlasPermisPage',prix:'AtlasPrixPage',
  loyers:'AtlasLoyersPage',batiments:'AtlasBatimentsPage'
 };
 const PLANCHES=['regard','attractivite','habitants','habitat','economie'];
 const GROUP_MAP={
  'focus-commune':Object.fromEntries(PLANCHES.map(id=>[id,['svg']])),
  focus:{ventes:['table']},risques:{communaux:['table']},
  artificialisation:{periodes:['table'],usages:['table'],annees:['table']},
  population:{
   evolution:['.atlas-pop-overview'],ages:['[data-population-section="ages"]'],
   csp:['[data-population-section="csp"]'],origines:['[data-population-section="origines"]']},
  familles:{
   menages:['[data-families-section="menages"]'],
   familles:['[data-families-section="familles"]'],
   enfants:['[data-families-section="enfants"]']},
  emploi:{
   activite:['[data-employment-section="activite"]'],
   chomage:['[data-employment-section="chomage"]'],
   inactifs:['[data-employment-section="inactifs"]'],
   concentration:['[data-employment-section="concentration"]']},
  salaires:{
   moyen:['[data-salary-section="moyen"]'],csp:['[data-salary-section="csp"]'],
   age:['[data-salary-section="age"]']},
  revenus:{
   profils:['.atlas-rev-main-card','.atlas-rev-context'],
   emprunt:['.atlas-rev-finance'],
   composition:['.atlas-rev-composition'],
   details:['.atlas-rev-details'],
   mediane:['.atlas-rev-median-card']},
  migrations:{
   mobilite:['.mr-overview'],
   profils:['.mr-persons'],
   mouvements:['.mr-movement-section'],
   classement:['.mr-movement-section .mr-sub-card:first-child'],
   selection:['.mr-movement-section .mr-sub-card:last-child'],
   provenances:['.mr-flow-graphic','.mr-flow-side']},
  elections:{
   municipales:['.el-card'],
   bureaux:['.el-layout','.el-card'],
   comportements:['.el-accordion'],
   candidats:['.el-accordion'],
   portrait:['.el-persona-section'],
   details:['.el-layout','.el-card'],
   typologies:['.el-layout','.el-card']},
  equipements:{
   repartition:['.eq-domains-card'],
   structurants:['.eq-structural-card'],
   accessibilite:['.eq-source-note']
  },
  logements:{
   evolution:['.lg-history-pair'],
   type:['.lg-comparison-card'],
   residences:['.lg-comparison-card'],
   occupation:['.lg-comparison-card'],
   pieces:['.lg-comparison-card'],
   anciennete:['.lg-comparison-card']},
  social:{
   occupation:['.rs-section','.rs-two'],
   typologie:['.rs-section','.rs-two'],
   age:['.rs-section','.rs-two'],
   evolution:['.rs-section','.rs-two'],
   mobilite:['.rs-section','.rs-two'],
   financements:['.rs-section','.rs-two'],
   loyers:['.rs-section','.rs-two'],
   carte:['.rs-map-layout']},
  sru:{
   indicateurs:['.sru-kpis'],
   progression:['.sru-progress'],
   situation:['.sru-situation']},
  zonage:{
   reglementaire:['.za-kpis'],
   tension:['.za-panel'],
   position:['.za-panel']},
  permis:{
   production:['.pc-kpi-grid','.pc-status-section','.pc-comparison-grid'],
   typologie:['.pc-typ-row','.pc-graph-head'],
   carte:['.pc-map-layout'],
   details:['.pc-details','.pc-table-wrap']},
  prix:{
   synthese:['.dv-main-panel'],
   evolution:['.dv-chart-panel'],
   details:['.dv-heatmap','.dv-table-scroll'],
   transactions:['.dv-map-section','.dv-sale-stats'],
   historique:['.dv-sale-detail','.dv-sales-table']},
  loyers:{
   types:['.rp-grid-four'],
   evolution:['.rp-panel','.rp-chart'],
   rendement:['.rp-yield-card','.rp-panel'],
   epci:['.rp-ranking-row','.rp-panel']},
  batiments:{
   carte:['.bd-layout','.bd-summary'],
   dpe:['.bd-filter-group'],
   emprise:['.bd-summary','.bd-layout'],
   nature:['.bd-filter-group'],
   proprietaires:['.bd-filter-group'],
   fiche:['.bd-side-content','.bd-info'],
   ademe:['.bd-ademe']}
 };
 const SECTIONS_TO_INDEX={
  logements:{type:0,residences:1,occupation:2,pieces:3,anciennete:4},
  social:{occupation:0,typologie:1,age:2,evolution:3,mobilite:4,financements:5,loyers:6}
 };
 const el=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=String(value);return n};
 function dataReady(id,state,sub){
  const valid=data=>!!data&&!['indisponible','erreur','invalide'].includes(data.statut);
  const hasSection=data=>valid(data)&&!!data.sections&&(!sub||
   ['commune','epci','departement'].some(level=>data.sections[sub]?.[level]?.rows?.some(row=>Number.isFinite(row?.value))));
  // Une rubrique indisponible peut contenir le squelette de ses tableaux.
  // Ne pas confondre ce squelette avec des chiffres réellement présents.
  const check={
   population:sub&&sub!=='evolution'?hasSection(state.populationData):
    valid(state.populationData)&&!!state.populationData.series?.commune?.some(x=>Number.isFinite(x.value)),
   familles:hasSection(state.familiesData),
   emploi:sub==='concentration'?valid(state.employmentData)&&['epci','commune'].some(level=>
    Object.values(state.employmentData.concentration?.[level]||{}).some(row=>Number.isFinite(row?.value))):
    hasSection(state.employmentData),
   salaires:hasSection(state.salariesData),
   revenus:valid(state.revenusData),
   migrations:[state.migrationsData,state.migrationsDetail,state.migrationsMelodi].some(valid),
   elections:sub==='portrait'?[state.electionsPersona,state.populationData,state.employmentData].some(valid):
    valid(state.electionsData),
   equipements:!!state.equipementsBpeData?.domains?.length,
   logements:!!state.logementsReference,
   social:valid(state.socialData),
   sru:valid(state.sruData),
   zonage:valid(state.zonageData),
   permis:valid(state.permisData),
   prix:valid(state.prixData),
   loyers:sub==='rendement'?valid(state.rentYield):
    sub==='epci'?[state.rentEpci,state.rentEpciHistory].some(valid):
    sub?valid(state.rent):[state.rent,state.rentEpci,state.rentEpciHistory,state.rentYield].some(valid),
   batiments:valid(state.batimentsData)&&(sub!=='ademe'||!!state.analysis?.dpe?.enregistrements?.some(x=>x?.numero)),
   'focus-commune':!!state.focusCommune?.boards?.length,
   focus:!!state.quartier?.commune,
   risques:!!state.risk,
   artificialisation:!!state.enaf?.valeurs,
   programmation:!!state.analysis,
   commercialisation:!!state.analysis
  };
  return check[id]!==false;
 }
 function fallback(id,item,state,reason){
  const box=el('div','sy-data-unavailable');
  const message=id==='focus'&&['municipality','commune'].includes(state.loc?.type)?'Choisissez une adresse précise pour comparer son quartier.'
   :!dataReady(id,state,item)
   ?'Les observations officielles de cette rubrique ne sont pas encore chargées ou sont indisponibles pour cette commune.'
   :reason||'Aucune donnée vérifiée correspondante n’est actuellement affichée dans cette partie de la plateforme.';
  box.append(el('span',null,'Données indisponibles'),el('p',null,message));
  return box;
 }
 function cleanClone(node){
  const cloned=node.cloneNode(true);
  // Conserver les couleurs, onglets, filtres et états graphiques visuels.
  // Les gestionnaires d'événements ne sont pas clonés : l'aperçu reste en lecture seule.
  for(const control of cloned.querySelectorAll('button,input,select,textarea')){
   control.style.pointerEvents='none';
   control.tabIndex=-1;
  }
  const originals=node.querySelectorAll('input,select,textarea');
  const copies=cloned.querySelectorAll('input,select,textarea');
  originals.forEach((source,index)=>{
   const copy=copies[index];if(!copy)return;
   if(source.tagName==='SELECT')copy.selectedIndex=source.selectedIndex;
   else if(source.type==='checkbox'||source.type==='radio')copy.checked=source.checked;
   else copy.value=source.value;
  });
  // Seules les commandes de navigation du tableau de bord sont retirées.
  for(const unwanted of cloned.querySelectorAll('.leaflet-control-container,.leaflet-pane,.bd-backdrop,.bd-side-panel,.pc-filters,.rs-map-filters,.dv-chips,.atlas-pop-excel'))unwanted.remove();
  return cloned;
 }
 function renderHost(id,state,sub){
  const api=window[RENDERERS[id]];
  if(!api?.render)return null;
  const host=el('div','sy-capture-host '+id);
  // Les cartes Leaflet ont besoin d'un DOM connecté et pourront être
  // représentées dans le document par les données/listes récupérées.
  try{
   const success=api.renderForSummary?api.renderForSummary(host,state,sub):
    id==='batiments'?api.render(host,state,{synthese:true}):api.render(host,state);
   if(success!==true)return null;
   return host;
  }catch(error){
   console.warn('Capture de synthèse :',id,error?.message||error);
   return host;
  }
 }
 function groupBlocks(host,id,sub){
  if(!host)return [];
  const selectors=GROUP_MAP[id]?.[sub]||[];
  if(id==='logements'&&sub==='evolution'){
   const pairs=[...host.querySelectorAll('.lg-history-pair')];
   return pairs.map(pair=>pair.previousElementSibling&&pair.previousElementSibling.matches('.lg-section-header')?
    [pair.previousElementSibling,pair]:[pair]).flat();
  }
  if(id==='logements'&&sub in SECTIONS_TO_INDEX.logements){
   const cards=[...host.querySelectorAll('.lg-comparison-card')];
   return cards[SECTIONS_TO_INDEX.logements[sub]]?[cards[SECTIONS_TO_INDEX.logements[sub]]]:[];
  }
  if(id==='social'&&sub in SECTIONS_TO_INDEX.social){
   const headings=[...host.querySelectorAll('.rs-section')];
   const start=headings[SECTIONS_TO_INDEX.social[sub]];
   if(!start)return [];
   const blocks=[start];let current=start.nextElementSibling;
   while(current&&!current.matches('.rs-section')){
    blocks.push(current);current=current.nextElementSibling;
   }
   return blocks;
  }
  if(id==='loyers'){
   const panels=[...host.querySelectorAll('.rp-panel')];
   const evolution=panels.find(x=>/Évolution des loyers et du rendement brut/.test(x.querySelector('h2')?.textContent||''));
   const epci=panels.find(x=>/Position dans/.test(x.querySelector('h2')?.textContent||''));
   if(sub==='types')return [...host.querySelectorAll('.rp-kpis')];
   if(sub==='epci')return epci?[epci]:[];
   if(evolution){
    const grids=[...evolution.children].filter(n=>n.matches?.('.rp-grid-four'));
    if(sub==='evolution')return grids[0]?[grids[0]]:[];
    if(sub==='rendement')return grids[1]?[grids[1]]:[];
   }
  }
  if(id==='batiments'){
   const groups=[...host.querySelectorAll('.bd-filter-group')];
   const byTitle=(regex)=>groups.filter(x=>regex.test(x.querySelector('h3')?.textContent||''));
   if(sub==='dpe')return byTitle(/DPE représentatifs/i);
   if(sub==='emprise')return byTitle(/Emprise au sol/i);
   if(sub==='nature')return byTitle(/Nature du bâtiment|Type de bâtiment/i);
   if(sub==='proprietaires')return byTitle(/Type de propriétaires/i);
   if(sub==='ademe')return [...host.querySelectorAll('.bd-ademe')];
   if(sub==='fiche')return [...host.querySelectorAll('.bd-side-content,.bd-fiche-section')];
   if(sub==='carte')return [...host.querySelectorAll('.bd-summary,.bd-info')];
  }
  if(id==='permis'){
   const panels=[...host.querySelectorAll('.pc-panel')];
   if(sub==='production')return [...host.querySelectorAll('.pc-kpi-grid,.pc-status-section,.pc-comparison-grid')];
   if(sub==='typologie')return panels.filter(x=>/typologie|taille|pièces/i.test(x.querySelector('h3')?.textContent||''));
   if(sub==='carte')return [...host.querySelectorAll('.pc-map-layout')];
   if(sub==='details')return panels.filter(x=>/Liste des opérations|Détail d’une opération/i.test(x.querySelector('h3')?.textContent||''));
  }
  if(id==='zonage'){
   if(sub==='reglementaire')return [...host.querySelectorAll('.za-kpis')];
   if(sub==='tension')return [...host.querySelectorAll('.za-kpis,.za-warning')];
   if(sub==='position')return [...host.querySelectorAll('.za-panel')];
  }
  if(id==='migrations'&&sub==='classement')return [...host.querySelectorAll('.mr-movement-section .mr-sub-card')].slice(0,1);
  if(id==='migrations'&&sub==='selection')return [...host.querySelectorAll('.mr-movement-section .mr-sub-card')].slice(1,2);
  if(id==='elections'&&['comportements','candidats','portrait'].includes(sub)){
   const labels={comportements:'Comportements électoraux',candidats:'Résultats par candidats',portrait:'Personae'};
   return [...host.querySelectorAll('.el-accordion,.el-persona-section')].filter(n=>
    (n.textContent||'').includes(labels[sub]));
  }
  if(id==='elections'&&['municipales','bureaux','details','typologies'].includes(sub)){
   return [...host.querySelectorAll('.el-card')].filter(n=>{
    const text=n.textContent||'';
    const match={
     municipales:/Résumé des résultats|Résultats municipaux officiels/,
     bureaux:/Situation de la commune|Résultats par bureau/,
     details:/candidat|bureau de vote/i,
     typologies:/typologie|score/i
    };
    return match[sub].test(text);
   }).slice(0,4);
  }
  if(id==='prix'){
   const selectorsById={synthese:'.dv-main-panel',evolution:'.dv-chart-panel',
    details:'.dv-heatmap, .dv-table-scroll',transactions:'.dv-map-section',
    historique:'.dv-sale-detail, .dv-sales-table'};
   const nodes=[...host.querySelectorAll(selectorsById[sub])];
   if(sub==='synthese')return nodes.slice(0,1);
   return nodes;
  }
  const found=selectors.flatMap(q=>[...host.querySelectorAll(q)]);
  const unique=[...new Set(found)];
  return unique.filter(x=>!unique.some(other=>other!==x&&other.contains(x))).slice(0,12);
 }
 function basicData(id,sub,state){
  const wrapper=el('div','sy-basic-data');
  if(id==='programmation'||id==='commercialisation'){
   const categories={demographie:'population',logements:'logements',permis:'permis',prix:'prix',
    'prix-marche':'prix',revenus:'revenus',loyers:'loyers',dvf:'prix'};
   const cat=categories[sub];
   const indicators=state.analysis?.categories?.[cat]||[];
   const valid=indicators.filter(x=>typeof x.valeur==='number'&&Number.isFinite(x.valeur)&&x.statut==='disponible');
   if(valid.length){
    const table=el('table','sy-real-table'),thead=el('thead'),line=el('tr');
    ['Indicateur','Valeur','Unité','Millésime'].forEach(x=>line.append(el('th',null,x)));thead.append(line);table.append(thead);
    const tbody=el('tbody');valid.forEach(x=>{
     const row=el('tr');[x.nom,x.valeur,x.unite||'',x.millesime||''].forEach(v=>row.append(el('td',null,v)));tbody.append(row);
    });table.append(tbody);wrapper.append(table);
    wrapper.append(el('p','sy-source-line','Source : indicateurs officiels collectés par Atlas, avec leurs millésimes.'));
   }
  }
  return wrapper.childElementCount?wrapper:null;
 }
 function geographicDetails(id,sub,state){
  const n=el('div','sy-geographic-records');
  let rows=[],columns=[],title='';
  if(id==='batiments'&&['carte','fiche'].includes(sub)){
   const records=Array.isArray(state.batimentsData?.batiments)?state.batimentsData.batiments:[];
   columns=[['adresse','Adresse'],['dpe','Classe DPE'],['surface','Emprise (m²)'],
    ['annee_construction','Année de construction'],['usage','Usage'],['logements','Logements']];
   rows=records;title='Bâtiments autour de l’adresse, environ 250 mètres'+(state.batimentsData.exhaustif?'':' (lecture incomplète)');
  }else if(id==='permis'&&['carte','details'].includes(sub)){
   rows=Array.isArray(state.permisData?.dossiers)?state.permisData.dossiers:[];
   columns=[['id','Référence permis'],['adresse','Adresse'],['date','Date'],
    ['nombre','Logements'],['destination','Destination']];
   title='Opérations autorisées / commencées, données Sitadel';
  }else if(id==='prix'&&['historique','transactions'].includes(sub)){
   const sales=window.AtlasPrixPage?.sales?.(state)??state.prixData?.ventes;
   rows=Array.isArray(sales)?sales:[];
   columns=[['date','Date'],['adresse','Adresse'],['typologie','Type'],
    ['valeur','Valeur (€)'],['surface','Surface (m²)'],['prix_m2','Prix (€/m²)']];
   title='Mutations DVF géolocalisées publiées';
  }
  if(!rows.length)return null;
  n.append(el('h3','sy-geographic-title',title),
   el('p','sy-source-line','Source : données officielles déjà récupérées par Atlas. Les emplacements cartographiques interactifs sont représentés par leur inventaire dans le document Word.'));
  const table=el('table','sy-real-table'),thead=el('thead'),header=el('tr');
  columns.forEach(([,label])=>header.append(el('th',null,label)));
  thead.append(header);table.append(thead);
  const tbody=el('tbody');
  // Un aperçu de synthèse porte sur des indicateurs, pas un export brut de
  // plusieurs milliers de lignes. Toujours rendre explicite la couverture.
  const visible=rows.slice(0,200);
  for(const record of visible){
   const line=el('tr');
   for(const [key] of columns){
    const value=record?.[key];
    line.append(el('td',null,value===null||value===undefined||value===''?'—':typeof value==='number'&&key!=='annee_construction'?value.toLocaleString('fr-FR',{maximumFractionDigits:0}):String(value)));
   }
   tbody.append(line);
  }
  table.append(tbody);n.append(table);
  const total=id==='prix'&&Number.isInteger(state.prixData?.total_ventes)?
   Math.max(rows.length,state.prixData.total_ventes):rows.length;
  if(total>visible.length)n.append(el('p','sy-source-line',
   'Aperçu de '+visible.length+' éléments sur '+total+'. Consultez le détail dans l’onglet d’origine.'));
  return n;
 }
 // La planche de l'onglet Focus commune, dessinée avec les mêmes chiffres.
 function planche(sub,state,width){
  const board=state.focusCommune.boards[PLANCHES.indexOf(sub)];
  const {svg}=window.AtlasFocusPlanches.board(board,width);
  return {intro:board.intro,svg:document.importNode(new DOMParser().parseFromString(svg,'image/svg+xml').documentElement,true)};
 }
 function extract(id,sub,state){
  if(!state?.loc)return fallback(id,sub,state);
  if(['scenario','comparables','financement'].includes(sub)&&window.AtlasProjet)return window.AtlasProjet.report(state,sub);
  if(!dataReady(id,state,sub))return fallback(id,sub,state);
  if(id==='focus-commune'){
   const {intro,svg}=planche(sub,state,820),box=el('div','sy-real-content sy-planche');
   box.append(el('p',null,intro),svg);return box;
  }
  if(['focus','risques','artificialisation'].includes(id)){
   const box=el('div','sy-real-content');
   box.append(...window.AtlasContexteMarche.contenu(id,sub,state));return box;
  }
  if(id==='programmation'||id==='commercialisation')return basicData(id,sub,state)||fallback(id,sub,state);
  // Les histogrammes BPE sont récupérés depuis le même rendu que l'onglet.
  // Une carte interactive Leaflet ne peut pas toujours être copiée
  // dans un fichier Word. Les lignes officielles restent disponibles.
  const geographic=geographicDetails(id,sub,state);
  if(geographic)return geographic;
  const host=renderHost(id,state,sub);
  const blocks=groupBlocks(host,id,sub);
  if(!blocks.length)return fallback(id,sub,state);
  const content=el('div','sy-real-content');
  // Restaurer la classe du composant racine : les styles du site dépendent
  // souvent de .migration-root, .election-root, .eq-page, etc.
  const sourceRoot=[...host.children].find(child=>child.contains(blocks[0]))||host;
  const visual=el('div','sy-original-section');
  // Plusieurs renderers posent leur classe de thème directement sur host.
  // Garder aussi la classe de son enfant principal lorsqu'elle existe.
  for(const entry of [host,sourceRoot]){
   if(entry?.className&&typeof entry.className==='string')
    visual.className+=' '+entry.className;
  }
  for(const block of blocks)visual.append(cleanClone(block));
  content.append(visual);
  // Ne pas déclarer « présent » un composant uniquement vide.
  const text=(content.textContent||'').trim();
  if(!text&&!content.querySelector('svg,img,table'))return fallback(id,sub,state);
  return content;
 }
 window.AtlasSyntheseContenu={extract,planche,renderHost,groupBlocks,dataReady,mapping:GROUP_MAP};
})();
