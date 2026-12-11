'use strict';
(function(global){
 const types=['T1','T2','T3','T4','T5+'];
 const somme=values=>values.reduce((a,b)=>a+b,0);
 const valide=n=>Number.isFinite(n)&&n>=0;
 function repartition(total,parts){
  if(!Number.isInteger(total)||total<1||parts.length!==5||!parts.every(valide)||!somme(parts))return null;
  const exact=parts.map(x=>total*x/somme(parts)),counts=exact.map(Math.floor);
  const fractions=exact.map((v,i)=>({i,reste:v-counts[i]})).sort((a,b)=>b.reste-a.reste||a.i-b.i);
  const manque=total-somme(counts);
  for(const {i} of fractions.slice(0,manque))counts[i]++;
  return counts;
 }
 function marche(s){
  const series=[];
  function append(label,counts,details){
   if(counts.length===5&&counts.every(valide)&&somme(counts)>0)series.push({label,counts,details});
  }
  const parc=s.logementsReference?.tableaux?.find(t=>t.id==='pieces')?.lignes||[];
  append('Parc INSEE',parc.map(r=>r.commune?.[2023]),'RP 2023 · résidences principales, maisons et appartements');
  const permis=s.permisData;
  if(permis?.statut==='disponible'&&permis.tous_dossiers&&permis.exhaustif!==false){
   const counts=[0,0,0,0,0],years=[],operations=permis.dossiers||[];let unknown=0;
   for(const op of operations){
    const pcs=op.pieces;
    if(!Array.isArray(pcs)||pcs.length!==6||!pcs.some(valide)){unknown+=op.nombre||0;continue}
    const known=pcs.map(n=>valide(n)?n:0);
    if(somme(known)>op.nombre){unknown+=op.nombre;continue}
    known.forEach((v,i)=>counts[Math.min(i,4)]+=v);
    unknown+=(op.nombre||0)-somme(known);years.push(op.annee);
   }
   append('Permis Sitadel',counts,(years.length?Math.min(...years)+'–'+Math.max(...years)+' · ':'')+'logements autorisés, toutes formes · '+unknown+' sans typologie exploitable');
  }
  const dvf=s.prixData;
  if(dvf?.statut==='disponible'&&dvf.appartements?.types&&dvf.maisons?.types){
   const periods=Object.entries(dvf.periodes||{}).filter(([y,v])=>Number(y)>=2021&&['semestre_1','semestre_2','disponible'].includes(v));
   append('Ventes DVF',types.map(t=>{
    const a=dvf.appartements.types[t]?.count,b=dvf.maisons.types[t]?.count;
    return valide(a)&&valide(b)?a+b:null;
   }),'Ventes individuelles avec pièces connues · '+periods.map(([y,v])=>v==='disponible'?y:y+' S'+v.slice(-1)).join(', '));
  }
  return series;
 }
 function partsMarche(series){
  if(!series.length)return null;
  return types.map((_,i)=>somme(series.map(x=>x.counts[i]/somme(x.counts)))/series.length);
 }
 function mensualite(capital,taux,annees){
  const rate=taux/1200;
  return rate?capital*rate/(-Math.expm1(-12*annees*Math.log1p(rate))):capital/(12*annees);
 }
 function seuils(product,f){
  const ticket=product.size*product.price+product.parking;
  const emprunt=Math.max(0,ticket*(1+f.fees/100)-f.deposit);
  const principal=mensualite(emprunt,f.rate,f.years);
  const ptz=Math.min(emprunt,f.ptz);
  const bancaire=mensualite(emprunt-ptz,f.rate,f.years);
  const mensualitePtz=ptz/(12*f.ptzYears);
  const pointe=f.defer>=f.years?Math.max(bancaire,mensualitePtz):bancaire+mensualitePtz;
  return {ticket,normal:(principal+f.charges)*100/f.debt,aide:(pointe+f.charges)*100/f.debt};
 }
 // Bornes issues des déciles publiés. Aucun revenu individuel n'est imputé.
 function fourchette(deciles,seuil){
  if(!Array.isArray(deciles))return null;
  const points=deciles.map((v,i)=>({v,q:(i+1)/10})).filter(p=>valide(p.v));
  if(!points.length||points.some((p,i)=>i>0&&p.v<points[i-1].v))return null;
  if(seuil<=0)return [1,1];
  let bas=0,haut=1;
  for(const {v,q} of points){
   if(v<seuil)haut=1-q;
   else{bas=1-q;break}
  }
  return [bas,haut];
 }
 function compatible(type,taille){
  const min=[1,1,2,3,4],max=[1,3,4,5,5],i=types.indexOf(type);
  return taille>=min[i]&&taille<=max[i];
 }
 function bassin(products,f,data){
  if(!data?.origines||!products.length||products.some(p=>!(p.price>0&&p.size>0)))return null;
  const thresholds=products.map(p=>seuils(p,f));
  const pair=()=>[0,0];
  const scenarios=()=>({normal:pair(),aide:pair()});
  const result={total:scenarios(),local:scenarios(),exterieur:scenarios(),produits:products.map(scenarios),origines:[],inconnus:0,incompatibles:0,connus:0,version:data.version};
  const add=(target,bounds,n)=>{target[0]+=bounds[0]*n;target[1]+=bounds[1]*n};
  for(const origin of data.origines){
   const line={code:origin.code,nom:origin.nom,...scenarios()};
   for(let i=0;i<5;i++){
    const n=origin.effectifs[i];if(!valide(n)||!n)continue;
    const matches=products.map((p,j)=>compatible(p.type,i+1)?j:-1).filter(j=>j>=0);
    if(!matches.length){result.incompatibles+=n;continue}
    const distribution=origin.revenus?.[i];
    if(!fourchette(distribution,1)){result.inconnus+=n;continue}
    result.connus+=n;
    for(const mode of ['normal','aide']){
     const cutoff=Math.min(...matches.map(j=>thresholds[j][mode]));
     const union=fourchette(distribution,cutoff);
     add(line[mode],union,n);add(result.total[mode],union,n);
     add((origin.code===data.code_insee?result.local:result.exterieur)[mode],union,n);
     for(const j of matches)add(result.produits[j][mode],fourchette(distribution,thresholds[j][mode]),n);
    }
   }
   if(line.normal[1]>0||line.aide[1]>0)result.origines.push(line);
  }
  result.origines.sort((a,b)=>b.normal[0]-a.normal[0]||b.normal[1]-a.normal[1]||a.code.localeCompare(b.code));
  return result;
 }
 function resume(v){
  const counts=types.map(t=>somme(v.products.filter(p=>p.type===t).map(p=>p.count)));
  const surfaces=types.map((t,i)=>counts[i]?somme(v.products.filter(p=>p.type===t).map(p=>p.count*p.size))/counts[i]:0);
  return {target:somme(counts),counts,sizes:surfaces,surface:somme(v.products.map(p=>p.count*p.size)),recette:v.products.filter(p=>p.count>0).every(p=>p.price>0)?somme(v.products.map(p=>p.count*(p.size*p.price+p.parking))):null,reason:v.reason,demand:v.demand};
 }
 global.AtlasVariantesCalcul={types,repartition,marche,partsMarche,seuils,fourchette,bassin,resume};
})(typeof window==='undefined'?globalThis:window);
