'use strict';
/* Atlas — tableaux PDF de la « Synthèse des données ».
 * Production exclusivement depuis les données officielles déjà chargées,
 * sans capturer de graphiques ni inventer d'observations manquantes.
 * Aucun effet sur les écrans, Word ou la note de synthèse.
 */
(function(root){
 const finite=value=>typeof value==='number'&&Number.isFinite(value);
 const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:0});
 const dec=new Intl.NumberFormat('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1});
 const missing='—';
 const count=value=>finite(value)?fmt.format(value):missing;
 const money=value=>finite(value)?fmt.format(Math.round(value))+' €':missing;
 const percent=value=>finite(value)?dec.format(value)+' %':missing;
 const arrondi=value=>Math.round(value*10)/10||0;
 const plus=value=>finite(value)?(arrondi(value)>0?'+':'')+dec.format(arrondi(value))+' %':missing;
 const points=value=>finite(value)?(arrondi(value)>0?'+':'')+dec.format(arrondi(value))+' pt':missing;
 const index=value=>finite(value)?dec.format(value):missing;
 const sources={
  emploi:'Source : INSEE — Recensement de la population, activité et emplois. RP 2023 / 2017 ; indice de concentration 2012 / 2017 / 2023.',
  salaires:'Source : INSEE — Base Tous salariés 2022. Salaire net mensuel conventionnel calculé sur 151,67 h à partir du salaire horaire moyen ; variations 2022/2016 si disponibles.',
  revenus:'Source : INSEE — FiLoSoFi, revenu médian 2023, revenus par ménage et par décile 2021. Déciles de niveau de vie par unité de consommation ; revenus des ménages et capacités d’emprunt sont des simulations conventionnelles, non des revenus observés ni des accords bancaires.'
 };
 const employmentLabels={
  activite:['Actifs occupés','Chômeurs','Inactifs'],
  chomage:['15 – 24 ans','25 – 54 ans','55 ans et +'],
  inactifs:['Retraités ou préretraités','Élèves, étudiants et stagiaires non rémunérés','Autres inactifs']
 };
 const salaryLabels={
  moyen:['Salaire net mensuel moyen'],
  csp:['Cadres, professions intellectuelles sup.','Professions intermédiaires','Employés','Ouvriers'],
  age:['18-25 ans','26-50 ans','Plus de 50 ans']
 };
 const deciles=['D3','D4','Médiane','D6','D7','D8','D9'];
 const profiles=[
  ['p1','1 personne'],['p2','2 personnes'],['p3','3 personnes'],
  ['p4','4 personnes'],['p5','5 personnes ou plus'],
  ['couples','Couples sans enfant'],['retraites','Retraités (pensions principales)']
 ];
 const table=rows=>({rows});
 function employment(sub,state){
  const data=state?.employmentData||{};
  if(sub==='concentration'){
   const rows=[['Année','EPCI — indice','EPCI — variation','Commune — indice','Commune — variation']];
   for(const year of [2012,2017,2023]){
    const ep=data.concentration?.epci?.[year],co=data.concentration?.commune?.[year];
    rows.push([String(year),index(ep?.value),year===2012?missing:points(ep?.change),
     index(co?.value),year===2012?missing:points(co?.change)]);
   }
   return [table(rows)];
  }
  const labels=employmentLabels[sub];
  if(!labels)return [];
  const ep=data.sections?.[sub]?.epci?.rows||[];
  const co=data.sections?.[sub]?.commune?.rows||[];
  const rows=[['Catégorie','EPCI — effectif','EPCI — évolution','EPCI — part',
   'Commune — effectif','Commune — évolution','Commune — part']];
  labels.forEach((name,i)=>{
   const a=ep[i],b=co[i];
   rows.push([name,count(a?.value),plus(a?.change),percent(a?.share),
    count(b?.value),plus(b?.change),percent(b?.share)]);
  });
  return [table(rows)];
 }
 function salaries(sub,state){
  const labels=salaryLabels[sub];
  if(!labels)return [];
  const data=state?.salariesData?.sections?.[sub]||{};
  const dep=data.departement?.rows||[],ep=data.epci?.rows||[],co=data.commune?.rows||[];
  const rows=[['Catégorie','Département (€ nets/mois)','Var. 2022/2016',
   'EPCI (€ nets/mois)','Var. 2022/2016','Commune (€ nets/mois)','Var. 2022/2016']];
  labels.forEach((name,i)=>{
   rows.push([name,money(dep[i]?.value),plus(dep[i]?.change),
    money(ep[i]?.value),plus(ep[i]?.change),money(co[i]?.value),plus(co[i]?.change)]);
  });
  return [table(rows)];
 }
 function mortgage(income){
  if(!finite(income)||income<0)return null;
  const monthly=income*.35;
  const rate=.0372/12,months=300;
  const annuity=rate/(1-Math.pow(1+rate,-months))+.003/12;
  return {monthly:Math.round(monthly),capital:Math.round(monthly/annuity)};
 }
 function revenus(sub,state){
  const data=state?.revenusData||{},items=data.profiles||{};
  if(sub==='profils'){
   const rows=[['Profil','UC',...deciles]];
   for(const [key,label] of profiles){
    const p=items[key]||{};
    rows.push([label,finite(p.uc)?dec.format(p.uc):missing,
     ...deciles.map(d=>money(p.deciles?.[d]?.monthly))]);
   }
   return [table(rows)];
  }
  if(sub==='emprunt'){
   // Mêmes hypothèses que la page Atlas : 25 ans, 3,72 % hors assurance,
   // assurance 0,30 % par an, 35 % d'endettement assurance comprise, aucun apport.
   const rows=[['Profil','Décile','Revenu mensuel simulé',
    'Mensualité max simulée','Capital empruntable simulé']];
   for(const [key,label] of profiles){
    for(const d of deciles){
     const monthly=items[key]?.deciles?.[d]?.monthly;
     const m=window.AtlasProjet?window.AtlasProjet.borrowing(monthly,window.AtlasProjet.finance(state)):mortgage(monthly);
     rows.push([label,d,money(monthly),money(m?.monthly),money(m?.capital)]);
    }
   }
   const f=window.AtlasProjet?.finance(state);
   return f?[table(rows),table([['Durée','Taux annuel','Assurance par an','Endettement','Apport','Autres mensualités'],[f.years+' ans',window.AtlasProjet.taux(f.rate),f.comprise?'Comprise dans le taux':window.AtlasProjet.taux(f.insurance),f.debt+' %',money(f.deposit),money(f.charges)]])]:[table(rows)];
  }
  const componentLabels=[
   ['activite','Activité'],['pensions','Pensions et retraites'],
   ['patrimoine','Patrimoine'],['prestations','Prestations'],
   ['impots','Impôts']
  ];
  if(sub==='composition'){
   const rows=[['Profil',...componentLabels.map(x=>x[1]+' (%)')]];
   for(const [key,label] of profiles){
    const v=items[key]?.composition||data.composition||{};
    rows.push([label,...componentLabels.map(([part])=>percent(v[part]))]);
   }
   return [table(rows)];
  }
  if(sub==='details'){
   const fields=[
    ['salaires','Salaires'],['chomage','Chômage'],['nonSalaries','Non salariés'],
    ['familles','Prest. familiales'],['minima','Minima sociaux'],
    ['logement','Aides au logement']
   ];
   const rows=[['Profil',...fields.map(x=>x[1]+' (%)')]];
   for(const [key,label] of profiles){
    const v=items[key]?.composition||data.composition||{};
    rows.push([label,...fields.map(([part])=>percent(v[part]))]);
   }
   return [table(rows)];
  }
  if(sub==='mediane'){
   const m=data.median||{};
   return [table([['Indicateur (niveau de vie par UC)','Commune'+(m.annee?' · '+m.annee:'')],
    ['Médiane mensuelle',money(m.monthly)],
    ['Médiane annuelle',money(m.annual)]])];
  }
  return [];
 }
 function build(group,sub,state){
  if(group==='emploi')return employment(sub,state);
  if(group==='salaires')return salaries(sub,state);
  if(group==='revenus')return revenus(sub,state);
  return [];
 }
 root.AtlasSynthesePdfTableaux={build,source:id=>sources[id]||null};
})(window);
