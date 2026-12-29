'use strict';

const fmt = (v, digits = 0) => Number.isFinite(v) ? v.toLocaleString('fr-FR', {minimumFractionDigits: digits, maximumFractionDigits: digits}) : '—';
const pct = v => Number.isFinite(v) ? fmt(v,1)+' %' : '—';
// Arrondir avant de choisir le signe : jamais de « −0,0 ».
const signed = (v,digits=0,suffix='') => {if(!Number.isFinite(v))return '—';v=Math.round(v*10**digits)/10**digits||0;return (v>0?'+':'')+fmt(v,digits)+suffix;};
const sum = (...values) => values.every(Number.isFinite) ? values.reduce((a,b)=>a+b,0) : null;
const delta = (a,b) => Number.isFinite(a)&&Number.isFinite(b) ? a-b : null;
const share = (a,b) => Number.isFinite(a)&&Number.isFinite(b)&&b>0 ? a*100/b : null;
const growth = (a,b) => share(delta(a,b),b);
const deltaPct = (a,b) => signed(growth(a,b),1,' %');
const text = (value) => ({type:'text',value});
const metrics = (items,columns=items.length) => ({type:'metrics',items,columns});
const metric = (label,value,detail='',change='') => ({label,value,detail,change});
const bars = items => ({type:'bars',items});
const hist = (labels,values,label='') => ({type:'hist',labels,values,label});
const ring = items => ({type:'ring',items});
const note = (label,value,tone='blue') => ({type:'note',label,value,tone});
const panel = (title,...blocks) => ({title,blocks});
const col = (width,...panels) => ({width,panels});
const row = (...cols) => cols;
const dates=[2012,2017,2023];
const titles=['En un regard','Attractivité','Habitants & ménages','Habitat','Économie & emploi'];
const sourceLinks=[
 ['Recensements 2012, 2017 et 2023, état civil et créations d’établissements','https://www.insee.fr/fr/statistiques/5359146'],
 ['Typologies des résidences principales · RP 2022, tableau PRINC2','https://www.insee.fr/fr/statistiques/8582117'],
 ['Établissements économiquement actifs · SIDE 2023','https://www.insee.fr/fr/statistiques/8655084'],
 ['Établissements employeurs · Flores, fin 2024','https://www.insee.fr/fr/statistiques/8266010'],
 ['Loyers mensuels d’annonce charges comprises · ANIL / DGALN 2025','https://www.data.gouv.fr/datasets/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025']
];

function buildBoards(city,extra={}) {
  // Les parts et écarts de la planche correspondent aux effectifs affichés à l’unité.
  const v=(key,year=2023)=>{
    const observed=city.values[key==='jobs'?'jobsAll':key]?.[year];
    return Number.isFinite(observed)?Math.round(observed):null;
  };
  const g=key=>deltaPct(v(key),v(key,2017));
  const prop=(key,total,y=2023)=>share(v(key,y),v(total,y));
  const ageIndex=y=>share(sum(v('seniors65',y),v('seniors80',y)),sum(v('under20F',y),v('under20M',y)));
  const conc=y=>share(city.values.jobs?.[y],v('employedResidents',y));
  const hhSize=y=>{const a=share(v('householdPop',y),v('households',y));return a===null?null:a/100};
  const series=(label,fn)=>hist(dates,dates.map(y=>fn(y)),label);
  const propRow=(label,key,total)=>({label,value:prop(key,total),change:g(key),count:fmt(v(key))});
  const sortByValue=items=>items.sort((a,b)=>(b.value??-1)-(a.value??-1));
  const stat=(label,key,total)=>metric(label,pct(prop(key,total)),fmt(v(key)),g(key));
  const activity=[['Actifs occupés','employed'],['Chômeurs','unemployed'],['Inactifs','inactive']];
  const families=[['Couples sans enfant','couplesNo'],['Couples avec enfant(s)','couplesWith'],['Familles monoparentales','singleParents']];
  const csp=sortByValue([[1,'Agriculteurs'],[2,'Artisans, commerçants'],[3,'Cadres'],[4,'Professions intermédiaires'],[5,'Employés'],[6,'Ouvriers'],[7,'Retraités'],[9,'Autres inactifs']].map(([i,label])=>propRow(label,'csp'+i,'cspTotal')));
  const children=['Aucun enfant','1 enfant','2 enfants','3 enfants','4 enfants ou plus'].map((l,i)=>propRow(l,'children'+i,'families'));
  const inactive=[['Autres inactifs','otherInactive'],['Élèves et étudiants','students'],['Retraités et préretraités','retired']].map(([l,k])=>propRow(l,k,'inactive'));
  const totalPop=v('pop'), change=delta(totalPop,v('pop',2017));
  const natural=sum(...Array.from({length:6},(_,i)=>delta(v('births',2017+i),v('deaths',2017+i))));
  const migration=delta(change,natural);
  const canBalance=[change,natural,migration].every(Number.isFinite);
  const components=canBalance&&change!==0?'Sur une variation de '+signed(change)+' habitants, le solde naturel représente '+pct(natural/change*100)+' et le solde migratoire apparent '+pct(migration/change*100)+'.':
    canBalance?'La population est stable. Les deux soldes se compensent.':'La décomposition de la variation est indisponible.';
  const popChangeLabel=change>0?'Une population en hausse':change<0?'Une population en recul':'Une population stable';
  const attract=canBalance&&change>0&&migration>natural?'Une croissance surtout portée par le solde migratoire':canBalance&&change>0&&natural>migration?'Une croissance surtout portée par le solde naturel':Number.isFinite(change)?popChangeLabel:'Évolution démographique';
  const ageDiff=delta(ageIndex(2023),ageIndex(2017));
  const aging=Number.isFinite(ageDiff)?'Pour 100 habitants de moins de 20 ans, la commune compte '+fmt(ageIndex(2023))+' personnes de 65 ans ou plus, contre '+fmt(ageIndex(2017))+' en 2017.':'Indice de vieillissement indisponible.';
  const hhDiff=delta(hhSize(2023),hhSize(2017));
  const hhSentence=Number.isFinite(hhDiff)?'La taille moyenne des ménages '+(Math.abs(hhDiff)<0.005?'est stable':hhDiff>0?'augmente':'diminue')+' et atteint '+fmt(hhSize(2023),2)+' personnes.':'Taille moyenne des ménages indisponible.';
  const housingGrowth=growth(v('housing'),v('housing',2017)),popGrowth=growth(totalPop,v('pop',2017));
  const habitat=Number.isFinite(housingGrowth)&&Number.isFinite(popGrowth)?'Le parc de logements évolue de '+signed(housingGrowth,1,' %')+', pour '+signed(popGrowth,1,' %')+' de population.':'Évolution du parc de logements';
  const avg=start=>{const value=sum(...Array.from({length:7},(_,i)=>v('created',start+i)));return value===null?null:value/7};
  const recent=avg(2019),early=avg(2012);
  const eco='Les créations passent de '+fmt(early)+' à '+fmt(recent)+' par an en moyenne entre les deux périodes de sept ans.';
  const jobs='Les emplois au lieu de travail évoluent de '+g('jobs')+' entre 2017 et 2023. La commune compte '+fmt(conc(2023))+' emplois pour 100 actifs résidents en emploi.';
  const headlines=[['Habitants','pop'],['Ménages','households'],['Logements','housing'],['Emplois','jobs']].map(([l,k])=>metric(l,fmt(v(k)),'en 2023'));
  const ageChart=()=>series('Indice de vieillissement',ageIndex),jobChart=()=>series('Indice de concentration de l’emploi',conc);
  const balances=[metric('Habitants depuis 2017',signed(change),'',g('pop')),metric('Solde naturel',signed(natural),'',signed(share(natural,v('pop',2017)),1,' %')),metric('Solde migratoire',signed(migration),'',signed(share(migration,v('pop',2017)),1,' %'))];
  const hhCards=[metric('Ménages en 2023',fmt(v('households'))),metric('Ménages d’une personne',pct(prop('alone','households')),'',signed(delta(prop('alone','households'),prop('alone','households',2017)),1,' pt')),metric('Personnes par ménage',fmt(hhSize(2023),2),'',signed(hhDiff,2))];
  const snapshots=[
   ['Démographie',fmt(ageIndex(2023)),'indice de vieillissement',fmt(ageIndex(2017))+' en 2017'],
   ['Attractivité',signed(change),'habitants depuis 2017','Naturel '+signed(natural)+' · migratoire '+signed(migration)],
   ['Ménages',fmt(hhSize(2023),2),'personnes par ménage',pct(prop('alone','households'))+' de ménages d’une personne'],
   ['Habitat',fmt(v('housing')),'logements en 2023',pct(prop('vacant','housing'))+' de vacance'],
   ['Économie',fmt(recent),'créations par an',fmt(early)+' par an en 2012–2018'],
   ['Emploi',fmt(v('jobs')),'emplois en 2023',g('jobs')+' depuis 2017']
  ];
  const readings=[aging,attract+'.',hhSentence,habitat,eco,jobs];
  const boards=[];
  boards.push({title:titles[0],intro:'Les principales dynamiques territoriales de '+city.name+'.',rows:[
   row(col(12,panel('Focus commune',metrics(headlines)))),
   row(...snapshots.map(([l,n,unit,detail],i)=>col(2,panel(String(i+1).padStart(2,'0')+'  '+l,text(readings[i]),metrics([metric(unit,n)]),text(detail))))),
   row(col(7,panel('',note('Lecture territoriale',attract+'. '+hhSentence+' '+habitat,'pink'))),col(5,panel('',note('Point de vigilance','Les variations de petits effectifs peuvent être fortes. Les typologies et l’occupation décrivent la situation à la date indiquée.','amber')))),
   row(col(12,panel('Repères 2023',text(headlines.map(m=>m.value+' '+m.label.toLowerCase()).join('   ·   '))))),
   row(col(3,panel('Population',ageChart())),col(3,panel('Attractivité',metrics([balances[0]]),text('Solde naturel '+signed(natural)+' · solde migratoire '+signed(migration)))),
       col(3,panel('Ménages',metrics([hhCards[2]]),text(hhCards[1].value+' de ménages d’une personne.'))),col(3,panel('Économie & emploi',jobChart())))
  ]});
  boards.push({title:titles[1],intro:attract+'.',rows:[
    row(col(8,panel('Évolution de la population',series('Habitants',y=>v('pop',y)),metrics(balances))),col(4,panel('',note('Lecture territoriale',components,'pink')))),
    row(col(12,panel('',note('Poids de chaque composante',canBalance?'Variation totale '+signed(change)+' habitants = solde naturel '+signed(natural)+' et solde migratoire apparent '+signed(migration)+'.':'Décomposition indisponible.')))),
    row(col(5,panel('Indice de vieillissement',text('Habitants de 65 ans ou plus pour 100 habitants de moins de 20 ans.'),ageChart())),col(7,panel('Évolution des principales classes d’âge',metrics([['65 à 79 ans','seniors65'],['80 ans ou plus','seniors80'],['Moins de 15 ans','under15']].map(([l,k])=>metric(l,g(k),'2017–2023'))),note('Lecture territoriale',aging,'pink'))))
  ]});
  const dominant=items=>sortByValue(items.slice()).find(i=>Number.isFinite(i.value));
  const famLead=dominant(families.map(([l,k])=>propRow(l,k,'families')));
  boards.push({title:titles[2],intro:hhSentence,rows:[
    row(col(6,panel('Ménages et profils socio-professionnels',metrics(hhCards)),panel('Activité, chômage et inactivité des 15–64 ans',metrics(activity.map(([l,k])=>stat(l,k,'workingAge'))),note('Lecture territoriale','Évolution des effectifs depuis 2017. Actifs occupés '+g('employed')+', chômeurs '+g('unemployed')+', inactifs '+g('inactive')+'.','pink'))),
        col(6,panel('Répartition des catégories socio-professionnelles (CSP)',text('Population de 15 ans ou plus · part en 2023 et évolution des effectifs depuis 2017.'),bars(csp),note('Lecture territoriale',dominant(csp)?dominant(csp).label+' constituent le premier groupe, avec '+pct(dominant(csp).value)+' des habitants de 15 ans ou plus.':'Répartition non diffusée.')))),
    row(col(4,panel('Composition des inactifs',ring(inactive))),col(4,panel('Composition des familles',metrics(families.map(([l,k])=>stat(l,k,'families'))),text(famLead?'Le groupe le plus représenté est celui des '+famLead.label.toLowerCase()+'.':'Répartition non diffusée.'))),col(4,panel('Nombre d’enfants de moins de 25 ans',bars(children))))
  ]});
  const privateRent=y=>delta(v('tenants',y),v('social',y));
  const tenure=[['Propriétaires','owners'],['Locataires du parc privé',null],['Locataires HLM','social'],['Logés gratuitement','free']].map(([l,k])=>{
    const f=y=>k?v(k,y):privateRent(y);
    return {label:l,value:share(f(2023),v('primary')),count:f(2023),change:deltaPct(f(2023),f(2017))};
  });
  const occupancy=[['Sous-occupation',['MOD_UNDER','SEV_UNDER','VSEV_UNDER']],['Occupation normale',['STD']],['Suroccupation, studios d’une personne compris',['MOD_OVER','SEV_OVER']]].map(([label,keys])=>({label,count:sum(...keys.map(k=>v('occ'+k)))}));
  const occTotal=sum(...occupancy.map(i=>i.count));occupancy.forEach(i=>i.value=share(i.count,occTotal));
  function typology(key,house) {
    const source=extra.rooms?.[key];
    const counts=source?(house?[...source.slice(0,4),sum(source[4],source[5])]:source):Array(house?5:6).fill(null);
    const total=sum(...counts);
    return counts.map((n,i)=>({label:(i+1)+(i===0?' pièce':' pièces')+(i===counts.length-1?' ou plus':''),value:share(n,total)}));
  }
  const rentKeys=[['Ensemble des appartements','app'],['Appartements de 1 à 2 pièces','app12'],['Appartements de 3 pièces ou plus','app3'],['Ensemble des maisons','mai']];
  const tenureLead=dominant(tenure);
  boards.push({title:titles[3],intro:habitat,rows:[
    row(col(6,panel('Composition et usage du parc',metrics([metric('Logements en 2023',fmt(v('housing')),'',g('housing')),...[['Appartements','apartments'],['Maisons','houses'],['Résidences principales','primary'],['Résidences secondaires','secondary'],['Logements vacants','vacant']].map(([l,k])=>stat(l,k,'housing'))],3),note('Parc de logements',habitat),note('Vacance et résidences secondaires','Depuis 2017, le nombre de logements vacants évolue de '+g('vacant')+' et celui des résidences secondaires de '+g('secondary')+'.'))),
        col(6,panel('Statut d’occupation des résidences principales',metrics(tenure.map(i=>metric(i.label,pct(i.value),fmt(i.count),i.change))),note('Lecture',tenureLead?'Statut dominant en 2023 : '+tenureLead.label.toLowerCase()+' ('+pct(tenureLead.value)+').':'Répartition non diffusée.')),
            panel('Adéquation logement / ménage',text('Recensement 2023 · occupation des résidences principales.'),ring(occupancy),text('Un studio occupé par une personne seule est compté ici comme suroccupé. L’Insee le considère adapté dans ses études.')))),
    row(col(6,panel('Typologies du parc',text('Résidences principales · RP 2022'),{type:'twobars',groups:[{label:'Appartements',items:typology('apt',false)},{label:'Maisons',items:typology('house',true)}]})),
        col(6,panel('Loyers d’annonce du parc locatif privé',text('Loyer mensuel estimé, charges comprises, en 2025.'),{type:'values',items:rentKeys.map(([label,k])=>({label,value:Number.isFinite(extra.rents?.[k])?fmt(extra.rents[k],1)+' €/m²':'—'}))},text('Estimations ANIL / DGALN pour un logement type mis en location.'))))
  ]});
  const sectors={BE:'Industrie',FZ:'Construction',GI:'Commerce, transports, hébergement et restauration',JZ:'Information et communication',KZ:'Activités financières et d’assurance',LZ:'Activités immobilières',MN:'Activités spécialisées, scientifiques et services administratifs',OQ:'Administration, enseignement, santé et action sociale',RU:'Autres activités de services'};
  const stock=extra.stock||{}, sizes=extra.sizes||[],sphere=extra.sphere||[];
  const bySector=sortByValue(Object.entries(sectors).map(([k,label])=>({label,value:share(stock[k],stock.total)})));
  const top3=sum(...bySector.slice(0,3).map(i=>i.value));
  const sizeTotal=sum(...sizes), sphereTotal=sum(...sphere);
  const spheres=['Présentielle','Productive'].map((label,i)=>({label,value:share(sphere[i],sphereTotal),count:fmt(sphere[i])}));
  boards.push({title:titles[4],intro:jobs,rows:[
    row(col(3,panel('Stock d’établissements',metrics([metric('Établissements économiquement actifs',fmt(stock.total),'en 2023')]))),
        col(6,panel('Créations d’établissements',hist([2022,2023,2024,2025],[2022,2023,2024,2025].map(y=>v('created',y))),note('Créations moyennes par an',eco+' Évolution : '+deltaPct(recent,early)+'.'))),
        col(3,panel('Taille des établissements',text('Établissements employeurs · fin 2024'),bars(['Sans salarié','1 à 9 salariés','10 à 19 salariés','20 à 49 salariés','50 salariés ou plus'].map((label,i)=>({label,value:share(sizes[i],sizeTotal)})))))),
    row(col(6,panel('Répartition sectorielle des établissements',text('Établissements économiquement actifs · 2023'),bars(bySector),note('Lecture','Les trois premiers secteurs regroupent '+pct(top3)+' des établissements.'))),
        col(6,panel('Orientation présentielle / productive',{type:'stack',items:spheres},text('La sphère présentielle regroupe les activités destinées aux personnes présentes sur le territoire.')),
            panel('Emploi au lieu de travail',metrics([metric('Emplois en 2023',fmt(v('jobs')),'Depuis 2017 : '+signed(delta(v('jobs'),v('jobs',2017))),g('jobs'))]),jobChart(),note('Lecture territoriale',jobs,'pink'))))
  ]});
  return boards;
}
module.exports={buildBoards,sourceLinks,titles};
