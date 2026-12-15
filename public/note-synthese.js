'use strict';
/* Les indicateurs proviennent uniquement des jeux déjà chargés par les onglets.
 * La note ne requiert aucune sélection et n'ajoute pas d'estimation inventée.
 */
(function(){
 const num=x=>typeof x==='number'&&Number.isFinite(x)?x:null;
 const clean=(v,n=170)=>String(v||'').trim().slice(0,n);
 const item=(rows,name)=>Array.isArray(rows)?rows.find(x=>x.label===name):null;
 const dataValue=(table,name,field='part')=>num(item(table?.lignes,name)?.commune?.[field]);
 const year=(...values)=>values.map(Number).find(n=>Number.isInteger(n)&&n>=2000&&n<=new Date().getFullYear())||null;
 const median=arr=>{const s=arr.filter(Number.isFinite).sort((a,b)=>a-b);if(!s.length)return null;
  const i=Math.floor(s.length/2);return s.length%2?s[i]:(s[i-1]+s[i])/2};
 function payload(state){
  const pop=state.populationData,hh=state.familiesData?.sections?.menages,
   log=state.logementsReference,revenus=state.revenusData,permits=state.permisData,
   prix=state.prixData,rent=state.rent,equip=state.equipementsBpeData;
  const logement=(id)=>log?.tableaux?.find(t=>t.id===id);
  const city=(arr)=>Array.isArray(arr)?arr.filter(x=>Number.isInteger(x.year)&&num(x.value)!==null)
    .map(x=>({year:x.year,value:x.value})).slice(-40):[];
  // Un permis autorisé n'est pas nécessairement commencé ou livré.
  const finalYear=new Date().getFullYear()-1;
  const dossiers=permits?.statut==='disponible'&&permits?.tous_dossiers===true&&Array.isArray(permits.dossiers)?
   permits.dossiers:null;
  const permitYears=[];
  if(dossiers){
   for(let year=finalYear-2;year<=finalYear;year++){
    const rows=dossiers.filter(x=>Number(x.annee)===year);
    const covered=permits.annees_couvertes?.includes(year)||
     (!permits.annees_couvertes&&rows.length>0);
    if(covered&&rows.every(x=>num(x.nombre)!==null&&x.nombre>=0))
     permitYears.push({year,count:rows.reduce((sum,x)=>sum+x.nombre,0)});
   }
  }
  const availableYears=Object.entries(prix?.periodes||{})
   .filter(([y,status])=>/^20[0-9]{2}$/.test(y)&&Number(y)>=2022&&Number(y)<=finalYear&&status==='disponible')
   .map(([y])=>Number(y)).sort((a,b)=>a-b).slice(-4);
  const completeYears=availableYears.length===4;
  const prepared=prix?.statut==='disponible'&&prix.note_dvf?.annees?.join(',')===availableYears.join(',')?prix.note_dvf:null;
  // Anciennes études : ne jamais recalculer un indicateur sur des repères cartographiques partiels.
  const availableVentes=!prepared&&prix?.statut==='disponible'&&Array.isArray(prix.ventes)&&completeYears&&
   !prix.ventes_geolocalisees_partielles&&!(prix.total_ventes>prix.ventes.length)?
   prix.ventes.filter(x=>availableYears.includes(x.annee)):null;
  const segment=type=>{
   const stats=prepared?.[type];
   if(Number.isInteger(stats?.count)&&stats.count>=0)
    return {median:stats.count>=5?num(stats.median):null,count:stats.count};
   if(!availableVentes)return {median:null,count:null};
   const vals=availableVentes.filter(x=>x.type===type&&num(x.prix_m2)!==null
    &&x.prix_m2>=400&&x.prix_m2<=25000).map(x=>x.prix_m2);
   return {median:vals.length>=5?median(vals):null,count:vals.length};
  };
  const rentRow=rent?.types?.find(x=>x.id==='appartements')?.serie?.filter(x=>
    Number.isInteger(x.annee)&&x.annee<=finalYear&&x.annee>=2022&&num(x.loyer)>0)
    .sort((a,b)=>b.annee-a.annee)[0];
  return {
   code_insee:clean(state.loc?.code_insee,5),
   address:clean(state.loc?.adresse||'',180),
   commune:clean(state.loc?.commune||'',100),
   epci:clean(state.admin?.epci?.nom||'',100),
   date:new Date().toISOString().slice(0,10),
   metrics:{
    population:{commune:city(pop?.series?.commune),epci:city(pop?.series?.epci)},
    households:{
     year:year(hh?.commune?.year,hh?.annee,state.familiesData?.millesime,state.familiesData?.source?.millesime),
     total:num(hh?.commune?.denominator),
     onePersonShare:num(hh?.commune?.rows?.[1]?.share),
     familyShare:num(hh?.commune?.rows?.[0]?.share)
    },
    income:{medianAnnual:num(revenus?.median?.annual),
     year:year(revenus?.median?.annee,revenus?.millesime,revenus?.source?.millesime)},
    housing:{
     year:year(log?.millesime,log?.source?.millesime),
     total:num(log?.commune?.total),
     apartmentShare:dataValue(logement('type'),'Appartements'),
     vacancyShare:dataValue(logement('categorie'),'Logements vacants'),
     secondaryShare:dataValue(logement('categorie'),'Résidences secondaires et logements occasionnels'),
     ownerShare:dataValue(logement('occupation'),'Propriétaires')
    },
    permits:{years:permitYears},
    dvf:{
     apartments:completeYears?segment('appartements'):{median:null,count:null},
     houses:completeYears?segment('maisons'):{median:null,count:null},
     period:completeYears?availableYears[0]+'–'+availableYears[availableYears.length-1]:'Période DVF incomplète'
    },
    rents:{
     apartments:num(rentRow?.loyer),
     year:rentRow?.annee||null,
     level:clean(rentRow?.niveau_prediction||'',90)
    },
    equipements:{
     available:equip?.statut==='disponible',
     year:2025,
     total:equip?.statut==='disponible'?num(equip.total):null,
     domains:equip?.statut==='disponible'&&Array.isArray(equip.domains)?
      equip.domains.slice(0,7).map(d=>({id:clean(d.id,1),label:clean(d.label,75),count:num(d.count)})):[],
     essentials:equip?.statut==='disponible'&&Array.isArray(equip.types)?
      equip.types.filter(t=>t.essential&&num(t.count)>0).sort((a,b)=>b.count-a.count).slice(0,5)
       .map(t=>({label:clean(t.label,100),count:num(t.count)})):[]
    }
   }
  };
 }
 function ready(state){
  return [state.populationData,state.familiesData,state.logementsReference,
   state.revenusData,state.permisData,state.prixData,state.rent,state.equipementsBpeData]
   .filter(Boolean).length;
 }
 async function download(state,button,status){
  if(!state?.loc?.code_insee){window.alert('Sélectionnez une adresse avant de générer la note.');return}
  if(button.disabled)return;
  const before=button.textContent;
  button.disabled=true;
  button.textContent='Préparation de la note…';
  if(status)status.textContent='Chargement des indicateurs officiels nécessaires à la note…';
  try{
   // Lancement des mêmes appels INSEE, Sitadel, DVF que les onglets ;
   // ne pas déclencher les modules sans localité administrative prête.
   const keys=['population','familles','revenus','logements','permis','prix','loyers','equipements'];
   let waited=0;
   while(!state.admin?.epci?.code&&waited<5000){
    await new Promise(resolve=>setTimeout(resolve,250));waited+=250;
   }
   window.AtlasSummaryEnsure?.(keys);
   // Les modules DVF / Sitadel peuvent être longs ; une note partielle
   // mentionne N/D au lieu de créer un faux résultat si la source tarde.
   const limit=Date.now()+28000;
   while(ready(state)<8&&Date.now()<limit){
    await new Promise(resolve=>setTimeout(resolve,500));
    if(status)status.textContent='Récupération des données vérifiées : '+ready(state)+'/8 rubriques chargées…';
   }
   const response=await fetch('/api/note-synthese',{method:'POST',
    headers:{'Content-Type':'application/json','Accept':'application/pdf'},
    body:JSON.stringify(payload(state))});
   if(!response.ok){
    let error='Génération impossible';
    try{const data=await response.json();error=data?.erreur||error}catch{}
    throw Error(error);
   }
   const file=await response.blob();
   if(file.size<5000||file.type&&!file.type.includes('pdf'))throw Error('Document PDF invalide');
   const url=URL.createObjectURL(file),link=document.createElement('a');
   const slug=clean(state.loc?.commune||state.loc?.code_insee||'Commune',80)
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-');
   link.href=url;link.download='ATLAS-Note-de-synthese-'+slug+'.pdf';document.body.append(link);
   link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
   if(status)status.textContent='PDF généré. Les valeurs non disponibles sont signalées N/D dans le document.';
  }catch(e){if(status)status.textContent='Erreur : '+(e.message||'Génération indisponible');
   window.alert('Note de synthèse : '+(e.message||'Service momentanément indisponible'));
  }finally{button.disabled=false;button.textContent=before}
 }
 window.AtlasNoteSynthese={download,payload};
})();
