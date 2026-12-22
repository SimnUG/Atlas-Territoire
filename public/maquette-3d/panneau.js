/* Le panneau de droite et la phrase d'aide. */
(function(){
 'use strict';
 const M=window.Maquette3D;
 const {$,fr,esc}=M;
 const {aire}=window.MaquetteGeometrie;
 const {attique,hautTout,plancher,places,longueur,orientation,deborde,totaux}=window.MaquetteCalculs;
 const {NOMS}=window.MaquetteDonnees,{lettre}=window.MaquetteProjet;
 const {etat:E,choisi,terrains}=M.projet;

 const champ=(id,l,v,u)=>`<div class="lig"><label for="${id}">${l}</label><input class="champ" id="${id}" inputmode="decimal" autocomplete="off" value="${v}" aria-label="${l}${u?', '+u:''}"></div>`;
 const li=(a,b)=>`<div><span>${a}</span><strong>${b}</strong></div>`;
 function panneau(){
  const o=choisi();let h='';
  if(!o)h='<h2>Rien de choisi</h2><p class="note">Cliquer sur un bâtiment pour le modifier, ou en ajouter un avec les outils.</p>';
  else{
   h=`<input class="champ" id="nom" aria-label="Nom" value="${esc(o.nom||NOMS[o.kind])}">`;
   if(o.kind==='bat'&&deborde(o,terrains()))h+='<p class="alerte">Ce bâtiment dépasse du terrain.</p>';
   if(o.kind==='bat'){
    h+=`<div class="lig"><span>Niveaux${o.toit==='attique'?', hors attique':''}</span><div class="pas"><button id="nm" aria-label="Un niveau de moins">−</button><output>${o.n}</output><button id="np" aria-label="Un niveau de plus">+</button></div></div>`;
    h+=champ('p_h1','Rez-de-chaussée, m',fr(o.h1))+champ('p_h','Étage courant, m',fr(o.h));
    h+=`<div class="lig"><label for="p_toit">Toit</label><select class="champ" id="p_toit"><option value="plat">Plat</option><option value="attique">Attique</option><option value="pente"${o.pts.length!==4?' disabled':''}>En pente</option></select></div>`;
    if(o.toit==='attique')h+=champ('p_ret','Retrait attique, m',fr(o.ret))+(attique(o)?'':'<p class="alerte">Retrait trop grand pour cette forme.</p>');
    if(o.toit==='pente')h+=champ('p_pente','Pente du toit, degrés',fr(o.pente,0));
    if(o.toit==='pente'&&o.pts.length!==4)h+='<p class="alerte">Le toit en pente demande quatre côtés.</p>';
    h+=champ('p_z0','Hauteur de la base, m',fr(o.z0));
   }
   if(o.kind==='arbre')h+=champ('p_h','Hauteur, m',fr(o.h));
   else{
    if(o.kind!=='terrain')h+=champ('p_ang','Orientation, degrés',fr(orientation(o),1));
    h+='<h3>Longueur des côtés, en mètres</h3><div class="cotes">'+o.pts.map((_,i)=>`<label for="k${i}">${lettre(i)}<input class="champ" id="k${i}" data-k="${i}" inputmode="decimal" autocomplete="off" value="${fr(longueur(o,i))}"></label>`).join('')+'</div>';
    h+=`<div class="act"><button id="couper" aria-pressed="${E.outil==='couper'}">Couper un côté</button></div>`;
    h+='<div class="res">'+(o.kind==='bat'?li('Emprise',fr(aire(o.pts),0)+' m²')+li('Plancher brut',fr(plancher(o),0)+' m²')+li('Hauteur totale',fr(hautTout(o))+' m'):li('Surface',fr(aire(o.pts),0)+' m²')+(o.kind==='parking'?li('Places dessinées',places(o).n):''))+'</div>';
   }
   h+='<div class="act">'+(o.kind!=='terrain'?'<button id="dupli">Dupliquer</button>':'')+'<button id="suppr">Supprimer</button></div>';
  }
  const actif=document.activeElement?.id;$('props').innerHTML=h;if(o?.kind==='bat')$('p_toit').value=o.toit;if(actif&&actif!=='nom')$(actif)?.focus({preventScroll:true});
  const t=totaux(E.S.objs),pc=x=>x===null?'':' · '+fr(x,0)+' %';
  $('total').innerHTML=li('Terrain',fr(t.terrain,0)+' m²')+li('Emprise bâtie',fr(t.emprise,0)+' m²'+pc(t.partEmprise))+li('Plancher brut',fr(t.plancher,0)+' m²')+li('Espaces verts',fr(t.vert,0)+' m²'+pc(t.partVert))+li('Stationnement',t.places+' places');
 }
 const AIDES={choisir:()=>choisi()?.kind==='bat'?'Glisser le bâtiment pour le déplacer, une poignée pour l\'étirer. Cliquer sur une cote pour saisir une valeur exacte.':'Cliquer sur un élément pour le modifier. Glisser dans le vide pour tourner la vue.',
  parcelles:()=>'Cliquer sur les parcelles à regrouper. Terrain : '+fr(terrains().reduce((a,t)=>a+aire(t.pts),0),0)+' m²'+(terrains().length>1?', en '+terrains().length+' morceaux séparés.':'.'),
  mesurer:()=>E.mesure?'Cliquer sur le second point.':'Cliquer sur deux points. Les coins attirent le curseur. Cliquer sur une mesure pour l\'effacer.',arbre:()=>'Cliquer à l\'endroit où planter l\'arbre.',
  couper:()=>'Cliquer sur un côté à l\'endroit de la coupe, puis pousser une moitié pour créer un décroché.',tracer:()=>E.trace?.pts.length>2?'Cliquer sur le premier point ou sur « Terminer la forme ».':'Cliquer pour poser les points de la forme, un par un.'};
 function bandeau(){$('aide').textContent=AIDES[E.outil]();$('finir').hidden=!(E.trace&&E.trace.pts.length>2);$('stop').hidden=E.outil==='choisir'}

 Object.assign(M,{panneau,bandeau});
})();
