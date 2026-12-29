'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
let index, extras;
const {buildBoards,sourceLinks}=require('./focus-commune-planches');
const number = (value,digits=0) => Number.isFinite(value)
  ? value.toLocaleString('fr-FR',{minimumFractionDigits:digits,maximumFractionDigits:digits}) : '—';
const pct = value => Number.isFinite(value)?number(value,1)+' %':'—';
const ratio = (a,b,scale=1) => Number.isFinite(a)&&Number.isFinite(b)&&b>0 ? a*scale/b : null;
const difference = (a,b) => Number.isFinite(a)&&Number.isFinite(b)?a-b:null;
const signed = (v,unit='') => {if(!Number.isFinite(v))return '—';const d=unit===' %'?1:0;v=Math.round(v*10**d)/10**d||0;return (v>0?'+':'')+number(v,d)+unit;};
const period = '2017–2023';
function loadIndex() {
  if(!index) index=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'data','focus-commune-44-85.json.gz'))));
}
function reperes(){
  loadIndex();
  const result={};
  for(const [code,city] of Object.entries(index)){
    if(!/^(44|85)\d{3}$/.test(code))continue;
    const values=city?.values;
    const read=(key,year=2023)=>{
      const v=values?.[key]?.[year];
      return Number.isFinite(v)&&v>=0?Math.round(v):null;
    };
    const pop=read('pop');
    if(pop!==null)result[code]=[pop,read('pop',2017),read('households'),read('housing')];
  }
  return result;
}
function get(code) {
  loadIndex();
  const city=index[code];
  if(code.length!==5 || !city?.values?.pop)return null;
  if(!extras)extras=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'data','focus-commune-complements.json.gz'))));
  const inter=index[city.epci];
  const val=(area,key,year=2023)=>area?.values?.[key]?.[year]??null;
  const field=key=>(a,y)=>val(a,key,y);
  const quotient=(key,total,scale=100)=>(a,y)=>ratio(val(a,key,y),val(a,total,y),scale);
  const growth=(a,key)=>ratio(difference(val(a,key),val(a,key,2017)),val(a,key,2017),100);
  const seniorShare=(a,y)=>{
    const oldest=val(a,'seniors80',y),old=val(a,'seniors65',y);
    return Number.isFinite(old)&&Number.isFinite(oldest)?ratio(old+oldest,val(a,'pop',y),100):null;
  };
  // Du 1er janvier 2017 au 1er janvier 2023, soit les six années civiles 2017 à 2022.
  function balance(area) {
    const change=difference(val(area,'pop'),val(area,'pop',2017));
    let natural=0;
    for(let y=2017;y<2023;y++){
      const delta=difference(val(area,'births',y),val(area,'deaths',y));
      if(delta===null)return {change,natural:null,migration:null};
      natural+=delta;
    }
    return {change,natural,migration:difference(change,natural)};
  }
  const both=[city,inter];
  const here=(key,y=2023)=>val(city,key,y);
  const card=(label,value,when='Commune · 2023')=>({label,value,period:when});
  function trend(title,metrics){
    return {title,columns:['Indicateur','Commune 2017','Commune 2023','EPCI 2023'],rows:metrics.map(([label,read,format=number])=>[
      label,format(read(city,2017)),format(read(city,2023)),format(read(inter,2023))])};
  }
  function comparison(title,metrics){
    return {title,columns:['Indicateur','Période','Commune','EPCI'],rows:metrics.map(([label,year,read,format=number])=>[
      label,String(year),...both.map(a=>format(read(a,year)))])};
  }
  const size=quotient('householdPop','households',1), one=quotient('alone','households');
  const vacancy=quotient('vacant','housing'), jobs=quotient('jobs','employedResidents');
  const fmtSize=v=>number(v,2), employment=v=>number(v,1), euros=v=>Number.isFinite(v)?number(v)+' €':'—';
  const census='Insee · Recensements de la population · Licence Ouverte 2.0';
  const areaNote='EPCI désigne l’intercommunalité de comparaison. Le tiret indique une valeur non diffusée ou non calculable.';
  const population=['Population municipale',field('pop')], homes=['Logements',field('housing')];
  const growthChart = {
    title:'Dynamique comparée · base 100 en 2012',years:[2012,2017,2023],
    series:both.map((area,i)=>({name:i?'EPCI':'Commune',
      values:[2012,2017,2023].map(y=>ratio(val(area,'pop',y),val(area,'pop',2012),100))}))
      .filter(series=>series.values.every(Number.isFinite))
  };
  if(growthChart.series.length){
    const values=growthChart.series.flatMap(s=>s.values);
    growthChart.min=Math.floor(Math.min(...values)/5)*5-5;
    growthChart.max=Math.ceil(Math.max(...values)/5)*5+5;
  }
  const cspLabels={1:'Agriculteurs',2:'Artisans, commerçants et chefs d’entreprise',3:'Cadres et professions intellectuelles supérieures',
    4:'Professions intermédiaires',5:'Employés',6:'Ouvriers',7:'Retraités',9:'Autres inactifs'};
  const largestGroups=Object.entries(cspLabels).filter(([id])=>Number.isFinite(here('csp'+id)))
    .sort(([a],[b])=>here('csp'+b)-here('csp'+a)).slice(0,3)
    .map(([id,label])=>[label,quotient('csp'+id,'cspTotal'),pct]);
  const sections=[{
    title:'Vue d’ensemble',cards:[card('Habitants',number(here('pop'))),card('Ménages',number(here('households'))),
      card('Logements',number(here('housing'))),card('Emplois au lieu de travail',number(here('jobs')))],
    tables:[trend('Les grands équilibres',[population,['Ménages',field('households')],homes,['Emplois au lieu de travail',field('jobs')]]),
      comparison('Repères pour l’étude de marché',[
        ['Évolution de la population',period,a=>growth(a,'pop'),v=>signed(v,' %')],
        ['Évolution du parc de logements',period,a=>growth(a,'housing'),v=>signed(v,' %')],
        ['Niveau de vie médian annuel par unité de consommation',2023,field('income'),euros],
        ['Taux de pauvreté',2023,field('poverty'),pct]])],
    note:(city.populationRank?'Population 2023 : rang '+city.populationRank[0]+' sur '+city.populationRank[1]+' communes de l’intercommunalité. ':'')+areaNote,source:'Insee · Recensements et FiLoSoFi · Licence Ouverte 2.0',links:[['population','Population'],['revenus','Revenus disponibles']]
  },{
    title:'Attractivité',chart:growthChart.series.length?growthChart:null,cards:[card('Variation de population',Number.isFinite(balance(city).change)?signed(balance(city).change)+' hab.':'—',period),
      card('Croissance démographique',signed(growth(city,'pop'),' %'),period)],
    tables:[{title:'Évolution de la population',columns:['Recensement','Commune','EPCI'],rows:[1968,1999,2012,2017,2023].map(y=>[String(y),...both.map(a=>number(val(a,'pop',y)))])},
      comparison('Composantes de la croissance',[
        ['Variation totale (habitants)',period,a=>balance(a).change,signed],
        ['Solde naturel (habitants)',period,a=>balance(a).natural,signed],
        ['Solde migratoire apparent (habitants)',period,a=>balance(a).migration,signed]])],
    note:'Le solde naturel est la différence entre les naissances et les décès domiciliés de 2017 à 2022 inclus. Le solde migratoire apparent correspond à la variation de population diminuée du solde naturel.',
    source:'Insee · Recensements et état civil domicilié · Licence Ouverte 2.0',links:[['population','Population'],['migrations','Migrations résidentielles']]
  },{
    title:'Habitants et ménages',cards:[card('Personnes par ménage',fmtSize(size(city,2023))),card('Ménages d’une personne',pct(one(city,2023)))],
    tables:[trend('Composition de la population et des ménages',[
      ['Habitants de moins de 15 ans',quotient('under15','pop'),pct],['Habitants de 65 ans ou plus',seniorShare,pct],
      ['Personnes par ménage',size,fmtSize],['Ménages d’une personne',one,pct],
      ['Familles monoparentales parmi les familles',quotient('singleParents','families'),pct]]),
      trend('Activité des habitants de 15 à 64 ans',[
        ['Population de 15 à 64 ans',field('workingAge')],['Part des actifs en emploi',quotient('employed','workingAge'),pct],
        ['Part des chômeurs',quotient('unemployed','workingAge'),pct],
        ['Part des inactifs',(a,y)=>ratio(difference(val(a,'workingAge',y),val(a,'active',y)),val(a,'workingAge',y),100),pct]]),
      ...(largestGroups.length?[trend('Trois groupes socioprofessionnels les plus représentés en 2023',largestGroups)]:[])],
    note:'Les parts d’actifs en emploi, de chômeurs et d’inactifs sont rapportées à l’ensemble des 15–64 ans. La taille des ménages utilise la population vivant en ménage. Les groupes socioprofessionnels concernent les 15 ans ou plus.',
    source:census,links:[['familles','Familles et ménages'],['emploi','Emploi et activité']]
  },{
    title:'Habitat',cards:[card('Parc de logements',number(here('housing'))),card('Taux de vacance',pct(vacancy(city,2023)))],
    tables:[trend('Composition du parc de logements',[
      ['Résidences principales',quotient('primary','housing'),pct],['Résidences secondaires et occasionnelles',quotient('secondary','housing'),pct],
      ['Logements vacants',vacancy,pct],['Maisons',quotient('houses','housing'),pct],['Appartements',quotient('apartments','housing'),pct]]),
      trend('Occupation des résidences principales',[
        ['Ménages propriétaires',quotient('owners','primary'),pct],['Ménages locataires',quotient('tenants','primary'),pct],
        ['Dont locataires HLM (part de l’ensemble)',quotient('social','primary'),pct],['Logés gratuitement',quotient('free','primary'),pct]]),
      trend('Taille des résidences principales',[['1 ou 2 pièces',(a,y)=>{const a1=val(a,'small1',y),a2=val(a,'small2',y);return Number.isFinite(a1)&&Number.isFinite(a2)?ratio(a1+a2,val(a,'primary',y),100):null},pct],['3 pièces',quotient('rooms3','primary'),pct],['4 pièces',quotient('rooms4','primary'),pct],['5 pièces ou plus',quotient('large','primary'),pct]])],
    note:'Les usages et les types décrivent deux répartitions du même parc. Les statuts d’occupation et le nombre de pièces portent sur les résidences principales.',
    source:census,links:[['logements','Logements'],['loyers','Loyers du parc privé']]
  },{
    title:'Économie et emploi',cards:[card('Emplois au lieu de travail',number(here('jobs'))),card('Établissements créés',number(here('created',2025)),'Commune · 2025')],
    tables:[trend('Emploi local et résidents',[
      ['Emplois au lieu de travail',field('jobs')],['Actifs en emploi résidant sur place',field('employedResidents')],
      ['Emplois pour 100 actifs résidents en emploi',jobs,employment],['Taux de chômage des actifs de 15 à 64 ans',quotient('unemployed','active'),pct]]),
      comparison('Tissu économique',[
        ['Établissements économiquement actifs',2024,field('establishments')],['Établissements du champ Flores',2024,field('employers')],
        ...[2023,2024,2025].map(y=>['Créations d’établissements',y,field('created')])]),
      comparison('Établissements par secteur · part du champ Flores',[['Agriculture','AZ'],['Industrie','BE'],['Construction','FZ'],['Services principalement marchands','GU'],['Administration, enseignement, santé et action sociale','OQ']].map(([label,key])=>[label,2024,quotient('sector'+key,'employers'),pct]))],
    note:'Les créations sont un flux annuel. Le stock d’établissements économiquement actifs et le champ employeur de Flores ont des périmètres distincts.',
    source:'Insee · Recensements, SIDE et Flores · Licence Ouverte 2.0',links:[['emploi','Emploi et activité'],['salaires','Salaires nets']]
  }];
  return {code,name:city.name,boards:buildBoards(city,extras[code]),sourceLinks,epci:inter?.name??null,sourceUrl:'https://www.insee.fr/fr/statistiques/2011101?geo=COM-'+code,sections};
}
// Revenu médian 2023 par unité de consommation, seule valeur affichée dans tout Atlas.
function revenuMedian(code){
  loadIndex();
  return index[code]?.values?.income?.['2023'] ?? null;
}
module.exports={get,reperes,revenuMedian};
