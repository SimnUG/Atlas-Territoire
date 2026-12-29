/* « Mes maquettes » : les maquettes enregistrées dans ce navigateur, et leur fichier de sauvegarde.
 * Une maquette par clé, sans liste à part : deux onglets ouverts ne peuvent pas se la voler.
 * Les parcelles et bâtiments voisins sont rangés à côté : s'il manque de place, eux seuls sont retirés,
 * car Atlas sait les relire. Un dessin n'est jamais retiré.
 * Les plans 2D ont aussi leur clé, une par maquette : le format du dessin ne change pas. Les vues de la perspective de même. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {reference}=node?require('./terrain-reel'):root.MaquetteTerrain,D=node?require('./donnees'):root.MaquetteDonnees,{RATIO,LIMITES,PLACE,SOUS_SOL,HAUTS_MAX,totaux}=node?require('./calculs'):root.MaquetteCalculs,Z=node?require('./relief'):root.MaquetteRelief,CO=node?require('./couches'):root.MaquetteCouches,V=node?require('./separer'):root.MaquetteSeparer,L=node?require('./plans'):root.PlanProjet;
 const G=node?require('./geometrie'):root.MaquetteGeometrie,styles=()=>node?require('./styles'):root.MaquetteStyles; // chargé après ce fichier dans la page 3D
 const PROJET='atlas-maquette-3d-m-',TERRAIN='atlas-maquette-3d-t-',PLANS='atlas-maquette-3d-p-',VUES='atlas-maquette-3d-v-',DERNIERE='atlas-maquette-3d-derniere';
 const ANCIEN={projet:'atlas-maquette-3d-v1',terrain:'atlas-maquette-3d-terrain-v1'}; // l'unique maquette d'avant
 const FORMAT='atlas-maquette-3d',VERSION=1;

 /* ---------- lire une maquette ---------- */
 /* Références des parcelles : celles du terrain dessiné, ou à défaut celles demandées à l'ouverture. */
 function parcelles(S){
  const de=S.objs.filter(o=>o.kind==='terrain').flatMap(o=>o.de||[]);
  return de.length||!S.site?de:S.site.split(':')[1].split(',');
 }
 const perimetre=ids=>ids.slice().sort().join();
 function references(ids){
  return(ids.length>1?'parcelles ':'parcelle ')+ids.slice(0,4).map(reference).join(', ')+(ids.length>4?' et '+(ids.length-4)+(ids.length>5?' autres':' autre'):'');
 }
 const lieu=f=>f.S.site?[f.commune,references(parcelles(f.S))].filter(Boolean).join(', '):'Exemple, parcelles fictives';
 const nom=f=>f.nom||f.S.site&&f.adresse?.texte||lieu(f);
 /* Vrai si rien n'a été dessiné, mesuré ni nommé : seulement un terrain ouvert. */
 const vierge=f=>!f.nom&&!!f.S.site&&!f.S.mes.length&&f.S.objs.every(o=>o.kind==='terrain'&&o.src==='parc');

 /* ---------- fichier de sauvegarde ---------- */
 const nombre=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b,point=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(x=>nombre(x,-1e5,1e5));
 const texte=(v,n)=>typeof v==='string'&&v.trim()?v.trim().slice(0,n):null,date=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v)?v:null;
 const leRatio=v=>nombre(v,RATIO.min,RATIO.max)?{ratio:v}:{}; // sans ratio lisible, la maquette prend celui de départ
 /* Dimensions des places du projet, si elles ont été changées. Une valeur illisible reprend celle de départ. */
 const lesPlaces=v=>{const p=Object.fromEntries(Object.entries(LIMITES).filter(([k,[a,b]])=>nombre(v?.[k],a,b)&&v[k]!==PLACE[k]).map(([k])=>[k,v[k]]));return Object.keys(p).length?{places:p}:{}};
 /* Le relief : montré ou non, et la règle du RDJ si elle a été changée. */
 const leTerrain=S=>S.horsTerrain===true?{horsTerrain:true}:{}; // « Rester dans le terrain » décoché
 /* L'ordre des couches : réparé s'il est abîmé, absent s'il est celui de départ. */
 const lesCouches=(l,objs)=>{const S={objs,couches:l};if(!Array.isArray(l))return{};CO.ranger(S);return S.couches?{couches:S.couches}:{}};
 const leRelief=S=>{const r=Object.fromEntries(Object.keys(Z.REGLE).filter(k=>nombre(S.rdj?.[k],...Z.LIMITES[k])&&S.rdj[k]!==Z.REGLE[k]).map(k=>[k,S.rdj[k]]));return{...(S.relief===true?{relief:true}:{}),...(Object.keys(r).length?{rdj:r}:{})}};
 /* Ce qu'un objet garde de la pente : altitude choisie, hauteur du RDJ, RDJ retiré ou compté, mur au lieu du talus. */
 const PENTE={bat:['alt','hj','sansRdj','rdjCompte'],parking:['alt','mur'],voirie:['mur']};
 const laPente=o=>Object.fromEntries((PENTE[o.kind]||[]).filter(k=>Z.LIMITES[k]?nombre(o[k],...Z.LIMITES[k]):o[k]===true).map(k=>[k,o[k]]));
 /* Le côté le long duquel les places d'un parking se rangent (road book 11). Sans lui, le calcul d'avant. */
 const laBande=o=>o.kind==='parking'&&Number.isInteger(o.range)&&nombre(o.range,0,o.pts.length-1)?{range:o.range,...(o.envers===true?{envers:true}:{})}:{};
 /* Le milieu d'une voie et sa largeur (road book 11). Illisibles, ils sont retirés : le contour reste. */
 const laVoie=o=>o.kind==='voirie'&&nombre(o.largeur,3,12)&&Array.isArray(o.milieu)&&o.milieu.length>1&&o.milieu.length<=500&&o.milieu.every(p=>point(p,2))?{milieu:o.milieu.map(p=>p.slice()),largeur:o.largeur}:{};
 /* Le nombre d'attiques ou de combles, s'il n'est pas celui de départ, et le même contour pour tous les attiques. */
 const lesHauts=o=>o.kind!=='bat'?{}:{...(o.toit!=='plat'&&Number.isInteger(o.hauts)&&nombre(o.hauts,0,HAUTS_MAX)&&o.hauts!==1&&!(o.toit==='attique'&&!o.hauts)?{hauts:o.hauts}:{}),...(o.memeAttique===true?{memeAttique:true}:{})};
 /* Ce qu'une partie d'un bâtiment séparé garde de lui : sa famille, sa place, le toit d'origine, la part d'attique de l'autre, et le RDJ d'avant la coupe (road book 9). Un champ illisible est laissé de côté. */
 const contour=l=>Array.isArray(l)&&l.length>2&&l.length<=2000&&l.every(p=>point(p,2)),unPeu=(v,n)=>typeof v==='string'&&v.length>0&&v.length<=n;
 function laPartie(o){
  if(o.kind!=='bat'||!Number.isInteger(o.souche)&&!o.moule)return{};const r={};
  if(Number.isInteger(o.souche)&&o.souche>=0){r.souche=o.souche;if(typeof o.branche==='string'&&/^[12]{1,40}$/.test(o.branche))r.branche=o.branche;for(const k of ['corps','vp'])if(Number.isInteger(o[k])&&o[k]>=0)r[k]=o[k];
   if(unPeu(o.enPlus?.cle,200)&&Array.isArray(o.enPlus.m2)&&o.enPlus.m2.length<=HAUTS_MAX&&o.enPlus.m2.every(x=>nombre(x,-1e6,1e6)))r.enPlus={cle:o.enPlus.cle,m2:o.enPlus.m2.slice()};
   if(unPeu(o.coupe?.cle,1e5))r.coupe={cle:o.coupe.cle,...Object.fromEntries(['ajoute','lui','sousSol'].map(k=>[k,o.coupe[k]===true]))}}
  if(contour(o.moule?.de)&&contour(o.moule.tout)&&(o.propres||o.moule.de.length===o.pts.length))r.moule={de:o.moule.de.map(p=>p.slice()),tout:o.moule.tout.map(p=>p.slice())};
  return r;
 }
 /* Les étages qui ont leur propre contour (road book 9) : mêmes contrôles qu'un bâtiment. Abîmé, l'étage reprend le contour commun. */
 const unNiveau=c=>{const l=Array.isArray(c?.[0]?.[0])?c:[c];return l.length>0&&l.length<=50&&l.every(p=>contour(p)&&G.valide(p))};
 function lesPropres(o){
  if(o.kind!=='bat'||!o.propres||typeof o.propres!=='object')return{};
  const l=Object.entries(o.propres).filter(([k,e])=>/^(\d{1,3}|haut[23]?)$/.test(k)&&e&&unNiveau(e.base)&&unNiveau(e.pts)).map(([k,e])=>[k,{base:JSON.parse(JSON.stringify(e.base)),pts:JSON.parse(JSON.stringify(e.pts)),...(e.fixe===true?{fixe:true}:{})}]);return l.length?{propres:Object.fromEntries(l)}:{};
 }
 const estRef=v=>typeof v==='string'&&/^\d[\dAB]\d{6}[\dA-Z]{2}\d{4}$/.test(v);
 function objet(o){
  if(!o||!Number.isInteger(o.id)||!Object.hasOwn(D.NOMS,o.kind)||!Array.isArray(o.pts))return null;
  if(o.kind==='arbre'?o.pts.length!==1:o.pts.length<3||o.pts.length>2000)return null;
  if(!o.pts.every(p=>point(p,2))||!Number.isInteger(o.n)||!nombre(o.n,1,100)||!['plat','attique','pente'].includes(o.toit))return null;
  if(!['h1','h','z0','ret','pente'].every(k=>nombre(o[k],0,500)))return null;
  if(o.de!==undefined&&!(Array.isArray(o.de)&&o.de.every(estRef)))return null;
  const style=o.kind==='bat'?styles().controler(o.style):undefined; // un style abîmé redevient une maquette blanche
  return{id:o.id,kind:o.kind,pts:o.pts.map(p=>p.slice()),n:o.n,h1:o.h1,h:o.h,z0:o.z0,toit:o.toit,ret:o.ret,pente:o.pente,nom:texte(o.nom,60)||'',
   ...(['parc','libre'].includes(o.src)?{src:o.src}:{}),...(o.de?{de:o.de.slice()}:{}),...(nombre(o.enclave,0,1e7)?{enclave:o.enclave}:{}),...leRatio(o.ratio),...(style?{style}:{}),
   ...(o.kind==='bat'&&Number.isInteger(o.sous)&&nombre(o.sous,1,SOUS_SOL.max)?{sous:o.sous}:{}),...(o.kind==='bat'&&nombre(o.hs,SOUS_SOL.mini,SOUS_SOL.maxi)?{hs:o.hs}:{}),...lesHauts(o),...laBande(o),...laVoie(o),...laPente(o),...laPartie(o),...lesPropres(o)};
 }
 /* Les séparations que « Réinitialiser » peut défaire (road book 11) : le bâtiment d'avant, ses deux parties et leur empreinte juste après la coupe. */
 function lesCoupes(l,objs){
  if(!Array.isArray(l))return{};const r=l.slice(0,500).map(c=>{const de=c&&objet(c.de);return de?.kind==='bat'&&[c.ids,c.apres].every(x=>Array.isArray(x)&&x.length===2)&&c.ids.every(Number.isInteger)&&c.ids[0]!==c.ids[1]&&c.apres.every(x=>typeof x==='string'&&/^[a-z0-9-]{3,20}$/.test(x))?{de,ids:c.ids.slice(),apres:c.apres.slice()}:null}).filter(Boolean);
  const bat=i=>objs.some(o=>o.id===i&&o.kind==='bat'),connu=(i,n=0)=>n<60&&(bat(i)||r.some(c=>c.de.id===i&&c.ids.some(x=>connu(x,n+1)))),b=r.filter((c,k)=>!objs.some(o=>o.id===c.de.id)&&r.findIndex(x=>x.de.id===c.de.id)===k&&c.ids.every(i=>connu(i)));return b.length?{coupes:b}:{};
 }
 /* Les vues de la perspective : point de vue, réglages, nom et petite image. Une vue abîmée est laissée de côté, le reste est gardé. */
 const REGLAGES={focale:[20,28,40,60],nu:['degage','nuages','couvert'],format:['16:9','3:2','1:1','4:5'],taille:[1920,3200]},DECOR=['arbres','haies','personnes','voitures','voisins'];
 const VUES_MAX=12,IMAGE_MAX=90000; // une petite image de 320 px pèse de 10 000 à 40 000 caractères
 function vue(v){
  if(!v||typeof v.id!=='string'||!/^[a-z0-9]{6,24}$/.test(v.id)||!point(v.p,2)||!nombre(v.z,.8,12)||!nombre(v.cap,-1e3,1e3)||!nombre(v.tang,-.75,.75)||!nombre(v.h,7,21.5)||typeof v.droit!=='boolean')return null;
  if(!Object.entries(REGLAGES).every(([k,l])=>l.includes(v[k]))||!v.decor||!DECOR.every(k=>typeof v.decor[k]==='boolean'))return null;
  if(typeof v.image!=='string'||v.image.length>IMAGE_MAX||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v.image))return null;
  return{id:v.id,nom:texte(v.nom,60)||'Vue',date:date(v.date),p:v.p.slice(),z:v.z,cap:v.cap,tang:v.tang,focale:v.focale,droit:v.droit,h:v.h,nu:v.nu,format:v.format,taille:v.taille,decor:Object.fromEntries(DECOR.map(k=>[k,v.decor[k]])),image:v.image};
 }
 const lesVues=l=>(Array.isArray(l)?l.slice(0,100):[]).map(vue).filter((v,i,a)=>v&&a.findIndex(x=>x?.id===v.id)===i).slice(0,VUES_MAX);
 /* Relire une maquette venue d'un fichier : seuls les champs connus et corrects passent. null si elle est abîmée.
  * Un plan 2D abîmé est laissé de côté et signalé : le bâtiment 3D et les autres plans restent. */
 function controler(f,signaler=()=>{}){
  const S=f?.S;if(!S||!Array.isArray(S.objs)||S.objs.length>5000)return null;
  const objs=S.objs.map(objet),vrai=S.site!==undefined;
  if(objs.includes(null)||new Set(objs.map(o=>o.id)).size!==objs.length)return null;
  if(vrai&&!(typeof S.site==='string'&&/^\d[\dAB]\d{3}:/.test(S.site)&&S.site.slice(6).split(',').every(estRef)))return null;
  const mes=Array.isArray(S.mes)?S.mes:[];if(!mes.every(m=>point(m?.a,3)&&point(m?.b,3)))return null;
  const parc=vrai||!Array.isArray(S.parc)?[]:S.parc.filter(i=>Number.isInteger(i)&&i>=0&&i<D.PARC.length);
  const plans=f.plans==null?null:L.controler(f.plans,objs.filter(o=>o.kind==='bat').map(o=>o.id),signaler);
  const vues=lesVues(f.vues),a=f.adresse,adresse=texte(a?.texte,200)?{texte:texte(a.texte,200),commune:texte(a.commune,80)||'',code_postal:texte(a.code_postal,5),code_insee:texte(a.code_insee,5),type:texte(a.type,30),longitude:a.longitude,latitude:a.latitude}:null;
  return{id:/^[a-z0-9]{8,24}$/.test(f.id)?f.id:null,nom:texte(f.nom,120),commune:texte(f.commune,80),cree:date(f.cree),modifie:date(f.modifie),
   adresse:adresse&&nombre(adresse.longitude,-180,180)&&nombre(adresse.latitude,-90,90)?adresse:null,
   centre:Array.isArray(f.centre)&&f.centre.length===2&&nombre(f.centre[0],-180,180)&&nombre(f.centre[1],-90,90)?f.centre.slice():null,
   nid:Math.max(10,...objs.map(o=>o.id+1),...(lesCoupes(S.coupes,objs).coupes||[]).map(c=>c.de.id+1),Number.isInteger(f.nid)?f.nid:0),S:{parc,mes:mes.map(m=>({a:m.a.slice(),b:m.b.slice(),...(m.r===true?{r:true}:{})})),objs,...(vrai?{site:S.site}:{}),...leRatio(S.ratio),...lesPlaces(S.places),...leRelief(S),...leTerrain(S),...lesCouches(S.couches,objs),...lesCoupes(S.coupes,objs)},...(plans?{plans}:{}),...(vues.length?{vues}:{})};
 }
 const exporter=(fiches,quand=new Date())=>JSON.stringify({format:FORMAT,version:VERSION,enregistre:quand.toISOString(),maquettes:fiches});
 /* « maquette-10-place-napoleon-85000-la-roche-sur-yon-2026-12-22.json » */
 function fichier(fiches,quand=new Date()){
  const jour=[quand.getFullYear(),quand.getMonth()+1,quand.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
  const court=fiches.length===1?'maquette-'+nom(fiches[0]).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80):'mes-maquettes';
  return court+'-'+jour+'.json';
 }
 function telecharger(fiches){
  const u=URL.createObjectURL(new Blob([exporter(fiches)],{type:'application/json'})),a=document.createElement('a');
  a.href=u;a.download=fichier(fiches);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);
 }

 /* ---------- les maquettes de ce navigateur ---------- */
 function creer({stockage=()=>null,maintenant=()=>new Date()}={}){
  const heure=()=>maintenant().toISOString();
  const cles=debut=>{try{const s=stockage(),l=[];for(let i=0;i<s.length;i++){const k=s.key(i);if(k.startsWith(debut))l.push(k)}return l}catch{return[]}};
  const json=cle=>{try{return JSON.parse(stockage().getItem(cle))}catch{return null}};
  const retirer=cle=>{try{stockage().removeItem(cle)}catch{}};
  const lire=id=>{const f=json(PROJET+id);return f&&Array.isArray(f.S?.objs)?f:null};
  const terrain=id=>json(TERRAIN+id);

  /* Écrire, en retirant au besoin les parcelles voisines des maquettes les plus anciennes. false si c'est impossible. */
  function stocker(cle,valeur,id){
   let s=null;try{s=stockage()}catch{}
   if(!s)return false;
   let aRetirer=null;
   for(;;){
    try{s.setItem(cle,valeur);return true}catch{
     aRetirer??=cles(TERRAIN).filter(k=>k!==cle).map(k=>({k,q:k===TERRAIN+id?'z':lire(k.slice(TERRAIN.length))?.modifie||''})).sort((a,b)=>a.q<b.q?1:-1).map(x=>x.k);
     if(!aRetirer.length)return false;
     retirer(aRetirer.pop());
    }
   }
  }
  const ecrire=({plans,vues,...f})=>stocker(PROJET+f.id,JSON.stringify(f),f.id);
  /* Les plans d'une maquette, sous forme de texte. null : aucun plan. */
  const lirePlans=id=>{try{return stockage().getItem(PLANS+id)}catch{return null}};
  function ecrirePlans(id,plans){if(plans)return stocker(PLANS+id,typeof plans==='string'?plans:JSON.stringify(plans),id);retirer(PLANS+id);return lirePlans(id)===null}
  /* Les vues d'une maquette, de la plus récente à la plus ancienne. */
  const lireVues=id=>lesVues(json(VUES+id));
  function ecrireVues(id,l){if(l?.length)return stocker(VUES+id,JSON.stringify(l),id);retirer(VUES+id);return!lireVues(id).length}
  /* La maquette avec ses plans et ses vues, telle qu'elle part dans un fichier. */
  const complete=f=>{const plans=f.plans===undefined?json(PLANS+f.id):f.plans,vues=f.vues||lireVues(f.id);return{...f,...(plans?{plans}:{}),...(vues.length?{vues}:{})}};
  /* Enregistrer une maquette, ses plans et ses vues, ou rien du tout. */
  function ecrireTout(f){if(ecrire(f)&&(!f.plans||ecrirePlans(f.id,f.plans))&&(!f.vues||ecrireVues(f.id,f.vues)))return true;supprimer(f.id);return false}
  /* Les chiffres d'une maquette, dans sa variante active, avec ses parkings et ses sous-sols. */
  function bilan(f){
   // Un rez-de-jardin n'existe que dans la pente : il faut les altitudes gardées avec la maquette pour savoir s'il compte.
   const t=f.S.relief&&f.S.site&&terrain(f.id),sol=t&&t.id===f.S.site&&t.relief?Z.sol(t.relief):null,pose=sol&&Z.creer({dessin:()=>f.S,autour:()=>sol}),pente=pose?.pente;
   const bats=f.S.objs.filter(o=>o.kind==='bat');V.relier(bats,()=>bats,o=>pose?.base(o)??0);const d=f.plans===undefined?json(PLANS+f.id):f.plans,p=L.creer({batiments:()=>bats,...(pente?{pente}:{})});p.charger(d&&L.controler(d,bats.map(o=>o.id)));
   return totaux(f.S.objs,f.S.ratio,{dim:{...PLACE,...f.S.places},info:o=>p.info(p.active,o)});
  }
  const ecrireTerrain=(id,t)=>stocker(TERRAIN+id,JSON.stringify(t),id);
  const neuve=champs=>({id:maintenant().getTime().toString(36)+Math.random().toString(36).slice(2,8).padEnd(6,'0'),nom:null,adresse:null,commune:null,centre:null,cree:heure(),modifie:heure(),...champs});
  const marquer=id=>stocker(DERNIERE,id);

  /* De la plus récente à la plus ancienne ; les maquettes d'un même terrain se suivent. */
  function toutes(){
   const l=cles(PROJET).map(k=>lire(k.slice(PROJET.length))).filter(Boolean).sort((a,b)=>(b.modifie||'')<(a.modifie||'')?-1:1);
   const cle=f=>perimetre(parcelles(f.S))||f.id,rang=new Map();
   l.forEach((f,i)=>{if(!rang.has(cle(f)))rang.set(cle(f),i)});
   return l.sort((a,b)=>rang.get(cle(a))-rang.get(cle(b)));
  }
  function derniere(){
   let id=null;try{id=stockage().getItem(DERNIERE)}catch{}
   return id&&lire(id)||toutes()[0]||null;
  }
  function renommer(id,n){const f=lire(id);if(!f)return false;f.nom=texte(n,120);if(f.nom===nom({...f,nom:null}))f.nom=null;return ecrire(f)}
  /* Une copie du dessin, de tous ses plans et de ses vues, à modifier de son côté. */
  function variante(f){
   const base=nom(f).replace(/, variante \d+$/,''),pris=toutes().map(nom).filter(n=>n.startsWith(base+', variante ')).map(n=>Number(n.slice(base.length+11))||0);
   const c=neuve({nom:base+', variante '+Math.max(2,...pris.map(n=>n+1)),adresse:f.adresse,commune:f.commune,centre:f.centre,nid:f.nid,S:f.S,...(({plans,vues})=>({plans,...(vues?{vues}:{})}))(complete(f))}),t=terrain(f.id);
   if(!ecrireTout(c))return null;
   if(t)ecrireTerrain(c.id,t);
   return c;
  }
  function supprimer(id){retirer(PROJET+id);retirer(TERRAIN+id);retirer(PLANS+id);retirer(VUES+id)}

  /* Ajouter les maquettes d'un fichier. Rien n'est remplacé : une maquette différente s'ajoute à côté. */
  function importer(contenu){
   let d=null;try{d=JSON.parse(contenu)}catch{}
   if(d?.format!==FORMAT||!Array.isArray(d.maquettes))throw Error('Ce fichier n’est pas une sauvegarde de maquettes Atlas.');
   if(d.version!==VERSION)throw Error('Ce fichier vient d’une autre version d’Atlas et ne peut pas être lu.');
   const r={ajoutees:[],deja:0,abimees:0,pleines:0,plans:[]},REPRISE=', reprise du fichier';
   const connues=toutes().map(f=>controler(complete(f))).filter(Boolean),plans=f=>JSON.stringify(f.plans?.variantes||null);
   // Des vues que l'on n'a pas encore : la maquette du fichier s'ajoute, rien n'est perdu.
   const vuesConnues=(a,b)=>(b.vues||[]).every(v=>a.vues?.some(x=>x.id===v.id));
   const meme=(a,b)=>(nom(a)===nom(b)||nom(a)===nom(b)+REPRISE)&&JSON.stringify(a.S)===JSON.stringify(b.S)&&plans(a)===plans(b)&&vuesConnues(a,b);
   for(const brut of d.maquettes){
    let abime=false;const f=controler(brut,()=>{abime=true});if(!f){r.abimees++;continue}
    if(connues.some(x=>meme(x,f))){r.deja++;continue}
    const ici=f.id&&lire(f.id);
    if(ici||!f.id){f.id=neuve().id;if(ici)f.nom=nom(f)+REPRISE}
    if(ecrireTout(f)){r.ajoutees.push(f);connues.push(f);if(abime)r.plans.push(nom(f))}else r.pleines++;
   }
   return r;
  }

  /* Reprendre l'unique maquette des versions précédentes. Elle n'est retirée de son ancienne place qu'une fois recopiée. */
  function reprendreAncienne(){
   const v=json(ANCIEN.projet);if(!Array.isArray(v?.S?.objs)||!v.S.objs.length&&!v.S.site)return;
   let t=json(ANCIEN.terrain);if(!v.S.site||t?.id!==v.S.site)t=null;
   const {adresse=null,...reste}=t||{};
   // Sa date de modification n'avait pas été enregistrée : on ne l'invente pas.
   const f=neuve({adresse,commune:t?.commune||null,centre:t?.centre||null,cree:null,modifie:null,nid:v.nid||1000,S:{...v.S,mes:v.S.mes||[]}});
   if(!ecrire(f)||JSON.stringify(lire(f.id))!==JSON.stringify(f))return;
   if(t)ecrireTerrain(f.id,reste);
   marquer(f.id);retirer(ANCIEN.projet);retirer(ANCIEN.terrain);
  }
  reprendreAncienne();
  return{heure,neuve,lire,lirePlans,lireVues,ecrireVues,complete,bilan,terrain,ecrire,ecrirePlans,ecrireTerrain,marquer,derniere,toutes,renommer,variante,supprimer,importer};
 }

 const api={creer,objet,parcelles,perimetre,references,lieu,nom,vierge,controler,exporter,fichier,telecharger,PROJET,TERRAIN,PLANS,VUES,VUES_MAX,ANCIEN};
 if(node)module.exports=api;
 else root.MaquetteBibliotheque=api;
})(typeof window==='undefined'?globalThis:window);
