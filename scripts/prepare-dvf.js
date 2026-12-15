#!/usr/bin/env node
'use strict';
// Préparation hors serveur. On lit une livraison DGFiP une seule fois,
// y compris les communes des EPCI situées hors 44/85. Aucun repère, prix
// individuel, nom de rue ou identifiant de vente n'est publié dans l'index.
const fs=require('node:fs/promises');
const path=require('node:path');
const zlib=require('node:zlib');
const {Readable}=require('node:stream');
const {pipeline}=require('node:stream/promises');
const dvf=require('../prix-dvf');
const geo=require('../dvf-communes-officielles');
const archives=require('../prix-dvf-archives');
const stock2026=require('../prix-dvf-2026');
const years=dvf.YEARS.filter(y=>y>=2021);
const rentalYears=[2022,2023,2024,2025];
const regional=code=>/^(44|85)\d{3}$/.test(code);

async function readFile(url,year,wanted){
 const {parse}=require('csv-parse');
 const res=await fetch(url,{signal:AbortSignal.timeout(240000)});
 if(!res.ok||!res.body)throw Error('DVF '+year+' HTTP '+res.status);
 const rows=new Map();
 const columns=header=>{
  const names=header.map(x=>x.toLowerCase());
  if(!['id_mutation','valeur_fonciere','surface_reelle_bati','type_local','date_mutation',
    'code_commune','nature_mutation','nombre_pieces_principales'].every(k=>names.includes(k)))
    throw Error('Colonnes DVF manquantes');
  return names;
 };
 const input=Readable.fromWeb(res.body);
 const stages=[input];
 // Le client Node décompresse automatiquement les flux HTTP Content-Encoding.
 if(!/gzip/i.test(res.headers.get('content-encoding')||''))stages.push(zlib.createGunzip());
 stages.push(parse({bom:true,columns,trim:true,max_record_size:250000}));
 await pipeline(...stages,async stream=>{
  for await(const row of stream){
   const code=row.code_commune;
   if(!wanted.has(code))continue;
   if(!row.date_mutation.startsWith(year+'-'))throw Error('Millésime DVF incohérent');
   if(!rows.has(code))rows.set(code,[]);
   rows.get(code).push(row);
  }
 });
 if(!rows.size)throw Error('Fichier DVF sans commune du périmètre');
 return rows;
}
async function department(year,dep,codes){
 const errors=[];
 for(const root of ['https://files.data.gouv.fr/geo-dvf','https://geo-dvf.s3.sbg.io.cloud.ovh.net']){
  const url=root+'/latest/csv/'+year+'/departements/'+dep+'.csv.gz';
  try{return await readFile(url,year,codes)}catch(error){errors.push(error.message)}
 }
 throw Error('DVF '+dep+' '+year+' : '+errors.join(', '));
}
function rentalStats(rows,year,code){
 const transactions=geo.oneSale(rows,year,code);
 const prices={appartements:[],maisons:[],petits:[],grands:[]};
 for(const item of transactions){
  prices[item.type].push(item.prix);
  if(item.type==='appartements'&&Number.isInteger(item.pieces))
   prices[item.pieces<=2?'petits':'grands'].push(item.prix);
 }
 const stats=Object.fromEntries(Object.entries(prices).map(([type,list])=>[type,{
  nombre_ventes:list.length,prix_m2:list.length>=5?geo.median(list):null,source_complete:true,erreur_source:null
 }]));
 return {stats,count:transactions.length};
}
function includeRows(output,records,year){
 for(const [code,rows] of records){
  const ventes=dvf.extract(rows,year,code).map(({annee,semestre,type,typologie,prix_m2})=>
   ({annee,semestre,type,typologie,prix_m2}));
  output.byYear.set(code+':'+year,{annee:year,code,disponible:true,ventes});
  if(!regional(code)||!rentalYears.includes(year))continue;
  const entry=output.communes[code]??={data:{},mutations_lues:0,erreurs_annees:[]};
  const {stats,count}=rentalStats(rows,year,code);
  entry.data[year]=stats;
  entry.mutations_lues+=count;
 }
}
function aggregate(groups,output,historical){
 const epci={groups:{},byCode:{}};
 for(const {epci:group,communes} of groups){
  const codes=communes.map(c=>c.code).sort();
  if(!/^\d{9}$/.test(group.code)||!codes.length||new Set(codes).size!==codes.length)
   throw Error('Composition intercommunale invalide');
  const files=codes.flatMap(code=>years.map(y=>output.byYear.get(code+':'+y))).filter(Boolean);
  const report=dvf.aggregateEpci(group,communes,files,historical);
  if(report.statut!=='disponible'||!rentalYears.some(y=>report.periodes[y]==='disponible'))continue;
  epci.groups[group.code]={...report,codes};
  for(const code of codes.filter(regional)){
   if(epci.byCode[code])throw Error('Plusieurs EPCI pour '+code);
   epci.byCode[code]=group.code;
  }
 }
 const communes={};
 for(const [code,entry] of Object.entries(output.communes)){
  if(rentalYears.every(y=>entry.data[y]))communes[code]={...entry,exhaustif:true};
 }
 return {epci,communes};
}
function indicators(codes,output,historical){
 // Ne publier que les distributions, les volumes et les médianes.
 // Les ventes unitaires restent chargées à la demande sur la carte.
 const parCommune={};
 for(const code of codes){
  const files=years.map(y=>output.byYear.get(code+':'+y));
  if(!files.every(file=>file?.disponible))continue;
  const data=dvf.statistics(dvf.townData(code,files,historical),0);
  if(data.ventes.length||data.note_dvf.annees.length!==4)continue;
  parCommune[code]=zlib.gzipSync(JSON.stringify(data)).toString('base64');
 }
 return parCommune;
}
async function prepare(){
 const isolees=[],groups=await require('./prepare-loyers').membres44_85(isolees);
 const codes=new Set(groups.flatMap(g=>g.communes.map(c=>c.code)).concat(isolees));
 const regionalCodes=[...codes].filter(regional);
 if(regionalCodes.length<400)throw Error('Périmètre administratif 44/85 incomplet');
 const depts=new Set([...codes].map(geo.department));
 const historical=await archives.many([...codes]);
 if(historical.erreurs.length)throw Error('Archives DVF 2019–2020 indisponibles');
 const output={byYear:new Map(),communes:{}};
 for(const year of years){
  console.log('DVF',year);
  for(const dep of depts){
   const wanted=new Set([...codes].filter(code=>geo.department(code)===dep));
   let records;
   try{records=await department(year,dep,wanted)}
   catch(error){
    if(year!==2026)throw error;
    // Le premier semestre 2026 peut n'être proposé qu'à l'échelle nationale.
    // Ne jamais additionner la source de secours aux fichiers déjà lus.
    console.warn(error.message,'— nouvelle livraison nationale DGFiP');
    const id=await stock2026.resource();
    records=await readFile('https://www.data.gouv.fr/api/1/datasets/r/'+id,year,codes);
    for(const code of codes)output.byYear.delete(code+':'+year);
    includeRows(output,records,year);
    break;
   }
   includeRows(output,records,year);
  }
  const covered=regionalCodes.filter(code=>output.byYear.has(code+':'+year));
  if(covered.length<regionalCodes.length*0.9)throw Error('Couverture DVF '+year+' insuffisante');
 }
 const {epci,communes}=aggregate(groups,output,historical);
 if(Object.keys(epci.byCode).length<regionalCodes.length*0.9||Object.keys(communes).length<regionalCodes.length*0.9)
  throw Error('Couverture finale DVF insuffisante');
 const parCommune=indicators(regionalCodes,output,historical);
 if(Object.keys(parCommune).length<regionalCodes.length*0.9)throw Error('Couverture des prix communaux insuffisante');
 console.log('Prix communaux',Object.keys(parCommune).length);
 const dir=path.join(__dirname,'..','data','cache-dvf');
 await fs.mkdir(dir,{recursive:true});
 const generatedAt=new Date().toISOString();
 for(const [name,content] of Object.entries({epci,communes:{communes},indicateurs:{parCommune}})){
  const file=path.join(dir,name+'.json');
  const json=JSON.stringify({version:1,generatedAt,...content});
  await fs.writeFile(file+'.tmp',json);
  await fs.rename(file+'.tmp',file);
  console.log(name,Buffer.byteLength(json),'octets');
 }
 console.log('Comparaisons',Object.keys(epci.groups).length,'EPCI ; rendements',Object.keys(communes).length,'communes');
}
module.exports={includeRows,aggregate,prepare,indicators};
if(require.main===module)prepare().catch(e=>{console.error(e.message);process.exitCode=1});
