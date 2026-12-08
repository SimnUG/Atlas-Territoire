'use strict';
/* Sélection des rubriques de l'étude. Le document Word sera implémenté plus tard.
   Les identifiants sont stables pour permettre l'export sans migration future. */
(function(){
 // La cartographie de l'onglet Équipements reste masquée ; les autres rubriques conservent leurs sous-parties.
 const CATALOGUE=[
  {id:'programmation',label:'Programmation théorique',group:'Programmation',items:[
   ['demographie','Indicateurs démographiques et évolution de population'],
   ['logements','Composition du parc de logements existant'],
   ['permis','Dynamique des permis de construire'],
   ['prix','Indicateurs de prix immobiliers']]},
  {id:'commercialisation',label:'Commercialisation',group:'Programmation',items:[
   ['prix-marche','Prix du marché immobilier'],['revenus','Revenus et pouvoir d’achat des ménages'],
   ['loyers','Loyers du parc privé'],['dvf','Transactions immobilières DVF']]},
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
  {id:'batiments',label:'Bâtiments et DPE',group:'Immobilier',items:[
   ['carte','Carte géolocalisée des bâtiments et emprises'],
   ['dpe','Répartition des bâtiments selon le DPE'],
   ['emprise','Emprise au sol des bâtiments'],
   ['nature','Nature et type des bâtiments'],
   ['proprietaires','Typologie des propriétaires'],
   ['fiche','Fiche détaillée des bâtiments : description, propriétaires personnes morales, copropriétés, DPE, mutations DVF et risques'],
   ['ademe','Diagnostics ADEME associés à l’adresse']]}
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
  try{localStorage.setItem(key,JSON.stringify({selected:[...selected],updatedAt:Date.now()}))}
  catch(e){console.warn('Sélection de synthèse non enregistrée :',e)}
 }
 function selectedGroups(selected){
  return CATALOGUE.map(g=>({
   id:g.id,label:g.label,group:g.group,
   items:g.items.filter(([id])=>selected.has(g.id+'.'+id)).map(([id,label])=>({id,label}))
  })).filter(g=>g.items.length);
 }
 function render(root,state){
  root.classList.add('atlas-summary-page');
  const storageKey=studyKey(state),selected=read(storageKey);
  const expanded=expandedByStudy.get(storageKey)||new Set();
  expandedByStudy.set(storageKey,expanded);
  const header=node('div','sy-intro');
  header.append(node('h2','sy-title','Composer la synthèse des données'),
    node('p','sy-description','Choisissez les rubriques et sous-rubriques à inclure dans la future synthèse Word. La sélection est enregistrée pour cette adresse.'),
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
  commands.append(selectAll,clearAll,exportButton,pdfButton);
  editor.append(selectionHead,commands);
  const tree=node('div','sy-tree');editor.append(tree);
  const documentHead=node('div','sy-pane-head');
  documentHead.append(node('h3',null,'Aperçu de la synthèse'),node('span','sy-preview-tag','PRÉVISUALISATION'));
  preview.append(documentHead);
  const sheet=node('div','sy-paper');
  preview.append(sheet);
  let generation=0,previewTimer=null;
  const contentMemo=new Map();
  function paintPreview(){
   const current=++generation;
   if(previewTimer)clearTimeout(previewTimer);
   sheet.replaceChildren();
   const heading=node('div','sy-paper-header');
   heading.append(node('div','sy-paper-kicker','ATLAS TERRITOIRES'),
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
   const groupIds=selectedGroups(selected).map(g=>g.id);
   window.AtlasSummaryEnsure?.(groupIds);
  }
  function refreshData(){
   // Les modules INSEE remplissent l'état après leurs appels API :
   // reconstituer le document uniquement quand une donnée a changé.
   contentMemo.clear();
   paintPreview();
  }
  window.AtlasSyntheseRefresh=refreshData;
  async function exportWord(format='docx'){
   if(!['docx','pdf'].includes(format))throw Error('Format non accepté');
   const items=selectedGroups(selected);
   if(!items.length){window.alert('Cochez au moins une sous-partie avant de créer le document Word.');return}
   exportButton.disabled=pdfButton.disabled=true;
   const activeButton=format==='pdf'?pdfButton:exportButton;
   activeButton.textContent='Préparation du '+(format==='pdf'?'PDF':'Word')+'…';
   try{
    // Finir d'abord les rendus encore en file afin de récupérer tous les
    // textes et SVG réellement affichés dans la synthèse.
    const expected=items.reduce((n,g)=>n+g.items.length,0);
    const started=Date.now();
    while(sheet.querySelectorAll('.sy-document-data').length===expected&&
      sheet.querySelector('.sy-data-wait')&&Date.now()-started<35000){
     await new Promise(resolve=>setTimeout(resolve,150));
    }
    const groups=[];
    for(const g of items){
     const result={title:g.label,parts:[]};
     for(const item of g.items){
      const key=g.id+'.'+item.id;
      const body=[...sheet.querySelectorAll('.sy-document-subpart')].find(x=>x.dataset.reportKey===key);
      if(!body)continue;
      // Migrations : photographie fidèle des composants de la page, et non
      // réinterprétation chiffrée sous forme de nouveaux graphiques/tableaux.
      if(format==='pdf'&&g.id==='migrations'){
       const images=await captureMigrationsForPdf(item.id,state);
       const paragraphs=['Source : INSEE — Recensement 2023, fichier détail MIGCOM et flux résidentiels selon disponibilité.'];
       if(!images.length)paragraphs.push('Le rendu de la page Migrations résidentielles n’est pas disponible pour cette sous-partie.');
       result.parts.push({id:item.id,title:item.label,images,tables:[],paragraphs});
       continue;
      }
      // Graphiques réels, uniquement pour le PDF de Synthèse des données.
      // Les profils Personae sont limités à 1 représenté et 1 dynamique
      // par sous-partie ; la BPE garde 3 types maximum par domaine.
      // Les cartes interactives ne font pas partie de cette sélection.
      if(format==='pdf'&&['elections','equipements'].includes(g.id)){
       const specs=window.AtlasSyntheseGraphiquesPdf?.build?.(g.id,item.id,state)||[];
       const images=[];
       for(const spec of specs.slice(0,14)){
        try{
         const svg=window.AtlasSyntheseGraphiquesPdf?.draw?.(spec);
         if(!svg)continue;
         const png=await pngFromSvg(svg);
         if(png)images.push({...png,fullWidth:true});
        }catch(error){console.warn('Graphique PDF non exportable',g.id,item.id,error)}
       }
       const source=window.AtlasSyntheseGraphiquesPdf?.source?.(g.id)||'';
       const paragraphs=source?[source]:[];
       if(!images.length)paragraphs.push('Données vérifiées ou rendu graphique indisponibles pour cette sous-partie.');
       result.parts.push({id:item.id,title:item.label,images,tables:[],paragraphs});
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
      const data=body.querySelector('.sy-document-data');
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
       batiments:'CSTB — Base nationale des bâtiments (BDNB) ; ADEME pour les DPE.'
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
       if(element.closest('svg')||element.closest('tr')&&element.tagName!=='TR')continue;
       const text=(element.innerText||element.textContent||'').trim().replace(/\s+/g,' ');
       if(text&&text.length<1400&&!paragraphs.includes(text))paragraphs.push(text);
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
        catch(e){console.warn('Carte population non exportable',e)}
       }
      }
      if(!images.length){
       for(const svg of [...data.querySelectorAll('svg')].slice(0,14)){
        try{const img=await pngFromSvg(svg);if(img)images.push(img)}
        catch(e){console.warn('Graphique non exportable',e)}
       }
      }
      // Présentation convenue pour les exports Word ET PDF de Population :
      // évolution = graphiques seulement ; âge/CSP/origines = tableaux seulement.
      // Les autres onglets conservent leur fonctionnement précédent.
      if(g.id==='population'){
       const source='Source : INSEE — Recensement de la population (RP), millésimes indiqués sur Atlas Territoires.';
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
       result.parts.push({id:item.id,title:item.label,paragraphs:paragraphs.slice(0,350),tables,images});
      }
     }
     groups.push(result);
    }
    const response=await fetch('/api/synthese-'+(format==='pdf'?'pdf':'word'),{
     method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({address:state?.loc?.adresse||'',commune:state?.loc?.commune||'',
      code_insee:state?.loc?.code_insee||'',groups})
    });
    if(!response.ok){
     const msg=await response.json().catch(()=>({erreur:'Erreur du serveur'}));
     throw Error(msg.erreur||'Génération du document impossible');
    }
    const blob=await response.blob(),url=URL.createObjectURL(blob);
    const anchor=document.createElement('a');anchor.href=url;
    anchor.download='Atlas-Synthese-'+(state?.loc?.code_insee||'territoire')+'.'+format;
    document.body.append(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(url),120000);
   }catch(e){window.alert('Impossible de générer le document '+(format==='pdf'?'PDF':'Word')+' : '+(e.message||e))}
   finally{
    exportButton.disabled=pdfButton.disabled=false;
    exportButton.textContent='Télécharger le Word (.docx)';
    pdfButton.textContent='Télécharger le PDF (.pdf)';
   }
  }
  // Capture navigateur d'un bloc réel de l'onglet Migrations, avec ses
  // styles CSS calculés (indicateurs, barres, Top Ten, profils et flux).
  // Les autres exports ne traversent jamais cette fonction.
  async function captureMigrationsForPdf(sub,state){
   const api=window.AtlasSyntheseContenu;
   if(!api?.renderHost||!api?.groupBlocks)return [];
   const stage=document.createElement('div');
   stage.style.cssText='position:fixed;left:-20000px;top:0;width:900px;z-index:-1;background:white;pointer-events:none;';
   document.body.append(stage);
   try{
    const host=api.renderHost('migrations',state,sub);
    if(!host)return [];
    stage.append(host);
    // Le site présente deux cartes en colonnes ; chaque carte reprend
    // toute la largeur de la page de synthèse pour rester lisible en A4.
    const blocks=api.groupBlocks(host,'migrations',sub);
    let selected=blocks;
    if(sub==='mouvements'||sub==='classement'){
     selected=[host.querySelector('.mr-movement-grid .mr-sub-card:first-child')].filter(Boolean);
    }else if(sub==='selection'){
     selected=[host.querySelector('.mr-movement-grid .mr-sub-card:last-child')].filter(Boolean);
    }else if(sub==='provenances'){
     selected=[host.querySelector('.mr-flow-graphic'),host.querySelector('.mr-flow-side')].filter(Boolean);
    }
    const images=[];
    for(const block of selected.slice(0,5)){
     try{
      const image=await pngFromStyledBlock(block);
      if(image)images.push({...image,fullWidth:true,maxHeight:580});
     }catch(error){console.warn('Capture du rendu Migrations impossible',sub,error)}
    }
    return images;
   }finally{stage.remove()}
  }
  async function pngFromStyledBlock(block){
   const width=900;
   const source=block;
   const clone=source.cloneNode(true);
   // Les contrôles restent visibles sous forme statique dans le PDF.
   // Le bouton de navigation vers la carte et les actions sans données
   // sont supprimés sans modifier la page réelle.
   for(const node of clone.querySelectorAll('.mr-see-more,.mr-map-button-wrap,.mr-method'))node.remove();
   const sources=[source,...source.querySelectorAll('*')];
   const copies=[clone,...clone.querySelectorAll('*')];
   const styles=['display','position','box-sizing','width','max-width','min-width','height','min-height',
    'grid-template-columns','grid-template-rows','flex-direction','flex-wrap','align-items','align-content','justify-content',
    'gap','column-gap','row-gap','padding','margin','border','border-radius','box-shadow','background','background-color',
    'background-image','background-size','color','font','font-family','font-size','font-weight','font-style',
    'line-height','letter-spacing','text-align','text-transform','white-space','overflow','opacity','transform'];
   for(let i=0;i<Math.min(sources.length,copies.length);i++){
    const src=sources[i],dst=copies[i];
    if(src.namespaceURI==='http://www.w3.org/2000/svg')continue;
    const css=getComputedStyle(src);
    for(const prop of styles){
     const value=css.getPropertyValue(prop);
     if(value)dst.style.setProperty(prop,value);
    }
    if(dst.tagName==='SELECT'){
     const selected=src.options?.[src.selectedIndex];
     dst.replaceWith(Object.assign(document.createElement('div'),{
      textContent:selected?.textContent||'Ensemble des CSP',
      style:dst.style.cssText+';padding:11px 15px;border:1px solid #dfe4ec;border-radius:12px;background:#fff'
     }));
    }
   }
   const frame=document.createElement('div');
   frame.setAttribute('xmlns','http://www.w3.org/1999/xhtml');
   frame.style.cssText='width:'+width+'px;box-sizing:border-box;background:#fff;padding:6px;overflow:hidden;font-family:Arial,sans-serif;';
   clone.style.width='100%';
   clone.style.maxWidth='none';
   clone.style.margin='0';
   frame.append(clone);
   // Mesurer le composant original en largeur pleine : le SVG final
   // reproduit le bloc existant, sans dessiner d'histogramme nouveau.
   const oldWidth=source.style.width,oldMax=source.style.maxWidth;
   source.style.width='900px';source.style.maxWidth='none';
   const height=Math.ceil(Math.max(source.scrollHeight,source.getBoundingClientRect().height,90)+16);
   source.style.width=oldWidth;source.style.maxWidth=oldMax;
   if(height>2100)throw Error('Bloc trop long pour une capture PDF en une seule image');
   const xml=new XMLSerializer().serializeToString(frame);
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'"><foreignObject width="100%" height="100%">'+xml+'</foreignObject></svg>';
   const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
   try{
    const img=new Image();
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});
    const canvas=document.createElement('canvas'),scale=1.5;
    canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const png=canvas.toDataURL('image/png').split(',')[1];
    return {png,width,height};
   }finally{URL.revokeObjectURL(url)}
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
   c.fillStyle='#fff';c.fillRect(0,0,1600,800);
   c.strokeStyle='#e3e7ed';c.lineWidth=3;c.strokeRect(4,4,1592,792);
   const name=card.querySelector('.atlas-pop-charttitle')?.textContent?.trim()||'Territoire';
   const label=card.querySelector('.atlas-pop-chartsub')?.textContent?.trim()||'';
   const change=card.querySelector('.atlas-pop-neutral-pill')?.textContent?.trim()||'';
   c.fillStyle='#13233b';c.font='bold 34px Arial, sans-serif';
   let title=name;
   while(c.measureText(title).width>1480&&title.length>10)title=title.slice(0,-2);
   if(title!==name)title+='…';
   c.fillText(title,36,64);
   c.fillStyle='#8c95a6';c.font='24px Arial, sans-serif';c.fillText(label,36,104);
   c.fillStyle=change.startsWith('-')?'#fce5e5':'#e5f6ea';
   c.fillRect(36,121,140,45);
   c.fillStyle=change.startsWith('-')?'#a44040':'#238047';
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
    const height=Math.max(90,Math.min(800,box?.height||220));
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
      const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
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
