'use strict';
/* Atlas : une page d'outil ouverte depuis l'accueil vit dans un cadre de l'accueil.
 * Ce fichier prévient l'accueil quand on veut y revenir, et quand l'adresse de la page change.
 * Ouverte directement (favori, lien, nouvel onglet), la page fonctionne comme avant : ce fichier ne fait rien. */
(()=>{
 let dansAtlas=false;
 try{dansAtlas=parent!==self&&!!parent.document.querySelector('atlas-accueil')}catch{}
 if(!dansAtlas)return;
 const dire=quoi=>parent.postMessage({atlas:quoi},location.origin);
 addEventListener('click',e=>{
  const a=e.target.closest?.('a[href="/"]');
  if(!a||e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();dire('accueil');
 });
 /* Ctrl + P : imprimer cette page en entier, et non la partie visible à travers l'accueil. */
 addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='p'){e.preventDefault();print()}});
 for(const f of ['pushState','replaceState']){
  const vrai=history[f];history[f]=function(...a){vrai.apply(this,a);dire('adresse')};
 }
})();
