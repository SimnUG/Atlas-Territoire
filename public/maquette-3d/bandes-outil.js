/* L'outil « Parking » à l'écran : la bande qui suit la souris, « Changer de côté » et « Ajouter la bande » (road book 11). */
(function(){
 'use strict';
 const M=window.Maquette3D,{$,fr,P,A}=M,{add,sub,lg,uni,mil,centre}=window.MaquetteGeometrie,{NOMBRE}=window.MaquetteBandes,{etat:E}=M.projet,R=M.relief;
 const enCours=()=>E.trace?.kind==='parking',dit=n=>n+(n>1?' places':' place');
 let nombre=2;
 M.aideBande=()=>E.trace.nb?'Cliquer pour poser la bande de '+dit(E.trace.nb)+'. Échap l’abandonne.':E.trace.pts.length?'Cliquer à la fin de la bande.':'Cliquer au départ de la bande, puis à la fin. Le trait est son bord.';
 M.bandeauBande=()=>{
  const oui=enCours();for(const i of ['nbPlaces','ajouterBande','changerCote'])$(i).hidden=!oui;if(!oui)return;
  $('changerCote').disabled=!E.trace.pts.length&&!E.trace.nb;if(document.activeElement!==$('nbre'))$('nbre').value=nombre;$('nbMoins').disabled=nombre<=NOMBRE[0];$('nbPlus').disabled=nombre>=NOMBRE[1];$('motPlaces').textContent=nombre>1?'places':'place';
 };
 function regler(n){nombre=Math.max(NOMBRE[0],Math.min(NOMBRE[1],n));if(E.trace?.nb)E.trace.nb=nombre;$('nbre').value=nombre;M.bandeau();A.sale=true}
 const lu=()=>{const n=parseInt($('nbre').value,10);regler(Number.isFinite(n)?n:nombre)};
 $('nbMoins').onclick=()=>regler(nombre-1);$('nbPlus').onclick=()=>regler(nombre+1);$('nbre').onchange=lu;
 const attacher=()=>{lu();if(!enCours())return;M.projet.attacherBande(nombre);M.bandeau();A.sale=true};
 $('ajouterBande').onclick=attacher;$('nbre').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('nbre').blur();attacher()}else if(e.key==='Escape')$('nbre').blur()};
 $('changerCote').onclick=()=>{M.projet.retournerBande();A.sale=true};
 /* Échap abandonne la bande attachée à la souris, sans quitter l'outil. Rend false s'il n'y en a pas. */
 M.lacherBande=()=>{if(!E.trace?.nb)return false;M.projet.prendre('tracer','parking');return true};
 /* La bande et ses places, là où elles se poseront. lab : ajoute une étiquette. */
 M.dessinBande=lab=>{
  if(!enCours())return'';const h=a=>P(a,R.hauteur(a)+.2),trait=l=>l.map(a=>h(a).slice(0,2)).join('L'),b=M.projet.bande();let s='';
  if(b){
   const {n,lignes}=M.projet.places({kind:'parking',...b}),[p,q]=[b.pts[0],b.pts[1]],m=centre(b.pts),x=h(m);
   s+=`<path d="M${trait(b.pts)}Z" fill="#0e734622" stroke="var(--plein)" stroke-width="1.500"/><path d="${lignes.map(l=>'M'+trait(l)).join('')}" fill="none" stroke="var(--plein)" stroke-width="1.500"/><path d="M${trait([p,q])}" stroke="var(--plein)" stroke-width="3.500"/>`;
   lab(x[0],x[1],b.dehors?'Hors du terrain':dit(n)+' · '+fr(lg(sub(q,p)))+' m','r',null,true);
   if(E.droits&&!E.trace.nb){const u=uni(sub(E.trace.cur,E.trace.pts[0]));s+=`<path class="cote r" stroke-dasharray="4 4" d="M${trait([add(E.trace.cur,u,.3),add(E.trace.cur,u,6)])}"/>`}
  }
  for(const a of E.trace.pts){const c=h(a);s+=`<circle class="pt" cx="${c[0]}" cy="${c[1]}" r="6"/>`}
  return s;
 };
})();
