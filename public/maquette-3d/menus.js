/* Les menus : ce qui s'ouvre et se referme, l'outil en cours montré sur son groupe, les chiffres du haut et la fiche que l'on masque. */
(function(){
 'use strict';
 const M=window.Maquette3D,{$,esc}=M,app=document.querySelector('.app');

 /* ---------- menus qui s'ouvrent ---------- */
 /* Un menu : un bouton « .bt » et la boîte qu'il commande. Un seul est ouvert à la fois. */
 let ouvert=null;
 function fermer(){
  if(!ouvert)return;
  const {bt,boite}=ouvert;ouvert=null;
  if(boite.contains(document.activeElement))document.activeElement.blur(); // une valeur en cours de saisie est d'abord prise en compte
  boite.hidden=true;bt.setAttribute('aria-expanded','false');
 }
 for(const bt of document.querySelectorAll('.pop .bt')){
  const boite=$(bt.getAttribute('aria-controls')),choix=!!bt.closest('.projet,.groupe'); // choisir un outil ou une maquette referme le menu
  bt.addEventListener('click',()=>{
   const deja=ouvert?.bt===bt;fermer();if(deja)return;
   ouvert={bt,boite};boite.hidden=false;bt.setAttribute('aria-expanded','true');
  });
  if(choix)boite.addEventListener('click',e=>{if(!e.target.closest('button'))return;fermer();if(!e.detail)bt.focus()}); // au clavier, on reste sur le menu
 }
 const ailleurs=e=>{if(ouvert&&!ouvert.boite.contains(e.target)&&!ouvert.bt.contains(e.target))fermer()};
 addEventListener('pointerdown',ailleurs,true);addEventListener('focusin',ailleurs);
 addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!ouvert||e.target.closest?.('.champ'))return; // dans un champ, Échap rend d'abord l'ancienne valeur
  const {bt}=ouvert;e.stopImmediatePropagation();fermer();bt.focus();
 },true);

 /* ---------- outils ---------- */
 /* Le bouton d'un groupe prend le dessin et le nom de l'outil en cours, puis reprend les siens. */
 const groupes=[...document.querySelectorAll('.groupe')].map(g=>{const bt=g.querySelector('.bt');return{g,bt,repos:bt.innerHTML,vu:null}});
 M.outilEnCours=()=>{
  for(const x of groupes){
   const a=x.g.querySelector('.boite [aria-pressed=true]');if(x.vu===a)continue;
   x.vu=a;x.bt.setAttribute('aria-pressed',!!a);
   x.bt.innerHTML=a?a.querySelector('svg').outerHTML+'<span>'+esc(a.textContent.trim())+'</span>':x.repos;
  }
 };

 /* ---------- chiffres du projet ---------- */
 M.chiffres=(id,l)=>{$(id).innerHTML=l.map(([a,b])=>`<span><small>${a}</small><b>${b}</b></span>`).join('')};

 /* ---------- fiche ---------- */
 const plier=[...document.querySelectorAll('.plier')];
 M.montrerFiche=o=>{
  app.classList.toggle('sansfiche',!o);
  for(const b of plier){b.title=o?'Masquer la fiche':'Montrer la fiche';b.setAttribute('aria-label',b.title);b.setAttribute('aria-expanded',o)}
 };
 for(const b of plier)b.onclick=()=>M.montrerFiche(app.classList.contains('sansfiche'));
 /* Des onglets : change(cle) est appelée au clic, et avec les flèches du clavier. Rend de quoi montrer l'onglet ouvert, ou les cacher tous (null). */
 M.onglets=(id,change)=>{
  const n=$(id),l=[...n.children];
  const aller=b=>{n.closest('.fiche,.p-fiche').scrollTop=0;change(b.dataset.tab)};
  n.addEventListener('click',e=>{const b=e.target.closest('button');if(b)aller(b)});
  n.addEventListener('keydown',e=>{
   const v=l.filter(b=>!b.hidden),d={ArrowLeft:-1,ArrowRight:1}[e.key],i=v.indexOf(e.target);if(!d||i<0)return;
   const b=v[(i+d+v.length)%v.length];e.preventDefault();e.stopPropagation();b.focus();aller(b);
  });
  return cle=>{n.hidden=cle===null;for(const b of l)b.setAttribute('aria-selected',b.dataset.tab===cle)};
 };
})();
