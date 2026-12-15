#!/usr/bin/env node
'use strict';
// Hors processus HTTP. « node scripts/prepare-archives.js [migrations|bureaux] ».
// Un index ne contient que les statistiques agrégées par commune. Les fichiers
// nationaux ne doivent jamais être copiés dans les répertoires de sortie.
const fs=require('node:fs/promises');
const zlib=require('node:zlib');
const path=require('node:path');
const migrations=require('../migrations-detail-insee');
const bureaux=require('../elections-bureaux-2026');
const {supported}=require('../scope-44-85');

const directory=path.join(__dirname,'..','data','archives-44-85');
async function* migrationRows(){
 yield* migrations.compileArchive(await migrations.sharedZip());
}
async function* electionRows(){
 const rounds=[];
 // Un seul passage dans chacun des deux CSV. Toutes les lignes hors 44/85
 // sont écartées avant l'analyse détaillée des listes de candidats.
 for(const source of bureaux.FILES){
  const index=await bureaux.localIndex(source);
  rounds.push({source,index});
 }
 const codes=new Set(rounds.flatMap(r=>[...r.index.keys()]));
 for(const code of [...codes].sort()){
  yield bureaux.report(code,rounds.map(({source,index})=>({
   status:'fulfilled',value:{source,bureaux:index.get(code)||[]}
  })));
 }
}
const targets={
 migrations:{name:'migrations-2023',rows:migrationRows,read:migrations.prepared},
 bureaux:{name:'bureaux-2026',rows:electionRows,read:bureaux.prepared}
};
async function prepare({name,rows,read},root=directory){
 await fs.mkdir(root,{recursive:true});
 const final=path.join(root,name),temp=await fs.mkdtemp(path.join(root,'.preparation-'));
 const next=path.join(temp,'nouveau'),old=path.join(temp,'precedent');
 const seen=new Set(),counts={'44':0,'85':0};
 let bytes=0,backup=false;
 try{
  await fs.mkdir(next);
  for await(const row of rows()){
   const code=row.code_insee;
   if(!supported(code)||seen.has(code)||row.statut!=='disponible'||row.partiel)
    throw Error(name+' : commune invalide ou dupliquée '+code);
   const payload=zlib.gzipSync(JSON.stringify(row));
   await fs.writeFile(path.join(next,code+'.json.gz'),payload);
   if(!await read(code,next))throw Error(name+' : lecture impossible pour '+code);
   seen.add(code);counts[code.slice(0,2)]++;bytes+=payload.length;
  }
  // 207 et 253 communes dans le référentiel Focus. Conserver une petite
  // marge pour les différences de géographie ou les communes sans scrutin.
  if(counts['44']<195||counts['85']<240)
   throw Error(name+' : couverture insuffisante '+JSON.stringify(counts));
  let previous;
  try{previous=await fs.readdir(final)}catch(e){if(e.code!=='ENOENT')throw e}
  if(previous){
   for(const file of previous){
    if(!/^(44|85)\d{3}\.json\.gz$/.test(file)||!seen.has(file.slice(0,5)))
     throw Error(name+' : fichier existant sans remplacement '+file);
   }
   await fs.rename(final,old);
   backup=true;
  }
  try{
   await fs.rename(next,final);
   backup=false;
  }catch(e){
   if(backup){await fs.rename(old,final);backup=false}
   throw e;
  }
  console.info(name,seen.size,'communes',counts,bytes,'octets compressés');
 }finally{
  if(!backup)await fs.rm(temp,{recursive:true,force:true});
 }
}
async function main(names){
 for(const key of names.length?names:Object.keys(targets)){
  if(!Object.hasOwn(targets,key))throw Error('Choisir migrations ou bureaux');
  await prepare(targets[key]);
 }
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={targets,prepare};
