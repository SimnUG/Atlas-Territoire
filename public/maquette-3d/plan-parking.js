/* Le parking dans le plan 2D : ce que montre le panneau d'un sous-sol ou d'un rez-de-chaussée en parking. */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.Plan2D,{$,fr}=M,{P,li,niv}=T,L=window.PlanProjet,S=window.PlanParking;
 const {enM2}=window.MaquetteCalculs;
 const mesure=()=>P.mesurer(T.plan,T.iv,T.objet());
 const surfaces=m=>li('Surface du parking',enM2(m.couvert))+(m.places?li('Surface par place',enM2(m.couvert/m.places)):'');

 /* ---------- onglet « Composer » ---------- */
 /* La case en haut du rez-de-chaussée, au-dessus de la granulométrie. Un volume posé en hauteur n'a pas de rez-de-chaussée. */
 T.caseParking=()=>{
  if(T.iv||T.objet().z0>0)return'';const oui=T.enParking(),gardes=niv().autre;
  const garde=oui?gardes?.logements.length?'Tes logements sont gardés : décoche pour les retrouver.':'':gardes&&L.occupe(gardes)?'Ton parking est gardé : coche pour le retrouver.':'';
  return`<label class="balc${oui?' oui':''}"><input type="checkbox" id="k_rdc"${oui?' checked':''}><span><b>RDC en parking couvert</b><small>${oui?'RDC en parking couvert. '+garde:garde||'Pour ce bâtiment, dans cette variante.'}</small></span></label>`;
 };
 function basculer(oui){
  T.quitterLogement();T.debut();T.sel=null;P.rdcParking(T.plan,oui,M.projet.acces(T.objet()));T.relire();T.fin();$('k_rdc')?.focus({preventScroll:true});
  T.dire(oui?'RDC en parking couvert.'+(niv().autre?.logements.length?' Tes logements sont gardés : décoche pour les retrouver.':''):niv().logements.length?'Tes logements sont revenus. Le parking est gardé.':'RDC en logements. Le parking est gardé.');
 }
 T.parking=()=>{const m=mesure();return`<div class="res">${li('Places',m.places)}${li('dont PMR',m.pmr)}${surfaces(m)}</div>`};
 /* ---------- onglet « Niveau » ---------- */
 T.niveauParking=()=>{
  const m=mesure(),l=niv().logements.length;
  return`<div class="res">${li('Places',m.places)}${surfaces(m)}`+(T.iv<0?li('Caves et locaux',enM2(m.plancher))+'</div><p class="note">Un sous-sol ne compte ni en surface de plancher, ni en surface habitable.</p>'
   :li('Surface de plancher',enM2(m.plancher))+(l?li('SHAB dessinée',enM2(m.habitable)):'')+'</div><p class="note">Le stationnement ne compte pas dans la surface de plancher : seules les pièces fermées hors parking sont mesurées.</p>');
 };
 /* Un niveau de parking où rien n'est dessiné. pleins : niveaux du même usage déjà dessinés ; boutons : ce qui permet d'en partir. */
 T.parkingVide=(pleins,boutons)=>{
  const rdc=T.iv<0&&T.plan.niv[0].meubles.some(m=>S.DEBOUT.includes(m.type));
  return'<p class="note">'+(T.iv<0?'Ce sous-sol est vide. Son contour est celui du bâtiment.':'Ce parking est vide.')+(T.iv<0&&!rdc?' Il reprendra l’escalier et l’ascenseur du RDC quand le RDC en aura.':'')+'</p>'+(rdc?'<div class="act"><button id="k_noyau">Reprendre l’escalier et l’ascenseur du RDC</button></div>':'')+(pleins.length?boutons(pleins):'');
 };
 const BOUTONS={
  k_noyau(){T.debut();L.mettreNiv(T.plan,T.iv,S.enSousSol(T.plan.niv[0],T.contour()));T.relire();T.fin()}
 };
 $('props2d').addEventListener('change',e=>{if(e.target.id==='k_rdc')basculer(e.target.checked)});
 $('props2d').addEventListener('click',e=>{const b=e.target.closest('button');if(b)BOUTONS[b.id]?.(b)});
})();
