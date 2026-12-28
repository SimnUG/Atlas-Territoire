/* Atlas · ouverture d'un outil depuis la page de présentation.
 *
 * La page demandée naît dans la fenêtre de l'accueil, à la place de son image, puis la fenêtre grandit
 * jusqu'à remplir l'écran, pendant que le nom de l'onglet rejoint l'en-tête.
 * Le retour joue le même mouvement à l'envers.
 *
 * L'adresse du navigateur est toujours celle de la page affichée : recharger, garder en favori ou envoyer le lien
 * ouvre directement cette page, sans passer par l'accueil. */
(()=>{
'use strict';
const OUTILS={
 etude:   {page:'/recherche-adresse.html',  objet:'chart'},
 contacts:{page:'/contacts.html',           objet:'phone'},
 maquette:{page:'/maquette-3d/terrain.html',objet:'model'}
};
const ALLER=820,RETOUR=640,PAS=120;
const $=id=>document.getElementById(id);
/* Téléphone et petite fenêtre : les onglets restent de simples liens. */
const simple=matchMedia('(max-width:899px)');
const accueil=$('accueil'),camera=$('camera'),atlas=document.querySelector('atlas-accueil'),ombre=atlas.shadowRoot;
const titre=ombre.querySelector('h1'),colonne=ombre.querySelector('nav');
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
/* L'accueil et la page avancent ensemble : à chaque instant, la page occupe exactement l'intérieur de la fenêtre. */
function mouvement(){
 const L=innerWidth,H=innerHeight,c=atlas.cadrePage(),cx=c.x+c.l/2,cy=c.y+c.h/2,zoom=L/c.l,ajuste=H/(c.h*zoom);
 const page=[],vue=[],rayon=[];
 for(let i=0;i<=PAS;i++){
  const t=i/PAS,e=doux(t),z=Math.exp(Math.log(zoom)*e),X=mele(cx,L/2,e),Y=mele(cy,H/2,e);
  const l=c.l*z,h=c.h*z*mele(1,ajuste,e),r=12*L/c.l*(1-e);
  vue.push({transform:`translate(${(X-cx*z).toFixed(2)}px,${(Y-cy*z).toFixed(2)}px) scale(${z.toFixed(5)})`});
  page.push({transform:i===PAS?'none':`translate(${(X-l/2).toFixed(2)}px,${(Y-h/2).toFixed(2)}px) scale(${(l/L).toFixed(5)},${(h/H).toFixed(5)})`,opacity:borne(t/.3)});
  rayon.push({borderRadius:`0 0 ${r.toFixed(1)}px ${r.toFixed(1)}px`});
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
 const {page,vue,rayon}=mouvement(),vols=[];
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
  $(nom).contentWindow?.location.replace('about:blank');
  return avis('La Maquette 3D s’ouvre avec le mot de passe d’Atlas.',6000);
 }
 if(nom==='maquette')try{sessionStorage.setItem(CONNU,'1')}catch{}
 occupe=true;
 if(ouvert)await fermer(true);
 await jouer(nom,false);
 $(nom).removeAttribute('tabindex');
 accueil.style.visibility='hidden';atlas.arreter();
 ouvert=nom;occupe=false;
 if(nouvelle)history.pushState({outil:nom},'',adresse(nom));
 $(nom).focus();afficherAdresse(nom);suivre();
}
async function fermer(suite){
 if(!ouvert||occupe&&!suite)return;occupe=true;
 const nom=ouvert;atlas.select(OUTILS[nom].objet);
 $(nom).classList.remove('ouvert');$(nom).setAttribute('tabindex','-1');
 if(!suite)atlas.jouer(); // le film reprend du début dans la fenêtre qui revient
 await jouer(nom,true);
 ouvert='';if(!suite)occupe=false;document.title=TITRE;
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
