'use strict';
/* Note de synthèse résidentielle Atlas - A4, 5 pages, données vérifiées par les API existantes.
 * Aucun score ni prix de sortie inventé : observations et réserves sont explicites.
 */
const PDFDocument=require('pdfkit');
const P={navy:'#4e2328',navyDark:'#3b1a1e',blue:'#6c5147',sky:'#f7f4ef',
 pink:'#ad5942',text:'#52272c',muted:'#73584d',line:'#efebe4',white:'#ffffff',
 teal:'#586e3b',pale:'#fdfaf6',amber:'#a36a32'};
const W=595.28,H=841.89,M=44,INNER=W-M*2;
const safe=(v,length=140)=>String(v??'').replace(/[\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim().slice(0,length);
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const number=v=>finite(v)?new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0}).format(v):'N/D';
const decimal=v=>finite(v)?new Intl.NumberFormat('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1}).format(v):'N/D';
const percent=v=>finite(v)?decimal(v)+' %':'N/D';
const variation=v=>{if(!finite(v))return 'N/D';v=Math.round(v*10)/10||0;return (v>0?'+':'')+percent(v)};
const price=v=>finite(v)?number(Math.round(v))+' €':'N/D';
const bounded=(x,min,max)=>Math.min(max,Math.max(min,x));
const n=v=>finite(v)?v:null;
function validate(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Object.assign(Error('Entrée invalide'),{status:400});
 if(!/^(44|85)[0-9]{3}$/.test(input.code_insee||''))throw Object.assign(Error('Commune hors périmètre'),{status:422});
 const x=input.metrics;
 if(!x||typeof x!=='object'||Array.isArray(x))throw Object.assign(Error('Indicateurs manquants'),{status:400});
 const limit=v=>{if(Array.isArray(v)){if(v.length>50)throw Object.assign(Error('Série trop longue'),{status:413});v.forEach(limit)}
   else if(v&&typeof v==='object'){if(Object.keys(v).length>45)throw Object.assign(Error('Structure trop profonde'),{status:413});Object.values(v).forEach(limit)}
   else if(typeof v==='string'&&v.length>300)throw Object.assign(Error('Texte trop long'),{status:413})};
 limit(x);
 return {code:safe(input.code_insee,5),address:safe(input.address,190),commune:safe(input.commune,110),
  epci:safe(input.epci,110),date:safe(input.date,20)||new Date().toISOString().slice(0,10),m:x};
}
function generate(input){
 const v=validate(input);
 const {m}=v;
 const pop=m.population||{},families=m.households||{},housing=m.housing||{},
  income=m.income||{},permits=m.permits||{},dvf=m.dvf||{},rents=m.rents||{},equips=m.equipements||{};
 const trend=Array.isArray(pop.commune)?pop.commune.filter(x=>Number.isInteger(x.year)&&finite(x.value)&&x.value>0).sort((a,b)=>a.year-b.year):[];
 const epciTrend=Array.isArray(pop.epci)?pop.epci.filter(x=>Number.isInteger(x.year)&&finite(x.value)&&x.value>0).sort((a,b)=>a.year-b.year):[];
 const popNow=trend.length?trend[trend.length-1]:null;
 const popThen=trend.length>1?trend.find(x=>x.year===popNow.year-5)||trend.find(x=>x.year===popNow.year-6)||trend[trend.length-2]:null;
 const growth=popNow&&popThen&&popNow.year>popThen.year?100*(popNow.value/popThen.value-1):null;
 const hTotal=n(families.total),one=n(families.onePersonShare),familial=n(families.familyShare);
 const hCount=n(housing.total),vacancy=n(housing.vacancyShare),second=n(housing.secondaryShare),
  apartments=n(housing.apartmentShare),owners=n(housing.ownerShare);
 const median=n(income.medianAnnual);
 const hYear=Number.isInteger(families.year)?String(families.year):'non indiqué';
 const housingYear=Number.isInteger(housing.year)?String(housing.year):'non indiqué';
 const incomeYear=Number.isInteger(income.year)?String(income.year):'non indiqué';
 const rentYear=Number.isInteger(rents.year)?String(rents.year):'non indiqué';
 const permitItems=Array.isArray(permits.years)?permits.years.filter(x=>Number.isInteger(x.year)&&x.year>=2010&&x.year<=2030&&finite(x.count)&&x.count>=0).sort((a,b)=>a.year-b.year).slice(-3):[];
 const lastClosedYear=new Date().getFullYear()-1;
 const fullPeriod=permitItems.length===3&&permitItems.every((x,i)=>x.year===lastClosedYear-2+i);
 const permitsAvg=fullPeriod?permitItems.reduce((sum,x)=>sum+x.count,0)/3:null;
 const apt=dvf.apartments||{},house=dvf.houses||{};
 function validMedian(t){return finite(t.median)&&t.median>=400&&t.median<=25000&&Number.isInteger(t.count)&&t.count>=5}
 const aptMedian=validMedian(apt)?apt.median:null,houseMedian=validMedian(house)?house.median:null;
 const rental=finite(rents.apartments)&&rents.apartments>0?rents.apartments:null;
 const insights=[];
 if(finite(growth))insights.push((growth>1.5?'La population progresse':growth< -1.5?'La population recule':'La population est relativement stable')+
  ' entre '+popThen.year+' et '+popNow.year+' ('+variation(growth)+').');
 if(finite(one))insights.push('Les ménages d’une personne représentent '+percent(one)+' des ménages (INSEE, '+hYear+').');
 if(finite(vacancy))insights.push('La vacance représente '+percent(vacancy)+' du parc de logements (INSEE, '+housingYear+').');
 if(fullPeriod)insights.push('Le nombre de logements autorisés sur '+permitItems[0].year+'-'+permitItems[2].year+
  ' est en moyenne de '+number(Math.round(permitsAvg))+' par an, sans préjuger des livraisons.');
 if(!insights.length)insights.push('Les sources démographiques et immobilières n’ont pas fourni suffisamment de valeurs pour une lecture automatique fiable.');
 const limitNotes=[];
 if(!finite(median))limitNotes.push('Solvabilité : revenu médian indisponible.');
 if(!finite(vacancy))limitNotes.push('Vacance : part communale indisponible.');
 if(!finite(aptMedian)&&!finite(houseMedian))limitNotes.push('DVF : échantillon absent ou inférieur à 5 ventes par segment.');
 if(!fullPeriod)limitNotes.push('Construction : série complète de trois années non disponible.');
 const opinion={
  opportunities:[],
  cautions:[]
 };
 if(finite(growth)&&growth>2)opinion.opportunities.push('Croissance démographique observée : approfondir la demande résidentielle.');
 if(finite(one)&&one>=38)opinion.opportunities.push('Part notable de personnes seules : étudier les petites typologies.');
 if(finite(apartments)&&apartments>50)opinion.opportunities.push('Parc collectif déjà implanté : analyser le positionnement de logements neufs.');
 if(finite(second)&&second>=25)opinion.cautions.push('Résidences secondaires nombreuses : distinguer marché permanent et marché d’agrément.');
 if(finite(vacancy)&&vacancy>=9)opinion.cautions.push('Vacance relativement élevée : rechercher les causes et les secteurs concernés.');
 if(finite(growth)&&growth< -2)opinion.cautions.push('Recul démographique constaté : confirmer la profondeur de la demande.');
 if((apt.count>0&&!validMedian(apt))||(house.count>0&&!validMedian(house)))
  opinion.cautions.push('Faibles volumes DVF dans au moins un segment : ne pas extrapoler les prix.');
 if(!opinion.opportunities.length)opinion.opportunities.push('Aucune opportunité forte ne peut être déduite des indicateurs disponibles seuls.');
 if(!opinion.cautions.length)opinion.cautions.push('Les indicateurs communaux ne remplacent pas une étude de concurrence et de solvabilité.');
 const document=new PDFDocument({size:'A4',margin:0,compress:true,
  info:{Title:'Atlas - Note de synthèse - '+(v.commune||v.code),
  Author:'Atlas',Subject:'Marché résidentiel communal - note automatique'}});
 const chunks=[];
 return new Promise((resolve,reject)=>{
  document.on('data',x=>chunks.push(x));document.on('end',()=>resolve(Buffer.concat(chunks)));document.on('error',reject);
  const doc=document;
  function text(value,x,y,width,options={}){
   doc.font(options.bold?'Helvetica-Bold':'Helvetica').fontSize(options.size||9)
    .fillColor(options.color||P.text).text(safe(value,1400),x,y,{width,
     lineGap:options.gap??3,align:options.align||'left',
     height:options.height,ellipsis:true});
  }
  function line(x1,y,x2,color=P.line){doc.strokeColor(color).lineWidth(.8).moveTo(x1,y).lineTo(x2,y).stroke()}
  function label(value,x,y,width,accent=P.muted){text(value.toUpperCase(),x,y,width,{size:8,color:accent,bold:true})}
  function section(value,y){doc.rect(M,y,4,19).fill(P.pink);text(value,M+12,y-1,INNER-12,{size:14,color:P.navy,bold:true})}
  function header(page,title,subtitle){
   doc.rect(0,0,W,96).fill(P.navyDark);
   doc.rect(M,19,32,3).fill(P.pink);
   text('Atlas',M,28,INNER,{size:10,color:P.white,bold:true});
   text('NOTE DE SYNTHÈSE  /  '+String(page).padStart(2,'0'),M,52,INNER,{size:10,color:'#d3bda4'});
   text(title,M,115,INNER,{size:23,color:P.navyDark,bold:true});
   text(subtitle,M,150,INNER,{size:9,color:P.muted});
   line(M,177,W-M);
  }
  function footer(page){
   line(M,791,W-M);
   text('Atlas  |  '+v.code+'  |  '+v.date,M,801,INNER-60,{size:7,color:P.muted});
   text(page+' / 5',W-M-65,801,65,{size:7,color:P.muted,align:'right'});
  }
  function box(x,y,w,h,fill=P.pale){doc.roundedRect(x,y,w,h,10).fill(fill)}
  function kpi(x,y,w,h,labelText,value,foot){
   box(x,y,w,h,P.pale);label(labelText,x+12,y+10,w-24,P.muted);
   text(value,x+12,y+32,w-24,{size:18,color:P.navyDark,bold:true,height:24});
   text(foot,x+12,y+h-21,w-24,{size:7,color:P.muted,height:15});
  }
  function para(value,y,x=M,width=INNER,h=55,options={}){
   text(value,x,y,width,{size:options.size||9.5,color:options.color||P.text,
    height:h,gap:options.gap||3,bold:options.bold||false});
  }
  function bullet(value,y,x=M,width=INNER){
   doc.circle(x+4,y+6,3).fill(P.blue);
   para(value,y,x+15,width-15,44,{size:9.2});
  }
  function stackedBar(y,parts){
   const valid=parts.filter(p=>finite(p.value)&&p.value>=0);
   const total=valid.reduce((sum,p)=>sum+p.value,0);
   if(!total)return;
   let x=M;const w=INNER;
   for(const p of valid){const width=w*p.value/total;if(width>0.4)doc.rect(x,y,width,14).fill(p.color);x+=width}
  }
  function sourceFoot(textValue,y){text('SOURCE  '+textValue,M,y,INNER,{size:7,color:P.muted,height:17})}
  function lineChart(curves,y,h){
   const series=curves.filter(c=>c.values&&c.values.length>1);
   if(!series.length){box(M,y,INNER,h,'#fdfaf6');para('Série de comparaison non disponible.',y+20,M+15,INNER-30,30);return}
   const x0=M+24,x1=W-M-14,top=y+18,bottom=y+h-37;
   const years=[...new Set(series.flatMap(c=>c.values.map(p=>p.year)))].sort((a,b)=>a-b);
   if(years.length<2)return;
   const first=years[0],last=years[years.length-1];
   const pairs=series.map(c=>{
    const ref=c.values.find(p=>p.year===first);if(!ref)return {...c,points:[]};
    return {...c,points:c.values.filter(p=>p.year>=first&&p.year<=last).map(p=>({year:p.year,value:p.value/ref.value*100}))};
   });
   const vals=pairs.flatMap(c=>c.points.map(p=>p.value)),vmin=Math.min(90,...vals),vmax=Math.max(110,...vals);
   for(let t=0;t<=3;t++){const yy=top+(bottom-top)*t/3;line(x0,yy,x1,'#f3efe9');
    text(decimal(vmax-(vmax-vmin)*t/3),M,yy-5,25,{size:6.5,color:P.muted})}
   pairs.forEach(c=>{const points=c.points;doc.strokeColor(c.color).lineWidth(2.5);
    points.forEach((p,i)=>{const xx=x0+(p.year-first)/(last-first)*(x1-x0);
     const yy=bottom-(p.value-vmin)/(vmax-vmin)*(bottom-top);
     if(!i)doc.moveTo(xx,yy);else doc.lineTo(xx,yy);});
    if(points.length>1)doc.stroke();
   });
   text(String(first),x0,bottom+8,60,{size:7,color:P.muted});
   text(String(last),x1-60,bottom+8,60,{size:7,color:P.muted,align:'right'});
  }
  // PAGE 1 / résumé exécutif
  header(1,'Marché immobilier résidentiel',v.address||v.commune||'Analyse territoriale');
  text((v.commune||'Commune')+'  |  '+(v.epci||'EPCI non renseigné'),M,192,INNER,{size:11,bold:true,color:P.navy});
  const gap=10,cw=(INNER-2*gap)/3;
  const cards=[
   ['Population',popNow?number(popNow.value):'N/D',popNow?'INSEE '+popNow.year:'INSEE'],
   ['Évolution population',variation(growth),popThen&&popNow?popThen.year+'–'+popNow.year:'Période manquante'],
   ['Ménages',number(hTotal),'INSEE '+hYear],
   ['Niveau de vie médian',price(median),'FiLoSoFi '+incomeYear+' / UC / an'],
   ['Parc de logements',number(hCount),'INSEE '+housingYear],
   ['Logements autorisés/an',permitsAvg!==null?number(Math.round(permitsAvg)):'N/D',fullPeriod?permitItems[0].year+'–'+permitItems[2].year:'3 ans requis']
  ];
  cards.forEach((c,i)=>kpi(M+(i%3)*(cw+gap),226+Math.floor(i/3)*102,cw,91,...c));
  section('Les principaux enseignements',448);
  insights.slice(0,3).forEach((value,i)=>bullet(value,484+i*58));
  section('Points de vigilance',669);
  const note=limitNotes.slice(0,2).join('  ')||'Les chiffres ci-dessus décrivent des tendances communales, pas une opération ou une parcelle.';
  para(note,702,M,INNER,58,{size:9});
  sourceFoot('INSEE RP '+housingYear+', FiLoSoFi '+incomeYear+', SDES Sitadel et données communales disponibles.',754);
  footer(1);
  // PAGE 2 / demande et solvabilité
  doc.addPage();header(2,'Demande résidentielle et solvabilité','Évolution de la population, structure des ménages, revenus');
  section('Trajectoire démographique',197);
  label('Commune : '+(v.commune||v.code),M+2,229,290,P.blue);
  const comparable=trend.filter(x=>epciTrend.some(e=>e.year===x.year));
  const drawCurves=[];
  if(trend.length>=2)drawCurves.push({values:comparable.length>=2?comparable:trend,color:P.blue});
  const compare=epciTrend.filter(x=>(comparable.length>=2?comparable:trend).some(p=>p.year===x.year));
  if(compare.length>=2)drawCurves.push({values:compare,color:P.pink});
  lineChart(drawCurves,249,188);
  doc.circle(M+11,449,4).fill(P.blue);text('Commune',M+21,441,110,{size:8});
  doc.circle(M+135,449,4).fill(P.pink);text('EPCI (si disponible)',M+146,441,210,{size:8});
  para('Comparaison en indice 100 à la première année commune. Les effectifs absolus ne sont pas directement comparables.',474,M,INNER,31,{size:8,color:P.muted});
  section('Composition des ménages',524);
  const hhLine=finite(one)?'Personnes seules : '+percent(one)+' du total':'Part des personnes seules : indisponible';
  const ffLine=finite(familial)?'Ménages avec famille : '+percent(familial)+' du total':'Part des ménages avec famille : indisponible';
  para(hhLine,557,M,INNER,22,{bold:true});para(ffLine,582,M,INNER,22);
  if(finite(one)&&finite(familial)&&one+familial<=100.2)stackedBar(612,[
   {value:one,color:P.blue},{value:familial,color:P.pink},{value:Math.max(0,100-one-familial),color:'#d1baa2'}]);
  section('Niveau de vie disponible',653);
  para('Médiane annuelle par unité de consommation : '+price(median)+'.',682,M,INNER,25,{bold:true});
  para('Cette médiane n’est pas un budget d’achat ni un revenu mensuel par ménage. Le financement dépend notamment des prix de sortie, des taux, de l’apport et de la composition familiale.',711,M,INNER,57,{size:8.7});
  sourceFoot('INSEE - ménages '+hYear+' ; FiLoSoFi '+incomeYear+'.',768);footer(2);
  // PAGE 3 / offre
  doc.addPage();header(3,'Offre de logements et construction','Parc existant et dynamique des autorisations');
  section('Structure du parc existant',197);
  const metrics=[
   ['Appartements',apartments],['Logements vacants',vacancy],
   ['Résidences secondaires',second],['Propriétaires occupants',owners]];
  const startX=M,miniGap=10,miniW=(INNER-miniGap)/2;
  metrics.forEach(([lab,val],i)=>kpi(startX+(i%2)*(miniW+miniGap),229+Math.floor(i/2)*94,
   miniW,80,lab,percent(val),'INSEE '+housingYear));
  para('Lecture : ces taux caractérisent l’ensemble du parc communal ; ils ne renseignent pas la commercialisation d’un programme neuf.',423,M,INNER,45,{size:8.8});
  section('Construction neuve : logements autorisés',486);
  if(permitItems.length){
   const x0=M+55,w=INNER-100,y=526,base=645;
   const max=Math.max(1,...permitItems.map(x=>x.count));
   permitItems.forEach((entry,i)=>{
    const bw=Math.min(75,w/(permitItems.length*2.7));
    const xx=x0+(i+.5)*(w/permitItems.length)-bw/2;
    const barHeight=(entry.count/max)*100;
    if(barHeight>=1)doc.roundedRect(xx,base-barHeight,bw,barHeight,4).fill(P.blue);
    text(number(entry.count),xx-8,base-barHeight-21,bw+16,{size:9,bold:true,align:'center'});
    text(String(entry.year),xx-10,base+9,bw+20,{size:9,align:'center'});
   });
  }else{box(M,528,INNER,118);para('Série Sitadel indisponible ou en cours de chargement.',552,M+17,INNER-34,35);}
  para(fullPeriod?'Moyenne des trois années affichées : '+number(Math.round(permitsAvg))+
   ' logements autorisés par an.':'Une moyenne sur trois années complètes ne peut être calculée.',684,M,INNER,30,{bold:true});
  para('Les permis autorisés ne sont pas les logements commencés ou livrés. Vérifier le rythme des mises en chantier et l’offre neuve concurrente avant toute programmation.',717,M,INNER,42,{size:8.8});
  sourceFoot('INSEE RP '+housingYear+' ; SDES Sitadel - autorisations de construire.',769);footer(3);
  // PAGE 4 / prix et recommandations
  doc.addPage();header(4,'Prix, location et points de décision','L’ancien n’est pas un prix de sortie de l’immobilier neuf');
  section('Transactions immobilières : ventes isolées',196);
  const aa=apt.count>=0?apt.count:null,hh=house.count>=0?house.count:null;
  kpi(M,230,(INNER-12)/2,101,'Appartements anciens',aptMedian!==null?price(aptMedian)+'/m²':'N/D',
   'Médiane DVF • '+number(aa)+' vente(s)');
  kpi(M+(INNER+12)/2,230,(INNER-12)/2,101,'Maisons anciennes',houseMedian!==null?price(houseMedian)+'/m²':'N/D',
   'Médiane DVF • '+number(hh)+' vente(s)');
  para('Période étudiée : '+safe(dvf.period||'2022–2025',40)+'. Un prix médian est affiché uniquement si au moins cinq ventes exploitables sont disponibles dans chaque segment. Ventes simples ; exclusion des mutations mixtes.',348,M,INNER,52,{size:8.5});
  section('Marché locatif privé',411);
  para('Loyer estimé des appartements : '+(rental!==null?decimal(rental)+' €/m²/mois':'indisponible')+
   '  |  Millésime '+rentYear+'.',445,M,INNER,33,{bold:true});
  para(rents.level&&/commune|communale|com|^$/.test(String(rents.level).toLowerCase())?
   'Estimation communale issue d’un modèle de loyers d’annonces, à distinguer d’un loyer signé.':
   'L’estimation peut porter sur un regroupement de communes ; ne pas l’assimiler à un loyer signé propre à la commune.',
   477,M,INNER,45,{size:8.4});
  section('Implications pour une opération immobilière',542);
  label('Pistes à examiner',M+2,577,INNER,P.teal);
  opinion.opportunities.slice(0,2).forEach((t,i)=>bullet(t,601+i*31));
  label('Vigilances',M+2,674,INNER,P.amber);
  opinion.cautions.slice(0,2).forEach((t,i)=>bullet(t,695+i*29));
  sourceFoot('DGFiP DVF '+safe(dvf.period||'non précisée',40)+' ; loyers ANIL/DGALN '+rentYear+'. Faisabilité à vérifier.',770);
  footer(4);
  // PAGE 5 / services, équipements et accessibilité
  doc.addPage();
  header(5,'Équipements et accessibilité','Présence communale de services et vérification de leur accessibilité');
  section('Équipements recensés par domaine',196);
  const domainColors={A:'#52272c',B:'#ba3d19',C:'#a0690d',D:'#4f6c1f',
    E:'#974e60',F:'#be781e',G:'#788c5f'};
  const values=Array.isArray(equips.domains)?equips.domains.filter(d=>d&&
    /^[A-G]$/.test(d.id)&&finite(d.count)&&d.count>=0).slice(0,7):[];
  if(!equips.available||!values.length){
   box(M,234,INNER,165,P.pale);
   para('Les données communales de la Base permanente des équipements 2025 n’ont pas été récupérées. Aucun effectif n’a été estimé.',252,M+15,INNER-30,95,{size:11});
  }else{
   const domainMax=Math.max(1,...values.map(d=>d.count));
   values.forEach((d,i)=>{
    const y=243+i*41;
    const labelText=safe(d.label||'Domaine '+d.id,80);
    text(labelText,M,y,176,{size:9.1,color:P.navy});
    doc.roundedRect(M+184,y+1,258,9,4.5).fill('#f6f2ed');
    if(d.count>0)doc.roundedRect(M+184,y+1,Math.max(3,258*d.count/domainMax),9,4.5)
      .fill(domainColors[d.id]||P.blue);
    text(number(d.count),W-M-55,y-1,55,{size:9.1,bold:true,align:'right'});
   });
  }
  section('Quelques équipements du quotidien',548);
  const essentials=Array.isArray(equips.essentials)?equips.essentials.filter(x=>x&&
    finite(x.count)&&x.count>0).slice(0,4):[];
  if(!essentials.length){
   para('La ventilation des équipements de proximité n’est pas disponible pour cette commune.',
    580,M,INNER,46,{size:9.5});
  }else{
   essentials.forEach((item,i)=>{
    const yy=580+i*28;
    doc.circle(M+5,yy+7,2.7).fill(P.blue);
    text(safe(item.label,110),M+17,yy,INNER-125,{size:9.1});
    text(number(item.count),W-M-85,yy,85,{size:9.1,bold:true,align:'right'});
   });
  }
  section('Lecture pour un projet immobilier',698);
  para('Le niveau d’équipement communal renseigne le contexte résidentiel, sans garantir une proximité à pied. Vérifier les trajets réels IGN, les arrêts GTFS et les temps de parcours depuis la parcelle avant de conclure sur l’accessibilité.',726,M,INNER,37,{size:8.2});
  sourceFoot('INSEE BPE 2025, dénombrements communaux. Cartographie et isochrones IGN à consulter dans Atlas.',768);
  footer(5);
  doc.end();
 });
}
module.exports={generate,validate};
