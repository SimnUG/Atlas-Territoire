'use strict';
(function(){
 const SOURCE='https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees';
 const LABELS=['T1','T2','T3','T4','T5+'];
 const ARCHIVE_URL='https://www.data.gouv.fr/datasets/indicateurs-immobiliers-par-commune-et-par-annee-prix-et-volumes-sur-la-periode-2014-2024';
 const periodAvailable=s=>['disponible','agrégé','semestre_1','semestre_2'].includes(s);
 const periodLabel=(y,s)=>s==='agrégé'?'Historique agrégé':s==='semestre_1'?'1er semestre, provisoire':s==='semestre_2'?'2e semestre':s==='incomplet'?'Données partielles':s==='erreur'?'Source indisponible':'Non publié';
 const demi2021=()=>[current?.prixData,current?.prixEpci].some(a=>a?.periodes?.[2021]==='semestre_2');
 const yearCaption=y=>y===2026||y===2021&&demi2021()?String(y)+'*':String(y);
 // La médiane est la mesure de la page ; la moyenne reste au choix dans le menu « Afficher ».
 const moyenne=()=>ui.measure.endsWith('average');
 const priceKey=()=>moyenne()?'prix_moyen':'prix_median';
 const priceName=()=>moyenne()?'prix moyen':'prix médian';
 const COLORS=['#d2bca3','#8e662f','#572c31','#82665b','#dfc9b0'];
 const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0});
 const dec=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});
 const n=v=>Number.isFinite(v)?fmt.format(v):'—';
 const euro=v=>Number.isFinite(v)?fmt.format(Math.round(v))+' €':'—';
 const pct=v=>Number.isFinite(v)?dec.format(v)+' %':'—';
 const safe=v=>v===null||v===undefined||v===''?'—':String(v);
 const median=values=>{const a=values.filter(Number.isFinite).sort((x,y)=>x-y);if(!a.length)return null;const i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2};
 const elt=(tag,cls,value)=>{
  const e=document.createElement(tag);if(cls)e.className=cls;
  if(value!==undefined&&value!==null)e.textContent=String(value);return e;
 };
 const append=(parent,...parts)=>(parent.append(...parts.filter(Boolean)),parent);
 const anchor=(value,href)=>{
  const e=elt('a',null,value);e.href=href;e.target='_blank';e.rel='noopener noreferrer';return e;
 };
 const panel=(name,sub,extra='')=>{
  const e=elt('section','dv-panel '+extra);
  if(name)e.append(elt('h3',null,name));
  if(sub)e.append(elt('p','dv-muted',sub));
  return e;
 };
 const toggle=(label,selected,cb,cls='')=>{
  const btn=elt('button','dv-choice '+cls+(selected?' is-on':''),label);
  btn.type='button';btn.onclick=cb;btn.setAttribute('aria-pressed',String(selected));return btn;
 };
 const ui={kind:'appartements',mode:'dashboard',step:'synthese',measure:'volume-median',
  graphType:'T1',semestre:'full',detailArea:'epci',detailMode:'values',
  mapTypology:'Toutes',mapYear:'2025',mapSemester:'full',mapPrice:'all',mapRadius:'none',
  selectedId:null,loadingParcel:null,parcel:null,parcelId:null};
 let rootRef=null,current=null,leafletPromise=null,activeMap=null,drawIndex=0;
 const kindLabel=()=>ui.kind==='appartements'?'Appartements':'Maisons';
 const activeType=()=>ui.kind==='appartements'?'Logements collectifs':'Logements individuels';
 const dataType=x=>x?.[ui.kind]||null;
 const years=[2019,2020,2021,2022,2023,2024,2025,2026];
 function change(key,value){
  ui[key]=value;
  if(rootRef&&current)render(rootRef,current);
 }
 function nav(root){
  const bar=elt('div','dv-top-nav');
  bar.append(elt('span','dv-overline','TYPE DE LOGEMENT'));
  const opts=elt('div','dv-choose-row');
  opts.append(toggle('Appartements',ui.kind==='appartements',()=>change('kind','appartements'),'dv-kind'),
              toggle('Maisons',ui.kind==='maisons',()=>change('kind','maisons'),'dv-kind'));
  append(bar,opts);root.append(bar);
  const links=elt('div','dv-upper-tabs');
  links.append(toggle('Tableau de bord',ui.mode==='dashboard',()=>change('mode','dashboard'),'dv-pink'),
               toggle('Ventes géolocalisées',ui.mode==='geoloc',()=>change('mode','geoloc'),'dv-pink'));
  root.append(links);
  if(ui.mode==='dashboard'){
   const sub=elt('div','dv-lower-tabs');
   [['synthese','Synthèse'],['evolution','Évolution'],['details','Données détaillées']].forEach(([id,label])=>{
    sub.append(toggle(label,ui.step===id,()=>{
     ui.step=id;
     const target=document.getElementById('dv-'+id);
     target?.scrollIntoView?.({behavior:'smooth',block:'start'});
     if(rootRef&&current)rootRef.querySelectorAll('.dv-lower-tabs .dv-choice').forEach(x=>x.classList.toggle('is-on',x.textContent===label));
    }));
   });
   root.append(sub);
  }
 }
 function titleBlock(root){
  root.append(elt('div','dv-citation','DGFiP (publié par Etalab) — Licence Ouverte 2.0'));
  root.append(elt('h1','dv-title','Prix (DVF)'));
  root.append(elt('p','dv-subtitle','Ventes et prix médians au m² — '+(current.loc?.commune||'Commune')+', comparés à l’EPCI'));
 }
 function sectionTitle(root,name,sub,index,id,caption){
  const header=elt('div','dv-section-head');header.id='dv-'+id;
  const left=elt('div');
  left.append(elt('small','dv-pink-text',caption||'TABLEAU DE BORD — '+name.toUpperCase()));
  left.append(elt('h2',null,kindLabel()+' — '+name));
  left.append(elt('p','dv-muted',sub));
  const right=elt('div','dv-position',(current.loc?.commune||'Commune')+'\n'+index+' / 4');
  header.append(left,right);root.append(header);
 }
 function measureSelect(){
  const sel=elt('select','dv-select-pink');
  const list=[
   ['volume-median','Transactions + Prix médian'],['volume-average','Transactions + Prix moyen'],
   ['share-median','Part des ventes + Prix médian'],['share-average','Part des ventes + Prix moyen'],
   ['share-volume','Part des ventes + Transactions']
  ];
  list.forEach(([key,label])=>{const o=elt('option',null,'Afficher : '+label);o.value=key;sel.append(o)});
  sel.value=ui.measure;sel.onchange=()=>change('measure',sel.value);return sel;
 }
 function sumObj(area){return dataType(area)||{count:0,types:{},annees:{}}}
 function typeSummary(area,label){
  const total=sumObj(area),cards=elt('div','dv-bars');
  cards.append(elt('h4',null,label));
  if(!area||area.statut!=='disponible'){
   cards.append(elt('p','dv-loading',area?.raison||area?.erreur||'Lecture des fichiers DVF de l’EPCI en cours…'));
   return cards;
  }
  cards.append(elt('p','dv-muted','Volume observé : '+n(total.count)+' ventes (dont archives agrégées 2019–2020).'));
  cards.append(elt('p','dv-muted','La répartition T1 à T5+ concerne uniquement les ventes individuelles détaillées, disponibles depuis '+(demi2021()?'le second semestre 2021.':'2021.')));
  const rows=elt('div');
  let maximum=0;LABELS.forEach(t=>maximum=Math.max(maximum,total.types?.[t]?.count||0));
  const denom=LABELS.reduce((a,t)=>a+(total.types?.[t]?.count||0),0);
  const dominant=Math.max(...LABELS.map(t=>total.types?.[t]?.count||0));
  LABELS.forEach((type,index)=>{
   const item=total.types?.[type]||{count:0};
   const row=elt('div','dv-bar-row'),labelEl=elt('b',null,type),line=elt('div','dv-bar-track');
   const fill=elt('div','dv-bar-fill');
   const share=denom?item.count/denom*100:0;
   fill.style.width=share+'%';fill.style.background=COLORS[index];
   if(item.count&&item.count===dominant)fill.classList.add('dv-bar-dominant');
   line.append(fill);
   const name=elt('b','dv-bar-count',ui.measure.startsWith('share')?pct(share):n(item.count));
   let price=item[priceKey()];
   if(ui.measure==='share-volume')price=null;
   const val=elt('span','dv-bar-price',ui.measure==='share-volume'?n(item.count)+' ventes':euro(price).replace(' €',' €'));
   row.append(labelEl,line,name,val);rows.append(row);
  });
  cards.append(rows);return cards;
 }
 /* Ventes de la dernière année complète et évolution du prix médian sur un an.
  * Sous cinq ventes une des deux années, une évolution ne voudrait rien dire. */
 function evolutionAnnuelle(area){
  const pleines=years.filter(y=>area?.periodes?.[y]==='disponible'),y=pleines[pleines.length-1],a=dataType(area)?.annees||{};
  if(!y)return [['Ventes, dernière année complète','—'],['Prix médian sur un an','—']];
  const fin=a[y]||{},debut=a[y-1]||{},comparable=pleines.includes(y-1);
  const e=comparable&&fin.prix_median>0&&debut.prix_median>0?(fin.prix_median/debut.prix_median-1)*100:null;
  return [['Ventes en '+y,n(fin.count)],['Prix médian, '+(y-1)+' à '+y,!comparable?'—':
   fin.count>=5&&debut.count>=5&&e!==null?(Math.round(e*10)>0?'+':'')+new Intl.NumberFormat('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1}).format(Math.round(e*10)/10||0)+' %':'Trop peu de ventes']];
 }
 function recommendations(){
  const node=panel("Lecture pour l’offre future","Pistes de lecture fondées sur la structure observée des ventes. Elles ne constituent pas une programmation cible.",'dv-market-lesson');
  const sides=elt('div','dv-market-sides');
  for(const [key,area,name] of [['epci',current.prixEpci,'EPCI'],['commune',current.prixData,'COMMUNE']]){
   const total=sumObj(area),known=LABELS.map(t=>[t,total.types?.[t]?.count||0]);
   const count=known.reduce((s,x)=>s+x[1],0),best=known.slice().sort((a,b)=>b[1]-a[1])[0];
   const box=elt('div');
   box.append(elt('strong','dv-side-name',name+' '+(key==='commune'?(current.loc?.commune||''):area?.epci?.nom||'Intercommunalité')));
   const ribbons=elt('div','dv-chips');
   const good=count>=5&&best?.[1]>=2;
   for(const [label,value] of [
    ['Typologie dominante',good?best[0]:'—'],
    ...evolutionAnnuelle(area)
   ]){
    const c=elt('div','dv-metric-pill');c.append(elt('small',null,label),elt('strong',null,value));ribbons.append(c);
   }
   box.append(ribbons,elt('p','dv-muted',count>=10
    ?'Les typologies les plus vendues sont '+known.slice().sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]).join(' et ')+'. Cela décrit le marché passé, sans préjuger des besoins futurs.'
    :'Volume trop faible pour qualifier une structure stable : une ou deux ventes peuvent changer les résultats.'));
   sides.append(box);
  }
  node.append(sides);return node;
 }
 function sharesBlock(){
  const c=panel(null,null,'dv-shares');
  const grid=elt('div','dv-compare');
  for(const [name,area] of [['EPCI',current.prixEpci],['COMMUNE',current.prixData]]){
   const sum=sumObj(area),total=LABELS.reduce((a,t)=>a+(sum.types?.[t]?.count||0),0);
   const group=elt('div','dv-share-container');
   group.append(elt('strong',null,name));
   const cards=elt('div','dv-share-row');
   LABELS.forEach(t=>{
    const v=sum.types?.[t]?.count||0;const card=elt('div','dv-share-pill');
    card.append(elt('small',null,t),elt('strong',null,pct(total?v*100/total:null)),
     elt('small',null,n(v)+' ventes'));cards.append(card);
   });group.append(cards);grid.append(group);
  }
  c.append(elt('p','dv-muted','Part et volume observés sur la période couverte par les fichiers disponibles.'),grid);return c;
 }
 function summary(root){
  sectionTitle(root,'synthèse du marché, hors VEFA',"Vue d’ensemble du marché : ventes et prix médians par typologie, échelle par échelle.",'1','synthese','TABLEAU DE BORD · SYNTHÈSE');
  const big=panel(null,null,'dv-main-panel');
  const top=elt('div','dv-main-top');
  top.append(elt('h3',null,'Structure du marché par territoire'),measureSelect());
  big.append(top,elt('p','dv-muted','Comparez les typologies de logements vendus — les longueurs des barres représentent leurs parts dans les ventes.'));
  const sides=elt('div','dv-two-col');
  const left=typeSummary(current.prixEpci,'EPCI — '+(current.prixEpci?.epci?.nom||'Chargement des données…'));
  const right=typeSummary(current.prixData,'COMMUNE — '+(current.loc?.commune||''));
  sides.append(left,right);big.append(sides);
  const move=toggle("Voir l’évolution par typologie",false,()=>document.getElementById('dv-evolution')?.scrollIntoView?.({behavior:'smooth',block:'start'}),'dv-light-button');
  const action=elt('div','dv-center');action.append(move);big.append(action,recommendations(),sharesBlock());
  root.append(big,elt('p','dv-footline','DVF — DGFiP : mutations géolocalisées, hors VEFA. Prix en €/m², ventes de logements identifiables uniquement. Périodes non publiées signalées.'));
 }
 function yearSeries(area,typology){
  const d=sumObj(area);
  return years.map(y=>{
   const status=area?.periodes?.[y],value=d.annees?.[y]||{};
   if(!periodAvailable(status))return {year:y,count:null,statut:status||'non_calculé'};
   if(status==='agrégé'&&typology!=='Toutes')
    return {year:y,count:null,statut:'non_ventilé'};
   if(ui.semestre==='full'){
    const chosen=typology==='Toutes'?value:value.types?.[typology]||{};
    return {year:y,...chosen};
   }
   if(status==='agrégé'||(status==='semestre_2'&&ui.semestre==='s1')||
       (status==='semestre_1'&&ui.semestre==='s2'))
    return {year:y,count:null,statut:'non_disponible'};
   const part=value.semestres?.[ui.semestre==='s1'?1:2]||{};
   const selected=typology==='Toutes'?LABELS.map(t=>part[t]):[part[typology]];
   const count=selected.reduce((s,r)=>s+(r?.count||0),0);
   return {year:y,count,
    prix_moyen:count?selected.reduce((s,r)=>s+(r?.prix_moyen||0)*(r?.count||0),0)/count:null,
    prix_median:typology==='Toutes'?null:part[typology]?.prix_median??null};
  });
 }
 function svgBarChart(series,cle=priceKey()){
  const wrap=elt('div','dv-graph-wrap'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 760 280');svg.setAttribute('role','img');
  svg.setAttribute('aria-label','Transactions et prix annuels');
  const max=Math.max(1,...series.map(v=>v.count||0));
  const svgEl=(tag,attrs,text)=>{
   const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
   Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)));
   if(text!==undefined)e.textContent=String(text);svg.append(e);return e;
  };
  for(let i=0;i<5;i++){
   const y=243-i*51;
   svgEl('line',{x1:30,y1:y,x2:748,y2:y,stroke:'#f5f1ec','stroke-dasharray':'3 4'});
   svgEl('text',{x:25,y:y+4,'text-anchor':'end',fill:'#876b60','font-size':'11'},Math.round(max*i/4));
  }
  series.forEach((v,i)=>{
   const x=45+i*88,known=Number.isFinite(v.count),level=known?v.count:0,height=level?Math.max(4,level/max*190):0;
   if(height)svgEl('rect',{x,y:243-height,width:53,height,rx:2,fill:i===series.length-1?'#5d3135':'#ccb69e'});
   svgEl('text',{x:x+26,y:Math.max(15,236-height),'text-anchor':'middle',fill:'#562a2f','font-size':11 ,'font-weight':700},known?level:'—');
   if(height>28&&Number.isFinite(v[cle]))svgEl('text',{x:x+26,y:243-height/2,'text-anchor':'middle',fill:'#fffcf5','font-size':10,'font-weight':700},n(v[cle])+' €');
   svgEl('text',{x:x+26,y:265,'text-anchor':'middle',fill:'#73574d','font-size':11},yearCaption(v.year));
  });
  wrap.append(svg);return wrap;
 }
 function metricSummary(area,label){
  const sum=sumObj(area),v=yearSeries(area,ui.graphType),latest=v.slice().reverse().find(x=>x.count>0);
  const head=elt('div','dv-year-head');
  head.append(elt('small','dv-overline',label));
  const cards=elt('div','dv-year-stat-row');
  const volume=elt('div','dv-year-stat');volume.append(elt('strong',null,n(latest?.count)),elt('small',null,'transactions'));
  const price=elt('div','dv-year-stat');price.append(elt('strong',null,euro(latest?.[priceKey()])),elt('small',null,priceName()+' au m²'));
  cards.append(volume,price);
  head.append(cards);return head;
 }
 function evolution(root){
  sectionTitle(root,'évolution par typologie',"Séries annuelles des transactions et des prix, chaque échelle est indépendante.",'2','evolution','TABLEAU DE BORD · ÉVOLUTION');
  const box=panel(null,null,'dv-main-panel');
  const controls=elt('div','dv-graph-controls');
  controls.append(elt('b',null,'Évolution d’une typologie dans le temps'));
  const types=elt('div','dv-chips');
  [...LABELS,'Toutes'].forEach(t=>
   types.append(toggle(t==='Toutes'?'Toutes typologies':t,ui.graphType===t,()=>change('graphType',t),'dv-small-choice')));
  controls.append(types);
  const periods=elt('div','dv-chips');
  [['full','Année complète'],['s1','Semestre 1'],['s2','Semestre 2']].forEach(([k,v])=>
   periods.append(toggle(v,ui.semestre===k,()=>change('semestre',k),'dv-small-choice')));
  controls.append(periods);box.append(controls);
  const latestYear=Math.max(...years.filter(y=>periodAvailable(current.prixData?.periodes?.[y])),0);
  box.append(elt('h4',null,'Synthèse '+(latestYear||'—')+' — '+ui.graphType));
  const cards=elt('div','dv-two-col');
  for(const [name,area] of [['EPCI',current.prixEpci],['COMMUNE',current.prixData]]){
   const p=panel(name,null,'dv-chart-panel');p.append(metricSummary(area,name),svgBarChart(yearSeries(area,ui.graphType)));
   cards.append(p);
  }
  box.append(cards,elt('p','dv-muted','Au-dessus des barres : nombre de transactions. Dans les barres : '+priceName()+' au m² si renseigné. Un tiret signifie donnée non publiée, pas zéro vente.'));
  if(ui.semestre!=='full'&&ui.graphType==='Toutes'&&!moyenne())box.append(elt('p','dv-muted','Prix médian « — » : la médiane d’un semestre n’existe que par typologie dans les données. Choisir T1 à T5+, ou l’année complète.'));
  root.append(box,elt('p','dv-footline','2019–2020 : volumes agrégés par commune, non ventilés en T1–T5+ (archive Boris Mericskay). '+(demi2021()?'2021 : 2e semestre seulement ; ':'')+'2026 : 1er semestre, provisoire. '+(demi2021()?'2022':'2021')+'–2025 : ventes géolocalisées détaillées DGFiP/Etalab.'));
 }
 function detailTable(root){
  sectionTitle(root,'données détaillées','Le tableau complet : volumes, parts et prix médians par typologie et par année.','3','details','TABLEAU DE BORD · DONNÉES DÉTAILLÉES');
  const box=panel(null,null,'dv-main-panel');
  const toolbar=elt('div','dv-details-head');
  toolbar.append(elt('h4',null,'Données détaillées par territoire'));
  const opts=elt('div','dv-chips');
  [['epci','EPCI'],['commune','Commune']].forEach(([k,v])=>opts.append(toggle(v,ui.detailArea===k,()=>change('detailArea',k),'dv-small-choice')));
  [['values','Valeurs'],['dynamic','Dynamiques']].forEach(([k,v])=>opts.append(toggle(v,ui.detailMode===k,()=>change('detailMode',k),'dv-small-choice')));
  const csv=toggle('Exporter les données détaillées',false,exportCsv,'dv-light-button');
  opts.append(csv);toolbar.append(opts);box.append(toolbar);
  const data=ui.detailArea==='epci'?current.prixEpci:current.prixData;
  const stats=sumObj(data),yearsShown=years;
  if(!stats?.annees||!Object.keys(stats.annees).length){
   box.append(elt('p','dv-muted','Statistiques non encore disponibles à cette échelle.'));root.append(box);return;
  }
  const scroll=elt('div','dv-table-scroll');const table=elt('table','dv-heatmap');
  const head=elt('thead'),headRow=elt('tr');headRow.append(elt('th',null,'Typologie'));
  yearsShown.forEach(y=>headRow.append(elt('th',null,yearCaption(y))));
  headRow.append(elt('th',null,'Synthèse'));head.append(headRow);table.append(head);
  const body=elt('tbody');
  [...LABELS,'Total'].forEach(type=>{
   const row=elt('tr');row.append(elt('th',null,type));
   const cells=yearsShown.map(y=>type==='Total'?stats.annees[y]:stats.annees[y]?.types?.[type]);
   const counts=cells.map(v=>Number.isFinite(v?.count)?v.count:null),max=Math.max(1,...counts.filter(Number.isFinite));
   cells.forEach((value,i)=>{
    const td=elt('td'),year=yearsShown[i],status=data?.periodes?.[year];
    const count=Number.isFinite(value?.count)?value.count:null,price=value?.[priceKey()];
    if(!periodAvailable(status)){
     td.append(elt('small',null,periodLabel(year,status)));
    }else if(status==='agrégé'&&type!=='Total'){
     td.append(elt('small',null,'Non ventilé'));
    }else if(count===null){
     td.append(elt('small',null,'—'));
    }else{
     const content=ui.detailMode==='dynamic'&&i>0&&Number.isFinite(counts[i-1])&&counts[i-1]>0?
      pct((count/counts[i-1]-1)*100):n(count);
     td.append(elt('strong',null,content),elt('small',null,euro(price)));
     td.style.background='rgba(153,99,0,'+(0.05+0.65*count/max).toFixed(3)+')';
     td.style.color=count/max>.65?'#fffcf5':'#562a2f';
    }
    row.append(td);
   });
   const totalType=type==='Total'?stats:stats.types?.[type]||{};
   const last=elt('td','dv-total-cell');last.append(elt('strong',null,n(totalType.count)),elt('small',null,euro(totalType[priceKey()])));row.append(last);
   body.append(row);
  });
  table.append(body);scroll.append(table);box.append(scroll);
  box.append(elt('p','dv-muted','2019–2020 : chiffres communaux ou EPCI agrégés, ventes par appartements/maisons seulement ; aucune ventilation par pièces ni prix par segment. '+(demi2021()?'* 2021 = second semestre ; ':'* ')+'2026 = premier semestre, provisoire. Sous chaque volume : '+priceName()+' au m². Les sources et méthodes diffèrent selon les millésimes.'));
  root.append(box);
 }
 function exportCsv(){
  const data=ui.detailArea==='epci'?current.prixEpci:current.prixData,stats=sumObj(data);
  const lines=[['typologie','annee','transactions','prix_median_m2','prix_moyen_m2','couverture'].join(';')];
  for(const type of [...LABELS,'Total']){
   for(const year of years){
    const status=data?.periodes?.[year];
    if(!periodAvailable(status)||status==='agrégé'&&type!=='Total')continue;
    const v=type==='Total'?stats.annees?.[year]:stats.annees?.[year]?.types?.[type];
    if(!Number.isFinite(v?.count))continue;
    lines.push([type,year,v.count,v?.prix_median??'',v?.prix_moyen??'',status==='disponible'?'année entière':periodLabel(year,status)].join(';'));
   }
  }
  const blob=new Blob(['\uFEFF'+lines.join('\n')],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob),link=elt('a');link.href=url;
  link.download='Atlas-Prix-DVF-'+(current.loc?.code_insee||'commune')+'-'+ui.kind+'.csv';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 // Les statistiques de proximité exigent toutes les mutations. Le détail
 // reste en mémoire pour cette étude, uniquement si la carte est demandée.
 const detail=new WeakMap();
 function sales(state){
  const data=state?.prixData;
  if(!data||data.statut!=='disponible'||!Array.isArray(data.ventes))return null;
  if(!data.ventes_geolocalisees_partielles&&!(data.total_ventes>data.ventes.length))return data.ventes;
  return detail.get(data)?.rows||null;
 }
 async function ensureSales(state){
  const loaded=sales(state);
  if(loaded)return loaded;
  const data=state?.prixData,code=state?.loc?.code_insee;
  if(!code||data?.statut!=='disponible'||data.code_insee!==code)throw Error('Ventes DVF indisponibles pour cette commune.');
  const saved=detail.get(data);
  if(saved?.promise)return saved.promise;
  const entry={};
  detail.set(data,entry);
  entry.promise=(async()=>{
   const yearsToLoad=years.filter(y=>y>=2021&&data.volumes?.[y]>data.limite_par_annee);
   const rows=data.ventes.filter(row=>!yearsToLoad.includes(row.annee));
   // Deux millésimes au plus en parallèle. Chaque réponse est vérifiée
   // avant d'afficher les prix : aucune estimation sur un lot incomplet.
   for(let i=0;i<yearsToLoad.length;i+=2){
    await Promise.all(yearsToLoad.slice(i,i+2).map(async year=>{
     const params=new URLSearchParams({code_insee:code,detail:'ventes',annee:String(year)});
     const res=await fetch('/api/prix-dvf?'+params,{signal:AbortSignal.timeout(60000)});
     if(!res.ok)throw Error('Ventes DVF '+year+' indisponibles.');
     const page=await res.json();
     if(page.statut!=='disponible'||page.code_insee!==code||page.annee!==year||!Array.isArray(page.ventes)||
      page.ventes.length!==data.volumes[year]||page.ventes.some(row=>row.annee!==year))
       throw Error('Les ventes '+year+' ont changé ou sont incomplètes. Actualiser l’étude.');
     for(const row of page.ventes)rows.push(row);
    }));
   }
   if(rows.length!==data.total_ventes)throw Error('Ventes DVF incomplètes. Actualiser l’étude.');
   entry.rows=rows.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
   return entry.rows;
  })().catch(error=>{entry.error=error;entry.promise=null;throw error});
  return entry.promise;
 }
 function filterSales(){
  let records=(sales(current)||[]).filter(s=>s.type===ui.kind);
  if(ui.mapTypology!=='Toutes')records=records.filter(s=>s.typologie===ui.mapTypology);
  if(ui.mapYear!=='all')records=records.filter(s=>String(s.annee)===ui.mapYear);
  if(ui.mapSemester!=='full')records=records.filter(s=>String(s.semestre)===ui.mapSemester);
  if(ui.mapPrice!=='all'){
   const bands={'0-1000':[0,1000],'1000-2000':[1000,2000],'2000-3000':[2000,3000],
    '3000-4000':[3000,4000],'4000-5000':[4000,5000],'5000-7000':[5000,7000],'7000-plus':[7000,Infinity]};
   const [low,high]=bands[ui.mapPrice];
   records=records.filter(s=>s.prix_m2>=low&&s.prix_m2<high);
  }
  if(ui.mapRadius!=='none'&&Number.isFinite(current.loc?.latitude)&&Number.isFinite(current.loc?.longitude)){
   const radius=Number(ui.mapRadius);
   records=records.filter(x=>Number.isFinite(x.latitude)&&Number.isFinite(x.longitude)&&distance(current.loc.latitude,current.loc.longitude,x.latitude,x.longitude)<=radius);
  }
  return records;
 }
 function distance(la1,lo1,la2,lo2){
  const r=Math.PI/180,deltaLat=(la2-la1)*r,deltaLong=(lo2-lo1)*r;
  const h=Math.sin(deltaLat/2)**2+Math.cos(la1*r)*Math.cos(la2*r)*Math.sin(deltaLong/2)**2;
  return 12742000*Math.asin(Math.min(1,Math.sqrt(h)));
 }
 function chipRow(parent,label,options,key){
  const r=elt('div','dv-filter-row');r.append(elt('strong',null,label));
  const chips=elt('div','dv-chips');
  for(const [value,name] of options)chips.append(toggle(name,ui[key]===value,()=>change(key,value),'dv-small-choice'));
  r.append(chips);parent.append(r);
 }
 function loadLeaflet(){
  if(window.L?.map)return Promise.resolve(window.L);
  if(leafletPromise)return leafletPromise;
  leafletPromise=new Promise((resolve,reject)=>{
   if(!document.querySelector('link[data-dv-leaflet]')&&!document.querySelector('link[href*="leaflet.css"]')){
    const css=elt('link');css.rel='stylesheet';css.dataset.dvLeaflet='1';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.append(css);
   }
   const script=elt('script');script.async=true;script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
   script.onload=()=>window.L?.map?resolve(window.L):reject(Error('Bibliothèque de carte non disponible'));
   script.onerror=()=>reject(Error('Chargement du fond de carte impossible'));
   document.head.append(script);
  });
  return leafletPromise;
 }
 function mapSales(container,records){
  if(activeMap){try{activeMap.remove()}catch(_){}activeMap=null}
  const index=++drawIndex;
  const valid=records.filter(s=>Number.isFinite(s.latitude)&&Number.isFinite(s.longitude));
  const center=valid[0]||current.loc||{};
  if(!Number.isFinite(center.latitude)||!Number.isFinite(center.longitude)){
   container.append(elt('p','dv-map-fallback','Aucune coordonnée DVF disponible dans les ventes filtrées.'));return;
  }
  loadLeaflet().then(L=>{
   if(index!==drawIndex||!container.isConnected)return;
   const map=L.map(container,{zoomControl:true,scrollWheelZoom:false}).setView([center.latitude,center.longitude],12);
   activeMap=map;
   const ign='https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/png';
   const primary=L.tileLayer(ign,{maxZoom:19,attribution:'© IGN'}),backup=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'});
   primary.on('tileerror',()=>{if(map.hasLayer(primary)){map.removeLayer(primary);backup.addTo(map)}});
   primary.addTo(map);L.control.layers({'Plan IGN':primary,'OpenStreetMap':backup},null,{collapsed:true}).addTo(map);
   const group=L.featureGroup().addTo(map);
   const shown=valid.slice(0,1000);
   for(const sale of shown){
    const fill=COLORS[Math.max(0,LABELS.indexOf(sale.typologie))]||'#c1401b';
    const mark=L.circleMarker([sale.latitude,sale.longitude],{radius:7,color:'#fffcf5',weight:2,fillColor:fill,fillOpacity:0.9});
    mark.addTo(group);
    mark.bindPopup('<strong>'+escapeText(sale.adresse||sale.commune||'Vente')+'</strong><p>'+escapeText(sale.typologie||kindLabel())+' · '+euro(sale.prix_m2)+'/m²</p>');
    mark.on('click',()=>selectSale(sale,true));
   }
   if(Number.isFinite(current.loc?.latitude)&&Number.isFinite(current.loc?.longitude)){
    L.circleMarker([current.loc.latitude,current.loc.longitude],{radius:8,color:'#fbbc11',fillColor:'#c8431d',fillOpacity:1,weight:3}).addTo(map).bindPopup('Adresse recherchée');
    if(ui.mapRadius!=='none')L.circle([current.loc.latitude,current.loc.longitude],{radius:Number(ui.mapRadius),color:'#572c31',weight:1,fillOpacity:.05}).addTo(map);
   }
   if(shown.length)map.fitBounds(group.getBounds().pad(0.25),{maxZoom:15});
   else map.setView([center.latitude,center.longitude],13);
   fetch('/api/permis-contour?code_insee='+encodeURIComponent(current.loc.code_insee))
    .then(r=>r.ok?r.json():null).then(info=>{
     if(index===drawIndex&&container.isConnected&&info?.geometry)L.geoJSON(info.geometry,{style:{color:'#5b2f34',weight:2,fillOpacity:0.02}}).addTo(map);
    }).catch(()=>{});
   setTimeout(()=>{if(container.isConnected)map.invalidateSize()},120);
  }).catch(e=>{if(index===drawIndex)container.textContent=e.message});
 }
 function escapeText(text){
  return String(text??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
 }
 function saleDetailNode(sale,forSummary=false){
  const root=elt('div','dv-sale-detail');
  if(!sale){root.append(elt('p','dv-muted','Clique sur un point de la carte pour consulter les ventes et l’immeuble associé.'));return root}
  root.append(elt('h3',null,'Historique des ventes à l’adresse'),
   elt('p','dv-muted',sale.adresse||'Parcelle cadastrale '+safe(sale.parcelle)));
  const records=(sales(current)||[]).filter(x=>sale.adresse?x.adresse===sale.adresse:sale.parcelle?x.parcelle===sale.parcelle:x.id===sale.id);
  const badges=elt('div','dv-sale-stats');
  badges.append(metric('Ventes à l’adresse',n(records.length)),metric('Prix médian',euro(median(records.map(x=>x.prix_m2)))+'/m²'));
  root.append(badges);
  const scroll=elt('div','dv-table-scroll'),table=elt('table','dv-sales-table');
  const hdr=elt('tr');['Année','Typologie','Dépendances','Prix','Surface','Prix/m²'].forEach(x=>hdr.append(elt('th',null,x)));
  const head=elt('thead');head.append(hdr);table.append(head);
  const body=elt('tbody');records.slice().sort((a,b)=>b.date.localeCompare(a.date)).forEach(x=>{
   const tr=elt('tr');[x.annee,x.typologie||x.type,x.dependances,euro(x.valeur),n(x.surface)+' m²',euro(x.prix_m2)+'/m²'].forEach(v=>tr.append(elt('td',null,v)));body.append(tr);
  });table.append(body);scroll.append(table);root.append(scroll);
  if(forSummary)return root;
  const b=panel(null,null,'dv-building');
  b.append(elt('h3',null,'L’IMMEUBLE — '+(sale.adresse||safe(sale.parcelle))));
  const info=elt('div','dv-bdnb');
  b.append(info);root.append(b);
  if(sale.parcelle&&sale.parcelle!==ui.parcelId){
   ui.parcel=null;ui.parcelId=sale.parcelle;
   const req=ui.parcelId;ui.loadingParcel=req;
   fetch('/api/prix-dvf-batiment?code_insee='+encodeURIComponent(current.loc.code_insee)+'&parcelle='+encodeURIComponent(req),{
    signal:AbortSignal.timeout(24000)
   }).then(r=>r.json()).then(data=>{
    if(ui.parcelId===req){ui.parcel=data;ui.loadingParcel=null;
     const target=rootRef?.querySelector('.dv-bdnb');if(target)showBuilding(target,data)}
   }).catch(e=>{
    if(ui.parcelId===req){ui.parcel={statut:'indisponible',erreur:e.message};ui.loadingParcel=null;
     const target=rootRef?.querySelector('.dv-bdnb');if(target)showBuilding(target,ui.parcel)}
   });
  }
  showBuilding(info,ui.parcelId===sale.parcelle?ui.parcel:null);
  return root;
 }
 function metric(name,value){
  const p=elt('div','dv-metric');p.append(elt('small',null,name),elt('strong',null,value));return p;
 }
 function showBuilding(target,answer){
  target.replaceChildren();
  if(!answer){target.append(elt('p','dv-muted','Consultation de la BDNB par identifiant de parcelle cadastrale…'));return}
  if(answer.statut!=='disponible'){
   target.append(elt('p','dv-muted',answer.raison||answer.erreur||'Aucune fiche bâtiment appariée de façon certaine.'));return;
  }
  const b=answer.batiment||{};
  const row=elt('div','dv-building-grid');
  for(const [name,value] of [
   ['Année de construction',b.annee_construction],
   ['Nombre de logements',b.logements],
   ['Stationnements',b.stationnements],
   ['Usage principal',b.usage],
   ['Matériaux',b.materiau],['Toiture',b.toiture],
   ['Copropriété immatriculée',b.copro_immatriculation],
   ['DPE représentatif',b.dpe?b.dpe+' (BDNB / ADEME)':null]
  ]){
   if(value===null||value===undefined||String(value)==='')continue;
   row.append(metric(name,safe(value)));
  }
  target.append(row);
  if(!row.childElementCount)target.append(elt('p','dv-muted','La BDNB référence ce bâtiment, mais ne publie pas les caractéristiques présentées ici.'));
  target.append(elt('p','dv-muted',answer.avertissement||'Données BDNB : appariement par parcelle cadastrale.'));
  target.append(anchor('Consulter la source BDNB',answer.source?.url||'https://bdnb.io/'));
 }
 function selectSale(sale,scroll=false){
  ui.selectedId=sale.id;ui.parcelId=null;ui.parcel=null;
  const box=rootRef?.querySelector('#dv-sale-selection');
  if(box)box.replaceChildren(saleDetailNode(sale));
  if(scroll)box?.scrollIntoView?.({behavior:'smooth',block:'center'});
 }
 function histogram(root,records,label){
  const box=panel('Distribution des prix de vente au m² — '+label,
   records.length+' transaction(s) analysée(s).','dv-hist');
  if(!records.length){box.append(elt('p','dv-muted','Aucune vente de ce type dans la sélection.'));root.append(box);return}
  const prices=records.map(x=>x.prix_m2);
  const summary=elt('div','dv-sale-stats');
  summary.append(metric('Médiane',euro(median(prices))+'/m²'),metric('Moyenne',euro(prices.reduce((a,b)=>a+b,0)/prices.length)+'/m²'));
  const bins=[[0,1000],[1000,2000],[2000,3000],[3000,4000],[4000,5000],[5000,7000],[7000,Infinity]];
  const vals=bins.map(([min,max])=>prices.filter(p=>p>=min&&p<max).length);
  summary.append(metric('Nombre de ventes',n(records.length)));
  box.append(summary);
  const graph=elt('div','dv-hist-bars');vals.forEach((v,i)=>{
   const item=elt('div','dv-hist-bar');
   const column=elt('span');column.style.height=Math.max(0,(v/Math.max(1,...vals))*100)+'%';
   item.append(column,elt('small',null,i===0?'<1 000':i===6?'≥7 000':bins[i][0]+'–'+bins[i][1]));graph.append(item);
  });box.append(graph);root.append(box);
 }
 function geolocated(root,forSummary=false){
  sectionTitle(root,'transactions géolocalisées','Exploration des adresses et détail des mutations, par adresse et parcelle.','4','geoloc','VENTES GÉOLOCALISÉES');
  const box=panel('Critères sélectionnables',null,'dv-map-section');
  chipRow(box,'Typologies',[['Toutes','Toutes'],...LABELS.map(t=>[t,t])],'mapTypology');
  chipRow(box,'Années de vente',[['all','Toutes les années'],...[2021,2022,2023,2024,2025,2026].map(y=>[String(y),String(y)])],'mapYear');
  chipRow(box,'Période de vente',[['full','Année complète'],['1','Semestre 1'],['2','Semestre 2']],'mapSemester');
  chipRow(box,'Prix de vente au m²',[
   ['all','Tous'],['0-1000','Moins de 1 000 €'],['1000-2000','1 000–2 000 €'],['2000-3000','2 000–3 000 €'],
   ['3000-4000','3 000–4 000 €'],['4000-5000','4 000–5 000 €'],['5000-7000','5 000–7 000 €'],['7000-plus','Plus de 7 000 €']
  ],'mapPrice');
  chipRow(box,'Rayon de marché',[['none','Aucun'],['400','Environ 5 min à pied'],['800','Environ 10 min à pied'],
   ['1200','Environ 15 min à pied'],['2400','Environ 30 min à pied']],'mapRadius');
  if(!sales(current)){
   const data=current.prixData;
   const error=detail.get(data)?.error;
   if(error){
    box.append(elt('p','dv-warning',error.message||'Ventes non disponibles.'),
     toggle('Réessayer',false,()=>{detail.delete(data);render(root,current)},'dv-light-button'));
   }else{
    box.append(elt('p','dv-loading','Chargement des ventes complètes pour calculer les prix de proximité…'));
    const draw=drawIndex;
    const refresh=()=>{
     if(draw===drawIndex&&root.isConnected&&root.contains(box)&&current?.prixData===data&&ui.mode==='geoloc')
      render(root,current);
    };
    ensureSales(current).then(refresh,refresh);
   }
   root.append(box);return;
  }
  const records=filterSales();
  if(records.filter(x=>Number.isFinite(x.latitude)&&Number.isFinite(x.longitude)).length>1000)
   box.append(elt('p','dv-warning','Carte limitée à 1 000 repères. Les indicateurs incluent toutes les ventes correspondant aux filtres.'));
  box.append(elt('div','dv-address-note','Adresse étudiée : '+(current.loc?.adresse||current.loc?.commune||'Commune')));
  const mapWrap=elt('div','dv-map');box.append(mapWrap);
  box.append(elt('p','dv-muted',(current.loc?.commune||'Commune')+' — '+n(records.length)+' transaction(s) retenue(s), dont '+
   n(records.filter(x=>Number.isFinite(x.latitude)&&Number.isFinite(x.longitude)).length)+' localisée(s). Les cercles de proximité représentent une distance à vol d’oiseau, pas un isochrone piéton.'));
  root.append(box);
  const grids=elt('div','dv-two-col');
  histogram(grids,records,current.loc?.commune||'Commune');
  const nearby=records.filter(x=>Number.isFinite(current.loc?.latitude)&&Number.isFinite(current.loc?.longitude)&&
    Number.isFinite(x.latitude)&&Number.isFinite(x.longitude)&&distance(current.loc.latitude,current.loc.longitude,x.latitude,x.longitude)<=400);
  histogram(grids,nearby,'rayon de 400 m');
  root.append(grids);
  const selection=elt('div','dv-selected-sale');selection.id='dv-sale-selection';
  const chosen=records.find(x=>x.id===ui.selectedId)||records.find(x=>x.parcelle&&Number.isFinite(x.latitude));
  if(chosen)selection.append(saleDetailNode(chosen,forSummary));else selection.append(elt('p','dv-muted','Aucune transaction sélectionnable pour ces filtres.'));
  root.append(selection);
  root.append(elt('p','dv-footline','Source DVF géolocalisées, DGFiP / Etalab. Coordonnées au centre des parcelles cadastrales ; le prix de mutation est retenu uniquement lorsque le logement vendu peut être isolé sans ambiguïté.'));
  if(!forSummary)setTimeout(()=>{if(mapWrap.isConnected)mapSales(mapWrap,records)},0);
 }
 function render(root,appState,forSummary=false){
  if(!appState?.loc?.code_insee)return false;
  rootRef=root;current=appState;
  if(!forSummary){
   if(activeMap){try{activeMap.remove()}catch(_){}activeMap=null}
   ++drawIndex;
  }
  root.replaceChildren();root.classList.add('dv-root');
  titleBlock(root);nav(root);
  if(!appState.prixData){
   const p=panel('Lecture DVF en cours','Les fichiers de ventes sont chargés directement par code INSEE pour cette commune.');
   p.append(elt('p','dv-loading','Récupération des données officielles…'));root.append(p);return true;
  }
  if(appState.prixData.statut!=='disponible'){
   const p=panel('Données DVF communales indisponibles',
    appState.prixData.erreur||appState.prixData.raison||'Aucun fichier DVF disponible pour cette commune.');
   p.append(elt('p','dv-muted','Les données de la commune ne sont pas remplacées par une moyenne du territoire voisin.'));
   p.append(toggle('Réessayer la connexion',false,()=>window.atlasReloadPrix?.(),'dv-light-button'));
   root.append(p);
   if(appState.prixEpci?.statut==='disponible'){
    const c=panel('Repères intercommunaux disponibles',
     'Ces valeurs concernent uniquement l’EPCI '+(appState.prixEpci.epci?.nom||'de la commune')+', et non la commune recherchée.');
    c.append(typeSummary(appState.prixEpci,'EPCI — '+(appState.prixEpci.epci?.nom||'Intercommunalité')));
    root.append(c);
   }
   return true;
  }
  if(appState.prixData.erreurs?.length||appState.prixData.periodes&&Object.values(appState.prixData.periodes).some(x=>!periodAvailable(x))){
   const p=elt('p','dv-warning','Certaines années ou communes n’ont pas de transactions publiées. Les périodes manquantes restent vides et ne sont jamais remplacées par une estimation.');
   root.append(p);
  }
  if(appState.prixEpci?.statut==='indisponible')root.append(elt('p','dv-warning','Comparaison EPCI indisponible : '+(appState.prixEpci.erreur||appState.prixEpci.raison||'source non accessible')));
  if(ui.mode==='dashboard'){summary(root);evolution(root);detailTable(root)}
  else geolocated(root,forSummary);
  root.append(elt('p','dv-source','Source : DGFiP (DVF géolocalisées publiées par Etalab) — Licence Ouverte 2.0. '));
  root.lastChild.append(anchor('Consulter les fichiers officiels',SOURCE));
  root.append(elt('p','dv-source','Historique communal agrégé 2019–2020 : Boris Mericskay (licence ODbL). Données 2021–2026 : DGFiP / Etalab (Licence Ouverte 2.0). 2026 est provisoire. '));
  root.lastChild.append(anchor('Source des archives 2019–2020',ARCHIVE_URL));
  return true;
 }
 function renderForSummary(root,state,sub){
  const before=ui.mode,previousRoot=rootRef,previousState=current;
  ui.mode=['transactions','historique'].includes(sub)?'geoloc':'dashboard';
  try{return render(root,state,true)}finally{ui.mode=before;rootRef=previousRoot;current=previousState}
 }
 window.AtlasPrixPage={render,renderForSummary,ensureSales,sales};
})();
