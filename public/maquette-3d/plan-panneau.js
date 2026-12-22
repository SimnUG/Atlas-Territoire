/* Le panneau de droite et la phrase d'aide du mode Plan 2D. */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.Plan2D,{$,fr,esc}=M,{P}=T;
 const {lg,sub}=window.MaquetteGeometrie,{long}=window.PlanCalculs,{enM2}=window.MaquetteCalculs,L=window.PlanProjet;
 const {niv,contour,objet,niveaux,nomNiveau}=T;
 const TYPES={cloison:['Cloison','Cloison, 7 cm'],mur:['Mur','Mur, 18 cm'],facade:['Mur extérieur','Mur extérieur, 30 cm']};

 const li=(a,b)=>`<div><span>${a}</span><strong>${b}</strong></div>`;
 const options=(l,choix)=>l.map(([v,t])=>`<option value="${esc(v)}"${v===choix?' selected':''}>${esc(t)}</option>`).join('');
 const retour=()=>`<button class="lien retour" data-va="">‹ ${esc(objet().nom)}, ${nomNiveau()}</button>`;

 /* Une fiche par sorte d'élément choisi. */
 const FICHES={
  mur(o){
   if(T.facade(o.id)){
    const c=contour(),i=+o.id.slice(1);
    return`<h2>Façade</h2><div class="res">${li('Épaisseur','30 cm')}${li('Longueur',fr(lg(sub(c[(i+1)%c.length],c[i])))+' m')}</div><p class="note">Le contour vient du bâtiment dessiné en 3D. Le modifier là-bas met à jour le plan.</p><div class="act"><button id="q_3d">Modifier dans la vue 3D</button></div>`;
   }
   return`<h2>${TYPES[o.type][0]}</h2><div class="lig"><label for="q_type">Type</label><select class="champ" id="q_type">${options(Object.entries(TYPES).map(([k,t])=>[k,t[1]]),o.type)}</select></div><div class="res">${li('Longueur',fr(long(o))+' m')}</div><p class="note">Glisser le mur pour le déplacer : les surfaces se recalculent. Cliquer sur une distance rose pour saisir une valeur exacte.</p><div class="act"><button id="q_suppr">Supprimer le mur</button></div>`;
  }
 };
 /* Le niveau affiché, quand rien n'est choisi. */
 function niveau(){
  const n=niv(),e=niveaux()[T.iv];
  let h=`<h2>${esc(objet().nom)}, ${e.nom}</h2>`;
  if(T.message)h+=`<p class="alerte">${T.message}</p>`;
  if(e.nom==='Combles')h+='<p class="alerte">Combles : la surface sous 1,80 m de hauteur n’est pas encore retirée de la SHAB.</p>';
  if(!L.dessine(n))h+='<p class="note">Ce niveau est vide. Tracer des murs avec les outils.</p>';
  else h+=`<div class="res">${li('Pièces détectées',T.lu.pieces.length)}${li('Surface des pièces',enM2(T.lu.pieces.reduce((a,p)=>a+p.s,0)))}</div>`;
  return h;
 }
 function panneau(){
  if(!T.ouvert)return;
  const o=T.sel&&T.trouver(),p=T.plan,actif=document.activeElement?.id;
  $('props2d').innerHTML=o?retour()+FICHES[T.sel.k](o):niveau();
  if(actif&&/^q_/.test(actif)&&actif!=='q_nom')$(actif)?.focus({preventScroll:true});
  total();
  $('annuler2').disabled=!p.hist.length;$('retablir2').disabled=!p.futur.length;
  $('etages').innerHTML=niveaux().map((e,i)=>`<button data-iv="${i}" aria-pressed="${i===T.iv}">${e.nom}</button>`).reverse().join('');
 }
 /* Le bas du panneau : la variante entière, tous bâtiments et tous niveaux réunis. */
 function total(){
  const t=P.total(P.active),l=M.projet.bats();
  $('titreTotal').textContent=P.active.nom;
  $('total2d').innerHTML=(l.length>1?`<div class="lig"><label for="q_bat">Bâtiment affiché</label><select class="champ" id="q_bat">${options(l.map(o=>[String(o.id),o.nom]),String(T.bat))}</select></div>`:'')+li('Niveaux aménagés',t.faits+' sur '+t.niveaux);
 }

 const AIDES={choisir:'Cliquer sur une pièce ou un mur. Glisser un mur pour le déplacer : les surfaces se recalculent.',mesurer:'Cliquer sur deux points pour mesurer.',
  cloison:'Cliquer au départ puis à l’arrivée de la cloison. Elle s’accroche aux murs. Échap pour arrêter.',mur:'Cliquer au départ puis à l’arrivée du mur. Il s’accroche aux autres murs. Échap pour arrêter.'};
 function aide(){T.dire(AIDES[T.outil]);$('stop2').hidden=T.outil==='choisir'}

 Object.assign(T,{panneau,aide,li,options});
})();
