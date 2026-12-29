/* L'outil « Voirie » à l'écran : la voie qui suit la souris, avec sa longueur (road book 11). */
(function(){
 'use strict';
 const M=window.Maquette3D,{fr,P}=M,{sub,lg,mil}=window.MaquetteGeometrie,{voie,longueur}=window.MaquetteVoies,{etat:E}=M.projet,R=M.relief;
 M.aideVoie=()=>{const n=E.trace.pts.length;return n>1?'Cliquer au virage suivant. Entrée, un double-clic ou « Terminer la voie » pour finir. Retour arrière enlève le dernier point.':n?'Cliquer au premier virage, ou au bout de la voie.':'Cliquer au départ de la voie. Le trait est son milieu.'};
 M.dessinVoie=lab=>{
  const h=a=>P(a,R.hauteur(a)+.2),trait=l=>l.map(a=>h(a).slice(0,2)).join('L'),poses=E.trace.pts,c=E.trace.cur;if(!poses.length)return'';
  const tout=c&&lg(sub(c,poses.at(-1)))>.05&&M.projet.voieVers(c)||poses,v=voie(tout),sure=v.refus?voie(poses):v;let s='';
  if(sure.pts)s+=`<path d="M${trait(sure.pts)}Z" fill="#b83e1c22" stroke="var(--plein)" stroke-width="2"/>`;
  s+=`<path d="M${trait(tout)}" fill="none" stroke="var(--plein)" stroke-width="1.500" stroke-dasharray="7 5"/>`;
  tout.slice(1).forEach((b,i)=>{const a=tout[i],L=lg(sub(b,a)),m=h(mil(a,b)),fin=i===tout.length-2;if(L>.3)lab(m[0],m[1]-16,fr(L)+' m'+(fin&&i?' · '+fr(longueur(tout))+' m en tout':''),'r',null,fin)});
  if(v.refus&&tout.length>2){const m=h(tout.at(-1));lab(m[0],m[1]+26,/serré/.test(v.refus)?'Virage trop serré':'La voie se recouvre','r',null,true)}
  poses.forEach((a,i)=>{const q=h(a);s+=`<circle class="pt" cx="${q[0]}" cy="${q[1]}" r="${i?5:7}"/>`});
  return s;
 };
})();
