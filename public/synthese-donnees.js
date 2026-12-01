'use strict';
/* Sélection des rubriques de l'étude. Le document Word sera implémenté plus tard.
   Les identifiants sont stables pour permettre l'export sans migration future. */
(function(){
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
  {id:'equipements',label:'Équipements et transports',group:'Socio / Démographie',items:[]},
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
    node('p','sy-note','La création et la mise en page du fichier Word seront ajoutées dans une prochaine étape.'));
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
  commands.append(selectAll,clearAll);
  editor.append(selectionHead,commands);
  const tree=node('div','sy-tree');editor.append(tree);
  const documentHead=node('div','sy-pane-head');
  documentHead.append(node('h3',null,'Aperçu de la synthèse'),node('span','sy-preview-tag','PRÉVISUALISATION'));
  preview.append(documentHead);
  const sheet=node('div','sy-paper');
  preview.append(sheet);
  function paintPreview(){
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
     node('p',null,'Cochez une rubrique dans la colonne de droite pour qu’elle apparaisse ici.'));
    sheet.append(empty);
   }else{
    groups.forEach((g,index)=>{
     const section=node('section','sy-document-section');
     section.append(node('h4','sy-document-group',(index+1)+'. '+g.label));
     const list=node('ol','sy-document-list');
     g.items.forEach(item=>list.append(node('li',null,item.label)));
     section.append(list);sheet.append(section);
    });
   }
   selectionHead.lastChild.textContent=selected.size+' / '+allKeys.size+' sous-rubriques';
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
  function commit(){save(storageKey,selected);paintTree();paintPreview()}
  layout.append(preview,editor);root.append(header,layout);
  paintTree();paintPreview();
  return true;
 }
 window.AtlasSynthesePage={render,catalogue:CATALOGUE,
  readSelection:state=>[...read(studyKey(state))],
  selectedGroups:state=>selectedGroups(read(studyKey(state)))};
})();
