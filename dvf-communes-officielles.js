'use strict';
/*
 * Transactions de valeurs foncières géolocalisées — DGFiP / Etalab.
 * Fichiers officiels par commune et par année, publiés sur files.data.gouv.fr.
 * Une mutation est retenue UNIQUEMENT lorsqu'elle comporte un seul logement
 * (hors dépendances), afin de ne pas attribuer à tort le prix d'un lot de
 * plusieurs biens à un appartement ou à une maison.
 * Source : https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees
 */
const ANNEES=[2022,2023,2024,2025];
const SOURCE={
 nom:'Demandes de valeurs foncières géolocalisées — DGFiP / Etalab (data.gouv.fr)',
 url:'https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres-geolocalisees',
 methode:'Ventes anciennes de logements uniques hors dépendances. Médiane annuelle des prix de vente au m², au moins 5 transactions valides par catégorie.'
};
function number(v){
 if(v===null||v===undefined||String(v).trim()==='')return null;
 const n=Number(String(v).trim().replace(/[\s\u00a0\u202f]/g,'').replace(',','.'));
 return Number.isFinite(n)?n:null;
}
function median(values){
 const a=values.filter(x=>typeof x==='number'&&Number.isFinite(x)).sort((x,y)=>x-y);
 const mid=Math.floor(a.length/2);
 return a.length?(a.length%2?a[mid]:(a[mid-1]+a[mid])/2):null;
}
function department(code){
 const value=String(code||'').trim().toUpperCase();
 if(!/^(?:\d{5}|2[AB]\d{3})$/.test(value))throw Error('Code INSEE communal invalide');
 return /^97[1-8]/.test(value)?value.slice(0,3):value.slice(0,2);
}
function paths(year,code){
 const suffix='/latest/csv/'+year+'/communes/'+department(code)+'/'+code+'.csv';
 return [
  'https://files.data.gouv.fr/geo-dvf'+suffix,
  'https://geo-dvf.s3.sbg.io.cloud.ovh.net'+suffix
 ];
}
function parseCSV(input){
 const text=String(input??'').replace(/^\uFEFF/,'');
 let header=null,parts=[],cell='',quote=false,rows=[];
 const push=()=>{
  parts.push(cell.trim());cell='';
  if(parts.some(v=>v!=='')){
   if(!header){header=parts.map(v=>v.trim().toLowerCase());}
   else rows.push(Object.fromEntries(header.map((h,i)=>[h,parts[i]??''])));
  }
  parts=[];
 };
 for(let i=0;i<text.length;i++){
  const char=text[i];
  if(char==='"'){if(quote&&text[i+1]==='"'){cell+='"';i++}else quote=!quote}
  else if(char===','&&!quote){parts.push(cell.trim());cell=''}
  else if((char==='\n'||char==='\r')&&!quote){if(char==='\r'&&text[i+1]==='\n')i++;push()}
  else cell+=char;
 }
 if(parts.length||cell)push();
 if(quote)throw Error('CSV DVF tronqué (guillemets non fermés)');
 if(!header||!['id_mutation','valeur_fonciere','surface_reelle_bati','type_local','date_mutation','nature_mutation'].every(k=>header.includes(k)))
  throw Error('Format CSV DVF inconnu ou colonnes obligatoires absentes');
 return rows;
}
function oneSale(rows,year,code){
 if(!rows.length)return [];
 const groups=new Map();
 for(const row of rows){
  if(row.code_commune&&String(row.code_commune).toUpperCase()!==code)throw Error('CSV DVF renvoie une autre commune : données rejetées');
  const id=String(row.id_mutation||'').trim()+'/'+String(row.numero_disposition||'').trim();
  if(id==='/')continue;
  const group=groups.get(id)||[];
  group.push(row);groups.set(id,group);
 }
 const sales=[];
 for(const [id,lines] of groups){
  if(lines.some(r=>String(r.nature_mutation||'').trim().toLowerCase()!=='vente'))continue;
  const allValues=lines.map(r=>number(r.valeur_fonciere)).filter(v=>v!==null);
  if(!allValues.length||new Set(allValues).size!==1)continue;
  const price=allValues[0];
  const types=new Map();
  let commercial=false;
  for(const row of lines){
   const kind=String(row.type_local||'').trim().toLowerCase();
   if(kind==='local industriel. commercial ou assimilé'||kind.includes('commercial')||String(row.code_type_local)==='4'){
    commercial=true;break;
   }
   if(!['appartement','maison'].includes(kind))continue;
   const surf=number(row.surface_reelle_bati);
   if(surf===null||surf<10||surf>1200){commercial=true;break}
   const lot=[1,2,3,4,5].map(i=>String(row['lot_'+i+'_numero']||'')).join('/');
   const signature=[kind,surf,String(row.nombre_pieces_principales||''),lot].join('|');
   const rooms=number(row.nombre_pieces_principales);
   types.set(signature,{type:kind==='maison'?'maisons':'appartements',surface:surf,
    pieces:rooms!==null&&Number.isInteger(rooms)&&rooms>=1&&rooms<=20?rooms:null});
  }
  if(commercial||types.size!==1)continue;
  const [sole]=[...types.values()];
  const euro_m2=price/sole.surface;
  if(price<=0||euro_m2<400||euro_m2>25000)continue;
  sales.push({id,year,type:sole.type,pieces:sole.pieces,prix:euro_m2});
 }
 return sales;
}
const CITY_ARRONDISSEMENTS={
 '75056':Array.from({length:20},(_,i)=>'75'+String(101+i)),
 '69123':Array.from({length:9},(_,i)=>'69'+String(381+i)),
 '13055':Array.from({length:16},(_,i)=>'13'+String(201+i))
};
async function fetchSingleYear(year,code){
 const urls=paths(year,code),errors=[];
 for(const url of urls){
  try{
   const response=await fetch(url,{headers:{Accept:'text/csv,text/plain;q=0.9,*/*;q=0.5'},
    signal:AbortSignal.timeout(24000)});
   if(response.status===404){
    // L'absence de fichier signifie qu'aucune mutation géolocalisée n'a été
    // publiée pour cette commune à ce millésime.
    return {annee:year,ventes:[],source:url,fichier_absent:true,lignes_source:0};
   }
   if(!response.ok)throw Error('HTTP '+response.status);
   const length=Number(response.headers?.get?.('content-length')||0);
   if(length>16000000)throw Error('CSV communal trop volumineux ('+length+' octets)');
   const text=await response.text();
   if(text.length>16000000)throw Error('CSV communal trop volumineux');
   const rows=parseCSV(text);
   return {annee:year,ventes:oneSale(rows,year,code),lignes_source:rows.length,source:url};
  }catch(e){errors.push(new URL(url).hostname+' : '+e.message)}
 }
 throw Error('DVF géolocalisée '+year+' : '+errors.join('; '));
}
async function fetchYear(year,code){
 const districts=CITY_ARRONDISSEMENTS[code];
 if(!districts)return fetchSingleYear(year,code);
 // Paris, Lyon et Marseille : les fichiers DGFiP sont classés par
 // arrondissement ; agréger les transactions, jamais les seules médianes.
 const files=[];
 for(let i=0;i<districts.length;i+=4){
  const block=await Promise.all(districts.slice(i,i+4).map(c=>fetchSingleYear(year,c)));
  // Ne pas calculer une médiane prétendument municipale à partir d'une ville
  // partiellement téléchargée.
  if(block.some(f=>f.fichier_absent))throw Error('Archives DVF manquantes pour un arrondissement de '+code+' en '+year);
  files.push(...block);
 }
 return {annee:year,ventes:files.flatMap(f=>f.ventes),
  lignes_source:files.reduce((s,f)=>s+f.lignes_source,0),
  source:'DVF géolocalisées, arrondissements de '+code,
  agrégation_arrondissements:districts.length};
}
async function getMutations(code){
 code=String(code||'').trim().toUpperCase();
 department(code);
 // Charge quatre fichiers de taille communale en parallèle sans ouvrir 4
 // connexions simultanées par utilisateur.
 const values=[];
 for(let i=0;i<ANNEES.length;i+=2){
  const next=await Promise.allSettled(ANNEES.slice(i,i+2).map(y=>fetchYear(y,code)));
  values.push(...next.map((r,j)=>r.status==='fulfilled'?r.value:{
   annee:ANNEES[i+j],erreur:String(r.reason?.message||r.reason),ventes:[]}));
 }
 const errors=values.filter(v=>v.erreur);
 if(errors.length===ANNEES.length)
  throw Error('Les 4 fichiers officiels DVF géolocalisés sont inaccessibles : '+errors.map(x=>x.erreur).join(' / '));
 const data={};
 for(const value of values){
  const groups={maisons:[],appartements:[],petits:[],grands:[]};
  for(const sale of value.ventes){
   groups[sale.type].push(sale.prix);
   if(sale.type==='appartements'&&sale.pieces!==null){
    if(sale.pieces<=2)groups.petits.push(sale.prix);
    else groups.grands.push(sale.prix);
   }
  }
  data[value.annee]={};
  for(const type of ['maisons','appartements','petits','grands']){
   const count=groups[type].length;
   data[value.annee][type]={
    nombre_ventes:count,prix_m2:count>=5?median(groups[type]):null,
    source_complete:!value.erreur,erreur_source:value.erreur||null
   };
  }
 }
 return {
  data,mutations_lues:values.reduce((s,v)=>s+v.lignes_source,0),
  mode:'Fichiers officiels par commune/année, DGFiP-Etalab',
  erreurs_annees:errors.map(v=>({annee:v.annee,erreur:v.erreur})),
  source:SOURCE,exhaustif:!errors.length
 };
}
module.exports={getMutations,parseCSV,oneSale,fetchYear,fetchSingleYear,department,paths,median,SOURCE,CITY_ARRONDISSEMENTS};
