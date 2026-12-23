/* Le bouton « Perspective ». L'outil, son moteur d'image et ses décors ne sont chargés qu'au premier clic :
 * la maquette ne s'ouvre pas plus lentement pour autant. */
(function(){
 'use strict';
 const M=window.Maquette3D,{$,A}=M,bouton=$('vpersp'),DOSSIER='/maquette-3d/';

 /* Le bandeau posé sur la scène : un titre, une phrase et un bouton. Sans titre, il disparaît. */
 const guide=document.createElement('div');guide.className='p-guide';guide.id='pGuide';guide.hidden=true;guide.setAttribute('role','status');
 guide.innerHTML='<b></b><span></span><button id="pAnnuler"></button>';$('scene').append(guide);
 guide.addEventListener('pointerdown',e=>e.stopPropagation()); // la scène ne doit pas prendre ce geste pour elle
 const [titre,suite,agir]=guide.children;
 M.guider=(t,phrase='',nom='Annuler',faire)=>{guide.hidden=!t;titre.textContent=t||'';suite.textContent=phrase;suite.hidden=!phrase;agir.textContent=nom;agir.onclick=()=>{if(faire)faire();else M.guider()}};

 const faits=new Set();
 const lire=nom=>faits.has(nom)?null:new Promise((ok,non)=>{
  const css=nom.endsWith('.css'),x=document.createElement(css?'link':'script');if(css){x.rel='stylesheet';x.href=DOSSIER+nom}else x.src=DOSSIER+nom;
  x.onload=()=>{faits.add(nom);ok()};x.onerror=()=>{x.remove();non(Error(nom))};document.head.append(x);
 });
 let encours=null;
 /* Le moteur d'image se sert des décors dès sa lecture : il vient après eux. */
 const preparer=()=>encours??=(async()=>{await Promise.all(['perspective.css','perspective-terrain.js','biens.js'].map(lire));for(const f of ['images-vues.js','rendu-reel.js','perspective.js','perspective-vues.js','perspective-realiste.js'])await lire(f);if(!window.Perspective)throw Error('perspective')})().finally(()=>{encours=null});

 let voulu=false;
 bouton.onclick=async()=>{
  if(!A.monde)return; // la maquette ne s'est pas ouverte : son message l'explique déjà
  if(window.Perspective)return window.Perspective.basculer();
  if(voulu){voulu=false;return M.guider()}
  if(window.Plan2D.ouvert)$('v2d').click();
  const laisser=()=>{voulu=false;M.guider()};voulu=true;M.guider('Préparation du décor…','','Annuler',laisser);
  try{await preparer()}
  catch{if(voulu)M.guider('Le décor n’a pas pu être chargé.','Vérifier la connexion, puis cliquer de nouveau sur « Perspective ». La 3D reste utilisable.','Fermer');voulu=false;return}
  if(voulu){voulu=false;window.Perspective.ouvrir()}
 };
})();
