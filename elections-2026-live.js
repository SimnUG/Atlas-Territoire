'use strict';
/*
 * Résultats officiels des municipales 2026 — ministère de l'Intérieur.
 * Les fichiers nationaux communaux sont indexés en mémoire par code INSEE pour
 * éviter d'utiliser les chiffres d'une commune homonyme ou d'un autre département.
 * Sources vérifiées (data.gouv.fr) : 1er tour et 2nd tour, mars 2026.
 */
const SOURCES=[
 {tour:1,id:'4feeef01-24f7-4d5a-914f-8aa806f31ec2',
  file:'https://static.data.gouv.fr/resources/elections-municipales-2026-resultats-du-premier-tour/20260320-164339/municipales-2026-resultats-communes-2026-03-20.csv',
  url:'https://www.data.gouv.fr/datasets/elections-municipales-2026-resultats-du-premier-tour'},
 {tour:2,id:'6ff67a28-01bf-459e-beca-dd7aa8132dc1',
  file:'https://static.data.gouv.fr/resources/elections-municipales-2026-resultats-du-scond-tour/20260323-180124/municipales-2026-resultats-communes-2026-03-23-16h14.csv',
  url:'https://www.data.gouv.fr/datasets/elections-municipales-2026-resultats-du-second-tour'}
];
const BASE='https://www.data.gouv.fr/api/1/datasets/r/';
const CACHE=new Map(),TTL=24*3600000;
function normalize(s){
 return String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
   .replace(/[^a-z0-9]+/g,' ').trim();
}
function num(v){
 if(typeof v==='number')return Number.isFinite(v)?v:null;
 const clean=String(v??'').replace(/[\u202f\u00a0\s%]/g,'').replace(',','.');
 return /^-?\d+(?:\.\d+)?$/.test(clean)?Number(clean):null;
}
function csvRows(data,sep=';'){
 const rows=[];let row=[],cell='',quoted=false;
 data=String(data||'').replace(/^\uFEFF/,'');
 for(let i=0;i<data.length;i++){
  const char=data[i];
  if(char==='"'){
   if(quoted&&data[i+1]==='"'){cell+='"';i++}else quoted=!quoted;
  }else if(!quoted&&char===sep){row.push(cell.trim());cell=''}
  else if(!quoted&&(char==='\n'||char==='\r')){
   if(char==='\r'&&data[i+1]==='\n')i++;
   row.push(cell.trim());
   if(row.some(Boolean))rows.push(row);
   row=[];cell='';
  }else cell+=char;
 }
 row.push(cell.trim());if(row.some(Boolean))rows.push(row);
 return rows;
}
function titleLookup(head){
 const names=head.map(normalize);
 function col(...choices){
  for(const key of choices){
   const n=normalize(key),i=names.indexOf(n);
   if(i>=0)return i;
  }
  return -1;
 }
 return {names,col};
}
function codeOf(record){
 const keys=titleLookup(Object.keys(record)),values=Object.values(record);
 const get=(...p)=>{const index=keys.col(...p);return index>=0?values[index]:null};
 const direct=String(get('Code INSEE','Code INSEE de la commune','Codgeo','Code geo')??'').trim().toUpperCase();
 if(/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(direct))return direct;
 const dept=String(get('Code département','Code departement','Département','Code du département')??'').trim().toUpperCase();
 const commune=String(get('Code commune','Code de la commune','Code secteur')??'').trim().toUpperCase();
 if(!/^(?:[0-9]{2}|2A|2B|97[1-8])$/.test(dept))return null;
 const width=dept.length===3?2:3;
 if(!new RegExp('^[0-9]{1,'+width+'}$').test(commune)){
  if(commune.length===5&&commune.startsWith(dept))return commune;
  return null;
 }
 return dept+commune.padStart(width,'0');
}
// Les fichiers nationaux comportent de nombreuses colonnes candidates.
 // Pré-indexer une seule fois les intitulés d'une ligne, au lieu de refaire
 // Object.entries() et une recherche linéaire pour chacune des listes.
const NORMALIZED_FIELDS=new WeakMap();
function pick(row,...names){
 let fields=NORMALIZED_FIELDS.get(row);
 if(!fields){
  fields=new Map();
  for(const [key,value] of Object.entries(row))fields.set(normalize(key),value);
  NORMALIZED_FIELDS.set(row,fields);
 }
 for(const name of names){
  const value=fields.get(normalize(name));
  if(value!==undefined&&value!==null&&String(value).trim()!=='')return value;
 }
 return null;
}
function candidates(row){
 const list=[];
 for(let i=1;i<=60;i++){
  const voix=num(pick(row,'Voix '+i,'Nombre de voix '+i));
  if(voix===null)continue;
  const surname=String(pick(row,'Nom candidat '+i,'Nom du candidat '+i)||'').trim();
  const firstname=String(pick(row,'Prénom candidat '+i,'Prenom candidat '+i)||'').trim();
  const label=String(pick(row,'Libellé abrégé de liste '+i,'Libellé de liste '+i,'Liste '+i)||'').trim();
  const nom=[firstname,surname].filter(Boolean).join(' ').trim()||label;
  if(!nom)continue;
  const nuance=String(pick(row,'Nuance liste '+i,'Nuance '+i)||'').trim();
  list.push({nom,nuance,voix});
 }
 return list;
}
function parseRound(row,tour){
 const code=codeOf(row);
 if(!code||!/^(?:[0-9]{5}|2[AB][0-9]{3})$/.test(code))return null;
 const inscrits=num(pick(row,'Inscrits','Nombre inscrits','Nombre d inscrits'));
 const votants=num(pick(row,'Votants','Nombre votants','Nombre de votants'));
 const abstentions=num(pick(row,'Abstentions','Nombre abstentions'))??(inscrits!==null&&votants!==null?inscrits-votants:null);
 const exprimes=num(pick(row,'Exprimés','Exprimes','Nombre de suffrages exprimés'));
 const blancs=num(pick(row,'Blancs','Bulletins blancs'));
 const nuls=num(pick(row,'Nuls','Bulletins nuls'));
 const choices=candidates(row);
 if(inscrits===null||exprimes===null||!choices.length)return null;
 if(choices.some(c=>c.voix<0)||choices.reduce((s,c)=>s+c.voix,0)>exprimes+2)return null;
 return {code,annee:2026,tour,inscrits,votants,abstentions,exprimes,blancs,nuls,
  blancs_nuls:blancs!==null&&nuls!==null?blancs+nuls:null,
  candidats:choices,bureaux:[],commune:String(pick(row,'Libellé commune','Nom commune','Commune')||'').trim()};
}
function forEachCsvRow(text,sep,callback){
 // Parcours en flux dans une unique chaîne : évite de conserver >2 millions
 // de cellules CSV du fichier national en mémoire sur les instances Render.
 let row=[],cell='',quoted=false;
 text=String(text||'').replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){
  const char=text[i];
  if(char==='"'){
   if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted;
  }else if(!quoted&&char===sep){row.push(cell.trim());cell=''}
  else if(!quoted&&(char==='\n'||char==='\r')){
   if(char==='\r'&&text[i+1]==='\n')i++;
   row.push(cell.trim());if(row.some(Boolean))callback(row);
   row=[];cell='';
  }else cell+=char;
 }
 row.push(cell.trim());if(row.some(Boolean))callback(row);
}
function parseOfficial(text,tour){
 const firstLine=String(text).split(/\r?\n/,1)[0]||'';
 const choices=[';','\t',','];
 const sep=choices.sort((a,b)=>firstLine.split(b).length-firstLine.split(a).length)[0];
 let head=null,idxDept=-1,idxComm=-1,seen=0;
 const map=new Map();
 forEachCsvRow(text,sep,parts=>{
  seen++;
  if(!head){
   if(seen>15)throw Error('En-têtes officiels de code commune/département absents');
   const name=parts.map(normalize);
   idxDept=name.indexOf('code departement');idxComm=name.indexOf('code commune');
   if(idxDept>=0&&idxComm>=0)head=parts;
   return;
  }
  if(parts.length<Math.min(8,head.length))return;
  const dept=String(parts[idxDept]??'').trim();
  if(!/^(?:[0-9]{2}|2A|2B|97[1-8])$/.test(dept))return;
  const code=String(parts[idxComm]??'').trim();
  if(!/^\d{1,5}$/.test(code))return;
  const row=Object.fromEntries(head.map((k,i)=>[k,parts[i]??'']));
  const item=parseRound(row,tour);
  if(!item)return;
  if(map.has(item.code))throw Error('Doublon communal '+item.code+' dans les résultats du tour '+tour);
  map.set(item.code,item);
 });
 if(!head)throw Error('En-têtes officiels de code commune/département absents');
 return map;
}
async function download(source){
 const addresses=[source.file,BASE+source.id];
 const errors=[];
 for(const address of addresses){
  try{
   const r=await fetch(address,{signal:AbortSignal.timeout(60000),
    headers:{Accept:'text/csv,application/octet-stream;q=0.9,*/*;q=0.5'}});
   if(!r.ok)throw Error('HTTP '+r.status);
   const buffer=await r.arrayBuffer();
   if(buffer.byteLength<10000||buffer.byteLength>70000000)throw Error('Taille inattendue ('+buffer.byteLength+')');
   let body;
   try{body=new TextDecoder('utf-8',{fatal:true}).decode(buffer)}
   catch(_){body=new TextDecoder('windows-1252').decode(buffer)}
   const parsed=parseOfficial(body,source.tour);
   if(source.tour===1&&parsed.size<10000)
    throw Error('Inventaire national incomplet : '+parsed.size+' communes trouvées');
   return parsed;
  }catch(e){errors.push(new URL(address).hostname+' : '+e.message)}
 }
 throw Error('Fichier officiel du tour '+source.tour+' indisponible : '+errors.join('; '));
}
async function index(source){
 const old=CACHE.get(source.tour);
 if(old&&old.expire>Date.now())return old.promise;
 const promise=download(source);
 CACHE.set(source.tour,{promise,expire:Date.now()+TTL});
 try{return await promise}
 catch(e){CACHE.delete(source.tour);throw e}
}
async function get(code){
 if(!/^(?:[0-9]{5}|2[AB][0-9]{3})$/i.test(String(code||'')))return {statut:'invalide',scrutins:[],raison:'Code INSEE invalide'};
 const batches=await Promise.allSettled(SOURCES.map(s=>index(s)));
 const scrutins=[],errors=[];
 for(let i=0;i<SOURCES.length;i++){
  const response=batches[i],source=SOURCES[i];
  if(response.status==='rejected'){errors.push('Tour '+source.tour+' : '+response.reason.message);continue}
  const record=response.value.get(code);
  if(record){record.source=source.url;scrutins.push(record)}
 }
 if(!scrutins.length){
  return {statut:'indisponible',code_insee:code,scrutins:[],
   raison:errors.length?'Téléchargement des résultats officiels indisponible : '+errors.join('; '):
    'Aucun résultat municipal identifié pour cette commune dans les fichiers officiels 2026.',
   sources:SOURCES.map(x=>({annee:2026,tour:x.tour,url:x.url}))};
 }
 return {statut:'disponible',code_insee:code,scrutins,
  sources:SOURCES.filter(s=>scrutins.some(x=>x.tour===s.tour)).map(s=>({annee:2026,tour:s.tour,url:s.url})),
  avertissement:'Résultats officiels communaux des municipales 2026. Le détail par bureau de vote est affiché uniquement lorsqu’il existe dans l’index validé.'};
}
module.exports={get,parseOfficial,parseRound,codeOf,candidates,csvRows,forEachCsvRow,pick,SOURCES};
