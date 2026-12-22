'use strict';
(()=>{
 const modele=window.AtlasApprentissage,prefix='atlas.radar.envoi.';
 const events=new Map(),bases=new Map(),visites=new Map();
 let db=null,repere={base:null,apres:0},synchro=null,reessai=null,delai=2000;
 let stockageLocal=true,distante=false,localUniquement=false,derniereDate=0,version=0,calcul=null;
 function retenir(e){
  if(events.has(e.id))return;
  events.set(e.id,e);version++;derniereDate=Math.max(derniereDate,e.date);
  if(e.type==='vue'){
   let vus=visites.get(e.recherche);
   if(!vus){vus={lots:new Set(),complete:false};visites.set(e.recherche,vus)}
   vus.complete||=e.complete;
   for(const [id] of e.lots)vus.lots.add(id);
  }
 }
 function operation(req){return new Promise((ok,ko)=>{req.onsuccess=()=>ok(req.result);req.onerror=()=>ko(req.error)})}
 async function ouvrir(){
  const req=indexedDB.open('atlas-radar-retours',1);
  req.onupgradeneeded=()=>{req.result.createObjectStore('journal',{keyPath:'id'});req.result.createObjectStore('etat')};
  const base=await operation(req),tx=base.transaction(['journal','etat']);
  const [rows,marque]=await Promise.all([operation(tx.objectStore('journal').getAll()),operation(tx.objectStore('etat').get('curseur'))]);
  for(const row of rows){retenir(row.e);bases.set(row.id,row.base)}
  if(marque)repere=marque;
  db=base;
 }
 function provisoire(e){
  try{localStorage.setItem(prefix+e.id,JSON.stringify(e));return true}catch{return false}
 }
 function enlever(id){try{localStorage.removeItem(prefix+id)}catch{}}
 function ecrire(rows,marque){
  if(!db)return Promise.resolve(false);
  return new Promise((ok,ko)=>{
   const tx=db.transaction(['journal','etat'],'readwrite');
   for(const row of rows)tx.objectStore('journal').put(row);
   if(marque)tx.objectStore('etat').put(marque,'curseur');
   tx.oncomplete=()=>ok(true);tx.onabort=tx.onerror=()=>ko(tx.error||Error('Stockage indisponible'));
  }).catch(()=>false);
 }
 const pret=(async()=>{
  try{await ouvrir()}catch{stockageLocal=false}
  try{
   for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i);
    if(k?.startsWith(prefix)){const e=modele.evenement(JSON.parse(localStorage.getItem(k)));if(e)retenir(e)}
   }
  }catch{if(!db)stockageLocal=false}
 })();
 function bilan(){
  if(!calcul||calcul.version!==version)calcul={version,bilan:modele.bilan(events.values())};
  return calcul.bilan;
 }
 async function enregistrer(batch){
  if(!batch.length)return;
  for(const e of batch){retenir(e);if(!provisoire(e)&&!db)stockageLocal=false}
  await pret;
  const rows=batch.map(e=>({id:e.id,e,base:bases.get(e.id)||null}));
  if(await ecrire(rows))for(const e of batch)enlever(e.id);
  else if(!rows.every(({e})=>provisoire(e)))stockageLocal=false;
  lancer();
 }
 function programmer(){
  if(reessai||!navigator.onLine)return;
  reessai=setTimeout(()=>{reessai=null;lancer()},delai);delai=Math.min(60000,delai*2);
 }
 function lancer(){
  if(localUniquement)return Promise.resolve();
  if(synchro)return synchro;
  synchro=(async()=>{
   await pret;
   do{
    const batch=[...events.values()].filter(e=>!bases.has(e.id)||bases.get(e.id)!==repere.base).slice(0,12);
    const r=await fetch('/api/recherche-fonciere/retours',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({...repere,evenements:batch}),signal:AbortSignal.timeout(8000)});
    if(r.status===403){localUniquement=true;distante=false;return}
    if(!r.ok)throw Error('Synchronisation en attente');
    const page=await r.json();
    if(typeof page.base!=='string'||!Number.isSafeInteger(page.apres)||!Array.isArray(page.evenements))throw Error('Réponse incomplète');
    const rows=new Map();
    for(const e of batch.concat(page.evenements)){
     const valide=modele.evenement(e);if(!valide)throw Error('Retour invalide');
     retenir(valide);rows.set(e.id,{id:e.id,e:valide,base:page.base});
    }
    const marque={base:page.base,apres:page.apres},sauvegarde=await ecrire(rows.values(),marque);
    for(const [id,row] of rows){
     bases.set(id,page.base);
     if(sauvegarde)enlever(id);else if(!provisoire(row.e))stockageLocal=false;
    }
    repere=marque;distante=true;delai=2000;
    if(!page.suite&&[...events.keys()].every(id=>bases.get(id)===repere.base))break;
   }while(true);
  })().catch(()=>{distante=false;programmer()}).finally(()=>{synchro=null});
  return synchro;
 }
 function nouvelEvenement(recherche,type){
  derniereDate=Math.max(Date.now(),derniereDate+1);
  return {id:crypto.randomUUID(),date:derniereDate,recherche,type};
 }
 function voir(r,candidats,complete){
  if(!r?.enquete||!r.cleRetour)return;
  const vu=visites.get(r.enquete);
  const lots=candidats.filter(c=>!vu?.lots.has(c.id)).map(c=>[c.id,c.rang,modele.indices(c)]);
  if(vu&&!lots.length&&(!complete||vu.complete))return;
  const batch=[];
  for(let i=0;i<Math.max(lots.length,1);i+=20)batch.push({...nouvelEvenement(r.enquete,'vue'),cle:r.cleRetour,bien:r.p.type_bien,commune:r.city.code,complete,lots:lots.slice(i,i+20)});
  return enregistrer(batch);
 }
 function choisir(r,lot){return enregistrer([{...nouvelEvenement(r.enquete,'choix'),lot}])}
 async function politique(r){
  await pret;
  if(!distante)await Promise.race([lancer(),new Promise(ok=>setTimeout(ok,800))]);
  const b=r.enquete?modele.bilan([...events.values()].filter(e=>e.recherche!==r.enquete)):bilan();
  return modele.politique(b,r.cleRetour,r.p.type_bien);
 }
 function exporter(){return JSON.stringify({format:'atlas-radar-retours-v1',evenements:[...events.values()]})}
 async function importer(data){
  if(data?.format!=='atlas-radar-retours-v1'||!Array.isArray(data.evenements))throw Error('Sauvegarde du Radar attendue.');
  const rows=data.evenements.map(modele.evenement);
  if(rows.some(e=>!e))throw Error('Cette sauvegarde contient un retour invalide.');
  await pret;
  const nouveaux=rows.filter(e=>!events.has(e.id));
  for(let i=0;i<nouveaux.length;i+=100)await enregistrer(nouveaux.slice(i,i+100));
  return nouveaux.length;
 }
 addEventListener('storage',e=>{
  if(e.key?.startsWith(prefix)&&e.newValue){
   try{const item=modele.evenement(JSON.parse(e.newValue));if(item){retenir(item);lancer()}}catch{}
  }
 });
 addEventListener('online',lancer);addEventListener('focus',lancer);
 pret.then(lancer);
 window.AtlasRetours={pret,bilan,voir,choisir,politique,exporter,importer,etat:()=>({stockageLocal,distante,localUniquement})};
})();
