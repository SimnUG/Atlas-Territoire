'use strict';
const $ = id=>document.getElementById(id);
const searchParams=new URLSearchParams(location.search);
const requested=searchParams.get('adresse')||'';
const selectedCode=/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(searchParams.get('code_insee')||'')
 ?searchParams.get('code_insee').toUpperCase():'';
const selectedBan=(searchParams.get('ban_id')||'').slice(0,120);
const savedHistoryId=(searchParams.get('historique')||'').slice(0,260);
const state={loc:null,analysis:null,housing:null,rent:null,rentHistoryLoaded:false,rentHistoryRequest:null,planning:null,risk:null,admin:null,extras:null,populationData:null,populationRequest:null,familiesData:null,familiesRequest:null,employmentData:null,employmentRequest:null,salariesData:null,salariesRequest:null,revenusData:null,revenusRequest:null,migrationsData:null,migrationsRequest:null,migrationsDetail:null,migrationsDetailRequest:null,migrationsMelodi:null,migrationsMelodiRequest:null,electionsData:null,electionsRequest:null,electionsBureauxData:null,electionsBureauxRequest:null,electionsPersona:null,electionsPersonaRequest:null,equipementsBpeData:null,equipementsBpeRequest:null,logementsReference:null,logementsReferenceRequest:null,logementsError:null,logementsAttemptEpci:null,socialData:null,socialRequest:null,socialGeoRequest:null,socialGeoDone:false,sruData:null,sruRequest:null,zonageData:null,zonageRequest:null,permisData:null,permisRequest:null,prixData:null,prixRequest:null,prixEpci:null,prixEpciRequest:null,batimentsData:null,batimentsRequest:null,rentEpci:null,rentEpciRequest:null,rentEpciHistory:null,rentEpciHistoryRequest:null,rentYield:null,rentYieldRequest:null,tab:['focus-commune','focus','batiments','risques','artificialisation','commercialisation','population','familles','emploi','salaires','revenus','migrations','elections','equipements','logements','social','sru','zonage','permis','prix','loyers','synthese'].includes(new URLSearchParams(location.search).get('onglet'))?new URLSearchParams(location.search).get('onglet'):'programmation'};
const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});
const elem=(tag,cls,value)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(value!==undefined&&value!==null)a.textContent=String(value);return a};
const append=(parent,...children)=>(parent.append(...children.filter(Boolean)),parent);
const num=(value,unit='')=>typeof value==='number'&&Number.isFinite(value)?fmt.format(value)+(unit?' '+unit:''):null;
const arr=a=>Array.isArray(a)?a:[];
const good=x=>x&&x.statut==='disponible'&&typeof x.valeur==='number'&&Number.isFinite(x.valeur);
const cat=id=>arr(state.analysis?.categories?.[id]).filter(good);
const ages=()=>arr(state.analysis?.demographie_detail?.tranches_age).filter(x=>x&&typeof x.valeur==='number');
const homes=()=>arr(state.housing?.commune?.distribution).filter(x=>x&&typeof x.valeur==='number');
const rooms=()=>arr(state.housing?.commune?.pieces).filter(x=>x&&typeof x.valeur==='number');
const rents=()=>arr(state.rent?.types).filter(x=>x&&typeof x.dernier==='number'&&x.dernier>0);
const sales=()=>arr(state.analysis?.dvf?.transactions).filter(x=>x&&(typeof x.valeur==='number'||x.date));
const dpes=()=>arr(state.analysis?.dpe?.enregistrements).filter(x=>x&&x.numero);
const zones=()=>arr(state.planning?.zones).filter(x=>x&&x.libelle);
const risks=()=>arr(state.risk?.risques).filter(x=>typeof x==='string'&&x.trim());

const adminRows=()=>arr(state.admin?.comparaisons).filter(x=>x&&x.nom&&typeof x.population==='number');
function adminComparison(root,title='Comparaison des territoires'){
 const records=adminRows();
 if(!records.length)return;
 const max=Math.max(1,...records.map(x=>x.population));
 const c=card(title,'Populations de référence administrative, sans millésime explicite dans cette API.');
 for(const r of records){
  const box=elem('div','line');
  box.style.alignItems='center';
  const info=elem('div');info.style.flex='1';
  append(info,elem('b',null,r.nom+' · '+r.type),elem('p','source',r.code));
  const right=elem('div');right.style.flex='1';right.style.maxWidth='45%';
  const value=elem('b',null,num(r.population,'habitants'));
  const track=elem('div','track'),fill=elem('div','fill');
  fill.style.width=Math.max(1,r.population/max*100)+'%';track.append(fill);
  right.append(value,track);box.append(info,right);c.append(box);
 }
 source(c,state.admin?.source,'commune / EPCI / département / région');
 root.append(c);
}
function populationSummary(root){
 const values=arr(state.analysis?.categories?.population_historique)
   .filter(x=>typeof x.annee==='number'&&typeof x.population==='number')
   .sort((a,b)=>a.annee-b.annee);
 if(values.length<2)return;
 const first=values[0],last=values[values.length-1];
 const years=last.annee-first.annee;
 if(!years||first.population<=0||last.population<=0)return;
 const change=(last.population-first.population)/first.population*100;
 const annual=(Math.pow(last.population/first.population,1/years)-1)*100;
 const items=[
  {nom:'Évolution de population '+first.annee+'–'+last.annee,valeur:Math.round(change*10)/10,unite:'%',millesime:last.annee,
   niveau:'commune',source:{nom:'Calcul Atlas à partir des populations INSEE',url:'https://www.insee.fr/'},statut:'disponible'},
  {nom:'Taux de variation annuel moyen',valeur:Math.round(annual*100)/100,unite:'%/an',millesime:last.annee,
   niveau:'commune',source:{nom:'Calcul Atlas à partir des populations INSEE',url:'https://www.insee.fr/'},statut:'disponible'}
 ];
 metrics(root,items);
}
function homeComposition(root){
 const rows=homes();
 if(rows.length<3)return;
 const total=rows.reduce((sum,r)=>sum+r.valeur,0);
 if(!total)return;
 const results=rows.filter(x=>typeof x.part==='number').map(x=>({
  label:x.label,valeur:x.part,unit:'%'
 }));
 if(results.length)chart(root,'Répartition du parc résidentiel',results,state.housing?.source);
}

function link(parent,s){
 if(!s||!s.url||!/^https:\/\//.test(s.url))return;
 const a=elem('a','source','Consulter la source officielle');
 a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';parent.append(a);
}
function card(title,description=''){
 return append(elem('section','card'),elem('h2','cardTitle',title),description?elem('p','cardDesc',description):null);
}
function source(node,s,scale,year){
 if(!s?.nom)return;
 const line=elem('div','source-line');
 line.append(elem('strong',null,'Source : '),elem('span',null,
   s.nom+(scale?' · '+scale:'')+(year?' · '+year:'')));
 node.append(line);link(node,s);
}
function metricBox(i){
 const x=elem('div','card');
 x.append(
  elem('div','kpi-title',i.nom),
  elem('div','kpi-value',num(i.valeur,i.unite)),
  elem('div','kpi-change',[
   i.millesime?'Millésime '+i.millesime:null,
   i.niveau||null,i.source?.nom||null
  ].filter(Boolean).join(' · '))
 );
 return x;
}
function metrics(root,values){
 const rows=arr(values).filter(good).slice(0,16);
 if(!rows.length)return;
 const group=elem('div','kpis');
 rows.forEach(i=>group.append(metricBox(i)));
 root.append(group);
}
function chart(root,title,items,s){
 const rows=arr(items).filter(x=>x&&typeof x.valeur==='number'&&Number.isFinite(x.valeur)&&x.valeur>=0&&x.label);
 if(!rows.length)return;
 const x=elem('section','card');
 const header=elem('div','panel-head'),lhs=elem('div');
 lhs.append(elem('div','panel-title',title),elem('div','panel-desc','Valeurs publiées au périmètre précisé'));
 header.append(lhs,elem('div','tag','RÉPARTITION'));x.append(header);
 const max=Math.max(1,...rows.map(y=>y.valeur));
 rows.forEach((o,i)=>{
  const r=elem('div','barrow'),track=elem('div','track'),fill=elem('div','fill');
  fill.style.width=Math.min(100,o.valeur/max*100)+'%';
  track.append(fill);
  append(r,elem('span','barrow-label',o.label),
   track,elem('span','barrow-value',num(o.valeur,o.unit||'')));
  x.append(r);
 });
 source(x,s,s?.niveau,rows[0].millesime);root.append(x);
}
function table(root,title,heads,rows,description,s){
 if(!Array.isArray(rows)||!rows.length)return;
 const x=elem('section','card'),head=elem('div','panel-head'),lhs=elem('div');
 lhs.append(elem('div','panel-title',title));
 if(description)lhs.append(elem('div','panel-desc',description));
 head.append(lhs,elem('div','tag','TABLEAU'));x.append(head);
 const wrap=elem('div','tablewrap'),t=elem('table');
 const th=elem('thead'),tr=elem('tr');
 heads.forEach(h=>tr.append(elem('th',null,h)));th.append(tr);t.append(th);
 const tb=elem('tbody');
 rows.forEach(data=>{
  const row=elem('tr');
  data.forEach(v=>row.append(elem('td',null,v??'')));tb.append(row);
 });
 t.append(tb);wrap.append(t);x.append(wrap);source(x,s,s?.niveau);root.append(x);
}

function fiche(root){
 if(!state.loc)return;
 const x=card('Localisation de l’adresse','Identification par le référentiel officiel d’adresses.');
 const g=elem('div','grid2');
 for(const [k,v] of [['Adresse',state.loc.adresse],['Commune',state.loc.commune],['Code INSEE',state.loc.code_insee],['Code postal',state.loc.code_postal],['Latitude',state.loc.latitude],['Longitude',state.loc.longitude]]){
  if(v===null||v===undefined||v==='')continue;
  const tile=elem('div','statusItem');
  append(tile,elem('small',null,k),elem('strong',null,v));g.append(tile);
 }x.append(g);
 source(x,{nom:'Géoplateforme — Base Adresse Nationale',url:'https://www.data.gouv.fr/dataservices/api-geoplateforme-geocodage'},'adresse');
 root.append(x);
 adminComparison(root,'Situation démographique de la commune et de ses territoires');
 const all=available().filter(v=>v.id!=='focus'&&v.id!=='sources');
 if(all.length){
  const section=card('Analyses disponibles','Seules les rubriques alimentées par des valeurs exploitables sont accessibles.');
  const buttons=elem('div','grid3');
  all.forEach(v=>{const b=elem('button','newSearch',v.label);b.onclick=()=>pick(v.id);buttons.append(b)});
  section.append(buttons);root.append(section);
 }
}
function population(root){
 metrics(root,cat('population'));
 populationSummary(root);
 adminComparison(root);
 const trend=arr(state.analysis?.categories?.population_historique).filter(x=>typeof x.population==='number'&&Number.isFinite(x.annee));
 if(trend.length>=2){
  chart(root,'Évolution de la population',trend.map(x=>({label:String(x.annee),valeur:x.population,unit:'habitants',millesime:x.annee})),
  {nom:'INSEE — Populations historiques',url:'https://www.insee.fr/',niveau:'commune'});
 }
 chart(root,'Structure démographique',ages().map(x=>({label:x.libelle,valeur:x.valeur,unit:'habitants',millesime:x.millesime})),state.analysis?.demographie_detail?.source);
}
function logements(root){
 metrics(root,cat('logements'));
 const d=homes();
 if(d.length){
  const x=card('Répartition du parc résidentiel');
  const g=elem('div','housing-ref-grid');
  d.forEach(o=>{
   const n=elem('div','housing-reference-cell');
   append(n,elem('span',null,o.label),elem('strong',null,num(o.part,'%')||num(o.valeur,'logements')));g.append(n);
  });x.append(g);source(x,state.housing?.source,'commune',state.housing?.commune?.annee);root.append(x);
 }
 const epci=arr(state.housing?.epci?.distribution);
 if(d.length&&epci.length){
  const map=new Map(epci.map(x=>[x.key,x]));
  const rows=d.filter(x=>map.has(x.key)).map(x=>[x.label,num(x.valeur),num(map.get(x.key).valeur),num(x.part,'%')||'',num(map.get(x.key).part,'%')||'']);
  table(root,'Comparaison commune / intercommunalité',['Statut','Commune','EPCI','Commune (%)','EPCI (%)'],rows,'Logements recensés selon les mêmes définitions.',state.housing?.source);
 }
 const pieces=rooms(),map=new Map(arr(state.housing?.epci?.pieces).map(x=>[x.piece,x]));
 table(root,'Résidences principales par nombre de pièces',['Nombre de pièces','Commune','EPCI'],
  pieces.map(o=>[o.piece,num(o.valeur),num(map.get(o.piece)?.valeur)||'']),
  'Effectifs observés au recensement.',state.housing?.source);
}
function loyers(root){
 const columns=elem('div','rent-grid');
 const palette=['#203949','#4d6270','#884053','#005986'];
 rents().forEach((o,j)=>{
  const x=elem('article','card rent-card');
  append(x,elem('div','rent-head',o.nom),elem('div','rent-value',num(o.dernier,'€/m²/mois')));
  const points=arr(o.serie).filter(p=>typeof p.loyer==='number'&&(p.annee===2025||o.historique_comparable===true));
  if(points.length){
   const chart=elem('div','mini-rent-chart'),max=Math.max(1,...points.map(x=>x.loyer));
   points.forEach(p=>{
    const col=elem('div','mini-rent-column'),bar=elem('div','mini-rent-bar');
    bar.style.height=Math.max(4,80*p.loyer/max)+'px';
    bar.style.background=p.annee===2025?palette[j%4]:palette[j%4]+'aa';
    append(col,elem('span','bar-number',num(p.loyer,'€')),bar,elem('span','year',p.annee));chart.append(col);
   });x.append(chart);
  }
  const record=arr(o.serie).find(x=>x.annee===2025);
  if(record?.niveau_prediction)x.append(elem('p','source','Échelle de l’estimation : '+record.niveau_prediction));
  if(record?.fiabilite)x.append(elem('p','source',record.fiabilite));
  source(x,state.rent?.source,'commune / EPCI / maille',2025);
  columns.append(x);
 });
 if(columns.childElementCount)root.append(columns);
}
function dvf(root){
 metrics(root,cat('prix'));
 const rows=sales().slice(0,25).map(x=>[x.date||'',x.type||'',num(x.valeur,'€')||'',num(x.surface,'m²')||'',num(x.prix_m2,'€/m²')||'']);
 table(root,'Mutations immobilières',['Date','Type','Valeur foncière','Surface bâtie','Prix/m²'],rows,'Une mutation peut regrouper plusieurs biens. Ne constitue pas une estimation du bien recherché.',state.analysis?.dvf?.source);
}
function energie(root){
 const ds=dpes(),classe=new Map(),ges=new Map();
 ds.forEach(x=>{for(const [v,m] of [[String(x.dpe||'').toUpperCase(),classe],[String(x.ges||'').toUpperCase(),ges]]){
  if(/^[A-G]$/.test(v))m.set(v,(m.get(v)||0)+1);
 }});
 const src={nom:'ADEME — DPE logements',url:'https://data.ademe.fr/',niveau:'adresse'};
 chart(root,'Étiquettes DPE',[...classe].sort().map(([label,valeur])=>({label,valeur,unit:'DPE'})),src);
 chart(root,'Étiquettes GES',[...ges].sort().map(([label,valeur])=>({label,valeur,unit:'DPE'})),src);
 table(root,'Diagnostics associés à l’adresse',['Date','DPE','GES','Surface','N° DPE'],ds.map(x=>[x.date||'',x.dpe||'',x.ges||'',x.surface||'',x.numero||'']),'Correspondances d’adresse exactes uniquement.',src);
}
function urbanisme(root){
 const x=card('Zonage identifié au point de l’adresse','Information géographique publiée dans le Géoportail de l’urbanisme.');
 const rows=elem('div','statusGrid');
 zones().forEach(z=>rows.append(append(elem('div','statusItem'),elem('strong',null,z.libelle),z.details?.document?elem('small',null,z.details.document):null)));
 x.append(rows);source(x,state.planning?.source,'point');
 x.append(elem('p','source','Source supplémentaire hors des 14 sources initiales : IGN. Ce zonage n’est pas une confirmation de constructibilité : lire le règlement et les servitudes.'));root.append(x);
}
function risques(root){
 const x=card('Risques recensés dans la commune');
 const g=elem('div','statusGrid');
 risks().forEach(n=>g.append(append(elem('div','statusItem'),elem('strong',null,n))));
 x.append(g);source(x,state.risk?.source,'commune');
 x.append(elem('p','source','Source supplémentaire hors des 14 sources initiales : BRGM / Géorisques. Une présence communale ne confirme pas l’exposition de la parcelle.'));root.append(x);
}
function programmation(root){
 const group=[...cat('population'),...cat('logements'),...cat('permis'),...cat('prix')];
 metrics(root,group);
 populationSummary(root);
 if(homes().length)chart(root,'Parc existant',homes().map(x=>({label:x.label,valeur:x.valeur,unit:'logements'})),state.housing?.source);
}
function commercial(root){
 metrics(root,[...cat('prix'),...cat('revenus')]);
 if(rents().length)root.append(elem('p','source','Les loyers publiés sont des estimations de logements types, non des prix de sortie du neuf.'));
 if(rents().length)loyers(root);
 if(sales().length)dvf(root);
}
function provenance(root){
 const objects=[
  ...arr(state.analysis?.indicateurs).filter(good).map(x=>x.source),
  homes().length?state.housing?.source:null,
  rents().length?state.rent?.source:null,
  dpes().length?{nom:'ADEME',url:'https://data.ademe.fr/'}:null,
  zones().length?state.planning?.source:null,
  risks().length?state.risk?.source:null
 ].filter(x=>x?.nom);
 const unique=new Map(objects.map(x=>[x.nom,x]));
 if(!unique.size)return;
 const x=card('Sources des informations affichées');
 [...unique.values()].forEach(s=>{
  const row=elem('div','line');row.append(elem('b',null,s.nom));
  const a=elem('a','source','Source officielle');a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';row.append(a);x.append(row);
 });root.append(x);
}

/*
 * MENU HISTORIQUE — ordre fixe de la capture Terre de Données.
 * Ne pas masquer, renommer ou supprimer les onglets selon les réponses API :
 * seules les données au sein de la page sont conditionnelles.
 */
function globalData(root){
 const all=arr(state.analysis?.indicateurs).filter(good);
 metrics(root,all);
 adminComparison(root);
 if(ages().length)chart(root,'Répartition des âges',ages().map(x=>({label:x.libelle,valeur:x.valeur,unit:'habitants',millesime:x.millesime})),state.analysis?.demographie_detail?.source);
 if(homes().length)chart(root,'Composition du parc de logements',homes().map(x=>({label:x.label,valeur:x.valeur,unit:'logements'})),state.housing?.source);
 if(rents().length)loyers(root);
 if(sales().length)dvf(root);
 if(dpes().length)energie(root);
 if(zones().length)urbanisme(root);
 if(risks().length)risques(root);
}
function missingDataContext(root,tab){
 if(!state.loc)return;
 const c=card('Périmètre de l’analyse','Repères géographiques vérifiés pour l’adresse étudiée.');
 const rows=elem('div','statusGrid');
 const known=[
  ['Commune',state.loc.commune],
  ['Code INSEE',state.loc.code_insee],
  ['Adresse recherchée',state.loc.adresse]
 ];
 for(const [label,v] of known){
  if(!v)continue;
  const x=elem('div','statusItem');
  append(x,elem('small',null,label),elem('strong',null,v));
  rows.append(x);
 }
 if(rows.childElementCount)c.append(rows);
 c.append(elem('p','source','Les repères affichés correspondent à l’adresse vérifiée dans le référentiel administratif national.'));
 const references={
  familles:{name:'INSEE — Recensement de la population',url:'https://www.insee.fr/'},
  salaires:{name:'INSEE — Statistiques sur les salaires',url:'https://www.insee.fr/'},
  migrations:{name:'INSEE — Migrations résidentielles',url:'https://www.insee.fr/'},
  elections:{name:'Ministère de l’Intérieur — Résultats électoraux',url:'https://www.interieur.gouv.fr/'},
  equipements:{name:'INSEE — Base permanente des équipements',url:'https://www.insee.fr/'},
  social:{name:'Ministère chargé du Logement — Parc locatif social',url:'https://www.statistiques.developpement-durable.gouv.fr/'},
  sru:{name:'Ministère chargé du Logement — Inventaires SRU',url:'https://www.ecologie.gouv.fr/'},
  zonage:{name:'Ministère chargé du Logement — Zonage ABC',url:'https://www.ecologie.gouv.fr/'},
  batiments:{name:'BDNB — Base nationale des bâtiments',url:'https://bdnb.io/'},
  eau:{name:'Ministère de la Transition écologique — Services d’eau',url:'https://www.services.eaufrance.fr/'},
  chaleur:{name:'ADEME — Transition énergétique',url:'https://data.ademe.fr/'},
  artificialisation:{name:'Ministère chargé de l’Aménagement — Artificialisation',url:'https://artificialisation.developpement-durable.gouv.fr/'}
 };
 const reference=references[tab.id];
 if(reference){
  const link=elem('a','source','Consulter : '+reference.name);
  link.href=reference.url;link.target='_blank';link.rel='noopener noreferrer';c.append(link);
 }
 root.append(c);
}
// Programmation théorique et Commercialisation : retirées du menu à la demande de Simon (29 décembre 2026), pour
// l'instant. Leur code et ce que Simon a saisi sont gardés.
const groups=[
 {name:'Territoire',items:[['focus-commune','◎','Focus commune']]},
 {name:'Socio / Démo',items:[['population','♙','Population'],['familles','♧','Familles et ménages'],['emploi','◫','Emploi et activité'],['salaires','▤','Salaires nets'],['revenus','◇','Revenus disponibles'],['migrations','⇄','Migrations résidentielles'],['elections','▣','Élections'],['equipements','♧','Équipements et transports']]},
 {name:'Immo',items:[['logements','⌂','Logements'],['social','▥','Parc social'],['sru','▤','Loi SRU'],['zonage','◈','Zonage ABC'],['permis','▧','Permis de construire'],['prix','€','Prix (DVF)'],['loyers','◈','Loyers du parc privé'],['synthese','▤','Synthèse des données']]},
 {name:'Terrain et quartier',items:[['focus','⌖','Quartier et ventes DVF'],['batiments','⌂','Bâtiments et DPE'],['risques','△','Risques territoriaux'],['artificialisation','▧','Artificialisation']]}
];

const tabDescriptions={"focus-commune":"Population, ménages, habitat et emploi en cinq planches exportables en PDF.","programmation":"Analyse résidentielle et programmation fondées sur les données disponibles.","commercialisation":"Prix et transactions du marché immobilier, loyers et revenus publiés.","toutes":"Ensemble des statistiques officiellement récupérées pour le territoire.","focus":"Localisation du terrain et caractéristiques administratives de la commune.","population":"Démographie, évolution et répartition par âge.","familles":"Structure et taille des ménages.","emploi":"Emplois locaux et activité des résidents.","salaires":"Salaires nets et catégories professionnelles.","revenus":"Revenus et niveaux de vie des ménages.","migrations":"Migrations et mobilités résidentielles.","elections":"Données électorales officielles.","equipements":"Équipements, services et infrastructures.","logements":"Composition et typologie du parc résidentiel.","social":"Logements locatifs sociaux.","sru":"Obligations réglementaires de logements sociaux.","zonage":"Classement réglementaire ABC du territoire.","permis":"Logements autorisés et commencés.","prix":"Transactions immobilières issues des bases foncières.","loyers":"Loyers d’annonces estimés et publiés.","batiments":"Bâtiments et diagnostics de performance énergétique.","synthese":"Choisissez les rubriques et sous-rubriques de la future synthèse Word.","eau":"Service et gestion de l’eau potable.","risques":"Risques naturels et technologiques recensés.","chaleur":"Confort thermique et îlots de chaleur.","artificialisation":"Occupation et consommation des sols.","urbanisme":"Zonage d’urbanisme au point de l’adresse.","finances":"Recettes, dépenses et indicateurs budgétaires.","sources":"Sources, millésimes et échelles géographiques des informations."};
const renderers={
 programmation,commercialisation:commercial,toutes:globalData,focus:fiche,
 population,familles:()=>{},emploi:r=>metrics(r,cat('emploi')),
 salaires:()=>{},revenus:r=>metrics(r,cat('revenus')),
 migrations:()=>{},elections:()=>{},equipements:()=>{},
 logements,social:()=>{},sru:()=>{},zonage:()=>{},
 permis:r=>metrics(r,cat('permis')),prix:dvf,loyers,
 batiments:energie,eau:()=>{},risques,chaleur:()=>{},artificialisation:()=>{},
 urbanisme,finances:r=>metrics(r,cat('finances')),sources:provenance
};
const tabs=groups.flatMap(g=>g.items.map(([id,symbol,label])=>({
 id,icon:symbol,label,group:g.name,render:renderers[id]||(()=>{})
})));
const available=()=>tabs.filter(t=>{
 switch(t.id){
  case 'programmation':return cat('population').length+cat('logements').length+cat('permis').length+cat('prix').length>0;
  case 'commercialisation':return cat('prix').length+cat('revenus').length+rents().length+sales().length>0;
  case 'toutes':return arr(state.analysis?.indicateurs).filter(good).length+homes().length+rents().length+sales().length+dpes().length+zones().length+risks().length>0;
  case 'focus':return !!state.loc;
  case 'population':return cat('population').length+ages().length+arr(state.analysis?.categories?.population_historique).length>0;
  case 'emploi':return cat('emploi').length>0;
  case 'migrations':return !!state.migrationsData?.origines?.length||state.migrationsDetail?.statut==='disponible';
  case 'revenus':return cat('revenus').length>0;
  case 'logements':return cat('logements').length+homes().length+rooms().length>0;
  case 'permis':return cat('permis').length>0;
  case 'prix':return cat('prix').length+sales().length>0;
  case 'loyers':return rents().length>0;
  case 'batiments':return dpes().length>0;
  case 'risques':return risks().length>0;
  case 'urbanisme':return zones().length>0;
  case 'finances':return cat('finances').length>0;
  case 'sources':return arr(state.analysis?.indicateurs).filter(good).length+homes().length+rents().length+sales().length+dpes().length+zones().length+risks().length>0;
  default:return false;
 }
});
let compact=false;
// Chaque famille d'onglets a sa couleur, reprise par la page ouverte (public/atlas-theme.css, « Grand large »).
const FAMILLES={'Territoire':'territoire','Socio / Démo':'habitants','Immo':'immo','Terrain et quartier':'quartier'};
function dessiner(node,id){
 const d=window.AtlasIcones?.[id];
 if(d)node.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
}
function buildNav(){
 const nav=$('nav');
 if(nav.children.length)return;
 for(const group of groups){
  const titre=elem('div','nav-heading',group.name);titre.dataset.fam=FAMILLES[group.name];nav.append(titre);
  for(const [id,icon,label] of group.items){
   const btn=elem('button','nav-button');btn.type='button';btn.dataset.id=id;
   btn.dataset.fam=FAMILLES[group.name];
   btn.append(elem('span','symbol',icon),elem('span','name',label));dessiner(btn.firstChild,id);
   btn.onclick=()=>pick(id);nav.append(btn);
  }
 }
}
function arrangePanels(root){
 const children=[...root.children];
 root.replaceChildren();
 let queue=[];
 const flush=()=>{
  if(!queue.length)return;
  const panel=elem('div','panel-grid');
  if(queue.length===1)panel.classList.add('single');
  queue.forEach(item=>panel.append(item));root.append(panel);
  queue=[];
 };
 for(const child of children){
  if(child.classList.contains('card')){
   queue.push(child);
   if(queue.length===2)flush();
  }else{
   flush();root.append(child);
  }
 }
 flush();
}
function realInsight(root){
 let line=null,sub=null;
 if(state.tab==='population'){
  const history=arr(state.analysis?.categories?.population_historique)
    .filter(x=>typeof x.annee==='number'&&typeof x.population==='number'&&x.population>0)
    .sort((a,b)=>a.annee-b.annee);
  if(history.length>=2){
   const a=history[0],b=history[history.length-1];
   if(b.annee>a.annee&&a.population>0){
    const delta=(b.population/a.population-1)*100;
    line='Population '+(delta>=0?'en hausse':'en baisse')+' de '+num(Math.abs(delta),'%')+' entre '+a.annee+' et '+b.annee+'.';
    sub='Calcul Atlas sur la série de populations INSEE ; cette évolution ne suffit pas à établir seule le besoin en logements.';
   }
  }
 }else if(state.tab==='logements'){
  const main=homes().find(x=>x.key==='principales'&&typeof x.part==='number');
  if(main){line='Les résidences principales représentent '+num(main.part,'%')+' du parc décrit par le recensement.';
   sub='Cette part correspond au périmètre communal, pas nécessairement au quartier de l’adresse.'}
 }else if(state.tab==='loyers'&&rents().length){
  line='Le territoire dispose de '+rents().length+' catégorie(s) de loyers d’annonces estimés pour le dernier millésime.';
  sub='Les estimations par typologie ne sont pas des loyers contractuels ni un prix de marché pour une adresse précise.';
 }
 if(!line)return;
 const box=elem('section','insight'),inner=elem('div');
 inner.append(elem('div','insight-head','◈  Lecture pour le développement foncier'),
  elem('h3',null,line),elem('p',null,sub));
 box.append(inner,elem('small',null,'Analyse calculée à partir des données officielles affichées'));
 root.append(box);
}

// Regrouper les nombreux retours API arrivant pendant le même frame :
 // ne jamais reconstruire plusieurs fois les graphiques et la carte
 // pour des données successives qui sont déjà en mémoire.
let redrawQueued=false;
function redraw(){
 if(redrawQueued)return;
 redrawQueued=true;
 requestAnimationFrame(()=>{
  redrawQueued=false;
  paintDashboard();
 });
}
// Une donnée qui arrive n'est pas une donnée absente : tant que la première
// réponse n'est pas reçue, l'onglet annonce le chargement au lieu de tirets.
const firstLoads={
 population:['populationData','populationRequest',()=>ensurePopulation(),'population'],
 familles:['familiesData','familiesRequest',()=>ensureFamilies(),'familles et ménages'],
 emploi:['employmentData','employmentRequest',()=>ensureEmployment(),'emploi et activité'],
 salaires:['salariesData','salariesRequest',()=>ensureSalaries(),'salaires'],
 revenus:['revenusData','revenusRequest',()=>ensureRevenus(),'revenus']
};
function firstLoad(root,id){
 const entry=firstLoads[id];
 if(!entry||state[entry[0]])return false;
 const [,request,ensure,label]=entry,box=elem('section','card atlas-first-load');
 box.setAttribute('role','status');
 if(!state.loc||state[request]||state.adminRequest){
  root.append(ossature('Chargement des données INSEE, rubrique « '+label+' ».'));return true;
 }else{
  const retry=elem('button','ghost','Réessayer');retry.type='button';
  retry.onclick=()=>{ensure();redraw()};
  box.append(elem('h3',null,'Les données INSEE n’ont pas répondu'),
   elem('p','source','Rubrique « '+label+' » : aucune valeur n’est affichée tant que la source officielle ne répond pas.'),retry);
 }
 root.append(box);return true;
}
// Pendant une attente : la mise en page de l'onglet en gris clair, sans aucun chiffre.
function ossature(texte){
 const box=elem('div','atlas-ossature');box.setAttribute('role','status');
 box.append(elem('span','atlas-ossature-texte',texte));
 for(const [genre,nombre] of [['tuiles',4],['cartes',2],['lignes',6]]){
  const rang=elem('div','atlas-ossature-'+genre);rang.setAttribute('aria-hidden','true');
  for(let i=0;i<nombre;i++)rang.append(elem('i'));
  box.append(rang);
 }
 return box;
}
window.AtlasOssature=ossature;
const attentes={
 migrations:['migrationsData','migrationsRequest'],elections:['electionsData','electionsRequest'],
 equipements:['equipementsBpeData','equipementsBpeRequest'],logements:['logementsReference','logementsReferenceRequest'],
 social:['socialData','socialRequest'],sru:['sruData','sruRequest'],zonage:['zonageData','zonageRequest'],
 permis:['permisData','permisRequest'],prix:['prixData','prixRequest'],loyers:['rent','rentHistoryRequest']
};
function enAttente(root,id){
 const [donnee,demande]=attentes[id]||[];
 if(requested&&!state.loc||donnee&&!state[donnee]&&state[demande]){root.append(ossature('Chargement de la rubrique…'));return true}
 return false;
}
const waitingAssets=new Set();
function panelReady(root,id){
 const assets=window.AtlasAssets;
 if(!assets||assets.ready(id))return true;
 const promise=assets.load(id);
 if(assets.ready(id))return true;
 root.append(ossature('Ouverture de la rubrique…'));
 if(waitingAssets.has(id))return false;
 waitingAssets.add(id);
 promise.then(()=>{
  if(state.tab===id)redraw();
 },()=>{
  if(state.tab!==id)return;
  const retry=elem('button','ghost','Réessayer');
  retry.onclick=redraw;
  root.replaceChildren(elem('p','source','La rubrique n’a pas pu être chargée.'),retry);
 }).finally(()=>waitingAssets.delete(id));
 return false;
}
function paintDashboard(){
 buildNav();
 const selected=tabs.find(t=>t.id===state.tab)||tabs[0];state.tab=selected.id;
 $('title').textContent=selected.label;
 $('breadcrumb').textContent=selected.label;
 document.documentElement.dataset.fam=FAMILLES[selected.group];dessiner($('icone'),selected.id);
 $('category').textContent=selected.group;
 $('subtitle').textContent=selected.id==='population'?'Population par échelle de territoire — recensement INSEE':selected.id==='familles'?'Composition des ménages et des familles — recensement INSEE':selected.id==='emploi'?'Activité, chômage et inactivité de la population — recensement INSEE':selected.id==='salaires'?'Salaire net mensuel moyen en équivalent temps plein — INSEE Base Tous salariés 2022':selected.id==='revenus'?'FiLoSoFi 2021 — lecture par profil de ménage et par décile, du revenu disponible mensuel à la capacité d’emprunt':(tabDescriptions[selected.id]||'Données territoriales vérifiées.');
 document.querySelector('.app')?.classList.toggle('atlas-population-active',['population','familles','emploi','salaires','revenus'].includes(selected.id));
 document.querySelector('.app')?.classList.toggle('atlas-revenus-active',selected.id==='revenus');
 document.querySelector('.app')?.classList.toggle('atlas-migrations-active',selected.id==='migrations');
 document.querySelector('.app')?.classList.toggle('atlas-elections-active',selected.id==='elections');
 document.querySelector('.app')?.classList.toggle('atlas-logements-active',selected.id==='logements');
 document.querySelector('.app')?.classList.toggle('atlas-social-active',selected.id==='social');
  document.querySelector('.app')?.classList.toggle('atlas-sru-active',selected.id==='sru');
  document.querySelector('.app')?.classList.toggle('atlas-zonage-active',selected.id==='zonage');
  document.querySelector('.app')?.classList.toggle('atlas-permis-active',selected.id==='permis');
  document.querySelector('.app')?.classList.toggle('atlas-dvf-active',selected.id==='prix');
  document.querySelector('.app')?.classList.toggle('atlas-loyers-active',selected.id==='loyers');
 document.querySelector('.app')?.classList.toggle('atlas-salaires-active',selected.id==='salaires');
 $('addressLine1').textContent=state.loc?.adresse||requested||'Adresse';
 $('addressLine2').textContent=[state.loc?.commune,state.loc?.code_insee].filter(Boolean).join(' · ')||'Étude territoriale';
 $('crumbCity').textContent=state.loc?.commune||'Territoire';
 $('locationPill').textContent=state.loc?.commune?'◉ '+state.loc.commune+' · '+state.loc.code_insee:'◉ Étude territoriale';
 for(const btn of $('nav').querySelectorAll('button')){
  const active=btn.dataset.id===selected.id;
  btn.classList.toggle('active',active);
  btn.setAttribute('aria-current',active?'page':'false');
 }
 window.AtlasProjet?.show($('marketProject'),selected.id,state);
 const root=$('body');root.className='';root.replaceChildren();
 if(!panelReady(root,selected.id))return;
 if(firstLoad(root,selected.id)||enAttente(root,selected.id))return;
 const matched=(selected.id==='focus-commune' && window.AtlasFocusCommune?.show(root,state,pick)===true)
  ||window.AtlasContexteMarche?.render(root,selected.id,state)===true
  ||(selected.id==='population'&&window.AtlasPopulationPage?.render?.(root,state)===true)
  ||(selected.id==='familles'&&window.AtlasFamiliesPage?.render?.(root,state)===true)
  ||(selected.id==='emploi'&&window.AtlasEmploymentPage?.render?.(root,state)===true)
  ||(selected.id==='salaires'&&window.AtlasSalariesPage?.render?.(root,state)===true)
  ||(selected.id==='revenus'&&window.AtlasRevenusPage?.render?.(root,state)===true)
  ||(selected.id==='migrations'&&window.AtlasMigrationsPage?.render?.(root,state)===true)
  ||(selected.id==='elections'&&window.AtlasElectionsPage?.render?.(root,state)===true)
  ||(selected.id==='equipements'&&window.AtlasEquipementsPage?.render?.(root,state)===true)
  ||(selected.id==='logements'&&window.AtlasLogementsPage?.render?.(root,state)===true)
  ||(selected.id==='social'&&window.AtlasSocialPage?.render?.(root,state)===true)
   ||(selected.id==='sru'&&window.AtlasSruPage?.render?.(root,state)===true)
   ||(selected.id==='zonage'&&window.AtlasZonagePage?.render?.(root,state)===true)
   ||(selected.id==='permis'&&window.AtlasPermisPage?.render?.(root,state)===true)
   ||(selected.id==='prix'&&window.AtlasPrixPage?.render?.(root,state)===true)
   ||(selected.id==='loyers'&&window.AtlasLoyersPage?.render?.(root,state)===true)
   ||(selected.id==='batiments'&&window.AtlasBatimentsPage?.render?.(root,state)===true)
   ||(selected.id==='synthese'&&window.AtlasSynthesePage?.render?.(root,state)===true)
  ||window.AtlasPanels?.render?.(root,selected.id,state)===true;
 if(!matched){
  selected.render(root);
  if(!root.children.length)missingDataContext(root,selected);
  arrangePanels(root);
  realInsight(root);
 }
 // La grille, les marges et les cartes sont définies par les styles de la maquette.
 if(compact&&!['population','familles','emploi','salaires','revenus'].includes(selected.id)&&selected.id!=='migrations'&&selected.id!=='elections'&&selected.id!=='equipements'&&selected.id!=='logements'&&selected.id!=='social'&&selected.id!=='sru'&&selected.id!=='zonage'&&selected.id!=='permis'&&selected.id!=='prix'&&selected.id!=='loyers'&&selected.id!=='batiments'&&selected.id!=='synthese'){
  // Même comportement que dans la maquette : KPI + première rangée,
  // aucune suppression définitive des panneaux de la vue détaillée.
  const children=[...root.children];
  let rows=0;
  for(const node of children){
   if(node.classList.contains('kpis')||node.classList.contains('source-line'))continue;
   if(node.classList.contains('panel-grid')){
    rows++;
    if(rows>1)node.hidden=true;
   }else node.hidden=true;
  }
 }
 $('viewAll').classList.toggle('active',!compact);
 $('viewCompact').classList.toggle('active',compact);
}
function ensurePopulation(force=false){
 if(!state.loc?.code_insee||!state.admin||(!force&&state.populationData)||state.populationRequest)return;
 const query=new URLSearchParams({code_insee:state.loc.code_insee});
 if(/^[0-9]{9}$/.test(state.admin?.epci?.code||'')){
  query.set('code_epci',state.admin.epci.code);
 }
 state.populationRequest=get('/api/population-insee?'+query,48000)
  .then(data=>{
   if(data?.sections?.ages||data?.sections?.csp||data?.sections?.origines){
    if(data.statut!=='indisponible'||!state.populationData)state.populationData=data;
    if(['population','elections'].includes(state.tab))redraw();
   }
  }).finally(()=>{state.populationRequest=null;if(!state.populationData&&state.tab==='population')redraw()});
}

function ensureFamilies(force=false){
 if(!state.loc?.code_insee||!state.admin||(!force&&state.familiesData)||state.familiesRequest)return;
 const params=new URLSearchParams({code_insee:state.loc.code_insee});
 const familyEpci=state.admin?.epci?.code||state.admin?.commune?.code_epci||'';
 if(/^[0-9]{9}$/.test(familyEpci))params.set('code_epci',familyEpci);
 state.familiesRequest=get('/api/familles-insee?'+params,60000)
  .then(data=>{
   if(data?.sections?.menages&&data?.sections?.familles&&data?.sections?.enfants){
    if(data.statut!=='indisponible'||!state.familiesData)state.familiesData=data;
    if(state.tab==='familles')redraw();
   }
  })
  .finally(()=>{state.familiesRequest=null;if(!state.familiesData&&state.tab==='familles')redraw()});
}

function ensureEmployment(force=false){
 if(!state.loc?.code_insee||!state.admin||(!force&&state.employmentData)||state.employmentRequest)return;
 const params=new URLSearchParams({code_insee:state.loc.code_insee});
 const epciCode=state.admin?.epci?.code||state.admin?.commune?.code_epci||'';
 if(/^[0-9]{9}$/.test(epciCode))params.set('code_epci',epciCode);
 state.employmentRequest=get('/api/emploi-insee?'+params,62000)
  .then(data=>{
   if(data?.sections?.activite&&data?.sections?.chomage&&data?.sections?.inactifs&&data?.concentration){
    if(data.statut!=='indisponible'||!state.employmentData)state.employmentData=data;
    if(['emploi','elections'].includes(state.tab))redraw();
   }
  })
  .finally(()=>{state.employmentRequest=null;if(!state.employmentData&&state.tab==='emploi')redraw()});
}

function ensureSalaries(force=false){
 if(!state.loc?.code_insee||!state.admin||(!force&&state.salariesData)||state.salariesRequest)return;
 const query=new URLSearchParams({code_insee:state.loc.code_insee});
 const epci=state.admin?.epci?.code||state.admin?.commune?.code_epci||'';
 if(/^[0-9]{9}$/.test(epci))query.set('code_epci',epci);
 const departement=state.admin?.departement?.code||state.admin?.commune?.code_departement||'';
 if(/^(?:[0-9]{2,3}|2[AB])$/i.test(departement))query.set('code_departement',departement);
 state.salariesRequest=get('/api/salaires-insee?'+query,83000)
  .then(data=>{
   if(data?.sections?.moyen&&data?.sections?.csp&&data?.sections?.age){
    if(data.statut!=='indisponible'||!state.salariesData)state.salariesData=data;
    if(state.tab==='salaires')redraw();
   }
  })
  .finally(()=>{state.salariesRequest=null;if(!state.salariesData&&state.tab==='salaires')redraw()});
}

function ensureRevenus(force=false){
 if(!state.loc?.code_insee||(!force&&state.revenusData)||state.revenusRequest)return;
 const query=new URLSearchParams({code_insee:state.loc.code_insee});
 state.revenusRequest=get('/api/revenus-insee?'+query,87000)
  .then(data=>{
   if(data?.profiles&&data?.median){
    if(data.statut!=='indisponible'||!state.revenusData)state.revenusData=data;
    if(state.tab==='revenus'||state.tab==='commercialisation')redraw();
   }
  }).finally(()=>{state.revenusRequest=null;if(!state.revenusData&&state.tab==='revenus')redraw()});
}

function ensureMigrations(){
 if(!state.loc?.code_insee||state.migrationsData||state.migrationsRequest)return;
 state.migrationsRequest=get('/api/migrations-insee?code_insee='+encodeURIComponent(state.loc.code_insee),90000)
  .then(data=>{
   state.migrationsData=data||{statut:'indisponible',raison:'La récupération du fichier INSEE 2023 a échoué.'};
   if(state.tab==='migrations')redraw();
  }).finally(()=>{state.migrationsRequest=null});
}
function ensureMigrationsMelodi(){
 if(!state.loc?.code_insee||state.migrationsMelodi||state.migrationsMelodiRequest)return;
 state.migrationsMelodiRequest=get('/api/migrations-melodi?code_insee='+encodeURIComponent(state.loc.code_insee),20000)
 .then(data=>{state.migrationsMelodi=data?.statut==='disponible'?data:{statut:'indisponible'};if(state.tab==='migrations')redraw()})
 .finally(()=>{state.migrationsMelodiRequest=null});
}
function ensureMigrationsDetail(force=false){
 if(!state.loc?.code_insee||state.migrationsDetailRequest)return;
 if(!force&&state.migrationsDetail)return;
 const code=state.loc.code_insee;
 if(force)state.migrationsDetail=null;
 state.migrationsDetailRequest=get('/api/migrations-detail-insee?code_insee='+encodeURIComponent(code),210000)
  .then(data=>{
   if(state.loc?.code_insee!==code)return;
   state.migrationsDetail=data?.statut==='disponible'?data:{
    statut:'indisponible',
    raison:data?.raison||data?.erreur||'Fichier de migrations détaillées momentanément indisponible'
   };
   if(state.tab==='migrations')redraw();
  }).finally(()=>{state.migrationsDetailRequest=null});
}
window.atlasReloadMigrationDetail=()=>ensureMigrationsDetail(true);

function ensureEquipements(force=false){
 if(!state.loc?.code_insee||state.equipementsBpeRequest)return;
 if(!force&&state.equipementsBpeData?.statut==='disponible')return;
 if(!force&&state.equipementsBpeData?.statut==='indisponible')return;
 const code=state.loc.code_insee;
 state.equipementsBpeRequest=get('/api/equipements-bpe?code_insee='+encodeURIComponent(code),33000)
 .then(data=>{
   if(state.loc?.code_insee!==code)return;
   state.equipementsBpeData=data?.statut==='disponible'?data:{
    statut:'indisponible',erreur:data?.erreur||'INSEE BPE 2025 indisponible pour cette commune'
   };
   if(state.tab==='equipements'||state.tab==='synthese')redraw();
 }).finally(()=>{state.equipementsBpeRequest=null});
}
window.AtlasReloadEquipements=()=>{
 state.equipementsBpeData=null;ensureEquipements(true);
};

function ensureElectionsPersona(){
 if(!state.loc?.code_insee||state.electionsPersona||state.electionsPersonaRequest)return;
 state.electionsPersonaRequest=get('/api/elections-persona-insee?code_insee='+encodeURIComponent(state.loc.code_insee),39000)
  .then(x=>{state.electionsPersona=x||{statut:'indisponible'};if(state.tab==='elections')redraw()})
  .finally(()=>{state.electionsPersonaRequest=null});
}
let electionsFailures=0,electionsRetryTimer=null;
function ensureElections(force=false){
 if(!state.loc?.code_insee||state.electionsRequest)return;
 if(!force&&state.electionsData?.statut==='disponible')return;
 if(!force&&state.electionsData?.statut==='indisponible'&&electionsFailures>=3)return;
 const code=state.loc.code_insee;
 state.electionsRequest=get('/api/elections-officielles?code_insee='+encodeURIComponent(code),18000)
 .then(data=>{
   if(state.loc?.code_insee!==code)return;
   if(data?.statut==='disponible'&&Array.isArray(data.scrutins)&&data.scrutins.length){
     state.electionsData=data;electionsFailures=0;
   }else{
     electionsFailures++;
     if(electionsFailures>=3){
       state.electionsData=data?.statut==='indisponible'?data:{statut:'indisponible',raison:'La source officielle ne répond pas après plusieurs tentatives.'};
     }else{
       state.electionsData=null;
       if(electionsRetryTimer)clearTimeout(electionsRetryTimer);
       electionsRetryTimer=setTimeout(()=>{
         electionsRetryTimer=null;
         if(state.tab==='elections')ensureElections(true);
       },Math.min(3500,1000*electionsFailures));
     }
   }
   if(state.tab==='elections')redraw();
 }).finally(()=>{state.electionsRequest=null});
}
window.addEventListener('atlas:elections-bureaux-updated',()=>{
 if(state.tab==='elections')redraw();
});
window.addEventListener('atlas:elections-retry',()=>{
 electionsFailures=0;state.electionsData=null;
 if(electionsRetryTimer)clearTimeout(electionsRetryTimer);
 electionsRetryTimer=null;ensureElections(true);
});
function ensureLogementsReference(){
 if(state.logementsReference||state.logementsReferenceRequest)return;
 if(!state.loc?.code_insee){
  state.logementsError='Code INSEE communal absent de la recherche. Sélectionne une adresse ou une commune reconnue dans les suggestions.';
  if(state.tab==='logements')redraw();
  return;
 }
 const code=state.loc.code_insee;
 const epci=state.admin?.epci?.code||state.admin?.commune?.code_epci||'';
 // Premier essai par commune, puis nouvel essai lorsque le code EPCI est connu.
 if(state.logementsError&&state.logementsAttemptEpci===epci)return;
 state.logementsAttemptEpci=epci;
 const params=new URLSearchParams({code_insee:code,nom_commune:state.loc.commune||''});
 if(/^[0-9]{9}$/.test(epci)){
  params.set('code_epci',epci);
  if(state.admin?.epci?.nom)params.set('nom_epci',state.admin.epci.nom);
 }
 state.logementsError=null;
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),65000);
 state.logementsReferenceRequest=atlasFetch('/api/logements-insee-complet?'+params,{signal:controller.signal})
  .then(async r=>{
   const data=await r.json().catch(()=>null);
   if(!r.ok)return {statut:'indisponible',erreur:data?.erreur||'Service INSEE indisponible (HTTP '+r.status+')'};
   return data;
  })
  .catch(e=>({statut:'indisponible',erreur:e?.name==='AbortError'?'Le chargement des logements a dépassé le délai autorisé.':String(e?.message||e)}))
  .then(data=>{
   if(data?.statut==='disponible'&&data?.commune?.code===code&&
     data?.historique?.total?.commune?.length===9&&data?.tableaux?.length===5){
    state.logementsReference=data;
    state.logementsError=null;
   }else{
    state.logementsError=data?.erreur||data?.message||'Statistiques officielles INSEE non disponibles pour cette commune.';
   }
   if(state.tab==='logements')redraw();
  })
  .finally(()=>{
   clearTimeout(timeout);
   state.logementsReferenceRequest=null;
   const available=state.admin?.epci?.code||state.admin?.commune?.code_epci||'';
   if(!state.logementsReference&&available&&available!==state.logementsAttemptEpci)ensureLogementsReference();
  });
}
function ensureSocialGeo(){
 if(!state.loc?.code_insee||!state.socialData||state.socialGeoRequest||state.socialGeoDone)return;
 if(state.socialData.statut!=='disponible'||state.socialData.geo?.statut==='disponible')return;
 state.socialGeoDone=true;
 state.socialGeoRequest=get('/api/parc-social-rpls-points?code_insee='+encodeURIComponent(state.loc.code_insee),90000)
  .then(d=>{
    if(state.socialData)state.socialData.geo=d&&['disponible','absent'].includes(d.statut)?d:{statut:'panne',points:[]};
    if(state.tab==='social')redraw();
  })
  .finally(()=>{state.socialGeoRequest=null});
}
window.atlasReloadParcSocial=()=>{state.socialGeoDone=false;state.socialGeoRequest=null;ensureSocialGeo();redraw()};
function ensureSocialRpls(){
 if(!state.loc?.code_insee||state.socialData||state.socialRequest)return;
 state.socialRequest=get('/api/parc-social-rpls?code_insee='+encodeURIComponent(state.loc.code_insee),32000)
  .then(d=>{state.socialData=d||{statut:'indisponible'};
    ensureSocialGeo();
    if(state.tab==='social')redraw();
  })
  .finally(()=>{state.socialRequest=null});
}
function ensureSru(){
  if(!state.loc?.code_insee||state.sruData||state.sruRequest)return;
  state.sruRequest=get('/api/loi-sru?code_insee='+encodeURIComponent(state.loc.code_insee),32000)
   .then(d=>{state.sruData=d||{statut:'indisponible'};if(state.tab==='sru')redraw()})
   .finally(()=>{state.sruRequest=null});
}
function ensureZonageABC(){
 if(!state.loc?.code_insee||state.zonageData||state.zonageRequest)return;
 state.zonageRequest=get('/api/zonage-abc?code_insee='+encodeURIComponent(state.loc.code_insee),45000)
  .then(data=>{
   state.zonageData=data||{statut:'indisponible'};
   if(state.tab==='zonage')redraw();
  })
  .finally(()=>{state.zonageRequest=null});
}
function ensurePermisSitadel(force=false){
  if(!state.loc?.code_insee||state.permisRequest||(!force&&state.permisData))return;
  if(force)state.permisData=null;
  const code=state.loc.code_insee;
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),115000);
  state.permisRequest=fetch('/api/permis-sitadel?code_insee='+encodeURIComponent(code),{
    signal:controller.signal,headers:{Accept:'application/json'}
   }).then(async resp=>{
    const data=await resp.json().catch(()=>({statut:'indisponible',erreur:'Réponse JSON Sitadel invalide'}));
    if(!resp.ok||data?.statut==='indisponible')
      return {statut:'indisponible',code_insee:code,
        erreur:data?.erreur||'Service Sitadel inaccessible (HTTP '+resp.status+')'};
    return data;
   }).catch(e=>({statut:'indisponible',code_insee:code,
     erreur:e?.name==='AbortError'?'La consultation Sitadel a dépassé le délai de 115 secondes.':String(e?.message||e)}))
   .then(data=>{if(state.loc?.code_insee===code){state.permisData=data;atlasMark('/api/permis-sitadel',data?.statut==='disponible'&&data.exhaustif!==false?'disponible':'indisponible')}; if(state.tab==='permis')redraw()})
   .finally(()=>{clearTimeout(timeout);state.permisRequest=null});
 }
 window.atlasReloadPermis=()=>ensurePermisSitadel(true);
// Adresse assez précise pour un quartier : le centre d'une commune ne l'est pas.
const adressePrecise=l=>Number.isFinite(l?.longitude)&&Number.isFinite(l?.latitude)&&!['municipality','commune'].includes(l.type);
// Bâtiments du carré de 500 m : un lot après l'autre, affichés au fur et à mesure.
function ensureBatiments(force=false){
 const l=state.loc;
 if(!l?.code_insee||state.batimentsRequest||(!force&&state.batimentsData))return;
 if(!adressePrecise(l)){state.batimentsData={statut:'adresse'};return}
 state.batimentsData=null;
 const memeAdresse=()=>state.loc?.longitude===l.longitude&&state.loc?.latitude===l.latitude;
 const adresse='/api/batiments-bdnb?'+new URLSearchParams({lon:l.longitude,lat:l.latitude});
 state.batimentsRequest=(async()=>{
  const vus=new Set(),batiments=[],fin=Date.now()+145000;let suite=0,exhaustif=true;
  while(suite!==null&&memeAdresse()){
   let d=null;
   try{
    if(Date.now()<fin){const r=await fetch(adresse+(suite?'&debut='+suite:''),{signal:AbortSignal.timeout(45000),headers:{Accept:'application/json'}});if(r.ok)d=await r.json()}
   }catch(_){}
   if(!memeAdresse())return;
   if(d?.statut!=='disponible'){
    if(!batiments.length){state.batimentsData={statut:'indisponible'};if(state.tab==='batiments')redraw();return}
    exhaustif=false;suite=null;
   }else{
    for(const b of d.batiments)if(!vus.has(b.id)){vus.add(b.id);batiments.push(b)}
    exhaustif=exhaustif&&d.exhaustif;suite=d.suite;
   }
   const premier=!state.batimentsData;
   state.batimentsData={statut:'disponible',code_insee:l.code_insee,centre:[l.latitude,l.longitude],batiments,exhaustif,enCours:suite!==null};
   if(state.tab==='batiments'&&(premier||!window.AtlasBatimentsPage?.suite?.(state.batimentsData)))redraw();
  }
 })().finally(()=>{state.batimentsRequest=null;if(!memeAdresse()&&state.tab==='batiments')ensureBatiments()});
}
window.atlasReloadBatiments=()=>ensureBatiments(true);
function ensurePrixDvf(force=false){
  if(!state.loc?.code_insee||state.prixRequest||(!force&&state.prixData))return;
  if(force)state.prixData=null;
  const code=state.loc.code_insee;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),125000);
  state.prixRequest=atlasFetch('/api/prix-dvf?vue=statistiques&code_insee='+encodeURIComponent(code),{
    signal:controller.signal,headers:{Accept:'application/json'}
  }).then(async r=>{
    const data=await r.json().catch(()=>({statut:'indisponible',erreur:'Réponse DVF communale non valide'}));
    if(!r.ok||data.statut!=='disponible')return {statut:'indisponible',erreur:data.erreur||'Service DVF indisponible (HTTP '+r.status+')'};
    return data;
  }).catch(e=>({statut:'indisponible',erreur:e?.name==='AbortError'?'Le chargement DVF a dépassé le délai autorisé.':String(e?.message||e)}))
  .then(d=>{if(state.loc?.code_insee===code){state.prixData=d;atlasMark('/api/prix-dvf',d?.statut==='disponible'&&d.exhaustif!==false?'disponible':'indisponible')};if(state.tab==='prix')redraw()})
  .finally(()=>{clearTimeout(timeout);state.prixRequest=null});
 }
 function ensurePrixEpci(force=false){
  if(!state.loc?.code_insee||state.prixEpciRequest||(!force&&state.prixEpci))return;
  if(force)state.prixEpci=null;
  const code=state.loc.code_insee;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),195000);
  state.prixEpciRequest=atlasFetch('/api/prix-dvf-epci?code_insee='+encodeURIComponent(code),{
    signal:controller.signal,headers:{Accept:'application/json'}
  }).then(async r=>{
    const data=await r.json().catch(()=>({statut:'indisponible',erreur:'Réponse DVF EPCI non valide'}));
    if(!r.ok)return {statut:'indisponible',erreur:data.erreur||'Service EPCI indisponible (HTTP '+r.status+')'};
    return data;
  }).catch(e=>({statut:'indisponible',erreur:e?.name==='AbortError'?'La comparaison EPCI a dépassé le délai autorisé.':String(e?.message||e)}))
  .then(d=>{if(state.loc?.code_insee===code){state.prixEpci=d;atlasMark('/api/prix-dvf-epci',d?.statut==='disponible'&&d.exhaustif!==false?'disponible':'indisponible')};if(['prix','focus'].includes(state.tab))redraw()})
  .finally(()=>{clearTimeout(timeout);state.prixEpciRequest=null});
 }
 window.atlasReloadPrix=()=>{if(state.prixData?.statut!=='disponible')ensurePrixDvf(true);if(state.prixEpci?.statut!=='disponible')ensurePrixEpci(true)};
 function ensureLoyersReference({epci=true,rendement=true}={}){
  if(!state.loc?.code_insee)return;
  const code=encodeURIComponent(state.loc.code_insee);
  if(!state.rentHistoryLoaded&&!state.rentHistoryRequest){
    state.rentHistoryRequest=get('/api/loyers?historique=1&code_insee='+code,115000)
      .then(d=>{
        if(arr(d?.types).some(t=>arr(t.serie).some(y=>typeof y.loyer==='number'))){
          state.rent=d;state.rentHistoryLoaded=!d.partiel;
          if(['loyers','commercialisation'].includes(state.tab))redraw();
        }
      }).finally(()=>{state.rentHistoryRequest=null});
  }
  if(epci&&!state.rentEpciHistory&&!state.rentEpciHistoryRequest){
    state.rentEpciHistoryRequest=get('/api/loyers-epci?historique=1&code_insee='+code,120000)
      .then(d=>{state.rentEpciHistory=d||{statut:'indisponible',communes:[]};state.rentEpci=state.rentEpciHistory;if(state.tab==='loyers')redraw()})
      .finally(()=>{state.rentEpciHistoryRequest=null});
  }
  if(rendement&&!state.rentYield&&!state.rentYieldRequest){
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),115000);
    state.rentYieldRequest=atlasFetch('/api/loyers-rendement?code_insee='+code,{
      signal:controller.signal,headers:{Accept:'application/json'}
    }).then(async response=>{
      const result=await response.json().catch(()=>({statut:'indisponible',raison:'Réponse DVF+ illisible'}));
      if(!response.ok)return {statut:'indisponible',annees:{},raison:result?.raison||result?.erreur||'Erreur HTTP '+response.status};
      return result;
    }).catch(error=>({statut:'indisponible',annees:{},
      raison:error?.name==='AbortError'?'Le chargement DVF+ a dépassé le délai autorisé.':String(error?.message||error)}))
    .then(data=>{state.rentYield=data;if(state.tab==='loyers')redraw()})
    .finally(()=>{clearTimeout(timeout);state.rentYieldRequest=null});
  }
}
window.atlasReloadRentYield=()=>{
  if(state.rentYieldRequest)return;
  state.rentYield=null;
  ensureLoyersReference();
};
function pick(id){
 if(!tabs.some(t=>t.id===id))return;
 if(id!=='batiments')window.AtlasBatimentsPage?.closePanel?.();
 state.tab=id;
 refreshOverviewStatus();
 if(window.AtlasHistorique?.active)window.AtlasHistorique.rememberTab(id).catch(()=>{});
 redraw();
 ensureTab(id);
 if($('sidebar').classList.contains('open'))toggleSidebar(false);
 window.scrollTo({top:0,behavior:'smooth'});
}
function ensureTab(id){
 if(!state.loc?.code_insee)return;
 ensureContext(id);
 if(id==='population')ensurePopulation();
 if(id==='familles')ensureFamilies();
 if(id==='emploi')ensureEmployment();
 if(id==='salaires')ensureSalaries();
 if(id==='revenus'||id==='commercialisation')ensureRevenus();
 if(id==='migrations'){ensureMigrations();ensureMigrationsMelodi();ensureMigrationsDetail()}
 if(id==='elections'){ensureElections();ensureElectionsPersona();ensurePopulation();ensureEmployment();}
 if(id==='equipements')ensureEquipements();
 if(id==='logements')ensureLogementsReference();
 if(id==='social')ensureSocialRpls();
 if(id==='sru')ensureSru();
 if(id==='zonage')ensureZonageABC();
 if(id==='permis')ensurePermisSitadel();
 if(id==='prix'){ensurePrixDvf();ensurePrixEpci()}
 if(id==='loyers')ensureLoyersReference();
 if(id==='focus'&&atlasMemoire('/api/prix-dvf-epci?code_insee='+state.loc.code_insee))ensurePrixEpci();
 if(id==='batiments')ensureBatiments();
}

// Une promesse par ressource. Un changement d'onglet n'écrase ni une carte
// ouverte ni une saisie en cours quand la requête précédente se termine.
function contextData(key,path,ms,visible){
 if(state[key])return Promise.resolve(state[key]);
 const request=key+'Request';
 if(!state[request]){
  state[request]=get(path,ms).then(d=>{
   if(d&&d.statut!=='indisponible'&&!d.partiel)state[key]=d;
   if(key==='context'){state.risk=d?.risques||null;state.planning=d?.urbanisme||null;state.riskRead=true}
   if(visible.includes(state.tab))redraw();
   return d;
  }).finally(()=>{state[request]=null});
 }
 return state[request];
}
window.atlasReloadRisques=()=>{state.riskRead=false;ensureContext('risques');redraw()};
function ensureContext(id){
 const l=state.loc;
 if(!l)return [];
 const code=encodeURIComponent(l.code_insee),work=[];
 if(id==='programmation'){
  work.push(contextData('housing','/api/logements-detail?code_insee='+code,65000,['programmation']));
  if((!state.analysis||state.analysis.vue==='programmation'&&state.analysis.partiel)&&!overviewInFlight){
   work.push(contextData('programme','/api/indicateurs?vue=programmation&code_insee='+code,35000,[])
    .then(d=>{
     if(d?.categories&&(!state.analysis||state.analysis.vue==='programmation'))state.analysis=d;
     if(state.tab==='programmation'){if(!d?.categories)overviewAttempted=true;refreshOverviewStatus();redraw()}
    }));
  }
 }
 if(id==='commercialisation')ensureLoyersReference({epci:false,rendement:false});
 if(['commercialisation','batiments'].includes(id))work.push(ensureOverview());
 if(id==='risques'&&Number.isFinite(l.longitude)&&Number.isFinite(l.latitude)){
  work.push(contextData('context','/api/contexte-foncier?code_insee='+code+'&lon='+l.longitude+'&lat='+l.latitude,24000,['risques']));
 }
 return work;
}

// Déduplication de requêtes identiques entre onglets et cache court
// en mémoire du navigateur. Les échecs ne sont jamais conservés.
const atlasRequests=new Map(),atlasAnswers=new Map();
// Les noms de commune ne changent pas la réponse : ils ne comptent pas dans la clé.
function atlasKey(url){
 const u=new URL(url,location.origin);
 u.searchParams.delete('nom_commune');u.searchParams.delete('nom_epci');u.searchParams.sort();
 return u.pathname+'?'+u.searchParams;
}
function atlasGarder(url,data){
 const key=atlasKey(url);
 atlasAnswers.delete(key);
 atlasAnswers.set(key,{data,until:Date.now()+15*60*1000});
 while(atlasAnswers.size>60)atlasAnswers.delete(atlasAnswers.keys().next().value);
}
function atlasMemoire(url){
 const key=atlasKey(url),saved=atlasAnswers.get(key);
 if(saved&&saved.until>Date.now())return saved.data;
 if(saved)atlasAnswers.delete(key);
 return null;
}
// Étude préparée : le serveur envoie ensemble les réponses de la commune. Une étude
// déjà enregistrée garde les siennes ; le reste est rangé où les onglets le cherchent.
const ENVOIS=[/^\/api\/(?:focus-commune|profil-administratif|(?:population|familles|emploi|salaires|revenus|migrations|elections-persona)-insee|migrations-melodi|equipements-bpe|loi-sru|zonage-abc|parc-social-rpls|elections-officielles|logements-insee-complet|loyers(?:-epci|-rendement)?|prix-dvf(?:-epci)?)\?/,
 /^\/api\/(?:migrations-detail-insee|elections-bureaux|parc-social-rpls-points)\?/];
const envoisAttendus=[null,null];
let etudeGardee=null;
function recevoir(rang,envoi){
 const code=state.loc.code_insee;
 const recu=(async()=>{
  const pack=await envoi;
  if(!pack?.reponses||pack.code_insee!==code||state.loc?.code_insee!==code)return;
  await etudeGardee;
  const nouvelles=Object.entries(pack.reponses).filter(([url])=>!atlasMemoire(url));
  for(const [url,data] of nouvelles){atlasGarder(url,data);atlasMark(url,atlasValide(data)?'disponible':'indisponible')}
  window.AtlasHistorique?.garder?.(nouvelles);
 })().catch(e=>console.warn('[Atlas] Étude préparée illisible :',e?.message||e));
 // Au-delà de six secondes, les onglets demandent eux-mêmes leurs réponses.
 envoisAttendus[rang]=Promise.race([recu,new Promise(r=>setTimeout(r,6000))]);
 return recu;
}
async function atlasPrete(url){
 let data=atlasMemoire(url);
 const rang=ENVOIS.findIndex(x=>x.test(url));
 if(data||rang<0||/detail=ventes/.test(url)||!envoisAttendus[rang])return data;
 await etudeGardee;
 if(data=atlasMemoire(url))return data;
 await envoisAttendus[rang];
 return atlasMemoire(url);
}
// Même forme que fetch, pour les onglets qui lisent eux-mêmes leur réponse.
async function atlasFetch(url,options){
 const data=await atlasPrete(url);
 return data?{ok:true,status:200,json:async()=>data}:fetch(url,options);
}
window.atlasFetch=atlasFetch;
const atlasValide=data=>!!data&&typeof data==='object'&&!['indisponible','erreur','invalide'].includes(data.statut)&&!data.erreur&&
 data.exhaustif!==false&&data.partiel!==true&&!data.errors?.length&&!data.erreurs_sources?.length;
// Remettre à jour la synthèse après la réception des données officielles.
let syntheseRefreshTimer=null;
function refreshSummaryAfterFetch(){
 if(state.tab!=='synthese')return;
 clearTimeout(syntheseRefreshTimer);
 syntheseRefreshTimer=setTimeout(()=>window.AtlasSynthesePage?.refresh?.(),220);
}

function ensureElectionsBureauxPourSynthese(){
 const code=state.loc?.code_insee;
 if(!code||state.electionsBureauxRequest)return;
 if(state.electionsBureauxData?.tours?.length){
  mergeBureauxPourSynthese();
  return;
 }
 state.electionsBureauxRequest=get('/api/elections-bureaux?code_insee='+encodeURIComponent(code),105000)
  .then(data=>{
   state.electionsBureauxData=data?.tours?.length?data:{statut:'indisponible',tours:[]};
   mergeBureauxPourSynthese();
  }).finally(()=>{state.electionsBureauxRequest=null;refreshSummaryAfterFetch()});
}
function mergeBureauxPourSynthese(){
 for(const tour of state.electionsBureauxData?.tours||[]){
  const matching=state.electionsData?.scrutins?.find(r=>r.annee===tour.annee&&r.tour===tour.tour);
  if(matching&&Array.isArray(tour.bureaux))matching.bureaux=tour.bureaux;
 }
}
window.atlasMarcheEpci=async()=>{ensurePrixEpci(state.prixEpci?.statut==='indisponible');await state.prixEpciRequest;redraw()};
window.atlasMarcheSeries=async()=>{
 const code=state.loc?.code_insee;
 if(!code)return [];
 if(!state.logementsReference)state.logementsError=null;
 ensureLogementsReference();ensurePrixDvf(state.prixData?.statut==='indisponible');ensurePermisSitadel(state.permisData?.statut==='indisponible');
 await Promise.allSettled([state.logementsReferenceRequest,state.prixRequest,state.permisRequest]);
 return state.loc?.code_insee===code?window.AtlasVariantesCalcul.marche(state):[];
};
window.AtlasSummaryEnsure=async(ids=[],{wait=false,items=[],note=false}={})=>{
 if(!state.loc?.code_insee)return;
 if(ids.length&&typeof ids[0]==='object'){
  items=ids;
  ids=items.map(group=>group.id);
 }
 const chosen=new Set(ids);
 const selected=new Set(items.flatMap(g=>g.items.map(part=>g.id+'.'+part.id)));
 const needs=(id,sub)=>!items.length||selected.has(id+'.'+sub);
 const work=[];
 if(!note&&window.AtlasAssets){
  const missing=ids.filter(id=>!window.AtlasAssets.ready(id));
  if(missing.length){
   const assets=Promise.all(missing.map(window.AtlasAssets.load)).then(refreshSummaryAfterFetch);
   if(wait)work.push(assets);else assets.catch(()=>console.warn('Rubrique indisponible dans l’aperçu'));
  }
 }
 if(!state.admin){
  if(!wait)return;
  await state.adminRequest;
 }
 if(chosen.has('programmation'))work.push(...ensureContext('programmation'));
 if(chosen.has('commercialisation'))work.push(...ensureContext('commercialisation'));
 if(chosen.has('batiments')&&needs('batiments','ademe'))work.push(ensureOverview());
 if(chosen.has('programmation')&&(needs('programmation','prix')||needs('programmation','demographie')))work.push(ensureOverview());
 if(chosen.has('population'))ensurePopulation();
 if(chosen.has('familles'))ensureFamilies();
 if(chosen.has('emploi'))ensureEmployment();
 if(chosen.has('salaires'))ensureSalaries();
 if(chosen.has('revenus')||chosen.has('commercialisation'))ensureRevenus();
 if(chosen.has('migrations')){ensureMigrations();ensureMigrationsMelodi();ensureMigrationsDetail()}
 if(chosen.has('elections')){
  ensureElections();ensureElectionsPersona();ensurePopulation();ensureEmployment();
  ensureElectionsBureauxPourSynthese();
 }
 if(chosen.has('equipements'))ensureEquipements();
 if(chosen.has('logements'))ensureLogementsReference();
 if(chosen.has('social'))ensureSocialRpls();
 if(chosen.has('sru'))ensureSru();
 if(chosen.has('zonage'))ensureZonageABC();
 if(chosen.has('permis'))ensurePermisSitadel();
 if(chosen.has('prix')){
  ensurePrixDvf();
  if(!note&&['synthese','evolution','details'].some(part=>needs('prix',part)))ensurePrixEpci();
  // La liste des ventes n'est lue que si une de ses deux parties est cochée.
  if(!note&&['transactions','historique'].some(part=>selected.has('prix.'+part)))
   Promise.all([state.prixRequest,window.AtlasAssets?.load('prix')]).then(()=>state.prixData?.statut==='disponible'&&window.AtlasPrixPage?.ensureSales?.(state)).then(refreshSummaryAfterFetch).catch(()=>{});
 }
 if(chosen.has('loyers'))ensureLoyersReference({epci:!note&&needs('loyers','epci'),rendement:!note&&needs('loyers','rendement')});
 if(chosen.has('batiments'))ensureBatiments();
 const lieu='?code_insee='+encodeURIComponent(state.loc.code_insee);
 if(chosen.has('focus-commune'))work.push(contextData('focusCommune','/api/focus-commune'+lieu,30000,[]));
 if(chosen.has('artificialisation'))work.push(contextData('enaf','/api/consommation-enaf'+lieu,30000,[]));
 if(chosen.has('risques'))work.push(...ensureContext('risques'));
 if(chosen.has('focus')){
  if(adressePrecise(state.loc))work.push(contextData('quartier','/api/quartier-marche'+lieu+'&lon='+state.loc.longitude+'&lat='+state.loc.latitude,60000,[]));
  ensurePrixEpci();
 }
 if(wait){
  if(chosen.has('elections'))work.push(Promise.allSettled([state.electionsBureauxRequest,state.electionsRequest]).then(mergeBureauxPourSynthese));
  if(chosen.has('commercialisation'))work.push(state.rentHistoryRequest,state.revenusRequest);
  await Promise.all(work);
 }
};
// File d'attente bornée : éviter que 15 API saturent simultanément
// le service gratuit et le navigateur. Les requêtes d'adresse/EPCI restent prioritaires.
let atlasInFlight=0,atlasPending=[],atlasSeq=0;
const atlasSources=new Map();
function updateAtlasStatus(){
 const el=document.getElementById('atlasSourceStatus');if(!el)return;
 const items=[...atlasSources.values()];
 const pending=items.filter(x=>x==='chargement').length;
 const errors=items.filter(x=>x==='indisponible').length;
 const ok=items.filter(x=>x==='disponible').length;
 el.textContent=pending?ok+' source(s) prête(s) · '+pending+' en cours'+
  (errors?' · '+errors+' indisponible(s)':''):
  errors?ok+' source(s) prête(s) · '+errors+' indisponible(s) (vérifier les rubriques concernées)':
  ok?ok+' source(s) disponible(s) · Données territoriales actualisées':'Sources officielles en attente de chargement';
 el.classList.toggle('has-errors',errors>0);
}
const sourceActions={
 'population-insee':['Population',()=>ensurePopulation(true)], 'familles-insee':['Familles',()=>ensureFamilies(true)],
 'emploi-insee':['Emploi',()=>ensureEmployment(true)], 'salaires-insee':['Salaires',()=>ensureSalaries(true)],
 'revenus-insee':['Revenus',()=>ensureRevenus(true)],
 'migrations-insee':['Migrations',()=>{state.migrationsData=null;ensureMigrations()}],
 'migrations-melodi':['Flux migratoires',()=>{state.migrationsMelodi=null;ensureMigrationsMelodi()}],
 'migrations-detail-insee':['Migrations détaillées',()=>ensureMigrationsDetail(true)],
 'equipements-bpe':['Équipements',()=>ensureEquipements(true)],
 'loi-sru':['Loi SRU',()=>{state.sruData=null;ensureSru()}],
 'zonage-abc':['Zonage ABC',()=>{state.zonageData=null;ensureZonageABC()}],
 'parc-social-rpls':['Logements sociaux',()=>{state.socialData=null;ensureSocialRpls()}],
 'prix-dvf':['Prix DVF communaux',()=>ensurePrixDvf(true)],'prix-dvf-epci':['Prix DVF intercommunaux',()=>ensurePrixEpci(true)],
 'permis-sitadel':['Permis',()=>ensurePermisSitadel(true)],
 'profil-administratif':['Intercommunalité',async()=>{
   const p=await get('/api/profil-administratif?code_insee='+encodeURIComponent(state.loc.code_insee),18000);
   if(p?.commune?.code!==state.loc.code_insee||!p.epci?.code){atlasMark('/api/profil-administratif','indisponible');return}
   state.admin=p;
   for(const k of ['populationData','familiesData','employmentData','salariesData','logementsReference','logementsError'])state[k]=null;
   pick(state.tab);
 }]
};
function atlasMark(url,status){
 try{atlasSources.set(new URL(url,location.origin).pathname,status)}catch(_){}
 updateAtlasStatus();
 const actions=$('atlasSourceRetry');
 if(!actions)return;
 actions.replaceChildren();
 for(const [path,status] of atlasSources){
  const entry=sourceActions[path.split('/').pop()];
  if(status!=='indisponible'||!entry)continue;
  const b=document.createElement('button');b.type='button';b.className='ghost';b.textContent='Réessayer · '+entry[0];
  b.onclick=()=>{b.disabled=true;entry[1]()};actions.append(b);
 }
}
function atlasSchedule(work,priority=0){
 return new Promise(resolve=>{
  atlasPending.push({work,priority,seq:atlasSeq++,resolve});
  atlasPending.sort((a,b)=>b.priority-a.priority||a.seq-b.seq);
  atlasPump();
 });
}
function atlasPump(){
 while(atlasInFlight<6&&atlasPending.length){
  const next=atlasPending.shift();atlasInFlight++;
  Promise.resolve().then(next.work).then(next.resolve,()=>next.resolve(null))
   .finally(()=>{atlasInFlight--;atlasPump()});
 }
}

// Une recherche à 100 % valide l'adresse, pas toutes les statistiques.
// Montrer le second chargement et permettre de récupérer les données de base
// si les sources sont temporairement indisponibles.
let overviewInFlight=false,overviewAttempted=false;
function refreshOverviewStatus(){
 const box=$('atlasBootStatus'),label=$('atlasBootMessage'),retry=$('atlasRetryLoading');
 if(!box||!label||!retry)return;
 box.classList.remove('ready','failed');
 retry.hidden=true;
 if(!state.loc){
  label.textContent='Identification de la commune avant la récupération des données de marché…';
 }else{
  const c=state.reperes;
  const info=['Adresse identifiée · '+(state.loc.commune||state.loc.code_insee)];
  if(c){
   info.push('INSEE 2023',num(c.pop,'habitants'));
   if(c.previous>0){const v=Math.round(1000*(c.pop/c.previous-1))/10||0;info.push((v>0?'+':'')+num(v,'% depuis 2017'))}
   if(Number.isFinite(c.menages))info.push(num(c.menages,'ménages'));
   if(Number.isFinite(c.logements))info.push(num(c.logements,'logements'));
  }
  if(!overviewInFlight&&(overviewAttempted&&(!state.analysis?.categories||state.analysis.vue)||state.tab==='programmation'&&state.analysis?.partiel)){
   box.classList.add('failed');retry.hidden=false;info.push('Certains indicateurs sont indisponibles');
  }else if(state.analysis?.categories||c)box.classList.add('ready');
  label.textContent=info.join(' · ');
 }
}
function ensureOverview(){
 const l=state.loc;
 if(state.analysis?.categories&&!state.analysis.vue)return Promise.resolve();
 if(!state.analysisRequest){
  const q=new URLSearchParams({code_insee:l.code_insee,adresse:l.adresse||requested,code_postal:l.code_postal||'',ban_id:l.ban_id||''});
  state.analysisRequest=(async()=>{
   try{await loadOverviewData(q)}finally{state.analysisRequest=null}
  })();
 }
 return state.analysisRequest;
}
async function loadOverviewData(query){
 if(overviewInFlight||!state.loc?.code_insee)return;
 overviewInFlight=true;overviewAttempted=false;
 refreshOverviewStatus();
 try{
  const path='/api/indicateurs?'+query;
  const response=await get(path,55000);
  if(response?.categories)state.analysis=response;
  else console.warn('[Atlas] Indicateurs généraux absents pour '+state.loc.code_insee);
 }finally{
  overviewInFlight=false;overviewAttempted=true;
  refreshOverviewStatus();if(['batiments','programmation','commercialisation'].includes(state.tab))redraw();
 }
}

async function get(url,ms=65000){
 const prete=await atlasPrete(url);
 if(prete)return prete;
 if(atlasRequests.has(url))return atlasRequests.get(url);
 atlasMark(url,'chargement');
 const priority=/\/api\/(analyse|profil-administratif|population-insee|familles-insee)/.test(url)?3:
  /\/api\/(migrations-detail-insee|elections-bureaux|batiments-bdnb|prix-dvf)/.test(url)?-1:0;
 const task=atlasSchedule(async()=>{
  // Un échec transitoire du serveur ne doit pas obliger à recharger l’étude.
  // Une unique seconde tentative est réservée aux appels de données légers ;
  // les archives nationales volumineuses ne sont pas relancées ici.
  const retryable=/^\/api\/(indicateurs|profil-administratif|population-insee|familles-insee|emploi-insee|revenus-insee)(?:\?|$)/.test(url);
  const maxAttempts=retryable?2:1;
  for(let attempt=0;attempt<maxAttempts;attempt++){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
   try{
    const response=await fetch(url,{signal:controller.signal});
    if(!response.ok){
     if(attempt===0&&retryable&&[429,502,503,504].includes(response.status)){
      await new Promise(resolve=>setTimeout(resolve,650));continue;
     }
     atlasMark(url,'indisponible');return null;
    }
    const data=await response.json();
    const valid=atlasValide(data);
    atlasMark(url,valid?'disponible':'indisponible');
    if(valid&&(!url.startsWith('/api/profil-administratif')||data.epci?.code)&&!/migrations-detail-insee|batiments-bdnb|parc-social-rpls-points/.test(url)){
     atlasGarder(url,data);
    }
    return data;
   }catch(error){
    if(attempt+1<maxAttempts){
     await new Promise(resolve=>setTimeout(resolve,650));continue;
    }
    atlasMark(url,'indisponible');
    console.warn('[Atlas] Source momentanément indisponible :',url,error?.message||error);
    return null;
   }finally{clearTimeout(timer)}
  }
  atlasMark(url,'indisponible');return null;
 },priority);
 atlasRequests.set(url,task);
 try{return await task}finally{atlasRequests.delete(url);refreshSummaryAfterFetch()}
}
async function load(){
 // Étape 1 : autoriser l'aperçu de Population sans recherche ni statistiques.
 if(!requested){if(!['population','familles','emploi','salaires','revenus','migrations','elections','logements','social','sru','zonage','permis','prix','loyers','synthese'].includes(state.tab))location.assign('/recherche-adresse.html');return}
 const locationQuery=new URLSearchParams({adresse:requested});
 if(selectedCode)locationQuery.set('code_insee',selectedCode);
 if(selectedBan&&selectedCode)locationQuery.set('ban_id',selectedBan);
 let savedHistory=null;
 if(savedHistoryId&&window.AtlasHistorique){
  try{savedHistory=await window.AtlasHistorique.activateSaved(savedHistoryId)}catch(_){}
 }
 // Une ancienne recherche est relue depuis IndexedDB : aucun nouvel appel
 // de géocodage lorsque la localisation officielle avait déjà été trouvée.
 let savedLocation=savedHistory?.localisation;
 if(savedLocation&&(savedLocation.code_insee!==selectedCode||selectedBan&&savedLocation.ban_id!==selectedBan))savedLocation=null;
 if(!savedLocation){
  try{
   const memo=JSON.parse(sessionStorage.getItem('atlas-etude-localisee'));
   if(memo?.loc?.adresse===requested&&memo.loc.code_insee===selectedCode&&
     (!selectedBan||memo.loc.ban_id===selectedBan)&&Date.now()-memo.at<300000)savedLocation=memo.loc;
  }catch(_){}
 }
 const geo=savedLocation?{localisation:savedLocation}:
  await get('/api/analyse?'+locationQuery,18000);
 if(!geo?.localisation){location.assign('/recherche-adresse.html');return}
 state.loc=geo.localisation;
 try{
  const quick=JSON.parse($('atlasReperes')?.textContent||'{}')[state.loc.code_insee];
  if(quick&&Number.isFinite(quick[0])){
   const [pop,previous,menages,logements]=quick;
   state.reperes={pop,previous,menages,logements};
  }
 }catch(_){}
 if(savedHistory?.lastTab&&tabs.some(t=>t.id===savedHistory.lastTab))state.tab=savedHistory.lastTab;
 // Les réponses de l'étude enregistrée d'abord, puis celles que le serveur a préparées.
 let etudeOuverte;etudeGardee=new Promise(r=>{etudeOuverte=r});
 const pret=window.atlasPret?.code===state.loc.code_insee?window.atlasPret.envoi:
  fetch('/api/etude-prete?code_insee='+encodeURIComponent(state.loc.code_insee)).then(r=>r.ok?r.json():null).catch(()=>null);
 const envoi=recevoir(0,pret);
 refreshOverviewStatus();
 redraw();
 if(state.reperes)requestAnimationFrame(()=>performance.mark?.('atlas-premiers-indicateurs'));
 if(window.AtlasHistorique){
  try{await window.AtlasHistorique.remember(state.loc,requested)}catch(e){
   console.warn('Historique local indisponible :',e.message);
  }
 }
 try{for(const [url,data] of await window.AtlasHistorique?.propres?.()||[]){atlasGarder(url,data);atlasMark(url,'disponible')}}
 catch(e){console.warn('Historique local indisponible :',e.message)}
 etudeOuverte();
 envoi.then(preparerSuite);
 const l=state.loc;
 state.adminRequest=(async()=>{
    // La commune INSEE de l'adresse est la source de vérité pour toutes
    // les statistiques commune/EPCI, même si la recherche porte sur une maison.
    // Ne pas mémoriser un échec transitoire comme un EPCI vide.
    for(let attempt=0;attempt<3;attempt++){
      const profile=await get('/api/profil-administratif?code_insee='+encodeURIComponent(l.code_insee),18000);
      if(profile?.commune?.code===l.code_insee&&profile?.epci?.code){
        state.admin=profile;break;
      }
      if(profile?.commune?.code===l.code_insee)state.admin=profile;
      if(attempt<2)await new Promise(resolve=>setTimeout(resolve,350*(attempt+1)));
    }
    if(!state.admin)state.admin={};
    if(!state.admin.epci?.code)atlasMark('/api/profil-administratif','indisponible');
    if(state.tab==='synthese'){
      const selected=window.AtlasSynthesePage?.selectedGroups?.(state)||[];
      window.AtlasSummaryEnsure?.(selected);
    }
    const id=state.tab;
    if(state.tab==='logements')ensureLogementsReference();
    if(id==='population'||id==='elections')ensurePopulation();
    if(id==='familles')ensureFamilies();
    if(id==='emploi'||id==='elections')ensureEmployment();
    if(id==='salaires')ensureSalaries();
    if(['population','familles','emploi','salaires','revenus','logements','focus'].includes(id))redraw();
 })().finally(()=>{state.adminRequest=null});
 ensureTab(state.tab);
 await state.adminRequest;
}
/* Pendant la lecture de Focus commune : le reste se prépare en arrière-plan, après
 * les demandes de l'onglet ouvert. Bâtiments, temps de trajet et cartes restent à l'ouverture. */
async function preparerSuite(){
 const code=state.loc?.code_insee,q='?code_insee='+encodeURIComponent(code);
 const ici=()=>state.loc?.code_insee===code;
 await new Promise(r=>(window.requestIdleCallback||setTimeout)(r,{timeout:1200}));
 const plusTard=work=>atlasSchedule(()=>ici()?work():null,-5);
 envoisAttendus[1]||plusTard(()=>recevoir(1,fetch('/api/etude-prete'+q+'&partie=2').then(r=>r.ok?r.json():null)));
 plusTard(()=>{ensurePermisSitadel();return state.permisRequest});
 ensureContext('risques');
 window.AtlasAssets?.load('contexte-marche').then(()=>{
  for(const url of window.AtlasContexteMarche.adresses(state))plusTard(()=>window.AtlasContexteMarche.request(url).catch(()=>{}));
 },()=>{});
 // Le code des autres onglets, un par un.
 for(const {id} of tabs){
  if(!ici())return;
  if(!['batiments','synthese'].includes(id))await window.AtlasAssets?.load(id).catch(()=>{});
 }
}
$('atlasRetryLoading').onclick=()=>{
 if(!state.loc?.code_insee)return;
 const l=state.loc;
 const q=new URLSearchParams({code_insee:l.code_insee,adresse:l.adresse||requested,
  code_postal:l.code_postal||'',ban_id:l.ban_id||''});
 loadOverviewData(q);
};
function toggleSidebar(open){
 $('sidebar').classList.toggle('open',open);
 $('mobile').setAttribute('aria-expanded',String(open));
 if(open)$('nav').querySelector('button.active, button')?.focus();
 else $('mobile').focus();
}
$('mobile').onclick=()=>toggleSidebar(!$('sidebar').classList.contains('open'));
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&$('sidebar').classList.contains('open'))toggleSidebar(false);
});
window.addEventListener('atlas-market-saved',redraw);
$('print').onclick=()=>window.print();
$('reset').onclick=()=>pick('focus-commune');
$('homeSearch').onclick=()=>location.assign('/recherche-adresse.html');
$('viewAll').onclick=()=>{compact=false;redraw()};
$('viewCompact').onclick=()=>{compact=true;redraw()};
$('tabCount').textContent=tabs.length;
refreshOverviewStatus();
redraw();
load().catch(error=>{
 overviewAttempted=true;overviewInFlight=false;
 console.error('[Atlas] Initialisation de l’étude interrompue',error);
 refreshOverviewStatus();
});
