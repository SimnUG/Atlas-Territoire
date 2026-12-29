'use strict';
/* Sélection, aperçu et export des rubriques de l'étude. */
(function(){
 // La cartographie de l'onglet Équipements reste masquée ; les autres rubriques conservent leurs sous-parties.
 const CATALOGUE=[
  {id:'focus-commune',label:'Focus commune',group:'Territoire',items:[
   ['regard','En un regard'],['attractivite','Attractivité'],['habitants','Habitants et ménages'],
   ['habitat','Habitat'],['economie','Économie et emploi']]},
  {id:'population',label:'Population',group:'Socio / Démographie',items:[
   ['evolution','Population : évolution en séries longues'],['ages','Population par tranches d’âge'],
   ['csp','Population par catégorie socioprofessionnelle (CSP)'],['origines','Population par origines']]},
  {id:'familles',label:'Familles et ménages',group:'Socio / Démographie',items:[
   ['menages','Ménages en fonction de leur composition'],['familles','Familles en fonction de leur composition'],
   ['enfants','Familles en fonction du nombre d’enfants de moins de 25 ans']]},
  {id:'emploi',label:'Emploi et activité',group:'Socio / Démographie',items:[
   ['activite','Population de 15 à 64 ans selon le type d’activité'],
   ['chomage','Population au chômage par tranche d’âge'],
   ['inactifs','Inactifs de 15 à 64 ans selon leur situation'],
   ['concentration','Indice de concentration de l’emploi']]},
  {id:'salaires',label:'Salaires nets',group:'Socio / Démographie',items:[
   ['moyen','Salaire net mensuel moyen (EQTP)'],['csp','Salaire net mensuel moyen par CSP'],
   ['age','Salaire net mensuel moyen par tranche d’âge']]},
  {id:'revenus',label:'Revenus disponibles',group:'Socio / Démographie',items:[
   ['profils','Revenus disponibles selon le profil des ménages'],
   ['emprunt','Capacité d’emprunt et conditions de financement'],
   ['composition','Composition du revenu disponible'],
   ['details','Détail des revenus d’activité et des prestations sociales'],
   ['mediane','Revenu disponible médian des ménages']]},
  {id:'migrations',label:'Migrations résidentielles',group:'Socio / Démographie',items:[
   ['mobilite','Mobilité résidentielle des habitants'],
   ['profils','Profil des personnes ayant changé de logement (CSP, âge, statut d’occupation, taille du ménage)'],
   ['mouvements','Mouvements résidentiels intracommunaux et extracommunaux'],
   ['classement','Classement des principaux mouvements résidentiels'],
   ['selection','Profil selon le mouvement sélectionné'],
   ['provenances','Analyse des flux entrants et principales provenances']]},
  {id:'elections',label:'Élections',group:'Socio / Démographie',items:[
   ['municipales','Résultats des élections municipales'],
   ['bureaux','Vision d’ensemble des résultats par bureau de vote'],
   ['comportements','Comportements électoraux et évolutions historiques'],
   ['candidats','Résultats par candidats et nuances politiques'],
   ['portrait','Portrait sociodémographique de la commune'],
   ['details','Résultats détaillés par bureau de vote'],
   ['typologies','Typologies de scores et répartition territoriale des votes']]},
  {id:'equipements',label:'Équipements et transports',group:'Socio / Démographie',items:[
   ['repartition','Répartition des équipements par domaine BPE 2025'],
   ['structurants','Équipements structurants de la commune']]},
  {id:'logements',label:'Logements',group:'Immobilier',items:[
   ['evolution','Logements : évolution en séries longues (total, résidences principales, résidences secondaires, logements vacants)'],
   ['type','Logements par type de biens'],['residences','Logements par type de résidences'],
   ['occupation','Résidences principales par statut d’occupation'],
   ['pieces','Résidences principales par nombre de pièces'],
   ['anciennete','Résidences principales par ancienneté d’emménagement']]},
  {id:'social',label:'Parc social',group:'Immobilier',items:[
   ['occupation','Occupation du parc'],['typologie','Typologie des biens et nombre de pièces'],
   ['age','Âge du parc social'],['evolution','Évolution du nombre de logements sociaux'],
   ['mobilite','Vacance et mobilité'],['financements','Financements du parc social'],
   ['loyers','Loyers du parc social'],['carte','Carte géolocalisée des logements sociaux']]},
  {id:'sru',label:'Loi SRU',group:'Immobilier',items:[
   ['indicateurs','Indicateurs clés des obligations de logements sociaux'],
   ['progression','Progression vers le taux cible'],
   ['situation','Situation de la commune au regard de ses obligations SRU']]},
  {id:'zonage',label:'Zonage ABC',group:'Immobilier',items:[
   ['reglementaire','Zonage réglementaire de la commune'],
   ['tension','Niveau de tension du marché du logement'],
   ['position','Position de la commune dans la classification ABC']]},
  {id:'permis',label:'Permis de construire',group:'Immobilier',items:[
   ['production','Vue d’ensemble et dynamique de production'],
   ['typologie','Typologie des logements autorisés'],
   ['carte','Carte et opérations immobilières'],
   ['details','Détail des permis et programmes']]},
  {id:'prix',label:'Prix (DVF)',group:'Immobilier',items:[
   ['synthese','Synthèse du marché immobilier, hors VEFA'],
   ['evolution','Évolution des prix et des transactions par typologie'],
   ['details','Données détaillées par année, territoire et typologie'],
   ['transactions','Transactions géolocalisées'],
   ['historique','Historique des ventes et fiches des mutations']]},
  {id:'loyers',label:'Loyers du parc privé',group:'Immobilier',items:[
   ['types','Loyers au m² par type de bien'],
   ['evolution','Évolution historique des loyers'],
   ['rendement','Rendement locatif brut'],
   ['epci','Position de la commune dans son intercommunalité']]},
  {id:'focus',label:'Quartier et ventes DVF',group:'Terrain et quartier',items:[
   ['ventes','Ventes et prix médians : quartier, commune et intercommunalité']]},
  {id:'batiments',label:'Bâtiments et DPE',group:'Terrain et quartier',items:[
   ['carte','Bâtiments autour de l’adresse'],
   ['dpe','Répartition des bâtiments selon le DPE'],
   ['emprise','Emprise au sol des bâtiments'],
   ['nature','Nature et type des bâtiments'],
   ['proprietaires','Typologie des propriétaires'],
   ['fiche','Fiche détaillée des bâtiments : description, propriétaires personnes morales, copropriétés, DPE, mutations DVF et risques'],
   ['ademe','Diagnostics ADEME associés à l’adresse']]},
  {id:'risques',label:'Risques territoriaux',group:'Terrain et quartier',items:[
   ['communaux','Risques recensés dans la commune']]},
  {id:'artificialisation',label:'Artificialisation',group:'Terrain et quartier',items:[
   ['periodes','Consommation d’espaces depuis 2011'],['usages','Destinations des espaces consommés'],
   ['annees','Évolution annuelle']]}
 ];
 const expandedByStudy=new Map();
 const allKeys=new Set(CATALOGUE.flatMap(g=>g.items.map(([id])=>g.id+'.'+id)));
 const node=(name,cls,value)=>{const e=document.createElement(name);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e};
 function studyKey(state){
  const loc=state?.loc||{};
  // Le BAN ID distingue les adresses de la même commune et le code INSEE
  // distingue les homonymes. La sélection persiste sur cet appareil.
  const code=loc.code_insee||'sans-commune';
  const address=loc.ban_id||loc.adresse||new URLSearchParams(location.search).get('adresse')||'aperçu';
  return 'atlas-synthese-selection-v1:'+code+':'+String(address).trim().toLowerCase();
 }
 function read(key){
  try{
   const raw=JSON.parse(localStorage.getItem(key)||'null');
   return new Set(Array.isArray(raw?.selected)?raw.selected.filter(k=>allKeys.has(k)):[]);
  }catch(_){return new Set()}
 }
 function save(key,selected){
  try{
   // Les choix faits dans une rubrique retirée du menu restent enregistrés, sans être affichés.
   const avant=JSON.parse(localStorage.getItem(key)||'null')?.selected;
   const retires=Array.isArray(avant)?avant.filter(k=>/^(?:programmation|commercialisation)\./.test(k)):[];
   localStorage.setItem(key,JSON.stringify({selected:[...selected,...retires],updatedAt:Date.now()}));
  }
  catch(e){console.warn('Sélection de synthèse non enregistrée :',e)}
 }
 function selectedGroups(selected){
  return CATALOGUE.map(g=>({
   id:g.id,label:g.label,group:g.group,
   items:g.items.filter(([id])=>selected.has(g.id+'.'+id)).map(([id,label])=>({id,label}))
  })).filter(g=>g.items.length);
 }
 // L'aperçu se reconstruit au fil des réponses. Sa présence dans le DOM ne
 // garantit ni la fin des requêtes ni la fraîcheur des chiffres exportés.
 const requestsByGroup={
  population:['population'],familles:['families'],emploi:['employment'],salaires:['salaries'],
  revenus:['revenus'],equipements:['equipementsBpe'],
  migrations:['migrations','migrationsDetail','migrationsMelodi'],
  elections:['elections','electionsBureaux','electionsPersona','population','employment'],
  logements:['logementsReference'],social:['social'],sru:['sru'],zonage:['zonage'],
  permis:['permis'],prix:['prix'],loyers:['rentHistory','rentEpci','rentEpciHistory'],
  batiments:['batiments'],'focus-commune':['focusCommune'],focus:['quartier','prixEpci'],
  risques:['context'],artificialisation:['enaf']
 };
 const graphicGroups=new Set(['migrations','elections','equipements','logements',
  'social','sru','zonage','permis','prix','loyers','batiments']);
 const drawn=(g,item)=>(g.id==='elections'&&item.id==='portrait')||
  (g.id==='equipements'&&item.id==='structurants');
 const captureNeeded=(g,item)=>g.id==='population'&&item.id==='evolution'||
  graphicGroups.has(g.id)&&!drawn(g,item);
 async function exportSnapshot(live,items,format,key){
  if(!live.loc?.code_insee||studyKey(live)!==key)throw Error('Sélectionnez une adresse pour l’étude.');
  const ids=items.map(g=>g.id);
  const names=new Set(ids.flatMap(id=>requestsByGroup[id]||[]));
  const selected=new Set(items.flatMap(g=>g.items.map(part=>g.id+'.'+part.id)));
  if(selected.has('social.carte'))names.add('socialGeo');
  if(selected.has('loyers.rendement'))names.add('rentYield');
  if(['synthese','evolution','details'].some(part=>selected.has('prix.'+part)))names.add('prixEpci');
  const work=[window.AtlasSummaryEnsure(ids,{wait:true,items})];
  if(format==='pdf'){
   const capture=items.some(g=>g.items.some(part=>captureNeeded(g,part)));
   work.push(window.AtlasLoadPdfAssets?.({capture}));
  }else work.push(window.AtlasLoadPdfAssets?.()); // le Word n'en prend que les tableaux
  await Promise.all(work);
  // Les requêtes d'adresse et de rubrique ont chacune leur propre délai.
  // Une deuxième passe attend les appels enchaînés, par exemple la carte
  // du parc social, déclenchée uniquement après réception du parc.
  const seen=new Set();
  for(;;){
   const pending=[...names].map(name=>live[name+'Request'])
    .filter(p=>p&&typeof p.then==='function'&&!seen.has(p));
   if(!pending.length)break;
   pending.forEach(p=>seen.add(p));
   await Promise.allSettled(pending);
  }
  if(studyKey(live)!==key)throw Error('L’adresse a changé pendant la préparation. Relancez l’export.');
  // Figer l'étude sans les promesses du navigateur. Les rendus des pages
  // suivantes restent cohérents si un appel de fond finit pendant une capture.
  const values=Object.fromEntries(Object.entries(live).filter(([k,v])=>
   !k.endsWith('Request')&&typeof v!=='function'&&typeof v?.then!=='function'));
  if(!ids.includes('prix')){delete values.prixData;if(!ids.includes('focus'))delete values.prixEpci}
  if(!ids.includes('batiments'))delete values.batimentsData;
  if(!ids.includes('migrations'))delete values.migrationsDetail;
  if(!ids.includes('social'))delete values.socialData;
  const snapshot=structuredClone(values);
  if((selected.has('prix.transactions')||selected.has('prix.historique'))&&
     snapshot.prixData?.statut==='disponible'&&snapshot.prixData.ventes_geolocalisees_partielles){
   // La liste complète est immuable et mise en cache par objet prixData.
   // Réutiliser celle de la carte, sans relire tous les millésimes par export.
   snapshot.prixData.ventes=await window.AtlasPrixPage.ensureSales(live);
   snapshot.prixData.ventes_geolocalisees_partielles=false;
  }
  return snapshot;
 }
 // Un rafraîchissement du tableau de bord peut recréer les boutons pendant
 // la préparation. Garder leur verrou jusqu'à la fin du téléchargement.
 let exporting=null,updateControls;
 function render(root,state){
  root.classList.add('atlas-summary-page');
  const storageKey=studyKey(state),selected=read(storageKey);
  const expanded=expandedByStudy.get(storageKey)||new Set();
  expandedByStudy.set(storageKey,expanded);
  const header=node('div','sy-intro');
  header.append(node('h2','sy-title','Composer la synthèse des données'),
    node('p','sy-description','Choisissez les rubriques et sous-rubriques à inclure dans la synthèse PDF ou Word. La sélection est enregistrée pour cette adresse.'),
    node('p','sy-note','Les valeurs et graphiques proviennent des onglets Atlas. Les données indisponibles restent signalées.'));
  // Export préconfiguré, indépendant des cases de la synthèse personnalisable.
  const quickNote=node('section','sy-auto-note');
  const quickText=node('div','sy-auto-note-text');
  quickText.append(node('span','sy-auto-note-kicker','DOCUMENT PRÊT À L’EMPLOI'),
   node('h3','sy-auto-note-title','Note de synthèse du marché immobilier'),
   node('p','sy-auto-note-description',
    '5 pages A4 : chiffres clés, demande et revenus, logements et construction, prix DVF, équipements et accessibilité. Les valeurs sont extraites des sources officielles disponibles ; les absences sont signalées.'));
  const quickControls=node('div','sy-auto-note-actions');
  const quickButton=node('button','sy-auto-note-button','↓ Télécharger la note (PDF)');
  quickButton.type='button';
  const quickStatus=node('p','sy-auto-note-status','Aucune sélection de rubrique nécessaire. Les données manquantes sont indiquées N/D.');
  quickStatus.setAttribute('role','status');
  quickButton.onclick=()=>window.AtlasNoteSynthese?.download?.(state,quickButton,quickStatus);
  quickControls.append(quickButton,quickStatus);
  quickNote.append(quickText,quickControls);
  const layout=node('div','sy-layout');
  const preview=node('section','sy-preview');
  const editor=node('section','sy-editor');
  preview.setAttribute('aria-label','Aperçu de la sélection pour la synthèse');
  editor.setAttribute('aria-label','Rubriques à sélectionner');
  const selectionHead=node('div','sy-pane-head');
  selectionHead.append(node('h3',null,'Sélection des données'),node('span','sy-counter',''));
  const commands=node('div','sy-commands');
  const selectAll=node('button','sy-command','Tout sélectionner');
  const clearAll=node('button','sy-command','Tout désélectionner');
  selectAll.type=clearAll.type='button';
  selectAll.onclick=()=>{allKeys.forEach(k=>selected.add(k));commit()};
  clearAll.onclick=()=>{selected.clear();commit()};
  const exportButton=node('button','sy-export-button','Télécharger le Word (.docx)');
  const pdfButton=node('button','sy-export-button sy-export-pdf','Télécharger le PDF (.pdf)');
  exportButton.type=pdfButton.type='button';
  exportButton.onclick=()=>exportWord('docx');
  pdfButton.onclick=()=>exportWord('pdf');
  updateControls=()=>{
   exportButton.disabled=pdfButton.disabled=!!exporting;
   exportButton.textContent=exporting==='docx'?'Préparation du Word…':'Télécharger le Word (.docx)';
   pdfButton.textContent=exporting==='pdf'?'Préparation du PDF…':'Télécharger le PDF (.pdf)';
  };
  updateControls();
  commands.append(selectAll,clearAll,exportButton,pdfButton);
  editor.append(selectionHead,commands);
  const tree=node('div','sy-tree');editor.append(tree);
  const documentHead=node('div','sy-pane-head');
  documentHead.append(node('h3',null,'Aperçu de la synthèse'),node('span','sy-preview-tag','PRÉVISUALISATION'));
  preview.append(documentHead);
  const sheet=node('div','sy-paper');
  preview.append(sheet);
  let generation=0,previewTimer=null;
  function paintPreview(){
   const current=++generation;
   if(previewTimer)clearTimeout(previewTimer);
   sheet.replaceChildren();
   const heading=node('div','sy-paper-header');
   heading.append(node('div','sy-paper-kicker','Atlas'),
    node('h3','sy-paper-title','SYNTHÈSE DES DONNÉES'),
    node('p','sy-paper-address',state?.loc?.adresse||state?.loc?.commune||'Étude territoriale'));
   sheet.append(heading);
   const groups=selectedGroups(selected);
   if(!groups.length){
    const empty=node('div','sy-paper-empty');
    empty.append(node('strong',null,'Aucune rubrique sélectionnée'),
     node('p',null,'Cochez une rubrique dans la colonne de droite pour afficher ses données réelles.'));
    sheet.append(empty);
   }else{
    const pending=[];
    for(const [index,g] of groups.entries()){
     const section=node('section','sy-document-section');
     section.append(node('h4','sy-document-group',(index+1)+'. '+g.label));
     for(const [partIndex,item] of g.items.entries()){
      const part=node('div','sy-document-subpart');
      part.dataset.reportKey=g.id+'.'+item.id;
      part.append(node('h5','sy-document-subtitle',(index+1)+'.'+(partIndex+1)+' '+item.label));
      const body=node('div','sy-document-data');
      body.append(node('p','sy-data-wait','Recherche des graphiques et données disponibles…'));
      part.append(body);section.append(part);
      pending.push({g,item,body});
     }
     sheet.append(section);
    }
    // Différer le rendu par bloc pour garder l'interface réactive même
    // lors d'une sélection globale de 70+ sous-parties.
    let index=0;
    function next(){
     if(current!==generation)return;
     const item=pending[index++];
     if(!item){previewTimer=null;return}
     item.body.replaceChildren();
     try{
      const data=window.AtlasSyntheseContenu?.extract?.(item.g.id,item.item.id,state);
      if(data)item.body.append(data);
      else item.body.append(node('p','sy-data-unavailable','Aucune donnée vérifiée disponible pour cette partie.'));
     }catch(e){
      console.warn('Synthèse',item.g.id,item.item.id,e);
      item.body.append(node('p','sy-data-unavailable','Cette partie ne peut pas être présentée avec les données actuellement chargées.'));
     }
     previewTimer=setTimeout(next,0);
    }
    previewTimer=setTimeout(next,0);
   }
   selectionHead.lastChild.textContent=selected.size+' / '+allKeys.size+' sous-rubriques';
  }
  function ensureSelection(){
   const items=selectedGroups(selected);
   window.AtlasSummaryEnsure?.(items.map(g=>g.id),{items});
  }
  function refreshData(){
   // Les modules INSEE remplissent l'état après leurs appels API :
   // reconstituer le document uniquement quand une donnée a changé.
   paintPreview();
  }
  window.AtlasSyntheseRefresh=refreshData;
  const omissions=new Set();
  async function sectionImages(g,item,state){
   try{
    const images=await captureOriginalSectionForPdf(g.id,item.id,state);
    if(!images.length)omissions.add(g.label+' / '+item.label);
    return images;
   }catch(_){omissions.add(g.label+' / '+item.label);return []}
  }
  async function exportWord(format='docx'){
   if(exporting)return;
   omissions.clear();
   if(!['docx','pdf'].includes(format))throw Error('Format non accepté');
   const items=selectedGroups(selected);
   if(!items.length){window.alert('Cochez au moins une sous-partie avant de créer le document '+(format==='pdf'?'PDF':'Word')+'.');return}
   exporting=format;
   updateControls();
   const live=state;
   const stage=node('div','sy-document-data');
   stage.setAttribute('aria-hidden','true');
   stage.style.cssText='position:fixed;left:0;top:0;width:1180px;pointer-events:none;clip-path:inset(100%);';
   try{
    const state=await exportSnapshot(live,items,format,storageKey);
    document.body.append(stage);
    const groups=[];
    for(const g of items){
     const result={title:g.label,parts:[]};
     for(const item of g.items){
      if(window.AtlasSyntheseContenu.dataReady(g.id,state,item.id)===false&&
        !['scenario','comparables','financement'].includes(item.id)){
       result.parts.push({id:item.id,title:item.label,images:[],tables:[],
        paragraphs:['Données officielles indisponibles pour cette sous-partie.']});
       continue;
      }
      // Population — évolution : conserver les deux cartes d'origine
      // (titres, courbes, badges et axes), sans les redessiner sur un canvas.
      if(format==='pdf'&&g.id==='population'&&item.id==='evolution'){
       const images=await sectionImages(g,item,state);
       result.parts.push({id:item.id,title:item.label,images,tables:[],
        paragraphs:['Source : INSEE — Recensements de la population, millésimes précisés sur le site.']});
       continue;
      }
      // Focus commune : la planche de l'onglet, une par page.
      if(g.id==='focus-commune'){
       const {intro,svg}=window.AtlasSyntheseContenu.planche(item.id,state,820);
       stage.replaceChildren(svg);
       const image=await pngFromSvg(svg).catch(()=>null);
       if(!image)omissions.add(g.label+' / '+item.label);
       const part={id:item.id,title:item.label,tables:[],images:image?[{...image,width:600,height:Math.round(600*image.height/image.width),fullWidth:true,maxHeight:600,planche:true}]:[],
        paragraphs:[intro,'Source : Insee, ANIL / DGALN, millésimes indiqués dans les tableaux et dans l’onglet Focus commune.']};
       groups.push({title:g.label,parts:[part]});
       continue;
      }
      // Le PDF reprend les composants graphiques originaux du site.
      // Exceptions déjà validées : Personae (1 dominant + 1 dynamique),
      // équipements structurants (top 3) et rubriques explicitement en tableaux.
      if(format==='pdf'&&graphicGroups.has(g.id)){
       if(drawn(g,item)){
        const specs=window.AtlasSyntheseGraphiquesPdf?.build?.(g.id,item.id,state)||[];
        const images=[];
        for(const spec of specs.slice(0,14)){
         const svg=window.AtlasSyntheseGraphiquesPdf?.draw?.(spec);
         if(!svg){omissions.add(g.label+' / '+item.label);continue}
         const png=await pngFromSvg(svg).catch(()=>null);
         if(!png)omissions.add(g.label+' / '+item.label);
         if(png)images.push({...png,fullWidth:true,maxHeight:580});
        }
        const source=window.AtlasSyntheseGraphiquesPdf?.source?.(g.id)||'';
        result.parts.push({id:item.id,title:item.label,images,tables:[],
         paragraphs:[...(source?[source]:[]),...(!images.length?['Visuel officiel non disponible pour cette sous-partie.']:[])]});
        continue;
       }
       const images=await sectionImages(g,item,state);
       const source=window.AtlasSyntheseGraphiquesPdf?.source?.(g.id)||
        'Source : référentiels publics indiqués dans l’onglet Atlas correspondant.';
       result.parts.push({id:item.id,title:item.label,images,tables:[],
        paragraphs:[source,...(!images.length?['Visuel du site indisponible : aucune image de remplacement n’a été inventée.']:[])]});
       continue;
      }
      // PDF Synthèse des données : des tableaux chiffrés à partir des valeurs
      // INSEE officielles, sans graphiques ni textes décoratifs. Ne s'applique
      // ni au Word, ni à l'aperçu, ni à la note de synthèse.
      if(format==='pdf'&&['emploi','salaires','revenus'].includes(g.id)){
       const tables=window.AtlasSynthesePdfTableaux?.build?.(g.id,item.id,state)||[];
       const source=window.AtlasSynthesePdfTableaux?.source?.(g.id);
       result.parts.push({
        id:item.id,title:item.label,
        paragraphs:source?[source]:[],
        tables,images:[]
       });
       continue;
      }
      // Reconstituer uniquement ce bloc, indépendamment de l'aperçu en
      // cours. Le DOM connecté permet de lire les styles réels des SVG.
      const data=window.AtlasSyntheseContenu.extract(g.id,item.id,state);
      if(format==='docx'&&(!data||data.querySelector('.sy-data-wait'))){
       result.parts.push({id:item.id,title:item.label,images:[],tables:[],
        paragraphs:['Les données de cette rubrique ne sont pas disponibles pour cet export.']});
       continue;
      }
      if(!data||data.classList.contains('sy-data-unavailable')){
       result.parts.push({id:item.id,title:item.label,images:[],tables:[],
        paragraphs:['Données officielles non disponibles pour cette sous-partie.']});
       continue;
      }
      stage.replaceChildren(data);
      const paragraphs=[];
      const sources={
       population:'INSEE — Recensements successifs de la population, millésimes précisés sur les graphiques.',
       familles:'INSEE — Recensement de la population, ménages et familles.',
       emploi:'INSEE — Recensement de la population, emploi et activité.',
       salaires:'INSEE — Base Tous salariés, indicateurs conventionnels et millésimes précisés.',
       revenus:'INSEE — FiLoSoFi, revenu disponible et niveau de vie.',
       migrations:'INSEE — Recensement et fichiers de migrations résidentielles.',
       elections:'Ministère de l’Intérieur — Résultats municipaux officiels.',
       equipements:'INSEE — Base permanente des équipements (BPE 2025) ; IGN Géoplateforme pour les isochrones ; transport.data.gouv.fr pour les arrêts GTFS.',
       logements:'INSEE — Recensement de la population, parc de logements.',
       social:'SDES — Répertoire du Parc Locatif Social (RPLS).',
       sru:'Ministère chargé du Logement — Inventaire SRU.',
       zonage:'Ministère chargé du Logement — Classement ABC.',
       permis:'SDES — Sitadel, autorisations de construire.',
       prix:'DGFiP / Etalab — Demandes de valeurs foncières (DVF).',
       loyers:'ANIL / DGALN — Cartes des loyers d’annonces ; DGFiP pour les rendements.',
       batiments:'CSTB — Base nationale des bâtiments (BDNB) ; ADEME pour les DPE.',
       focus:'IGN — contours IRIS au jour de la consultation ; DGFiP — DVF 2025.',
       risques:'Géorisques — risques recensés à l’échelle de la commune.',
       artificialisation:'Cerema — consommation d’espaces naturels, agricoles et forestiers, données communales 2011–2025.'
      };
      if(sources[g.id])paragraphs.push('Source : '+sources[g.id]);
      const tables=[];
      // Pour la courbe de population, ajouter la série numérique exacte
      // en plus de l'image des deux graphiques commune / EPCI.
      if(g.id==='population'&&item.id==='evolution'){
       const epci=state.populationData?.series?.epci||[];
       const commune=state.populationData?.series?.commune||[];
       const years=[...new Set([...epci,...commune].map(x=>x.year).filter(Number.isInteger))].sort((a,b)=>a-b);
       if(years.length){
        tables.push({rows:[
         ['Année',state.admin?.epci?.nom||'EPCI',state.loc?.commune||'Commune'],
         ...years.map(year=>[String(year),
          String(epci.find(x=>x.year===year)?.value??'—'),
          String(commune.find(x=>x.year===year)?.value??'—')])
        ]});
       }
      }
      // Les matrices CSS sont sauvegardées en vrais tableaux éditables
      // dans Word, pas uniquement en captures d'écran.
      const matrices=[...data.querySelectorAll('.atlas-pop-matrix-row')];
      if(matrices.length){
       const rows=[['Catégorie','EPCI (effectif)','EPCI (évolution)','EPCI (part)','Commune (effectif)','Commune (évolution)','Commune (part)']];
       for(const row of matrices){
        const label=row.querySelector('.atlas-pop-rowtitle')?.textContent?.trim()||'';
        const indicators=[...row.querySelectorAll('.atlas-pop-indicator')];
        if(!label||indicators.length<2)continue;
        rows.push([label,...indicators.slice(0,2).flatMap(x=>[
         x.querySelector('.atlas-pop-stat')?.textContent?.trim()||'—',
         x.querySelector('.atlas-pop-change')?.textContent?.trim()||'—',
         x.querySelector('.atlas-pop-share')?.textContent?.trim()||'—'])]);
       }
       if(rows.length>1)tables.push({rows});
      }
      for(const table of data.querySelectorAll('table')){
       const rows=[...table.querySelectorAll('tr')].map(tr=>[...tr.querySelectorAll('th,td')].map(cell=>(cell.textContent||'').trim().replace(/\s+/g,' ')));
       if(rows.length&&rows.some(r=>r.some(Boolean)))tables.push({rows:rows.slice(0,1500)});
      }
      // Extraire les vraies valeurs, titres et lignes des tableaux plutôt
      // qu'un simple intitulé de rubrique.
      const nodes=data.querySelectorAll('h1,h2,h3,h4,h5,p,li,tr,.atlas-pop-charttitle,.atlas-pop-chartsub,.atlas-pop-stat,.atlas-pop-change,.atlas-pop-share,.atlas-pop-rowtitle,.sy-source-line');
      for(const element of nodes){
       if(element.closest('svg'))continue;
       // Les données des tableaux et matrices sont déjà exportées en cellules
       // Word éditables. Ne pas les dupliquer en paragraphes, ce qui créait
       // des pages inutiles. Les chiffres restent tous dans les tableaux.
       if(element.closest('table'))continue;
       if(matrices.length&&element.closest('.atlas-pop-matrix-row'))continue;
       const text=(element.innerText||element.textContent||'').trim().replace(/\s+/g,' ');
       if(text&&text.length<=36000&&!paragraphs.includes(text))paragraphs.push(text);
      }
      const images=[];
      const cards=g.id==='population'&&item.id==='evolution'?
       [...data.querySelectorAll('.atlas-pop-chartcard')]:[];
      if(cards.length){
       // Une carte complète contient aussi le titre du territoire,
       // la période et le badge de variation : exporter la carte entière,
       // pas uniquement sa courbe SVG isolée.
       for(const card of cards.slice(0,2)){
        try{const img=await pngFromPopulationCard(card);if(img)images.push(img)}
        catch(e){omissions.add(g.label+' / '+item.label)}
       }
      }
      if(!images.length){
       // Rasteriser plusieurs graphiques en parallèle diminue
       // sensiblement le temps total de génération du Word.
       const svgs=[...data.querySelectorAll('svg')].slice(0,14);
       const converted=await Promise.all(svgs.map(svg=>pngFromSvg(svg).catch(error=>{
        omissions.add(g.label+' / '+item.label);return null;
       })));
       images.push(...converted.filter(Boolean));
      }
      // Présentation convenue pour les exports Word ET PDF de Population :
      // évolution = graphiques seulement ; âge/CSP/origines = tableaux seulement.
      // Les autres onglets conservent leur fonctionnement précédent.
      if(g.id==='population'){
       const source='Source : INSEE — Recensement de la population (RP), millésimes indiqués sur Atlas.';
       if(item.id==='evolution'){
        result.parts.push({id:item.id,title:item.label,paragraphs:[source],tables:[],images});
       }else if(['ages','csp','origines'].includes(item.id)){
        result.parts.push({id:item.id,title:item.label,paragraphs:[source],tables,images:[]});
       }else{
        result.parts.push({id:item.id,title:item.label,paragraphs:paragraphs.slice(0,350),tables,images});
       }
      }else if(g.id==='familles'&&format==='pdf'){
       // Synthèse des données (PDF UNIQUEMENT) : les trois sous-parties
       // « Familles et ménages » sont publiées en vrais tableaux chiffrés.
       // Aucun histogramme, carte, graphique, commentaire ou ligne de
       // synthèse visuelle n'est ajouté. Word et aperçu restent inchangés.
       result.parts.push({
        id:item.id,title:item.label,
        paragraphs:['Source : INSEE — Recensement de la population, ménages et familles.'],
        tables,images:[]
       });
      }else{
       // Emploi, salaires et revenus n'ont pas de tableau à l'écran : le Word reçoit ceux du PDF.
       if(!tables.length)tables.push(...(window.AtlasSynthesePdfTableaux?.build?.(g.id,item.id,state)||[]));
       result.parts.push({id:item.id,title:item.label,paragraphs:paragraphs.slice(0,350),tables,images});
      }
     }
     if(result.parts.length)groups.push(result);
    }
    if(omissions.size&&!window.confirm('Certaines illustrations sont indisponibles : '+[...omissions].join(', ')+'. Télécharger les autres données ?'))return;
    const response=await fetch('/api/synthese-'+(format==='pdf'?'pdf':'word'),{
     method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({address:state?.loc?.adresse||'',commune:state?.loc?.commune||'',
      code_insee:state?.loc?.code_insee||'',groups})
    });
    if(!response.ok){
     const msg=await response.json().catch(()=>({erreur:'Erreur du serveur'}));
     throw Error(msg.erreur||'Génération du document impossible');
    }
    const abridged=response.headers.get('X-Atlas-Sections-Abregees');
    if(abridged&&!window.confirm('Pour tenir sur une page, ces rubriques sont abrégées : '+decodeURIComponent(abridged)+'. Le Word conserve les détails. Télécharger le PDF ?'))return;
    const blob=await response.blob(),url=URL.createObjectURL(blob);
    const anchor=document.createElement('a');anchor.href=url;
    anchor.download='Atlas-Synthese-'+(state?.loc?.code_insee||'territoire')+'.'+format;
    document.body.append(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(url),120000);
   }catch(e){window.alert('Impossible de générer le document '+(format==='pdf'?'PDF':'Word')+' : '+(e.message||e))}
   finally{
    stage.remove();
    exporting=null;
    updateControls();
   }
  }
  // Une seule méthode de capture pour les rubriques graphiques :
  // même renderer, mêmes classes CSS, mêmes données, aucune reconstruction.
  async function captureOriginalSectionForPdf(group,sub,state){
   const api=window.AtlasSyntheseContenu;
   if(!api?.renderHost||!api?.groupBlocks)throw Error('Moteur des graphiques du site indisponible');
   if(typeof window.html2canvas!=='function')
    throw Error('Bibliothèque de capture HTML manquante. Rechargez la page pour exporter des graphiques fidèles.');
   const stage=document.createElement('div');
   stage.className='app sy-original-capture';
   stage.id='atlas-synthese-capture-stage';
   // Ce moteur est un support de rendu TEMPORAIRE. Il ne doit jamais être
   // visible derrière le panneau de synthèse pendant la génération.
   // clip-path le masque totalement sans display:none/opacity:0, qui
   // produiraient une capture blanche. html2canvas le dévoile uniquement
   // dans sa copie isolée du DOM (voir onclone ci-dessous).
   stage.style.cssText='position:fixed;left:0;top:0;width:1180px;z-index:-10;pointer-events:none;background:#ffffff;overflow:visible;clip-path:inset(100%);';
   if(group==='migrations')stage.classList.add('atlas-migrations-active');
   document.body.append(stage);
   try{
    const host=api.renderHost(group,state,sub);
    if(!host)throw Error('Rubrique '+group+' non rendue');
    stage.append(host);
    // Laisser le navigateur terminer le layout et charger les polices.
    if(document.fonts?.ready)await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    let blocks=api.groupBlocks(host,group,sub);
    if(group==='migrations'){
     if(['classement','mouvements'].includes(sub))
      blocks=[host.querySelector('.mr-movement-grid .mr-sub-card:first-child')].filter(Boolean);
     else if(sub==='selection')
      blocks=[host.querySelector('.mr-movement-grid .mr-sub-card:last-child')].filter(Boolean);
     else if(sub==='provenances')
      blocks=[host.querySelector('.mr-flow-graphic'),host.querySelector('.mr-flow-side')].filter(Boolean);
    }
    const images=[];
    // Chaque carte est capturée telle quelle, jamais convertie en un nouveau graphique.
    // Les onglets de profil migratoire sont capturés séparément dans leurs quatre états.
    if(group==='migrations'&&sub==='profils'){
     const card=host.querySelector('.mr-persons');
     const tabs=[...host.querySelectorAll('.mr-persons .mr-pill')];
     if(card&&tabs.length){
      for(const tab of tabs){
       tab.click();
       await new Promise(resolve=>requestAnimationFrame(resolve));
       images.push({...await pngFromStyledBlock(card),fullWidth:true,maxHeight:600});
      }
      return images;
     }
    }
    for(const block of (blocks||[]).slice(0,16)){
     if(!block||!block.isConnected)continue;
     try{
      const image=await pngFromStyledBlock(block);
      if(image)images.push({...image,fullWidth:true,maxHeight:600});
     }catch(error){omissions.add(group+' / '+sub);console.warn('Bloc visuel Atlas non exportable',group,sub,error)}
    }
    return images;
   }finally{stage.remove()}
  }
  async function pngFromStyledBlock(block){
   const canvas=await window.html2canvas(block,{
    backgroundColor:'#ffffff',scale:1.3,useCORS:true,allowTaint:false,
    logging:false,removeContainer:true,scrollX:0,scrollY:0,
    onclone:doc=>{
     // Dévoiler le moteur UNIQUEMENT dans le document cloné de la capture.
     // Le vrai tableau de bord demeure masqué pendant toute l'opération.
     const clonedStage=doc.getElementById('atlas-synthese-capture-stage');
     if(clonedStage)clonedStage.style.clipPath='none';
     // Cacher seulement les actions de navigation : conserver titres,
     // repères, badges, barres, légendes, valeurs et diagrammes.
     for(const el of doc.querySelectorAll('.mr-see-more,.mr-map-button-wrap,.mr-method,.atlas-pop-excel'))
      el.style.display='none';
    }
   });
   if(!canvas?.width||!canvas?.height)throw Error('Capture vide');
   if(canvas.width*canvas.height>18000000)throw Error('Capture trop volumineuse pour un PDF fiable');
   // Le serveur limite chaque PNG à 2,4 Mo encodés en base64.
   // Redimensionnement homogène uniquement si nécessaire, sans retoucher le visuel.
   let rendered=canvas,png=rendered.toDataURL('image/png').split(',')[1];
   while(png.length>2250000&&rendered.width>440){
    const smaller=document.createElement('canvas');
    smaller.width=Math.max(400,Math.round(rendered.width*.8));
    smaller.height=Math.max(1,Math.round(rendered.height*smaller.width/rendered.width));
    smaller.getContext('2d').drawImage(rendered,0,0,smaller.width,smaller.height);
    rendered=smaller;png=rendered.toDataURL('image/png').split(',')[1];
   }
   if(png.length>2250000)throw Error('Illustration trop dense pour l’export PDF');
   return {png,width:rendered.width,height:rendered.height};
  }
  async function pngFromPopulationCard(card){
   const svg=card.querySelector('svg');if(!svg)return null;
   const source=await pngFromSvg(svg);if(!source)return null;
   const image=new Image();
   await new Promise((resolve,reject)=>{
    image.onload=resolve;image.onerror=reject;
    image.src='data:image/png;base64,'+source.png;
   });
   const canvas=document.createElement('canvas');
   canvas.width=1600;canvas.height=800;
   const c=canvas.getContext('2d');
   c.fillStyle='#ffffff';c.fillRect(0,0,1600,800);
   c.strokeStyle='#f0ece6';c.lineWidth=3;c.strokeRect(4,4,1592,792);
   const name=card.querySelector('.atlas-pop-charttitle')?.textContent?.trim()||'Territoire';
   const label=card.querySelector('.atlas-pop-chartsub')?.textContent?.trim()||'';
   const change=card.querySelector('.atlas-pop-neutral-pill')?.textContent?.trim()||'';
   c.fillStyle='#38171b';c.font='bold 34px Arial, sans-serif';
   let title=name;
   while(c.measureText(title).width>1480&&title.length>10)title=title.slice(0,-2);
   if(title!==name)title+='…';
   c.fillText(title,36,64);
   c.fillStyle='#81655a';c.font='24px Arial, sans-serif';c.fillText(label,36,104);
   c.fillStyle=change.startsWith('-')?'#f4f0eb':'#eff3e3';
   c.fillRect(36,121,140,45);
   c.fillStyle=change.startsWith('-')?'#a44040':'#4f6d20';
   c.font='bold 24px Arial, sans-serif';c.fillText(change||'—',53,153);
   // Conserver le rapport largeur/hauteur du SVG original :
   // aucune déformation des axes ni des courbes à l'export.
   const scale=Math.min(1550/image.naturalWidth,595/image.naturalHeight);
   const drawWidth=image.naturalWidth*scale,drawHeight=image.naturalHeight*scale;
   c.drawImage(image,25+(1550-drawWidth)/2,180+(595-drawHeight)/2,drawWidth,drawHeight);
   return {png:canvas.toDataURL('image/png').split(',')[1],width:470,height:235};
  }
  function pngFromSvg(svg){
   return new Promise((resolve,reject)=>{
    const original=svg.cloneNode(true),box=svg.viewBox?.baseVal;
    const width=Math.max(150,Math.min(1100,box?.width||540));
    const height=Math.max(90,Math.min(1000,box?.height||220));
    // Les graphiques peuvent dépendre de classes CSS du tableau de bord.
    // Les recopier en styles inline avant rasterisation conserve les
    // courbes, couleurs, graduations et étiquettes du rendu affiché.
    const sources=[svg,...svg.querySelectorAll('*')];
    const copies=[original,...original.querySelectorAll('*')];
    const cssKeys=['fill','stroke','stroke-width','stroke-dasharray','opacity',
     'font-family','font-size','font-weight','font-style','text-anchor',
     'dominant-baseline','letter-spacing'];
    for(let i=0;i<Math.min(sources.length,copies.length);i++){
     const computed=getComputedStyle(sources[i]);
     for(const key of cssKeys){
      const value=computed.getPropertyValue(key);
      if(value&&value!=='normal')copies[i].style.setProperty(key,value);
     }
    }
    original.setAttribute('xmlns','http://www.w3.org/2000/svg');
    original.setAttribute('width',String(width));original.setAttribute('height',String(height));
    const raw=new XMLSerializer().serializeToString(original);
    const img=new Image(),url=URL.createObjectURL(new Blob([raw],{type:'image/svg+xml'}));
    img.onload=()=>{
     try{
      const canvas=document.createElement('canvas');
      // Rendu haute définition : deux courbes côte à côte restent nettes
      // sur une feuille A4 et lors de la conversion PDF.
      const scale=Math.min(3,1800/width,1400/height);
      canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale);
      const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const png=canvas.toDataURL('image/png').split(',')[1];
      resolve({png,width:Math.min(470,width),height:Math.round(Math.min(470,width)*height/width)});
     }catch(e){reject(e)}finally{URL.revokeObjectURL(url)}
    };
    img.onerror=()=>{URL.revokeObjectURL(url);resolve(null)};
    img.src=url;
   });
  }
  function paintTree(){
   tree.replaceChildren();
   let lastGroup='';
   for(const g of CATALOGUE){
    if(g.group!==lastGroup){
     tree.append(node('h4','sy-category',g.group));
     lastGroup=g.group;
    }
    const keys=g.items.map(([id])=>g.id+'.'+id);
    const count=keys.filter(key=>selected.has(key)).length;
    const block=node('div','sy-group');
    const top=node('div','sy-group-top');
    const check=node('input','sy-parent-checkbox');
    check.type='checkbox';check.checked=keys.length>0&&count===keys.length;
    check.disabled=keys.length===0;
    check.indeterminate=count>0&&count<keys.length;
    check.setAttribute('aria-label','Sélectionner toutes les sous-parties : '+g.label);
    check.onchange=()=>{
     keys.forEach(key=>check.checked?selected.add(key):selected.delete(key));
     commit();
    };
    const expand=node('button','sy-expand');
    expand.type='button';
    const isOpen=expanded.has(g.id);
    expand.setAttribute('aria-expanded',String(isOpen));
    if(!keys.length)expand.title='Cette rubrique ne dispose pas encore de sous-parties statistiques opérationnelles';
    expand.setAttribute('aria-label',(isOpen?'Replier ':'Déplier ')+g.label);
    expand.append(node('span','sy-chevron',isOpen?'▾':'▸'),
      node('span','sy-group-name',g.label),
      node('small','sy-group-count',count+' / '+keys.length));
    expand.onclick=()=>{if(expanded.has(g.id))expanded.delete(g.id);else expanded.add(g.id);paintTree()};
    top.append(check,expand);block.append(top);
    if(isOpen){
     const children=node('div','sy-children');
     if(!g.items.length)children.append(node('p','sy-unavailable','Aucune sous-partie statistique opérationnelle pour le moment.'));

     g.items.forEach(([id,label])=>{
      const key=g.id+'.'+id;
      const row=node('label','sy-child-row');
      const input=node('input');input.type='checkbox';input.checked=selected.has(key);
      input.onchange=()=>{if(input.checked)selected.add(key);else selected.delete(key);commit()};
      row.append(input,node('span',null,label));children.append(row);
     });
     block.append(children);
    }
    tree.append(block);
   }
  }
  function commit(){save(storageKey,selected);paintTree();paintPreview();ensureSelection()}
  layout.append(preview,editor);root.append(header,quickNote,layout);
  paintTree();paintPreview();
  queueMicrotask(ensureSelection);
  return true;
 }
 window.AtlasSynthesePage={render,catalogue:CATALOGUE,
  readSelection:state=>[...read(studyKey(state))],
  refresh:()=>window.AtlasSyntheseRefresh?.(),
  selectedGroups:state=>selectedGroups(read(studyKey(state)))};
})();
