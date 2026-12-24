/* Les variantes d'aménagement : le menu du bandeau, et la ligne « SHAB dessinée » de la vue 3D.
 * Une variante contient les plans de tous les niveaux et de tous les bâtiments du terrain. */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.Plan2D,{$,esc}=M,{P,li}=T,L=window.PlanProjet;
 const {enM2}=window.MaquetteCalculs;
 const menu=$('variantes');let renommee=null,aSupprimer=null; // cartes en cours de modification

 function carte(v){
  const t=P.total(v),on=v===P.active;
  if(renommee===v.id)return`<li><form data-id="${v.id}"><input class="champ" id="v_nom" value="${esc(v.nom)}" maxlength="60" autocomplete="off" aria-label="Nom de la variante"><button>Enregistrer</button></form></li>`;
  if(aSupprimer===v.id)return`<li class="sup"><p>Supprimer « ${esc(v.nom)} » et tous ses plans ?</p><div class="act"><button data-v="garder">Garder</button><button class="rose" data-v="effacer" data-id="${v.id}">Supprimer</button></div></li>`;
  return`<li${on?' class="on"':''}><button class="ch" data-v="ouvrir" data-id="${v.id}"${on?' aria-current="true"':''}><b>${esc(v.nom)}</b><strong>${enM2(t.s)}</strong><small>${t.n?t.n+(t.n>1?' logements : ':' logement : ')+t.types:'Aucun logement'}</small><small>${t.faits+' niveau'+(t.faits>1?'x':'')+' sur '+t.niveaux}</small></button>`
   +`<div class="outilsliste"><button data-v="renommer" data-id="${v.id}">Renommer</button>${P.variantes.length>1?`<button data-v="supprimer" data-id="${v.id}">Supprimer</button>`:''}</div></li>`;
 }
 const lister=()=>{menu.innerHTML='<h2>Variantes d’aménagement</h2><ul>'+P.variantes.map(carte).join('')+'</ul><div class="act"><button data-v="copie">Copier '+esc(P.active.nom)+'</button><button data-v="vide">Variante vide</button></div>'};
 function montrer(o){menu.hidden=!o;$('var').setAttribute('aria-expanded',o);renommee=aSupprimer=null;if(o)lister()}
 /* Le bouton du bandeau : nom et SHAB de la variante en cours. */
 function bouton(t){$('var').innerHTML=`<b>${esc(P.active.nom)}</b><small>SHAB ${enM2(t.s)}</small>`;if(!menu.hidden&&!renommee)lister()}
 /* Afficher la variante en cours, au même niveau et avec le même zoom. */
 function changer(){T.afficher();T.prendre('choisir');P.enregistrer();T.tout()}
 function creer(copier){
  const de=P.active.nom,v=P.creerVariante(copier);montrer(false);changer();$('var').focus();
  T.dire(v.nom+(copier?' : copie de '+de+'. '+de+' reste telle qu’elle est.':' : niveaux vides, dans le même bâtiment.'));
 }
 const ACTIONS={
  ouvrir(v){montrer(false);if(v!==P.active){P.activer(v);changer()}$('var').focus()},
  copie:()=>creer(true),vide:()=>creer(false),
  renommer(v){aSupprimer=null;renommee=v.id;lister();$('v_nom').focus();$('v_nom').select()},
  supprimer(v){renommee=null;aSupprimer=v.id;lister();menu.querySelector('[data-v=garder]').focus()},
  garder(){aSupprimer=null;lister()},
  effacer(v){const vue=v===P.active;aSupprimer=null;P.supprimer(v);if(vue)changer();else{P.enregistrer();T.tout()}lister()}
 };
 $('var').onclick=()=>montrer(menu.hidden);
 menu.addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(b)ACTIONS[b.dataset.v](P.trouver(b.dataset.id))});
 menu.addEventListener('submit',e=>{e.preventDefault();const v=P.trouver(renommee);if(v)P.renommer(v,$('v_nom').value);renommee=null;P.enregistrer();T.tout();lister()});
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'&&renommee){e.stopPropagation();renommee=null;lister();$('var').focus()}});
 addEventListener('pointerdown',e=>{if(!menu.hidden&&!e.target.closest('#variantes,#var'))montrer(false)},true);
 /* Échap ferme le menu. Rend faux s'il ne l'était pas. */
 function fermerMenu(){if(menu.hidden)return false;montrer(false);$('var').focus();return true}

 /* ---------- en 3D : la SHAB dessinée, à côté de l'estimation ---------- */
 /* Elle attend la fin du geste : rien n'est recalculé à chaque image. */
 const resume={cle:null,texte:'',n:0,attente:0};
 M.lignesPlan=()=>{
  if(T.ouvert||!P.commence())return'';
  const cle=JSON.stringify([P.active.id,M.projet.bats().map(o=>[o.id,o.corps,o.vp,L.local(o),o.n,window.MaquetteCalculs.cleToit(o),!!M.projet.relief.rdj(o)])]);
  if(cle!==resume.cle){
   clearTimeout(resume.attente);resume.texte='calcul…';
   resume.attente=setTimeout(function finir(){if(T.ouvert)return;
    // Une valeur en train d'être tapée dans la fiche ne doit pas s'effacer : attendre.
    const c=document.activeElement;if(c?.closest('#props')&&c.matches('input.champ')&&c.value!==c.defaultValue){resume.attente=setTimeout(finir,400);return}
    const t=P.total(P.active);resume.texte=enM2(t.s);resume.n=t.n;resume.cle=cle;M.panneau()},resume.cle===null?0:250);
  }
  return li('SHAB dessinée, '+esc(P.active.nom),resume.texte);
 };
 /* Logements dessinés, tels que comptés en même temps que la SHAB. */
 M.logementsDessines=()=>resume.n;
 const oublier=()=>{resume.cle=null};

 Object.assign(T,{bouton,fermerMenu,oublier});
})();
