'use strict';
(function(){
const fmt=new Intl.NumberFormat('fr-FR'),pct=n=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('fr-FR',{maximumFractionDigits:1})+' %':'—';
const n=v=>typeof v==='number'&&Number.isFinite(v)?fmt.format(v):'—';
const ratio=(a,b)=>b>0?a*100/b:null;
const el=(tag,cls,t)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(t!==undefined)x.textContent=String(t);return x};
const append=(p,...nodes)=>(p.append(...nodes.filter(Boolean)),p);
const makeBtn=(label,klass,click)=>{const x=el('button',klass,label);x.type='button';if(click)x.onclick=click;return x};
const panel=(root,name,desc)=>{const p=el('section','el-card');p.append(el('h2',null,name));if(desc)p.append(el('p','el-sub',desc));root.append(p);return p};
const sorted=(a)=>[...a].sort((x,y)=>y.annee-x.annee||x.tour-y.tour);
function winner(r){
 if(!r?.candidats?.length)return null;
 return [...r.candidats].sort((a,b)=>b.voix-a.voix)[0];
}
function nuance(c){return c?.nuance||'Non renseignée'}
function nuanceColor(code){
 const x=(code||'').toUpperCase();
 if(x.includes('DVG')||x.includes('SOC')||x.includes('UG')||x.includes('EXG'))return '#dc9987';
 if(x.includes('DVR')||x.includes('DVD')||x.includes('LR')||x.includes('UD')||x.includes('EXD'))return '#b67b21';
 if(x.includes('MDM')||x.includes('ENS')||x.includes('CEN'))return '#e5ac15';
 return '#d4bea5';
}
function voteBar(root,values,expressed){
 const bar=el('div','el-vote-bar'),legend=el('div','el-vote-legend');
 for(const c of values){
  const width=expressed>0?100*c.voix/expressed:0;
  const color=nuanceColor(c.nuance);
  const seg=el('span');seg.style.width=width+'%';seg.style.background=color;seg.textContent=width>12?pct(width):'';bar.append(seg);
  const txt=el('div'),bullet=el('i');bullet.style.background=color;
  append(txt,bullet,el('span',null,c.nom+' · '+n(c.voix)+' ('+pct(ratio(c.voix,expressed))+')'));
  legend.append(txt);
 }
 root.append(bar,legend);
}
function lineBar(parent,label,count,share,color='#d8c2a9'){
 const row=el('div','el-line'),lab=el('span',null,label),back=el('span','el-line-track'),fill=el('i');
 fill.style.width=(typeof share==='number'&&Number.isFinite(share)?Math.max(1,Math.min(100,share)):0)+'%';fill.style.background=color;back.append(fill);
 append(row,lab,back,el('b',null,n(count)),el('small',null,pct(share)));parent.append(row);
}
function createTable(parent,headers,rows){
 const scroll=el('div','el-table-scroll'),table=el('table','el-table'),thead=el('thead'),tr=el('tr');
 for(const h of headers)tr.append(el('th',null,h));thead.append(tr);table.append(thead);
 const tbody=el('tbody');
 for(const values of rows){const r=el('tr');for(const v of values)r.append(el('td',null,v??'—'));tbody.append(r)}
 table.append(tbody);scroll.append(table);parent.append(scroll);
}
function section(root,title,fn,open=false){
 const box=el('section','el-accordion'),head=makeBtn(title,'el-acc-head');
 const body=el('div','el-acc-body');body.hidden=!open;
 head.append(el('span','el-acc-chevron',open?'⌃':'⌄'));head.onclick=()=>{body.hidden=!body.hidden;head.querySelector('.el-acc-chevron').textContent=body.hidden?'⌄':'⌃'};
 box.append(head,body);root.append(box);fn(body);return box;
}
function mapFrame(root,city,lat,lon,caption){
 const box=el('div','el-map-box');
 if(Number.isFinite(lat)&&Number.isFinite(lon)){
  const pad=.045;
  const f=el('iframe','el-map-frame');
  f.title='Carte géographique de '+city;
  f.loading='lazy';f.referrerPolicy='no-referrer';
  f.src='https://www.openstreetmap.org/export/embed.html?bbox='+[lon-pad,lat-pad,lon+pad,lat+pad].join('%2C')+'&layer=mapnik&marker='+lat+'%2C'+lon;
  box.append(f);
 }else box.append(el('div','el-map-placeholder','Localisation cartographique non disponible'));
 box.append(el('p','el-map-note',caption));root.append(box);
}
async function renderEpciMap(root,state){
 const code=state.loc?.code_insee,epci=state.admin?.epci?.code||state.admin?.commune?.code_epci;
 if(window.AtlasElectionPointMaps?.renderEpci){
  window.AtlasElectionPointMaps.renderEpci(root,{code,epci,city:state.loc?.commune,
   lat:state.loc?.latitude,lng:state.loc?.longitude,
   colorByNuance:state.electionsData?.nuances_departement_2026||{}});
 }else mapFrame(root,state.loc?.commune||'Commune',state.loc?.latitude,
  state.loc?.longitude,'Fond de plan non disponible pour le moment');
}

function r2026(data){return data.find(x=>x.annee===2026&&x.tour===1)}
function commune(root,state,rs){
 const p=panel(root,'Résumé des résultats des dernières élections municipales','Commune · Municipales');
 const finals=[...new Set(rs.map(x=>x.annee))].sort((a,b)=>b-a).map(year=>
   rs.filter(r=>r.annee===year).sort((a,b)=>b.tour-a.tour)[0]);
 createTable(p,['Municipales','Victoire','Gagnant','Nuance politique','Abstention'],finals.map(x=>{
  const w=winner(x);return [x.annee+' · T'+x.tour,x.tour===1?'Premier tour':'Deuxième tour',
   w?w.nom+' ('+pct(ratio(w.voix,x.exprimes))+')':'—',w?nuance(w):'—',pct(ratio(x.abstentions,x.inscrits))];
 }));
 const map=panel(root,'Situation de la commune au sein de son EPCI','Fond cartographique officiel OSM ; la couleur électorale n’est appliquée qu’aux territoires dont les résultats sont établis.');
 renderEpciMap(map,state);
 const behavior=section(root,'Comportements électoraux',b=>behavioral(b,rs),false);
 const candidates=section(root,'Résultats par candidats/nuances',b=>candidateHistory(b,rs),false);
 const persona=section(root,'Personae — portrait de la commune',b=>personaContent(b,state),false);
}
function behavioral(root,rs){
 const rounds=sorted(rs);
 root.append(el('h3',null,"Évolution du nombre d'inscrits"));
 const max=Math.max(1,...rounds.map(x=>x.inscrits||0));
 for(const r of rounds)lineBar(root,r.annee+' · T'+r.tour,r.inscrits,ratio(r.inscrits,max),'#dac4ab');
 root.append(el('h3',null,"Évolution de l'abstention — premier et deuxième tour"));
 for(const r of rounds)lineBar(root,r.annee+' · T'+r.tour,r.abstentions,ratio(r.abstentions,r.inscrits),r.tour===2?'#dda190':'#dac4ab');
 root.append(el('h3',null,"Taux d'abstention — série historique municipale"));
 createTable(root,['Indicateur',...rounds.map(r=>r.annee+' T'+r.tour)],
 [['Abstention',...rounds.map(r=>pct(ratio(r.abstentions,r.inscrits)))],
 ['Inscrits',...rounds.map(r=>n(r.inscrits))],
 ['Exprimés',...rounds.map(r=>n(r.exprimes))]]);
 root.append(el('h3',null,'Évolution du nombre de bulletins blancs et nuls'));
 for(const r of rounds)lineBar(root,r.annee+' · T'+r.tour,
  typeof r.blancs_nuls==='number'?r.blancs_nuls:r.blancs!=null&&r.nuls!=null?r.blancs+r.nuls:null,
  typeof r.blancs_nuls==='number'?ratio(r.blancs_nuls,r.votants):r.blancs!=null&&r.nuls!=null?ratio(r.blancs+r.nuls,r.votants):null);
 root.append(el('p','el-muted','Les élections législatives et les bureaux dont les bulletins blancs et nuls ne sont pas distincts ne sont pas artificiellement complétés.'));
}
function candidateHistory(root,rs){
 root.append(el('h3',null,'Évolution de la couleur politique du candidat élu | Série longue'));
 const rounds=sorted(rs);
 createTable(root,['Année','Tour','Nuance gagnante','Voix','Score exprimés','Abstention'],rounds.map(r=>{
  const w=winner(r);return [r.annee,r.tour,nuance(w),n(w?.voix),pct(ratio(w?.voix,r.exprimes)),pct(ratio(r.abstentions,r.inscrits))];
 }));
 for(const r of rounds){
  const box=el('div','el-year-block');box.append(el('h3',null,r.annee+' · '+(r.tour===1?'Premier tour':'Deuxième tour')));
  box.append(el('p','el-vote-abst','Abstention : '+n(r.abstentions)+' voix ('+pct(ratio(r.abstentions,r.inscrits))+')'));
  if(r.candidats?.length)voteBar(box,r.candidats,r.exprimes);
  const w=winner(r);
  box.append(el('p','el-round-outcome',r.candidats.length===1?'Une seule liste candidate — 100 % des suffrages exprimés':
    w?.nom+' en tête · '+pct(ratio(w?.voix,r.exprimes))));
  root.append(box);
 }
}
function personaCards(root,title,items,unit='habitants'){
 const good=(items||[]).filter(x=>typeof x?.value==='number'&&Number.isFinite(x.value));
 if(!good.length)return;
 const section=el('section','el-persona-section');section.append(el('h3',null,title));
 const grid=el('div','el-persona-grid'),groups=[
  ['Populations les plus représentées',[...good].sort((a,b)=>b.value-a.value).slice(0,2)],
  ['Populations les plus dynamiques',[...good].filter(x=>typeof x.change==='number').sort((a,b)=>b.change-a.change).slice(0,2)]
 ];
 for(const [label,arr] of groups){
  const container=el('div','el-persona-group');container.append(el('h4',null,label));
  const cards=el('div','el-persona-cards');
  for(const item of arr){
   const card=el('div','el-persona-card');const circle=el('div','el-persona-circle',pct(item.share));
   circle.style.setProperty('--share',(typeof item.share==='number'?Math.max(0,Math.min(100,item.share)):0)+'%');
   card.append(el('h5',null,item.label),el('p',null,n(item.value)+' '+unit),circle,
    el('small',null,typeof item.change==='number'?'Évolution : '+(item.change>0?'+':'')+pct(item.change):'Évolution non disponible'));
   cards.append(card);
  }
  container.append(cards);grid.append(container);
 }
 section.append(grid);root.append(section);
}
function personaContent(root,state){
 root.append(el('p','el-muted','Portrait sociodémographique issu exclusivement du recensement INSEE 2023. Ce sont des caractéristiques communales : elles ne permettent pas d’inférer le vote d’un ménage ou d’un électeur.'));
 const ages=['Moins de 15 ans','15 à 24 ans','25 à 39 ans','40 à 54 ans','55 à 64 ans','65 à 79 ans','80 ans et plus'];
 const pcs=['Agriculteurs exploitants','Artisans, commerçants, chefs d’entreprise','Cadres et prof. intellectuelles supérieures','Professions intermédiaires','Employés','Ouvriers','Retraités','Autres personnes sans activité'];
 const education=state.electionsPersona?.diplomes||null;
 const pop=state.populationData?.sections||{};
 const employment=state.employmentData?.sections||{};
 const mapRows=(source,labels)=>source?.rows?.map((x,i)=>({...x,label:labels[i]||'Catégorie '+(i+1)}))||[];
 personaCards(root,'Population par tranche d’âge',mapRows(pop.ages?.commune,ages));
 personaCards(root,'Population par catégorie socioprofessionnelle',mapRows(pop.csp?.commune,pcs));
 if(education?.rows?.length)personaCards(root,'Population par niveau de diplôme',education.rows,'personnes');
 personaCards(root,'Actifs occupés, chômeurs, inactifs — 15 à 64 ans',
  mapRows(employment.activite?.commune,['Actifs occupés','Chômeurs','Inactifs']));
 const tenure=state.electionsPersona?.occupation||null;
 if(tenure?.rows?.length)personaCards(root,'Résidences principales / statut d’occupation',tenure.rows,'résidences principales');
 const move=state.electionsPersona?.anciennete||null;
 if(move?.rows?.length)personaCards(root,'Résidences principales / ancienneté d’emménagement',move.rows,'résidences principales');
 if(!root.querySelector('.el-persona-section'))root.append(el('p','el-muted','Récupération des tableaux sociodémographiques INSEE en cours.'));
}

function bureauOverview(root,state,rs){
 const latest=rs.find(r=>r.annee===2026&&Array.isArray(r.bureaux)&&r.bureaux.length)||r2026(rs)||rs[0];
 const offices=latest?.bureaux||[];
 const filter=panel(root,'Résultats par candidat et par bureau de vote','Le score de chaque liste, bureau par bureau, en % des exprimés · Municipales '+latest?.annee);
 const options=el('div','el-filter-line');
 let selected=winner(latest)?.nom||'';
 const people=latest?.candidats||[];
 const status=el('div','el-vote-selection');
 for(const person of people){
  const b=makeBtn(person.nom+' · '+nuance(person),'el-choice'+(person.nom===selected?' active':''));
  b.onclick=()=>{selected=person.nom;options.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));renderRanking()};
  options.append(b);
 }
 filter.append(options,status);
 const best=panel(root,'Où '+(selected||'le candidat sélectionné')+' fait ses meilleurs scores','Bureaux classés par score réel, sans interpolation des adresses des électeurs.');
 const holder=el('div','el-bureau-columns'),map=el('div'),ranking=el('div');
 window.AtlasElectionPointMaps?.render(map,{
  code:state.loc?.code_insee,lat:state.loc?.latitude,lng:state.loc?.longitude,color:'#d68873'
 });
 holder.append(map,ranking);best.append(holder);
 function renderRanking(){
  ranking.replaceChildren();status.textContent='Candidat étudié : '+selected;
  const rows=offices.map(o=>{const c=o.candidats.find(y=>y.nom===selected);return {o,c,score:ratio(c?.voix,o.exprimes)}})
   .sort((a,b)=>(b.score??-1)-(a.score??-1));
  for(let i=0;i<rows.length;i++){
   const r=rows[i];lineBar(ranking,(i+1)+'. Bureau '+r.o.code,r.c?.voix,r.score,'#dd9f8e');
  }
 }
 renderRanking();
 const bureau=panel(root,'La commune bureau par bureau','Tous les candidats, tous les bureaux. Trier par numéro de bureau ou score des listes.');
 const body=el('div','el-table-grid');
 const items=()=>offices.map(o=>{
  const cells=o.candidats.map(c=>c.nom+': '+n(c.voix)+' ('+pct(ratio(c.voix,o.exprimes))+')').join(' · ');
  return [o.code,n(o.inscrits),pct(ratio(o.abstentions,o.inscrits)),n(o.exprimes),cells];
 });
 createTable(body,['Bureau','Inscrits','Abstention','Exprimés','Résultats des listes'],items());
 bureau.append(body);
}
function bureauDetailed(root,rs){
 const latest=rs.find(r=>r.annee===2026&&Array.isArray(r.bureaux)&&r.bureaux.length)||r2026(rs)||rs[0];const offices=[...(latest?.bureaux||[])].sort((a,b)=>a.code.localeCompare(b.code));
 const info=panel(root,'Résultats du dernier candidat élu dans les bureaux de vote','Résultats réellement publiés par le ministère de l’Intérieur');
 const checks=el('div','el-filter-line');
 for(const kind of ['Large victoire','Victoire disputée','Courte défaite','Large défaite'])checks.append(el('span','el-legend-item','● '+kind));
 info.append(checks);
 root.append(el('h3',null,'Nombre total de bureaux de vote : '+n(offices.length)));
 const sort=el('div','el-filter-line'),target=el('div');
 for(const field of ['Numéro de bureau','Nombre d’inscrits','Taux d’abstention']){
  const b=makeBtn(field,'el-choice');
  b.onclick=()=>{if(field==='Nombre d’inscrits')offices.sort((a,b)=>(b.inscrits||0)-(a.inscrits||0));
   else if(field==='Taux d’abstention')offices.sort((a,b)=>ratio(b.abstentions,b.inscrits)-ratio(a.abstentions,a.inscrits));
   else offices.sort((a,b)=>a.code.localeCompare(b.code));draw()};
  sort.append(b);
 }
 root.append(sort,target);
 function draw(){
  target.replaceChildren();
  for(const b of offices){
   const c=el('article','el-bureau-card');
   c.append(el('h3',null,'BUREAU N°'+b.code));
   const history=rs.filter(r=>r.bureaux?.some(o=>o.code===b.code))
    .sort((a,x)=>x.annee-a.annee||x.tour-a.tour);
   createTable(c,['Municipales','Tour','Gagnant','Nuance','Abstention','Inscrits'],
     history.map(r=>{const bureau=r.bureaux.find(x=>x.code===b.code);
      const w=[...bureau.candidats].sort((a,z)=>z.voix-a.voix)[0];
      return [r.annee,r.tour,w?w.nom+' ('+pct(ratio(w.voix,bureau.exprimes))+')':'—',
      nuance(w),pct(ratio(bureau.abstentions,bureau.inscrits)),n(bureau.inscrits)];
     }));
   const details=el('details','el-bureau-expand');const summary=el('summary',null,'Voir le détail des votes de ce bureau en '+latest.annee);
   details.append(summary);
   createTable(details,['Inscrits','Abstentions','Votants','Exprimés','Blancs','Nuls'],
    [[n(b.inscrits),pct(ratio(b.abstentions,b.inscrits)),n(b.votants),n(b.exprimes),n(b.blancs),n(b.nuls)]]);
   voteBar(details,b.candidats,b.exprimes);
   c.append(details);target.append(c);
  }
 }
 draw();
}
function typologies(root,state,rs){
 const latest=rs.find(r=>r.annee===2026&&Array.isArray(r.bureaux)&&r.bureaux.length)||r2026(rs)||rs[0],offices=latest?.bureaux||[];
 const p=panel(root,'Résultats du dernier candidat élu agrégés par typologie de victoire','Typologie calculée uniquement à partir des suffrages exprimés par bureau');
 const legend=el('div','el-filter-line');['Large victoire','Victoire disputée','Courte défaite','Large défaite','Sans opposition'].forEach(x=>legend.append(el('span','el-legend-item',x)));p.append(legend);
 const candidates=latest?.candidats||[];
 for(const candidate of candidates.slice(0,3)){
  section(root,candidate.nom+' — résultats par bureau',body=>{
   window.AtlasElectionPointMaps?.render(body,{
    code:state.loc?.code_insee,lat:state.loc?.latitude,lng:state.loc?.longitude,color:'#67863a'
   });
   const rows=offices.map(b=>({b,score:ratio(b.candidats.find(x=>x.nom===candidate.nom)?.voix,b.exprimes)}));
   createTable(body,['Bureau de vote','Score du candidat','Typologie'],rows.map(({b,score})=>[
    b.code,pct(score),candidates.length===1?'Sans opposition':score>=60?'Large victoire':score>=50?'Victoire disputée':score>=40?'Courte défaite':'Large défaite'
   ]));
   behavioral(body,rs);
  },candidate===candidates[0]);
 }
}
let selectedTab='commune';
function render(root,state){
 root.classList.add('election-root');
 const data=state.electionsData,rs=Array.isArray(data?.scrutins)?sorted(data.scrutins):[];
 const intro=el('div','el-top-filter');intro.append(el('span','el-tag','Municipales'));root.append(intro);
 const layout=el('div','el-layout'),nav=el('aside','el-local-nav'),body=el('div','el-election-content');
 const title=el('div','el-local-city','⌖  '+(state.loc?.commune||'Commune étudiée'));nav.append(title,el('h4',null,'COMMUNE'));
 const links=[['commune',"Résultats de l'élection municipale"],['vision',"Vision d'ensemble"],['details','Résultats détaillés'],['typologies','Résultats détaillés typologies de score']];
 let active=selectedTab;
 const area=el('div');
 function loadBureaux(){
  if(!state.loc?.code_insee||state.electionsBureauxRequest||
     state.electionsBureauxData?.statut==='disponible')return;
  const code=state.loc.code_insee;
  state.electionsBureauxRequest=(async()=>{
   let last=null;
   // Relance réseau automatique : les archives ministérielles peuvent
   // échouer momentanément lors de leur premier téléchargement.
   for(let attempt=0;attempt<2;attempt++){
    try{
     const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),68000);
     let response;
     try{response=await (window.atlasFetch||fetch)('/api/elections-bureaux?code_insee='+encodeURIComponent(code),
      {signal:ctrl.signal,headers:{Accept:'application/json'}})}
     finally{clearTimeout(timeout)}
     const data=await response.json();
     if(!response.ok||data?.statut==='indisponible')throw Error(data?.erreur||'Bureaux non disponibles');
     return data;
    }catch(error){last=error;if(attempt===0)await new Promise(resolve=>setTimeout(resolve,1200))}
   }
   return {statut:'indisponible',tours:[],erreur:String(last?.message||'Bureaux indisponibles')};
  })().then(data=>{
   if(state.loc?.code_insee!==code)return;
   state.electionsBureauxData=data;
   for(const entry of data?.tours||[]){
    const round=rs.find(r=>r.annee===entry.annee&&r.tour===entry.tour);
    if(round&&Array.isArray(entry.bureaux)&&entry.bureaux.length)round.bureaux=entry.bureaux;
   }
   window.dispatchEvent(new Event('atlas:elections-bureaux-updated'));
  }).finally(()=>{state.electionsBureauxRequest=null});
 }
 function draw(){
  area.replaceChildren();
  if(!rs.length){
   const p=panel(area,'Résultats municipaux officiels',null);
   const message=data?.statut==='indisponible'
     ?(data.raison||data.erreur||'Les résultats officiels ne sont pas disponibles pour cette commune.')
     :'Récupération des résultats municipaux du ministère de l’Intérieur en cours…';
   p.append(el('p','el-muted',message));
   if(data?.statut==='indisponible')p.append(makeBtn('Réessayer les résultats','el-choice',
    ()=>window.dispatchEvent(new Event('atlas:elections-retry'))));
   return;
  }
  if(active!=='commune'&&!rs.some(r=>r.annee===2026&&Array.isArray(r.bureaux)&&r.bureaux.length)){
   const p=panel(area,'Résultats par bureau de vote',null);
   const unavailable=state.electionsBureauxData?.statut==='indisponible';
   p.append(el('p','el-muted',unavailable?
     (state.electionsBureauxData?.erreur||'Aucune donnée vérifiée par bureau disponible pour cette commune.'):
     'Chargement des bureaux de vote officiels du ministère de l’Intérieur (2026)…'));
   if(!state.electionsBureauxData&&!state.electionsBureauxRequest)loadBureaux();
   if(unavailable)p.append(makeBtn('Réessayer les bureaux','el-choice',()=>{
    state.electionsBureauxData=null;loadBureaux();draw();
   }));
   return;
  }
  if(active==='commune')commune(area,state,rs);
  if(active==='vision')bureauOverview(area,state,rs);
  if(active==='details')bureauDetailed(area,rs);
  if(active==='typologies')typologies(area,state,rs);
 }
 for(const [id,name] of links){
  if(id==='vision')nav.append(el('h4',null,'BUREAU DE VOTE'));
  const b=makeBtn(name,'el-local-button'+(id===active?' active':''));
  b.onclick=()=>{active=id;selectedTab=id;nav.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));if(id!=='commune'&&!rs.some(r=>r.annee===2026&&Array.isArray(r.bureaux)&&r.bureaux.length))loadBureaux();draw()};
  nav.append(b);
 }
 body.append(area);layout.append(nav,body);root.append(layout);
 const foot=el('div','el-foot');
 foot.append(el('p',null,'Sources : ministère de l’Intérieur, résultats des élections municipales, fichiers officiels diffusés sur data.gouv.fr. Couverture et définition des bureaux susceptibles de varier entre les années.'));
 if(data?.sources)for(const source of data.sources){const a=el('a',null,'Municipales '+source.annee+' T'+source.tour);a.href=source.url;a.target='_blank';a.rel='noopener noreferrer';foot.append(a)}
 root.append(foot);
 draw();
 return true;
}
window.AtlasElectionsPage={
 render,
 renderForSummary(root,state,subpart){
  const before=selectedTab;
  selectedTab={municipales:'commune',bureaux:'vision',comportements:'commune',
   candidats:'commune',portrait:'commune',details:'details',typologies:'typologies'}[subpart]||'commune';
  try{return render(root,state)}finally{selectedTab=before}
 }
};
})();