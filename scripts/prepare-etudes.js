'use strict';
/* Prépare une fois par an les réponses annuelles de chaque commune du 44 et du 85.
 *
 * Les calculs sont ceux du site : les modules habituels sont appelés tels quels. Seule
 * leur source change. Au lieu d'interroger l'API de l'Insee commune par commune, ce
 * programme télécharge une fois les fichiers complets et répond à leur place.
 *
 *   node scripts/prepare-etudes.js             toutes les communes
 *   node scripts/prepare-etudes.js 44109 85191 quelques communes
 */
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const zlib=require('node:zlib');
const readline=require('node:readline');
const {spawn,execFile}=require('node:child_process');
const {promisify}=require('node:util');
const lancer=promisify(execFile);
const {DOSSIER,ROUTES}=require('../etudes-preparees');
const MELODI='https://api.insee.fr/melodi/';
// Jeu Insee : années utiles aux calculs (vide = toutes).
const JEUX={
 DS_RP_POPULATION_PRINC:[],DS_RP_POPULATION_COMP:[],DS_RP_TD_NAT_AGESEX_PRINC:['2023'],
 DS_RP_TD_IMMI_AGESEXEMPSTA_PRINC:['2023'],DS_POPULATIONS_HISTORIQUES:[],
 DS_RP_MENAGES_COMP:[],DS_RP_FAMILLE_COMP:[],DS_RP_EMPLOI_LR_PRINC:[],DS_RP_EMPLOI_LT_PRINC:[],
 DS_RP_TD_MIGRES_PRINC:['2023'],DS_RP_DIPLOMES_PRINC:['2023'],DS_RP_TD_LOGEMENT_CARACT_PRINC:['2023'],
 DS_BPE:['2025']
};
const MILLESIMES={
 administratif:'Référentiel administratif en cours',population:'RP 2023',familles:'RP 2023',emploi:'RP 2023',
 salaires:'Bases tous salariés 2022',revenus:'Filosofi 2021',migrations:'RP 2023',mobilite:'RP 2023',
 portrait:'RP 2023',equipements:'BPE 2025',sru:'Inventaire au 1er janvier 2025',zonage:'Classement au 26 juin 2026'
};
const HORS_DIMENSIONS=/^(?:OBS_|CONF_|DECIMALS|UNIT_)/;
const champs=ligne=>ligne.split(';').map(c=>c.replace(/^"|"$/g,''));
const attendre=ms=>new Promise(r=>setTimeout(r,ms));

/* Une ligne du fichier complet, sous la forme que rend l'API. */
function observation(entete,ligne){
 const cellules=champs(ligne),dimensions={},attributes={};
 let valeur=null;
 entete.forEach((nom,i)=>{
  const v=cellules[i];
  if(nom==='OBS_VALUE'||nom==='OBS_VALUE_NIVEAU')valeur=v===''||v===undefined||!Number.isFinite(Number(v))?null:Number(v);
  else if(nom==='GEO_OBJECT'||nom==='GEO')return;
  else if(HORS_DIMENSIONS.test(nom))attributes[nom]=v;
  else if(v!=='')dimensions[nom]=v;
 });
 dimensions.GEO='2026-'+cellules[entete.indexOf('GEO_OBJECT')]+'-'+cellules[entete.indexOf('GEO')];
 return {dimensions,attributes,measures:{OBS_VALUE_NIVEAU:valeur===null?{}:{value:valeur}}};
}
/* Lit un fichier complet au fil de l'eau et ne garde que les territoires utiles. */
async function lireJeu(flux,utile,annees=[]){
 const zones=new Map();let entete=null,geo=-1,objet=-1,annee=-1;
 for await(const brute of readline.createInterface({input:flux,crlfDelay:Infinity})){
  const ligne=brute.replace(/^\uFEFF/,'');
  if(!entete){
   entete=champs(ligne);geo=entete.indexOf('GEO');objet=entete.indexOf('GEO_OBJECT');annee=entete.indexOf('TIME_PERIOD');
   if(geo<0||objet<0||annee<0||!entete.some(x=>x==='OBS_VALUE'||x==='OBS_VALUE_NIVEAU'))
    throw Error('Colonnes inattendues : '+entete.join(' '));
   continue;
  }
  const c=ligne.split(';'),net=i=>(c[i]||'').replace(/^"|"$/g,'');
  const cle=net(objet)+'-'+net(geo);
  if(!utile(cle)||annees.length&&!annees.includes(net(annee)))continue;
  if(!zones.has(cle))zones.set(cle,[]);
  zones.get(cle).push(ligne);
 }
 if(!entete||!zones.size)throw Error('Fichier sans territoire utile');
 return {entete,zones};
}
/* Répond à une demande faite à l'API Insee, à partir des lignes gardées. */
function repondre(jeux,url){
 const u=new URL(url),jeu=jeux.get(u.pathname.split('/').pop());
 if(!jeu)return null;
 const zone=(u.searchParams.get('GEO')||'').replace(/^\d{4}-/,'');
 const filtres=[...u.searchParams].filter(([k])=>!['GEO','maxResult','page','range'].includes(k));
 const observations=(jeu.zones.get(zone)||[]).map(l=>observation(jeu.entete,l))
  .filter(o=>filtres.every(([k,v])=>String(o.dimensions[k])===v));
 const max=Number(u.searchParams.get('maxResult'))||Infinity;
 // L'API annonce une page suivante au-delà de la limite demandée : même comportement ici.
 return {observations,...(observations.length>max&&!/DS_BPE/.test(url)?{paging:{next:'suite'}}:{})};
}
/* L'adresse du fichier complet porte souvent son millésime : elle se lit au catalogue. */
async function adresseFichier(jeu){
 const {stdout}=await lancer('curl',['--fail','--location','--silent','--show-error','--max-time','90',MELODI+'catalog/'+jeu],{maxBuffer:5e7});
 const fiche=[JSON.parse(stdout)].flat()[0],adresse=(fiche?.product||[]).map(p=>p.accessURL).find(u=>/_CSV_FR$/.test(u||''));
 if(!adresse?.startsWith(MELODI+'file/'+jeu+'/'))throw Error('Fichier CSV absent du catalogue');
 return adresse;
}
async function telecharger(jeu,dossier,utile){
 const zip=path.join(dossier,jeu+'.zip');
 for(let essai=1;;essai++){
  try{
   const debut=Date.now(),adresse=await adresseFichier(jeu);
   // L'envoi de l'Insee se fige souvent vers 20 Mo : la demande suivante reprend là où il s'est arrêté.
   for(let morceau=1;;morceau++){
    try{
     await lancer('curl',['--fail','--location','--silent','--show-error','--connect-timeout','25','--max-time','1800',
      '--speed-limit','2000','--speed-time','20','--continue-at','-','--output',zip,adresse]);
     break;
    }catch(e){
     // 18 : envoi coupé ; 28 : plus rien n'arrive ; 56 : connexion perdue. Le reste est une vraie panne.
     if(![18,28,56].includes(e.code)||morceau===30)throw e;
     await attendre(3000);
    }
   }
   const {stdout}=await lancer('unzip',['-Z1',zip]);
   const nom=stdout.split('\n').find(x=>/_data\.csv$/i.test(x));
   if(!nom)throw Error('Fichier de données absent de l’archive : '+stdout.trim());
   const lecture=spawn('unzip',['-p',zip,nom],{stdio:['ignore','pipe','inherit']});
   const fin=new Promise((oui,non)=>lecture.on('close',c=>c?non(Error('Archive abîmée')):oui()));
   const [resultat]=await Promise.all([lireJeu(lecture.stdout,utile,JEUX[jeu]),fin]);
   console.log(jeu,'·',Math.round(fs.statSync(zip).size/1e6)+' Mo ·',Math.round((Date.now()-debut)/1000)+' s ·',resultat.zones.size,'territoires');
   return resultat;
  }catch(e){
   if(essai===4)throw Error(jeu+' : '+String(e.stderr||e.message).trim());
   console.warn(jeu,'essai',essai,String(e.stderr||e.message).trim());await attendre(essai*20000);
  }finally{fs.rmSync(zip,{force:true})}
 }
}
/* Remplace fetch pendant la préparation. `pannes` reçoit chaque source qui n'a pas répondu. */
function brancher(jeux,communes,pannes,reel=globalThis.fetch){
 const memoire=new Map();
 const json=corps=>new Response(JSON.stringify(corps),{headers:{'Content-Type':'application/json'}});
 const direct=async(url,init)=>{
  for(let essai=1;;essai++){
   try{
    const r=await reel(url,{headers:init?.headers,signal:AbortSignal.timeout(240000)});
    if(!r.ok)throw Error('HTTP '+r.status);
    return {corps:Buffer.from(await r.arrayBuffer()),type:r.headers.get('content-type')||''};
   }catch(e){if(essai===4)throw e;await attendre(essai*8000)}
  }
 };
 globalThis.fetch=async(entree,init)=>{
  const url=String(entree),u=new URL(url);
  if(url.startsWith(MELODI+'data/')){
   const r=repondre(jeux,url);
   if(r)return json(r);
   pannes.push(u.pathname.split('/').pop());throw Error('Jeu Insee non téléchargé');
  }
  // Le classement ABC se lit dans le fichier national, pas commune par commune.
  if(u.hostname==='tabular-api.data.gouv.fr')throw Error('Lecture par fichier complet');
  const commune=/^\/communes\/(\w{5})$/.exec(u.pathname)?.[1];
  if(u.hostname==='geo.api.gouv.fr'&&communes.has(commune))return json(communes.get(commune));
  if(!memoire.has(url))memoire.set(url,direct(url,init));
  try{const {corps,type}=await memoire.get(url);return new Response(corps,{headers:{'Content-Type':type,'Content-Length':String(corps.length)}})}
  catch(e){pannes.push(u.hostname+u.pathname);throw e}
 };
 return ()=>{globalThis.fetch=reel};
}
const calculs=(code,epci)=>({
 administratif:()=>require('../administrative-profile').profile(code),
 population:()=>require('../population-insee').population({commune:code,epci}),
 familles:()=>require('../familles-insee').families({commune:code,epci}),
 emploi:()=>require('../emploi-insee').employment({commune:code,epci}),
 salaires:()=>require('../salaires-insee').salaries({commune:code,epci,departement:code.slice(0,2)}),
 revenus:()=>require('../revenus-insee').revenues({commune:code}),
 migrations:()=>require('../migrations-insee').migrations(code),
 mobilite:()=>require('../migrations-melodi').migrations(code),
 portrait:()=>require('../elections-persona-insee').portrait(code),
 equipements:()=>require('../equipements-bpe-2025').get(code),
 sru:()=>require('../sru-inventaire').inventaire(code),
 zonage:()=>require('../zonage-abc-2026').zonage(code)
});
const sansDate=r=>{const {generated_at,...reste}=r||{};return reste};
/* Réponses d'une commune. Une réponse n'est gardée que si toutes ses sources ont répondu. */
async function preparer(code,epci,pannes){
 const reponses={},manques={};
 for(const [cle,calcul] of Object.entries(calculs(code,epci))){
  pannes.length=0;
  try{
   const r=await calcul();
   if(pannes.length)manques[cle]='source sans réponse : '+[...new Set(pannes)].join(', ');
   else if(!r||cle==='administratif'&&!r.commune)manques[cle]='réponse vide';
   else reponses[cle]=sansDate(r);
  }catch(e){manques[cle]=e.message}
 }
 return {reponses,manques};
}
async function territoires(){
 const champsGeo='nom,code,population,codeEpci,codeDepartement,codeRegion,epci,departement,region',communes=new Map();
 for(const dep of ['44','85']){
  const r=await fetch(`https://geo.api.gouv.fr/departements/${dep}/communes?fields=${champsGeo}&format=json`,{signal:AbortSignal.timeout(60000)});
  if(!r.ok)throw Error('API Géo HTTP '+r.status);
  for(const c of await r.json())communes.set(c.code,c);
 }
 if(communes.size<440)throw Error('Liste des communes incomplète : '+communes.size);
 return communes;
}
async function main(demandees){
 const communes=await territoires(),epcis=new Set([...communes.values()].map(c=>c.codeEpci).filter(Boolean));
 const utile=cle=>/^COM-(?:44|85)\d{3}$/.test(cle)||cle.startsWith('EPCI')&&epcis.has(cle.split('-').pop())||cle.startsWith('FRANCE-');
 const dossier=fs.mkdtempSync(path.join(os.tmpdir(),'atlas-etudes-')),jeux=new Map(),pannes=[];
 const file=Object.keys(JEUX);
 await Promise.all([1,2,3,4].map(async()=>{
  for(let jeu;jeu=file.shift();){
   try{jeux.set(jeu,await telecharger(jeu,dossier,utile))}
   catch(e){console.error('SOURCE EN PANNE',e.message)}
  }
 }));
 fs.rmSync(dossier,{recursive:true,force:true});
 const debrancher=brancher(jeux,communes,pannes);
 fs.mkdirSync(DOSSIER,{recursive:true});
 const jour=new Date().toISOString().slice(0,10),bilan={},exemples={};let ecrits=0,octets=0;
 for(const code of demandees.length?demandees:[...communes.keys()].sort()){
  const epci=communes.get(code)?.codeEpci||null;
  const {reponses,manques}=await preparer(code,epci,pannes);
  for(const [cle,raison] of Object.entries(manques)){bilan[cle]=(bilan[cle]||0)+1;exemples[cle]??=code+' : '+raison}
  const fichier=path.join(DOSSIER,code+'.json.gz');
  let ancien=null;try{ancien=JSON.parse(zlib.gunzipSync(fs.readFileSync(fichier)))}catch(_){}
  // Une source en panne aujourd'hui ne fait pas perdre la réponse complète d'hier.
  if(ancien?.code_epci===epci)for(const cle of Object.keys(manques))if(ancien.reponses[cle])reponses[cle]=ancien.reponses[cle];
  if(!Object.keys(reponses).length)continue;
  const ordre={};for(const cle of Object.values(ROUTES))if(reponses[cle])ordre[cle]=reponses[cle];
  const contenu={code_insee:code,code_epci:epci,prepare_le:jour,
   millesimes:Object.fromEntries(Object.keys(ordre).map(k=>[k,MILLESIMES[k]])),reponses:ordre};
  if(ancien&&JSON.stringify({...ancien,prepare_le:jour})===JSON.stringify(contenu))continue;
  const gz=zlib.gzipSync(JSON.stringify(contenu),{level:9});
  fs.writeFileSync(fichier,gz);ecrits++;octets+=gz.length;
 }
 debrancher();
 console.log(ecrits,'fichiers écrits ·',Math.round(octets/1024)+' Ko');
 console.log('Réponses non préparées :',JSON.stringify(bilan),JSON.stringify(exemples,null,1));
}
module.exports={observation,lireJeu,repondre,brancher,calculs,sansDate,JEUX,territoires};
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e);process.exit(1)});
