/* Le parking dans le plan 2D : ce que montre le panneau d'un sous-sol ou d'un rez-de-chaussée en parking. */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.Plan2D,{$,fr}=M,{P,li,niv}=T,L=window.PlanProjet,S=window.PlanParking;
 const K=window.MaquetteCalculs,{enM2}=K;
 const mesure=()=>P.mesurer(T.plan,T.iv,T.objet());
 const surfaces=m=>li('Surface du parking',enM2(m.couvert))+(m.places?li('Surface par place',enM2(m.couvert/m.places)):'');

 /* ---------- onglet « Composer » ---------- */
 /* La case en haut du rez-de-chaussée ou du rez-de-jardin, au-dessus de la granulométrie. Un volume posé en hauteur n'a ni l'un ni l'autre. */
 T.caseParking=()=>{
  if(T.iv&&T.iv!==K.RDJ||T.objet().z0>0)return'';const nom=T.nomNiveau(),oui=T.enParking(),gardes=niv().autre;
  const garde=oui?gardes?.logements.length?'Tes logements sont gardés : décoche pour les retrouver.':'':gardes&&L.occupe(gardes)?'Ton parking est gardé : coche pour le retrouver.':'';
  return`<label class="balc${oui?' oui':''}"><input type="checkbox" id="k_rdc"${oui?' checked':''}><span><b>${nom} en parking couvert</b><small>${oui?nom+' en parking couvert. '+garde:garde||'Pour ce bâtiment, dans cette variante.'}</small></span></label>`;
 };
 function basculer(oui){
  T.quitterLogement();T.debut();T.sel=null;P.rdcParking(T.plan,oui,M.projet.acces(T.objet()),{niveau:T.iv,libre:T.libre()});const nom=T.nomNiveau();T.relire();T.fin();$('k_rdc')?.focus({preventScroll:true});
  T.dire(oui?nom+' en parking couvert.'+(niv().autre?.logements.length?' Tes logements sont gardés : décoche pour les retrouver.':''):niv().logements.length?'Tes logements sont revenus. Le parking est gardé.':nom+' en logements. Le parking est gardé.');
 }
 const {dimensions}=M.projet;
 /* Les avis du niveau affiché, du plus gênant au moins gênant. */
 function lesAvis(){const b=M.projet.bilan();return window.ParkingAvis.avis(T.plan,T.iv,T.objet(),{plans:P,allee:dimensions().allee,projet:{places:b.places,pmr:b.pmr},dansTerrain:T.dansTerrain,nom:T.nomNiveau})}
 let avis=[];
 T.parking=()=>{
  const m=mesure(),n=niv().places,d=dimensions(),autres=n.some(e=>{const t=S.aLaTaille(e,d);return t.l!==e.l||t.L!==e.L});avis=lesAvis();
  return`<div class="act"><button id="k_remplir" class="rose">Remplir de places</button>${n.length?'<button id="k_vider">Vider les places</button>':''}</div><div class="res">${li('Places',m.places)}${li('dont PMR',m.pmr)}${surfaces(m)}</div>`
   +(avis.length?'<h3>À vérifier</h3><ul class="avis">'+avis.map((a,i)=>`<li><span>${M.esc(a.texte)}</span>${a.l.length?`<button class="lien" data-avis="${i}">Montrer</button>`:''}</li>`).join('')+'</ul>':'')
   +M.blocPlaces('q_d')+(autres?'<div class="act"><button id="k_taille">Appliquer aux places de ce niveau</button></div><p class="note">Les places déjà posées gardent leur taille tant que tu ne cliques pas.</p>':'');
 };
 /* Dans un parking, un logement prend une pièce fermée : ni la partie où roulent les voitures, ni une pièce qui contient des places. */
 T.habitable=t=>{
  if(!T.enParking()||!t.nom||!S.estParking(t))return true;const l=T.lu.pieces.filter(p=>S.estParking(p.t)),p=l.find(x=>x.t===t);
  return!!p&&l.some(x=>x.s>p.s)&&!niv().places.some(e=>S.pieceEn({pieces:[p]},e.p));
 };
 const places=(n,plus)=>n+(n>1?' places':' place')+plus;
 /* Le calcul prend un instant : le bouton le dit d'abord. Les places PMR déjà posées restent. */
 function remplir(b){
  b.textContent='Calcul en cours…';b.disabled=true;const plan=T.plan,iv=T.iv;
  setTimeout(()=>{
   if(!T.ouvert||T.plan!==plan||T.iv!==iv)return;const n=niv(),fixes=n.places.filter(e=>e.pmr),r=S.remplir(n,T.contour(),T.lu,P.rampes(plan,iv,T.objet()),dimensions(),fixes);
   if(!r.length){T.tout();return T.dire('Aucune place ne tient dans ce niveau avec ces dimensions.')}
   T.sel=null;T.faire(x=>{x.places=[...fixes,...r.map(e=>({id:P.id('g'),...e}))]});T.dire(places(r.length+fixes.length,'. « Annuler » rend le plan d’avant.'));
  },30);
 }
 /* ---------- onglet « Niveau » ---------- */
 T.niveauParking=()=>{
  const m=mesure(),l=niv().logements.length;
  return`<div class="res">${li('Places',m.places)}${surfaces(m)}`+(T.sousTerre()?li('Caves et locaux',enM2(m.plancher))+'</div><p class="note">Un sous-sol ne compte ni en surface de plancher, ni en surface habitable.</p>'
   :li('Surface de plancher',enM2(m.plancher))+(l?li('SHAB dessinée',enM2(m.habitable)):'')+'</div><p class="note">Le stationnement ne compte pas dans la surface de plancher : seules les pièces fermées hors parking sont mesurées.</p>');
 };
 /* Un niveau de parking où rien n'est dessiné. pleins : niveaux du même usage déjà dessinés ; boutons : ce qui permet d'en partir. */
 T.parkingVide=(pleins,boutons)=>{
  const rdc=T.sousTerre()&&T.plan.niv[0].meubles.some(m=>S.DEBOUT.includes(m.type));
  return'<p class="note">'+(T.sousTerre()?'Ce sous-sol est vide. Son contour est celui du bâtiment.':'Ce parking est vide.')+(T.sousTerre()&&!rdc?' Il reprendra l’escalier et l’ascenseur du RDC quand le RDC en aura.':'')+'</p>'+(rdc?'<div class="act"><button id="k_noyau">Reprendre l’escalier et l’ascenseur du RDC</button></div>':'')+(pleins.length?boutons(pleins):'');
 };
 const BOUTONS={
  k_remplir:remplir,
  k_vider(){const n=niv().places.length;T.sel=null;T.faire(x=>{x.places=[]});T.dire(places(n,(n>1?' retirées':' retirée')+'. « Annuler » les rend.'))},
  k_taille(){T.faire(x=>{x.places=S.redimensionner(x.places,dimensions())})},
  k_noyau(){T.debut();L.mettreNiv(T.plan,T.iv,S.enSousSol(T.plan.niv[0],T.contour()));T.relire();T.fin()}
 };
 const REGLAGES={q_dlarge:'large',q_dlong:'long',q_dallee:'allee'};
 $('props2d').addEventListener('change',e=>{
  if(e.target.id==='k_rdc')return basculer(e.target.checked);
  const k=REGLAGES[e.target.id];if(!k)return;let bon;P.changerReglage(T.plan,()=>{bon=M.projet.reglerPlaces(k,e.target.value)});T.tout();if(!bon)T.dire(M.refusPlaces(k));
 });
 $('props2d').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.avis)return T.choisirListe(avis[+b.dataset.avis].l);BOUTONS[b.id]?.(b)});
})();
