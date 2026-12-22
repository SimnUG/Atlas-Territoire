/* Le menu « Style » du panneau : une image et un nom par style d'architecture.
 * Un style ne touche qu'à o.style : les surfaces, les hauteurs et le plan ne peuvent pas changer, et c'est vérifié à chaque fois. */
(function(){
 'use strict';
 const M=window.Maquette3D,{$,esc}=M,S=window.MaquetteStyles,K=window.MaquetteCalculs,{etat:E,choisi,valider,bats,plans:P,ratio}=M.projet;
 let ouvert=false,avis=null; // avis : la dernière confirmation, et l'état de la maquette qu'elle décrit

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
  return'<p class="note">Ce style prend tout son sens avec un toit en pente. '+(o.pts.length===4?'À choisir dans la ligne « Toit », plus bas : cela change le volume.':'Sur cette forme, l’outil ne sait pas encore le dessiner.')+'</p>';
 }
 /* Le bloc du panneau. facades : la phrase sur l'origine des fenêtres. */
 M.blocStyle=(o,facades)=>{
  const s=S.complet(o);
  let h=`<div class="style"><button id="st_menu" class="choix" aria-expanded="${ouvert}" aria-controls="st_liste">${image(s.id)}<span><small>Style du bâtiment</small><b>${esc(s.nom)}${s.modifie?', modifié':''}</b></span><i aria-hidden="true"></i></button>`;
  if(ouvert)h+='<div class="liste" id="st_liste" role="group" aria-label="Styles">'+Object.entries(S.STYLES).map(([i,x])=>`<button data-style="${i}" title="${esc(x.note)}" aria-pressed="${i===s.id}">${image(i)}<b>${esc(x.nom)}</b></button>`).join('')+'</div>';
  if(avis&&avis.etat===E.avant&&avis.sel===o.id)h+=`<p class="note" role="status">${avis.texte}</p>`;
  if(s.cout)h+=`<p class="note">${esc(s.note)} Coût relatif : ${s.cout}. Toit conseillé : ${s.toitConseil}.</p>`;
  h+=toitConseille(o,s)+facades;
  if(P.variantes.length>1)h+=`<div class="lig"><label for="st_var">Plan 2D affiché</label><select class="champ" id="st_var">${P.variantes.map(v=>`<option value="${v.id}"${v===P.active?' selected':''}>${esc(v.nom)}</option>`).join('')}</select></div>`;
  return h+'</div>';
 };
 $('props').addEventListener('click',e=>{
  const b=e.target.closest('button'),o=choisi();if(!b||o?.kind!=='bat')return;
  if(b.dataset.style)choisirStyle(o,b.dataset.style);
  else if(b.id==='st_menu'){ouvert=!ouvert;M.panneau()}
 });
 /* Avant les champs de mesure du panneau, qui ne connaissent pas ceux-ci. */
 $('props').addEventListener('change',e=>{
  if(!e.target.closest('.style'))return;e.stopImmediatePropagation();
  if(e.target.id==='st_var'){const v=P.trouver(e.target.value);if(v){P.activer(v);P.enregistrer();window.Plan2D.oublier();M.maj()}}
 },true);
 addEventListener('keydown',e=>{if(e.key==='Escape'&&ouvert&&$('st_liste')){e.stopImmediatePropagation();ouvert=false;M.panneau();$('st_menu').focus()}},true);

 /* ---------- les images ---------- */
 /* Dessinées par l'outil lui-même : ce qu'on voit est ce qu'on obtient. Elles arrivent après la page, sans la retarder ;
  * sans elles, le nom du style suffit. */
 M.preparerImages=()=>{
  const feuille=document.head.appendChild(document.createElement('style')).sheet;
  return M.imagesStyles(Object.keys(S.STYLES),(id,url)=>feuille.insertRule(`.style .v-${id}.vue{background-image:url("${url}")}`)).catch(()=>{});
 };
})();
