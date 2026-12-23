/* Le menu « Style » du panneau : une image et un nom par style d'architecture.
 * Un style ne touche qu'à o.style : les surfaces, les hauteurs et le plan ne peuvent pas changer, et c'est vérifié à chaque fois. */
(function(){
 'use strict';
 const M=window.Maquette3D,{$,esc}=M,S=window.MaquetteStyles,K=window.MaquetteCalculs,{lire}=window.MaquetteProjet,{etat:E,choisi,valider,bats,plans:P,ratio}=M.projet;
 let ouvert=false,regle=false,avis=null; // avis : la dernière confirmation, et l'état de la maquette qu'elle décrit

 /* ---------- changer l'apparence ---------- */
 /* Tout ce qu'un style n'a pas le droit de changer. */
 const mesures=()=>JSON.stringify([K.totaux(E.S.objs,ratio()),E.S.objs.map(({style,...o})=>[o,o.kind==='bat'?K.hautTout(o):0]),P.total(P.active),P.donnees()]);
 /* Changer l'apparence, puis comparer pour de vrai ce qu'il y avait avant et ce qu'il y a après. */
 function habiller(f){
  const avant=mesures();f();valider();
  avis={etat:E.avant,sel:E.sel,texte:avant===mesures()?'Surfaces, hauteurs et plan 2D inchangés.':'Attention : une surface, une hauteur ou le plan 2D a changé. « Annuler » rend l’état d’avant.'};M.panneau();
 }
 const dire=t=>{$('aide').textContent=t};
 function choisirStyle(o,id){
  ouvert=false;
  if(id===S.complet(o).id)M.panneau();
  // Le bas des fenêtres appartient au bâtiment : il reste.
  else{habiller(()=>S.poser(o,{id,allege:o.style?.allege}));dire('Style « '+S.STYLES[id].nom+' » appliqué. « Annuler » rend l’ancien.')}
  $('st_menu').focus({preventScroll:true});
 }

 /* ---------- le menu ---------- */
 const image=id=>`<span class="vue v-${id}"></span>`;
 function toitConseille(o,s){
  if(s.toitConseil!=='en pente'||o.toit==='pente')return'';
  return'<p class="note">Ce style prend tout son sens avec un toit en pente. '+(o.pts.length===4?'À choisir dans l’onglet « Volume », ligne « Toit » : cela change le volume.':'Sur cette forme, l’outil ne sait pas encore le dessiner.')+'</p>';
 }
 /* Les réglages : un choix et, souvent, une couleur par ligne. La couverture n'apparaît qu'avec un toit en pente. */
 function reglages(o,s){
  const pente=o.toit==='pente'&&K.etages(o).length>o.n,seul=K.etages(o).length<2;
  return'<div class="reglages" id="st_reglages">'+S.REGLAGES.filter(l=>!l[3]||pente).map(([t,k,c])=>`<div class="lig"><label for="st_${k}">${t}</label><span class="duo"><select class="champ" id="st_${k}" data-st="${k}">${Object.entries(S.CHOIX[k]).map(([i,x])=>`<option value="${i}"${i===s[k]?' selected':''}>${x}</option>`).join('')}</select>${c?`<input type="color" id="st_${c}" data-st="${c}" value="${s[c]}" aria-label="Couleur : ${COULEUR[c]||t.toLowerCase()}">`:'<i></i>'}</span></div>`).join('')
   +`<div class="lig"><label for="st_allege">Bas des fenêtres, m</label><input class="champ" id="st_allege" data-st="allege" inputmode="decimal" autocomplete="off" value="${M.fr(s.allege)}"></div>`
   +(seul?'<p class="note">Ce bâtiment n’a qu’un niveau : il garde la matière de la façade.</p>':'')
   +(s.modifie?'<div class="act"><button id="st_remettre">Reprendre le style d’origine</button></div>':'')+'</div>';
 }
 const COULEUR={cadreC:'menuiseries',decoC:'bandeaux, corniche, montants et poteaux',boisC:'claustras et colombages'};
 /* Le bloc du panneau. facades : la phrase sur l'origine des fenêtres. */
 M.blocStyle=(o,facades)=>{
  const s=S.complet(o);
  let h=`<div class="style"><button id="st_menu" class="choix" aria-expanded="${ouvert}" aria-controls="st_liste">${image(s.id)}<span><small>Style du bâtiment</small><b>${esc(s.nom)}${s.modifie?', modifié':''}</b></span><i aria-hidden="true"></i></button>`;
  if(ouvert)h+='<div class="liste" id="st_liste" role="group" aria-label="Styles">'+Object.entries(S.STYLES).map(([i,x])=>`<button data-style="${i}" title="${esc(x.note)}" aria-pressed="${i===s.id}">${image(i)}<b>${esc(x.nom)}</b></button>`).join('')+'</div>';
  if(avis&&avis.etat===E.avant&&avis.sel===o.id)h+=`<p class="note" role="status">${avis.texte}</p>`;
  if(s.cout)h+=`<p class="note">${esc(s.note)} Coût relatif : ${s.cout}. Toit conseillé : ${s.toitConseil}.</p>`;
  h+=toitConseille(o,s)+`<div class="act"><button id="st_regler" aria-expanded="${regle}">${regle?'Fermer les réglages':'Changer un détail'}</button>${bats().length>1?'<button id="st_tous">Mettre partout</button>':''}</div>`;
  if(regle)h+=reglages(o,s);
  h+='<div class="act"><button class="rose" id="st_comparer">Comparer tous les styles</button></div>'+facades;
  if(P.variantes.length>1)h+=`<div class="lig"><label for="st_var">Plan 2D affiché</label><select class="champ" id="st_var">${P.variantes.map(v=>`<option value="${v.id}"${v===P.active?' selected':''}>${esc(v.nom)}</option>`).join('')}</select></div>`;
  return h+'</div>';
 };
 $('props').addEventListener('click',e=>{
  const b=e.target.closest('button'),o=choisi();if(!b||o?.kind!=='bat')return;
  if(b.dataset.style)choisirStyle(o,b.dataset.style);
  else if(b.id==='st_menu'){ouvert=!ouvert;M.panneau()}
  else if(b.id==='st_regler'){regle=!regle;M.panneau()}
  else if(b.id==='st_remettre'){habiller(()=>S.poser(o,{id:S.complet(o).id}));$('st_regler').focus({preventScroll:true})}
  else if(b.id==='st_tous'){habiller(()=>{for(const x of bats())S.poser(x,o.style)});dire('Le style de ce bâtiment est appliqué aux autres. « Annuler » rend les anciens.')}
  else if(b.id==='st_comparer')comparer();
 });
 /* Avant les champs de mesure du panneau, qui ne connaissent pas ceux-ci. */
 $('props').addEventListener('change',e=>{
  if(!e.target.closest('.style'))return;e.stopImmediatePropagation();
  if(e.target.id==='st_var'){const v=P.trouver(e.target.value);if(v){P.activer(v);P.enregistrer();window.Plan2D.oublier();M.maj()}return}
  const k=e.target.dataset.st,o=choisi();let v=e.target.value;if(!k||o?.kind!=='bat')return;
  if(k!=='allege')return habiller(()=>S.regler(o,k,v));
  v=lire(v);if(S.allegePossible(v))habiller(()=>S.poser(o,{...o.style,id:S.complet(o).id,allege:v}));
  else{M.panneau();dire('Le bas des fenêtres va de 0 à 1,60 m. L’ancienne valeur est conservée.')}
 },true);
 addEventListener('keydown',e=>{if(e.key==='Escape'&&ouvert&&$('st_liste')){e.stopImmediatePropagation();ouvert=false;M.panneau();$('st_menu').focus()}},true);

 /* ---------- comparer ---------- */
 /* Le projet dans chaque style, sous l'angle en cours. La maquette n'est pas touchée : fermer la laisse exactement comme avant. */
 const boite=$('comparer'),page=document.querySelector('.app');let passage=0;
 async function comparer(){
  const n=++passage;boite.hidden=false;page.inert=true;
  $('cp_liste').innerHTML=Object.entries(S.STYLES).map(([i,x])=>`<button data-cp="${i}"><img alt="" width="720" height="450"><span><b>${esc(x.nom)}</b>${x.cout?`<i>${x.cout}</i>`:''}</span><small>${esc(x.note)}</small></button>`).join('');
  boite.scrollTop=0;$('cp_fermer').focus();
  for(const b of $('cp_liste').children){
   await new Promise(r=>setTimeout(r,16));if(n!==passage)return; // une image à la fois : la fenêtre se ferme sans attendre
   try{b.firstChild.src=M.photographier(b.dataset.cp,720,450)}catch{} // sans image, le nom du style suffit
  }
 }
 function fermer(){passage++;boite.hidden=true;page.inert=false;$('cp_liste').innerHTML='';$('st_comparer')?.focus({preventScroll:true})}
 boite.addEventListener('click',e=>{
  const id=e.target.closest('[data-cp]')?.dataset.cp;
  if(id){fermer();habiller(()=>{for(const o of bats())S.poser(o,{id,allege:o.style?.allege})});dire('Style « '+S.STYLES[id].nom+' » appliqué à tous les bâtiments. « Annuler » rend les anciens.')}
  else if(e.target===boite||e.target.closest('#cp_fermer'))fermer();
 });
 // Fenêtre ouverte, aucun raccourci de la maquette ne répond.
 addEventListener('keydown',e=>{if(boite.hidden)return;e.stopImmediatePropagation();if(e.key==='Escape')fermer()},true);

 /* ---------- les images ---------- */
 /* Dessinées par l'outil lui-même : ce qu'on voit est ce qu'on obtient. Elles arrivent après la page, sans la retarder ;
  * sans elles, le nom du style suffit. */
 M.preparerImages=()=>{
  const feuille=document.head.appendChild(document.createElement('style')).sheet;
  return M.imagesStyles(Object.keys(S.STYLES),(id,url)=>feuille.insertRule(`.style .v-${id}.vue{background-image:url("${url}")}`)).catch(()=>{});
 };
})();
