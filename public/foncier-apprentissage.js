'use strict';
(function(root,build){
 const api=build();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.AtlasApprentissage=api;
})(globalThis,()=>{
 const familles=['terrain','diagnostic','localisation','batiment','equipements'];
 const types=['maison','appartement','terrain'];
 const seuil=5;
 const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
 const lotValide=s=>typeof s==='string'&&/^(?:44|85)\d{3}[A-Z0-9]{9}(?:\+(?:44|85)\d{3}[A-Z0-9]{9}){0,3}$/.test(s);
 function sourceAnnonce(lien){
  let u;try{u=new URL(lien)}catch{return ''}
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password)return '';
  const host=u.hostname.toLowerCase().replace(/^www\./,'');
  const path=u.pathname.replace(/\/+$/,'');
  let id;
  if((host==='leboncoin.fr'||host==='m.leboncoin.fr')&&(id=path.match(/\/(\d{6,})(?:\.htm)?$/)))return 'leboncoin.fr/'+id[1];
  if(host==='ouestfrance-immo.com'&&(id=path.match(/\/(\d+)\.htm$/)))return host+'/'+id[1];
  // Même identité que l’index des fiches, y compris depuis une liste de résultats.
  if(host==='seloger.com'&&/^\/annonces?\//i.test(path)&&(id=path.match(/\/([A-Z0-9]{6,20})(?:\.html?)?$/i)))return host+'/'+id[1].toUpperCase();
  for(const k of [...u.searchParams.keys()])if(/^(?:utm_.*|fbclid|gclid|msclkid|xtor)$/i.test(k))u.searchParams.delete(k);
  u.searchParams.sort();
  const query=u.searchParams.toString();
  return path||query?host+path+(query?'?'+query:''):'';
 }
 async function identite(lien,texte,p){
  const source=sourceAnnonce(lien),description=String(texte||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
  const annonce=!!source||description.length>=45;
  const profil=Object.fromEntries(Object.entries(p).filter(([k])=>!['mode','tolerance','rayon','centre','zone'].includes(k)).sort(([a],[b])=>a.localeCompare(b)));
  const valeur=source?'url/'+source:annonce?'texte/'+p.code_insee+'/'+description:'profil/'+JSON.stringify(profil);
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(valeur));
  return (annonce?'a-':'p-')+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 }
 function indices(c){
  const somme=familles.map(()=>0),nombre=familles.map(()=>0);
  for(const v of c.preuves||[]){
   const i=familles.indexOf(v.famille);
   if(i>=0&&Number.isFinite(v.concordance)){somme[i]+=v.concordance;nombre[i]++}
  }
  return somme.map((v,i)=>nombre[i]?Math.round(100*v/nombre[i]):null);
 }
 const vecteur=v=>Array.isArray(v)&&v.length===familles.length&&v.every(n=>n===null||Number.isInteger(n)&&n>=0&&n<=100);
 function evenement(e){
  if(!e||!uuid(e.id)||!uuid(e.recherche)||!Number.isSafeInteger(e.date)||e.date<=0||e.date>Date.now()+86400000)return null;
  const commun={id:e.id,recherche:e.recherche,date:e.date,type:e.type};
  if(e.type==='choix')return e.lot===null||lotValide(e.lot)?{...commun,lot:e.lot}:null;
  if(e.type!=='vue'||typeof e.cle!=='string'||!/^[ap]-[a-f0-9]{64}$/.test(e.cle)||!types.includes(e.bien)||!/^(44|85)\d{3}$/.test(e.commune)||typeof e.complete!=='boolean'||!Array.isArray(e.lots)||e.lots.length>20)return null;
  if(!e.lots.every(x=>Array.isArray(x)&&x.length===3&&lotValide(x[0])&&Number.isSafeInteger(x[1])&&x[1]>0&&x[1]<=200000&&vecteur(x[2])))return null;
  return {...commun,cle:e.cle,bien:e.bien,commune:e.commune,complete:e.complete,lots:e.lots};
 }
 const ordre=(a,b)=>a.date-b.date||a.id.localeCompare(b.id);
 function bilan(events){
  const sessions=new Map();
  for(const e of events){
   let s=sessions.get(e.recherche);
   if(!s){s={lots:new Map(),complete:false,debut:Infinity,action:null};sessions.set(e.recherche,s)}
   if(e.type==='choix'){
    if(!s.action||ordre(e,s.action)>0)s.action=e;
   }else{
    s.cle=e.cle;s.bien=e.bien;s.debut=Math.min(s.debut,e.date);s.complete||=e.complete;
    for(const [id,rang,qualite] of e.lots)if(!s.lots.has(id)||s.lots.get(id).rang>rang)s.lots.set(id,{rang,qualite});
   }
  }
  const derniers=new Map(),echecs=new Map();
  let confirmes=0,sans=0,partiels=0;
  for(const [id,s] of sessions){
   if(!s.cle){sessions.delete(id);continue}
   if(s.action?.lot&&!s.lots.has(s.action.lot))s.action=null;
   if(s.action?.lot)confirmes++;else if(s.complete)sans++;else partiels++;
   if(s.action&&(!derniers.has(s.cle)||ordre(s.action,derniers.get(s.cle).action)>0))derniers.set(s.cle,s);
   if(s.complete&&!s.action?.lot&&(!echecs.has(s.cle)||echecs.get(s.cle).debut<s.debut))echecs.set(s.cle,s);
  }
  return {sessions,derniers,echecs,confirmes,sans,partiels};
 }
 function politique(b,cle,bien){
  const somme=familles.map(()=>0),n=familles.map(()=>0);
  for(const s of b.derniers.values()){
   if(s.bien!==bien||!s.action.lot)continue;
   const positif=s.lots.get(s.action.lot).qualite;
   const autres=[...s.lots].filter(([id])=>id!==s.action.lot).map(([,v])=>v.qualite);
   positif.forEach((v,i)=>{
    if(v===null)return;
    const valeurs=autres.map(x=>x[i]).filter(x=>x!==null);
    if(valeurs.length){
     somme[i]+=(v-valeurs.reduce((a,x)=>a+x,0)/valeurs.length)/100;
     n[i]++;
    }
   });
  }
  const poids=somme.map((s,i)=>n[i]>=seuil?Math.round(100*4*s/(n[i]+seuil))/100:0);
  const annonce=cle?.startsWith('a-');
  const confirme=annonce?b.derniers.get(cle)?.action.lot||null:null;
  const vus=annonce&&!confirme?[...(b.echecs.get(cle)?.lots.keys()||[])].slice(0,100):[];
  return {confirme,vus,poids};
 }
 function comparer(mode){
  return (a,b)=>{
   const ecart=(a.ecart_m2??Infinity)-(b.ecart_m2??Infinity);
   if(mode!=='pertinence'&&ecart)return ecart;
   return Number(!!b.deja_confirme)-Number(!!a.deja_confirme)||
    (b.indice_classement??b.score)-(a.indice_classement??a.score)||b.score-a.score||
    b.couverture-a.couverture||ecart||a.id.localeCompare(b.id);
  };
 }
 function classer(base,mode,politique){
  if(!politique)return base;
  const confirme=lotValide(politique.confirme)?politique.confirme:null;
  const vus=new Set(Array.isArray(politique.vus)?politique.vus.slice(0,100).filter(lotValide):[]);
  const poids=Array.isArray(politique.poids)&&politique.poids.length===familles.length?politique.poids.map(n=>Number.isFinite(n)?Math.max(-4,Math.min(4,n)):0):[];
  const pondere=poids.some(Boolean);
  if(!confirme&&!vus.size&&!pondere)return base;
  return base.map(c=>{
   let ajustement=0;
   if(pondere)indices(c).forEach((n,i)=>{if(n!==null)ajustement+=poids[i]*(n/100-.5)});
   const indice=c.score+Math.max(-4,Math.min(4,ajustement))-(vus.has(c.id)?1:0);
   return {...c,deja_confirme:c.id===confirme,indice_classement:Math.round(indice*100)/100};
  }).sort(comparer(mode));
 }
 return {familles,seuil,sourceAnnonce,identite,indices,evenement,bilan,politique,comparer,classer};
});
