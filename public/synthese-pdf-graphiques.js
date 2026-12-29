'use strict';
/* Atlas — graphiques de la Synthèse des données (PDF UNIQUEMENT).
 * Les valeurs sont exclusivement celles chargées depuis les jeux officiels.
 * Aucune donnée fictive, aucun effet sur le site, Word ou note de synthèse.
 * Les illustrations sont des SVG autonomes que l'export convertit en PNG.
 */
(function(root){
 const finite=n=>typeof n==='number'&&Number.isFinite(n);
 const nonneg=n=>finite(n)&&n>=0;
 const nb=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0});
 const dec=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});
 const num=n=>finite(n)?nb.format(n):'—';
 const arrondi=n=>finite(n)?Math.round(n*10)/10||0:n;
 const pct=n=>finite(n)?dec.format(n)+' %':'—';
 const trimmed=(s,max=46)=>{
  const t=String(s??'').trim();
  return t.length>max?t.slice(0,max-1)+'…':t;
 };
 const bar=(title,rows,opts={})=>{
  const valid=(rows||[]).filter(r=>r&&nonneg(r.value)&&r.label).slice(0,12);
  return valid.length?{kind:'bars',title,rows:valid,
   unit:opts.unit||'',subtitle:opts.subtitle||'',color:opts.color||'#0e7346'}:null;
 };
 const asList=specs=>specs.filter(Boolean);
 const movementOrigins=(state)=>{
  const flow=state?.migrationsData?.statut==='disponible'?state.migrationsData:null;
  const det=state?.migrationsDetail?.statut==='disponible'?state.migrationsDetail:null;
  const listed=Array.isArray(flow?.origines)?flow.origines:[];
  if(listed.some(x=>nonneg(x.valeur)&&x.valeur>0))
   return listed.filter(x=>nonneg(x.valeur)&&x.valeur>0).sort((a,b)=>b.valeur-a.valeur);
  return Object.entries(det?.profilsParOrigine||{}).filter(([k,v])=>k!==state.loc?.code_insee&&nonneg(v?.total)&&v.total>0)
   .map(([code,v])=>({code,nom:code==='99999'?'Étranger':det.noms?.[code]||'Commune '+code,valeur:v.total}))
   .sort((a,b)=>b.valeur-a.valeur);
 };
 const migrationDistributions=(detail,type)=>
  Array.isArray(detail?.mobiles?.distributions?.[type])?
   detail.mobiles.distributions[type].filter(x=>nonneg(x.valeur)).sort((a,b)=>b.valeur-a.valeur):[];
 function migrations(sub,state){
  const detail=state?.migrationsDetail?.statut==='disponible'?state.migrationsDetail:null;
  const melodi=state?.migrationsMelodi?.statut==='disponible'?state.migrationsMelodi:null;
  const flow=state?.migrationsData?.statut==='disponible'?state.migrationsData:null;
  const moved=finite(detail?.mobiles?.total)?detail.mobiles.total:melodi?.mobiles;
  const stayed=finite(detail?.memeLogement)?detail.memeLogement:melodi?.memeLogement;
  const intra=finite(detail?.intra)?detail.intra:melodi?.intra;
  const arrivals=finite(flow?.entrants)?flow.entrants:
   (finite(detail?.mobiles?.total)&&finite(detail?.intra)?detail.mobiles.total-detail.intra:melodi?.entrants);
  const city=state?.loc?.commune||'la commune';
  if(sub==='mobilite')return asList([bar('Mobilité résidentielle — '+city,[
   {label:'Même logement',value:stayed},
   {label:'A changé de logement',value:moved},
   {label:'Mobilité dans la commune',value:intra},
   {label:'Arrivées d’autres communes',value:arrivals}
  ],{unit:'personnes',subtitle:'INSEE — recensement 2023 ; exploitations non cumulables'})]);
  if(sub==='profils'){
   return asList([
    ['csp','Catégories socioprofessionnelles'],
    ['age','Âge de la personne de référence'],
    ['occupation','Statut d’occupation du logement'],
    ['menage','Taille du ménage']
   ].map(([key,title])=>bar(title+' — personnes mobiles',
    migrationDistributions(detail,key).map(x=>({label:x.label,value:x.valeur})),
    {unit:'personnes',subtitle:'INSEE — MIGCOM 2023, détail des personnes mobiles'})));
  }
  const origins=movementOrigins(state);
  if(sub==='mouvements'||sub==='classement'){
   const values=[...(nonneg(intra)?[{label:city+' — mobilité interne',value:intra}]:[]),
    ...origins.map(x=>({label:x.nom,value:x.valeur}))].sort((a,b)=>b.value-a.value);
   return asList([bar(sub==='classement'?'Principaux mouvements résidentiels':'Mobilités internes et entrantes',
    values.slice(0,10),{unit:'personnes',subtitle:'INSEE — flux intercommunaux / MIGCOM selon disponibilité'})]);
  }
  if(sub==='selection'){
   const first=origins[0];
   const p=first&&detail?.profilsParOrigine?.[first.code];
   if(!p)return [];
   return asList([bar('Profil des arrivants depuis '+first.nom,
    (p.distributions?.csp||[]).filter(x=>nonneg(x.valeur))
     .map(x=>({label:x.label,value:x.valeur})),{unit:'personnes',
     subtitle:'INSEE — groupe le plus représenté dans les mouvements sélectionnables'})]);
  }
  if(sub==='provenances')return asList([bar('Principales communes de provenance — '+city,
   origins.slice(0,10).map(x=>({label:x.nom,value:x.valeur})),
   {unit:'personnes',subtitle:'INSEE — 10 principaux flux entrants disponibles'})]);
  return [];
 }
 function electionRounds(state){
  const a=state?.electionsData?.scrutins;
  return Array.isArray(a)?a.filter(x=>Number.isInteger(x.annee)&&Number.isInteger(x.tour))
   .sort((x,y)=>y.annee-x.annee||y.tour-x.tour):[];
 }
 const share=(a,b)=>finite(a)&&finite(b)&&b>0?a/b*100:null;
 const lastWithCandidates=rounds=>rounds.find(r=>Array.isArray(r.candidats)&&r.candidats.length&&nonneg(r.exprimes));
 const voters=(rounds)=>rounds.flatMap(r=>(r?.bureaux||[]).map(b=>({...b,annee:r.annee,tour:r.tour})));
 function personaRows(rows,labels,title){
  const valid=(Array.isArray(rows)?rows:[]).map((r,i)=>({...r,label:r?.label||labels?.[i]||'Catégorie '+(i+1)}))
   .filter(x=>nonneg(x?.value));
  if(!valid.length)return null;
  const represented=[...valid].sort((a,b)=>b.value-a.value)[0];
  const dynamic=[...valid].filter(x=>finite(x.change)).sort((a,b)=>b.change-a.change)[0]||null;
  return {kind:'persona',title,represented:{
   label:represented.label,value:represented.value,share:represented.share,change:represented.change},
   dynamic:dynamic?{label:dynamic.label,value:dynamic.value,share:dynamic.share,change:dynamic.change}:null};
 }
 function persona(state){
  const pop=state?.populationData?.sections||{};
  const employed=state?.employmentData?.sections||{};
  const other=state?.electionsPersona||{};
  return asList([
   personaRows(pop.ages?.commune?.rows,
    ['Moins de 15 ans','15 à 24 ans','25 à 39 ans','40 à 54 ans','55 à 64 ans','65 à 79 ans','80 ans et plus'],
    'Population par tranche d’âge'),
   personaRows(pop.csp?.commune?.rows,
    ['Agriculteurs exploitants','Artisans / commerçants','Cadres','Professions intermédiaires','Employés','Ouvriers','Retraités','Autres sans activité'],
    'Population par catégorie socioprofessionnelle'),
   personaRows(other.diplomes?.rows,null,'Population par niveau de diplôme'),
   personaRows(employed.activite?.commune?.rows,
    ['Actifs occupés','Chômeurs','Inactifs'],'Activité des 15–64 ans'),
   personaRows(other.occupation?.rows,null,'Résidences principales / statut d’occupation'),
   personaRows(other.anciennete?.rows,null,'Résidences principales / ancienneté d’emménagement')
  ]);
 }
 function elections(sub,state){
  if(sub==='portrait')return persona(state);
  const rounds=electionRounds(state);
  const latest=lastWithCandidates(rounds);
  if(sub==='municipales'||sub==='candidats'){
   if(!latest)return [];
   return asList([bar('Municipales '+latest.annee+' — tour '+latest.tour,
    [...latest.candidats].filter(c=>nonneg(c.voix)).sort((a,b)=>b.voix-a.voix)
     .slice(0,10).map(c=>({label:c.nom||c.nuance||'Candidat',
      value:share(c.voix,latest.exprimes)})),
    {unit:'% des exprimés',subtitle:'Ministère de l’Intérieur — voix / suffrages exprimés'})]);
  }
  if(sub==='comportements'){
   return asList([bar('Abstention aux élections municipales',
    rounds.filter(r=>nonneg(r.abstentions)&&nonneg(r.inscrits)&&r.inscrits>0).slice(0,10)
     .map(r=>({label:r.annee+' — tour '+r.tour,
      value:share(r.abstentions,r.inscrits)})),
    {unit:'% des inscrits',subtitle:'Ministère de l’Intérieur — abstentions / inscrits'})]);
  }
  const withOffices=rounds.find(r=>Array.isArray(r.bureaux)&&r.bureaux.length);
  const offices=withOffices?.bureaux||[];
  if(sub==='bureaux'){
   return asList([bar('Abstention par bureau de vote',
    [...offices].filter(b=>nonneg(b.abstentions)&&nonneg(b.inscrits)&&b.inscrits>0)
     .sort((a,b)=>share(b.abstentions,b.inscrits)-share(a.abstentions,a.inscrits))
     .slice(0,10).map(b=>({label:'Bureau '+b.code,value:share(b.abstentions,b.inscrits)})),
    {unit:'% des inscrits',subtitle:'Ministère de l’Intérieur — bureaux réellement publiés'})]);
  }
  if(sub==='details'){
   return asList([bar('Participation — bureaux de vote',
    [...offices].filter(b=>nonneg(b.inscrits)&&nonneg(b.abstentions)&&b.inscrits>0)
     .sort((a,b)=>a.code.localeCompare(b.code)).slice(0,10)
     .map(b=>({label:'Bureau '+b.code,value:100-share(b.abstentions,b.inscrits)})),
    {unit:'% des inscrits',subtitle:'Ministère de l’Intérieur — participation par bureau'})]);
  }
  if(sub==='typologies'){
   const margins=offices.flatMap(b=>{
    const candidates=[...(b.candidats||[])].filter(c=>nonneg(c.voix)).sort((a,z)=>z.voix-a.voix);
    if(candidates.length<2||!nonneg(b.exprimes)||b.exprimes===0)return [];
    return [{label:'Bureau '+b.code,value:share(candidates[0].voix-candidates[1].voix,b.exprimes)}];
   }).sort((a,b)=>b.value-a.value).slice(0,10);
   return asList([bar('Écart entre les deux premières listes par bureau',margins,
    {unit:'points de suffrages exprimés',subtitle:'Ministère de l’Intérieur — écarts observés, sans interpolation'})]);
  }
  return [];
 }
 function equipements(sub,state){
  const data=state?.equipementsBpeData;
  if(data?.statut!=='disponible'||!Array.isArray(data.domains))return [];
  if(sub==='repartition'){
   return asList([bar('Équipements par domaine — '+(state?.loc?.commune||'commune'),
    data.domains.filter(d=>nonneg(d.count)).map(d=>({label:d.label,value:d.count})),
    {unit:'équipements',subtitle:'INSEE — Base permanente des équipements 2025'})]);
  }
  if(sub==='structurants'){
   return asList(data.domains.filter(d=>nonneg(d.count)&&d.count>0).map(d=>{
    // Exactement trois premiers types par domaine, triés par effectif réel.
    const top=(d.types||[]).filter(t=>nonneg(t.count)&&t.count>0)
     .sort((a,b)=>b.count-a.count).slice(0,3);
    return bar(d.label+' — trois premiers équipements',top.map(t=>({label:t.label,value:t.count})),
     {unit:'équipements',subtitle:'INSEE — BPE 2025, classement par nombre d’équipements'});
   }));
  }
  return [];
 }
 function build(group,sub,state){
  if(group==='migrations')return migrations(sub,state);
  if(group==='elections')return elections(sub,state);
  if(group==='equipements')return equipements(sub,state);
  return [];
 }
 const NS='http://www.w3.org/2000/svg';
 function make(tag,attrs={},text){
  const node=document.createElementNS(NS,tag);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
  if(text!==undefined)node.textContent=String(text);
  return node;
 }
 const drawText=(svg,x,y,text,attrs={})=>{
  svg.append(make('text',{x,y,fill:'#1f3848','font-size':16,'font-family':'Arial, sans-serif',...attrs},text));
 };
 function draw(spec){
  if(!spec||!['bars','persona'].includes(spec.kind))return null;
  const rows=spec.kind==='persona'?[]:(spec.rows||[]).slice(0,12);
  const width=960,height=spec.kind==='persona'?285:Math.max(210,108+rows.length*44);
  const svg=make('svg',{xmlns:NS,viewBox:'0 0 '+width+' '+height,width,height,role:'img',
   'aria-label':'Graphique Atlas : '+spec.title});
  svg.append(make('rect',{x:0,y:0,width,height,rx:14,fill:'#ffffff',stroke:'#eaeef2'}));
  svg.append(make('rect',{x:0,y:0,width:7,height,fill:'#0e7346'}));
  drawText(svg,25,36,trimmed(spec.title,83),{'font-size':22,'font-weight':700});
  if(spec.subtitle)drawText(svg,25,64,trimmed(spec.subtitle,100),{'font-size':12,fill:'#586d7c'});
  if(spec.kind==='persona'){
   const tiles=[
    {label:'CATÉGORIE LA PLUS REPRÉSENTÉE',item:spec.represented,color:'#0e7346'},
    {label:'CATÉGORIE LA PLUS DYNAMIQUE',item:spec.dynamic,color:'#086ea2'}
   ];
   tiles.forEach((tile,i)=>{
    const x=24+i*458,y=84;
    svg.append(make('rect',{x,y,width:445,height:164,rx:13,fill:'#ffffff',stroke:'#e8edf1'}));
    drawText(svg,x+18,y+28,tile.label,{'font-size':12,'font-weight':700,fill:tile.color});
    if(!tile.item){drawText(svg,x+18,y+88,'Évolution non disponible',{'font-size':15});return}
    drawText(svg,x+18,y+67,trimmed(tile.item.label,38),{'font-size':17,'font-weight':700});
    if(i===0){
     drawText(svg,x+18,y+105,num(tile.item.value)+' personnes',{'font-size':20,'font-weight':700,fill:tile.color});
     drawText(svg,x+18,y+136,'Part : '+pct(tile.item.share),{'font-size':14});
    }else{
     drawText(svg,x+18,y+105,(arrondi(tile.item.change)>0?'+':'')+pct(arrondi(tile.item.change))+' d’évolution',
      {'font-size':20,'font-weight':700,fill:tile.color});
     drawText(svg,x+18,y+136,'Effectif : '+num(tile.item.value),{'font-size':14});
    }
   });
   return svg;
  }
  const max=Math.max(1,...rows.map(x=>x.value));
  for(let i=0;i<rows.length;i++){
   const r=rows[i],y=93+i*44;
   drawText(svg,24,y+17,trimmed(r.label,40),{'font-size':14});
   svg.append(make('rect',{x:355,y:y+4,width:446,height:18,rx:9,fill:'#f2f6f9'}));
   svg.append(make('rect',{x:355,y:y+4,width:Math.max(r.value===0?0:3,446*r.value/max),height:18,rx:9,
    fill:spec.color||'#0e7346'}));
   const label=spec.unit.startsWith('%')||spec.unit.startsWith('points')?pct(r.value):num(r.value);
   drawText(svg,818,y+18,label,{'font-size':15,'font-weight':700,fill:'#193242'});
  }
  drawText(svg,24,height-17,trimmed(spec.unit||'',100),{'font-size':12,fill:'#506573'});
  return svg;
 }
 const source=id=>({
  migrations:'Source : INSEE — Recensement 2023, flux migratoires MIG1 / MIGCOM suivant les données effectivement disponibles. Les exploitations ne sont pas cumulées.',
  elections:'Sources : Ministère de l’Intérieur (résultats municipaux), INSEE RP 2023 (portrait sociodémographique). La structure sociale n’implique aucune préférence électorale individuelle.',
  equipements:'Source : INSEE — Base permanente des équipements 2025. Répartition communale par domaine et trois types les plus nombreux de chaque catégorie.'
 })[id]||'';
 root.AtlasSyntheseGraphiquesPdf={build,draw,source,personaRows};
})(window);
