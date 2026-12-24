/* Atlas · ouverture d'un outil depuis la page de présentation.
 *
 * La page demandée naît sur l'objet de l'atelier : le tableau, le téléphone ou la table de la maquette.
 * Elle est posée dans la perspective de la pièce, se redresse et vient occuper l'écran,
 * pendant que la caméra avance vers l'objet et que le nom de l'onglet rejoint l'en-tête.
 * Le retour joue le même mouvement à l'envers.
 *
 * L'adresse du navigateur est toujours celle de la page affichée : recharger, garder en favori ou envoyer le lien
 * ouvre directement cette page, sans passer par l'accueil. */
(()=>{
'use strict';
/* Coins de départ, dans le repère de l'illustration (1254 × 1254) :
 * haut gauche, haut droite, bas droite, bas gauche de la page. */
const OUTILS={
 etude:   {page:'/recherche-adresse.html',  objet:'chart',coins:[[706,232],[1053,416],[1053,686],[704,494]]},
 contacts:{page:'/contacts.html',           objet:'phone',coins:[[412,640],[512,694],[512,762],[412,708]]},
 maquette:{page:'/maquette-3d/terrain.html',objet:'model',coins:[[764,716],[968,832],[768,943],[562,829]]}
};
const ALLER=1050,RETOUR=820,PAS=60,FIN=2; // FIN : une position exacte de la page toutes les 2 ms
const $=id=>document.getElementById(id);
/* Téléphone et petite fenêtre : les onglets restent de simples liens. */
const simple=matchMedia('(max-width:899px)');
const accueil=$('accueil'),camera=$('camera'),atlas=document.querySelector('atlas-accueil'),ombre=atlas.shadowRoot;
const dalle=ombre.querySelector('canvas'),titre=ombre.querySelector('h1'),colonne=ombre.querySelector('nav');
const calme=matchMedia('(prefers-reduced-motion:reduce)');
let ouvert='',occupe=false,demande=''; // demande : l'outil attendu, qu'un autre clic remplace

/* ---------- pages préparées à l'avance, sous l'accueil ---------- */
function preparer(nom){
 const f=$(nom);
 if(!f.pret){f.pret=new Promise(ok=>f.addEventListener('load',ok,{once:true}));f.src=OUTILS[nom].page}
 return f.pret;
}
/* La Maquette 3D demande un mot de passe. La préparer d'avance ferait surgir la question sur l'accueil :
 * elle n'est chargée qu'au clic, sauf si elle a déjà été ouverte pendant cette visite. */
const CONNU='atlas-maquette-ouverte',connue=()=>{try{return sessionStorage.getItem(CONNU)==='1'}catch{return false}};
const plusTard=window.requestIdleCallback||(f=>setTimeout(f,500));
if(!simple.matches)addEventListener('load',()=>plusTard(()=>{preparer('etude');preparer('contacts');if(connue())preparer('maquette')},{timeout:2500}));
/* Une vraie page d'Atlas est arrivée, et non un refus ou une panne. */
const arrivee=nom=>!!dans(nom,'body[class^="p-"]');
let minuterie=0;
function avis(texte,duree=0){clearTimeout(minuterie);$('avis').textContent=texte;$('avis').hidden=!texte;if(duree)minuterie=setTimeout(avis,duree,'')}

/* ---------- géométrie ---------- */
const mele=(a,b,t)=>a+(b-a)*t,borne=t=>Math.max(0,Math.min(1,t));
const doux=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
const pose=t=>{t=borne(t);return t*t*t*(t*(6*t-15)+10)};
/* Matrice qui amène le rectangle l × h sur un quadrilatère quelconque. */
function perspective(l,h,[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]){
 const dx1=x1-x2,dx2=x3-x2,sx=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,sy=y0-y1+y2-y3,d=dx1*dy2-dx2*dy1;
 const g=(sx*dy2-dx2*sy)/d,k=(dx1*sy-sx*dy1)/d;
 const m=[(x1-x0+g*x1)/l,(y1-y0+g*y1)/l,0,g/l,(x3-x0+k*x3)/h,(y3-y0+k*y3)/h,0,k/h,0,0,1,0,x0,y0,0,1];
 return'matrix3d('+m.map(v=>+v.toFixed(9)).join(',')+')';
}
/* Où se trouve l'objet à l'écran, caméra au repos. */
function coinsEcran(nom){
 const r=dalle.getBoundingClientRect();
 return OUTILS[nom].coins.map(([x,y])=>[r.left+x*r.width/1254,r.top+y*r.height/1254]);
}
function mouvement(nom,duree){
 const L=innerWidth,H=innerHeight,q=coinsEcran(nom),fin=[[0,0],[L,0],[L,H],[0,H]];
 const cx=q.reduce((s,p)=>s+p[0],0)/4,cy=q.reduce((s,p)=>s+p[1],0)/4;
 const large=Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1]),zoom=Math.min(3.4,Math.max(2.1,L*.62/large));
 const page=[],vue=[],rayon=[];
 const vise=t=>{const c=doux(t),z=Math.exp(Math.log(zoom)*c);return{z,tx:mele(cx,L/2,c)-cx*z,ty:mele(cy,H/2,c)-cy*z}};
 for(let i=0;i<=PAS;i++){
  const t=i/PAS,{z,tx,ty}=vise(t);
  vue.push({transform:`translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) scale(${z.toFixed(5)})`,opacity:1-borne((t-.45)/.35)});
  rayon.push({borderRadius:(1-pose((t-.6)/.4))*26+'px'});
 }
 /* Entre deux images clés, le navigateur interpole une matrice 3D en la décomposant : sur une page très inclinée, le résultat
  * peut partir à des milliers de pixels et faire un éclair. On donne donc toutes les positions, sans rien lui laisser deviner. */
 const n=Math.round(duree/FIN);
 for(let i=0;i<=n;i++){
  const t=i/n,{z,tx,ty}=vise(t);
  // Chaque coin a un léger décalage : la page se redresse au lieu de seulement grandir.
  const coins=q.map(([x,y],k)=>{const e=pose((t-.05-[.05,0,.03,.08][k])/.87);return[mele(x*z+tx,fin[k][0],e),mele(y*z+ty,fin[k][1],e)]});
  page.push({transform:i===n?'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)':perspective(L,H,coins),opacity:borne(t/.2),easing:'steps(1,end)'});
 }
 return{page,vue,rayon};
}

/* ---------- le titre et l'onglet rejoignent l'en-tête ---------- */
function voler(source,cible,retour,duree){
 // source : élément de l'accueil ; cible : élément de l'en-tête de la page. Même texte, même police.
 const a=source.boite,b=cible?.getBoundingClientRect();if(!a||!b||!b.width)return null;
 const n=document.createElement('div');n.className='vol';n.innerHTML=source.html;n.setAttribute('aria-hidden','true');
 Object.assign(n.style,source.style);document.body.append(n);
 const k=parseFloat(getComputedStyle(cible).fontSize)/parseFloat(source.style.fontSize);
 const retrait=parseFloat(getComputedStyle(cible).paddingLeft)+parseFloat(getComputedStyle(cible).borderLeftWidth)||0;
 const h=n.getBoundingClientRect().height,images=[];
 for(let i=0;i<=30;i++){
  const t=i/30,e=doux(t),s=mele(1,k,e);
  images.push({transform:`translate(${mele(a.left,b.left+retrait,e)}px,${mele(a.top+a.height/2,b.top+b.height/2,e)-h*s/2}px) scale(${s})`});
 }
 const an=n.animate(images,{duration:duree*.94,delay:retour?0:duree*.03,fill:'both',direction:retour?'reverse':'normal'});
 return{n,an};
}
const police=e=>{const s=getComputedStyle(e);return{fontFamily:s.fontFamily,fontSize:s.fontSize,fontWeight:s.fontWeight,letterSpacing:s.letterSpacing,lineHeight:s.lineHeight}};
/* Le texte d'un onglet, dans une balise que l'on peut masquer pendant que son double se déplace. */
function etiquette(texte){if(texte.parentNode.nodeName==='SPAN')return texte.parentNode;const e=document.createElement('span');texte.replaceWith(e);e.append(texte);return e}
function sources(nom){
 const onglet=atlas.tabs.find(t=>t.dataset.action===OUTILS[nom].objet),texte=[...onglet.childNodes].map(x=>x.nodeName==='SPAN'?x.firstChild:x).find(x=>x.nodeType===3&&x.data.trim());
 const plage=document.createRange();plage.selectNodeContents(texte);
 return[{boite:titre.getBoundingClientRect(),html:titre.innerHTML,style:police(titre),cible:'.atlas-logo:not(.atlas-petit)',cache:titre},
        {boite:plage.getBoundingClientRect(),html:texte.data.trim(),style:police(onglet),cible:'.atlas-outil',cache:etiquette(texte)}];
}
const dans=(nom,s)=>{try{return $(nom).contentDocument.querySelector(s)}catch{return null}};

/* ---------- ouvrir, refermer ---------- */
async function jouer(nom,retour){
 const f=$(nom),duree=retour?RETOUR:ALLER;
 const {page,vue,rayon}=mouvement(nom,duree),vols=[];
 if(!retour&&atlas.progress>25)atlas.pause(); // geste terminé : toute la puissance va au mouvement
 if(calme.matches){
  accueil.style.visibility='';f.classList.add('monte');
  await f.animate({opacity:retour?[1,0]:[0,1]},{duration:160,fill:'both'}).finished.catch(()=>{});
  if(!retour)f.classList.add('ouvert'); // sans cette classe, le cadre d'un autre outil resterait devant
 }else{
  const caches=[];
  for(const s of sources(nom)){
   const c=dans(nom,s.cible),v=voler(s,c,retour,duree);if(!v)continue;
   vols.push(v);c.style.visibility='hidden';caches.push(c);
   if(s.cache){s.cache.style.visibility='hidden';caches.push(s.cache)}
  }
  accueil.style.visibility='';f.classList.add('monte');
  if(!retour){ // laisser le navigateur peindre la page au complet avant de la montrer
   f.style.opacity='.001';await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
  }
  const opt={duration:duree,easing:'linear',fill:'both',direction:retour?'reverse':'normal'};
  const jeux=[f.animate(page,opt),f.animate(rayon,opt),camera.animate(vue,opt),colonne.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX(-28px)',offset:.32},{opacity:0,transform:'translateX(-28px)'}],opt)];
  await Promise.all([...jeux,...vols.map(v=>v.an)].map(a=>a.finished.catch(()=>{})));
  f.style.opacity='';if(!retour)f.classList.add('ouvert');
  caches.forEach(c=>{c.style.visibility=''});
  jeux.forEach(a=>a.cancel());
 }
 f.getAnimations().forEach(a=>a.cancel());
 vols.forEach(v=>v.n.remove());f.classList.remove('monte');
}
async function ouvrir(nom,nouvelle){
 if(occupe||ouvert===nom)return;demande=nom;
 atlas.select(OUTILS[nom].objet);
 if(nom==='maquette'&&!arrivee(nom))$(nom).pret=null; // mot de passe refusé ou fermé la fois d'avant : le redemander
 const pret=preparer(nom),lent=setTimeout(avis,700,nom==='maquette'?'La Maquette 3D s’ouvre avec le mot de passe d’Atlas.':'Ouverture en cours…');
 await pret;clearTimeout(lent);
 if(demande!==nom||occupe||ouvert===nom)return; // on a cliqué ailleurs entre-temps
 avis('');
 if(!arrivee(nom)){
  $(nom).pret=null;
  if(nom!=='maquette')return location.assign(OUTILS[nom].page); // la page s'explique elle-même
  $(nom).contentWindow?.location.replace('about:blank');atlas.select('');
  return avis('La Maquette 3D s’ouvre avec le mot de passe d’Atlas.',6000);
 }
 if(nom==='maquette')try{sessionStorage.setItem(CONNU,'1')}catch{}
 occupe=true;
 if(ouvert)await fermer(true);
 await jouer(nom,false);
 $(nom).removeAttribute('tabindex');
 accueil.style.visibility='hidden';atlas.pause();atlas.visible=false;
 ouvert=nom;occupe=false;
 if(nouvelle)history.pushState({outil:nom},'',adresse(nom));
 $(nom).focus();afficherAdresse(nom);suivre();
}
async function fermer(suite){
 if(!ouvert||occupe&&!suite)return;occupe=true;
 const nom=ouvert;atlas.visible=true;atlas.schedule();
 $(nom).classList.remove('ouvert');$(nom).setAttribute('tabindex','-1');
 await jouer(nom,true);
 ouvert='';if(!suite)occupe=false;document.title=TITRE;
 atlas.touch=false;atlas.select('');
 if(!suite){atlas.tabs.find(t=>t.dataset.action===OUTILS[nom].objet).focus({preventScroll:true,focusVisible:false});suivre()}
}

/* ---------- adresse, titre et historique du navigateur ---------- */
const TITRE=document.title;
function adresse(nom){try{const l=$(nom).contentWindow.location;return l.pathname+l.search+l.hash}catch{return OUTILS[nom].page}}
function afficherAdresse(nom){
 if(ouvert!==nom)return;
 history.replaceState({outil:nom},'',adresse(nom));document.title=$(nom).contentDocument?.title||TITRE;
}
/* L'historique fait foi : l'écran s'aligne sur l'étape où l'on se trouve. */
const voulu=()=>history.state?.outil||'';
function suivre(){const v=voulu();if(occupe||v===ouvert)return;v?ouvrir(v):fermer()}
function accueillir(){if(occupe||!ouvert)return;history.pushState(null,'','/');fermer()}
addEventListener('popstate',suivre);
for(const nom in OUTILS)$(nom).addEventListener('load',()=>afficherAdresse(nom));

/* ---------- commandes : onglets, et messages des pages (atlas-cadre.js) ---------- */
atlas.addEventListener('atlas:ouvrir',e=>{if(simple.matches)return;e.preventDefault();ouvrir(e.detail.outil,true)});
addEventListener('message',e=>{
 const nom=Object.keys(OUTILS).find(n=>$(n).contentWindow===e.source);
 if(e.origin!==location.origin||!nom||!e.data)return;
 if(e.data.atlas==='accueil')accueillir();
 else if(e.data.atlas==='adresse')afficherAdresse(nom);
});
/* L'accueil rechargé dans un cadre (un script qui renvoie vers « / ») : refermer au lieu d'emboîter deux accueils. */
if(parent!==self){try{if(parent.document.querySelector('atlas-accueil'))parent.postMessage({atlas:'accueil'},location.origin)}catch{}}
/* Page restaurée ou rechargée alors que l'historique garde un outil : repartir de l'accueil. */
if(history.state)history.replaceState(null,'','/');
})();
