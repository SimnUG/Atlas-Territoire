/* L'onglet « Pente » d'un bâtiment : altitude, façades dépliées, hauteurs depuis le vrai sol, terrassement. Et les lignes du relief dans le bilan. */
(function(){
 'use strict';
 const M=window.Maquette3D,R=M.relief,{$,fr}=M,{li,alti,m3}=M.ecrits,{rond}=window.MaquetteRelief,{lettre,lire}=window.MaquetteProjet,{choisi}=M.projet;
 const champ=(id,l,v,u)=>`<div class="lig"><label for="${id}">${l}</label><input class="champ" id="${id}" inputmode="decimal" autocomplete="off" value="${v}" aria-label="${l}${u?', '+u:''}"></div>`;
 /* La bande de couleur au pied des murs ne se montre que quand l'onglet est ouvert. */
 M.voirFacades=()=>R.actif()&&M.ongletOuvert()==='relief';

 /* ---------- l'altitude, commune aux bâtiments et aux parkings ---------- */
 /* z : altitude en cours ; l : [bouton, altitude, nom] des trois raccourcis. */
 M.blocAltitude=(id,titre,z,l)=>`<div class="lig"><label for="${id}">${titre}</label><div class="pas r-pas"><button id="r_moins" aria-label="Descendre de 10 cm">−</button><input class="champ" id="${id}" inputmode="decimal" autocomplete="off" value="${fr(z)}"><button id="r_plus" aria-label="Monter de 10 cm">+</button></div></div>`
  +'<div class="act r-trois">'+l.map(([i,v,t])=>`<button id="${i}" aria-pressed="${Math.abs(z-v)<.026}">${t}</button>`).join('')+'</div>';

 /* ---------- les façades dépliées ---------- */
 /* Le niveau bas, façade par façade : le sol monte devant le mur. */
 function depliee(o,b){
  const rdj=b.ajoute,d=rdj?b.dessous:b.premier,h=rdj?b.hj:o.h1,per=b.tour.reduce((a,c)=>a+c.L,0),W=308,k=W/per,H=46,n1=v=>v.toFixed(1);let x=0,s='';
  b.tour.forEach((c,i)=>{
   const e=d.cotes[i].e,n=e.length-1,px=j=>x+c.L*k*j/n;
   // Un seul morceau par couleur : pas de trait entre deux morceaux pareils.
   for(let j=0,m;j<n;j=m){const t=R.teinte((e[j]+e[j+1])/2);for(m=j+1;m<n&&R.teinte((e[m]+e[m+1])/2)===t;)m++;s+=`<rect class="f-${t}" x="${px(j).toFixed(2)}" y="4" width="${(px(m)-px(j)).toFixed(2)}" height="${H}"/>`}
   s+=`<path class="f-sol" d="M${n1(px(0))} ${4+H}${e.map((v,j)=>`L${n1(px(j))} ${n1(4+v/h*H)}`).join('')}L${n1(px(n))} ${4+H}Z"/>`;
   if(i)s+=`<path class="f-coin" d="M${n1(x)} 2V${H+6}"/>`;if(c.L*k>9)s+=`<text x="${n1(x+c.L*k/2)}" y="${H+18}">${lettre(i)}</text>`;x+=c.L*k;
  });
  return`<svg class="r-facades" viewBox="0 0 ${W} ${H+22}" role="img" aria-label="Façades du niveau bas, dépliées, avec le sol devant">${s}<rect class="f-cadre" x=".5" y="4" width="${W-1}" height="${H}"/></svg><p class="r-legende"><span><i class="f-degage"></i>Dégagée</span><span><i class="f-partie"></i>En partie enterrée</span><span><i class="f-enterre"></i>Enterrée</span></p>`;
 }

 /* ---------- la fiche ---------- */
 M.fichePente=o=>{
  if(o.z0>0)return'<p class="note">Ce volume est posé en hauteur : il ne touche pas le sol.</p>';const b=R.batiment(o);
  return M.blocAltitude('p_alt','Altitude du '+(b.lui?'RDJ':b.sousSol?'sous-sol':'RDC'),b.rdc,[['r_haut',b.auto,'Côté haut'],['r_milieu',rond(b.milieu),'Milieu'],['r_bas',rond(b.bas),'Côté bas']])
   +`<h3>${b.ajoute?'Façades du RDJ':'Façades du niveau bas'}</h3>`+depliee(o,b)+(M.blocRdj?.(o,b)||'')
   +'<h3>Hauteur depuis le vrai sol</h3><div class="res">'+li('Côté haut, sol à '+alti(b.haut),fr(b.depuisHaut)+' m')+li('Côté bas, sol à '+alti(b.bas),fr(b.depuisBas)+' m')+'</div>'
   +'<h3>Terrassement estimé</h3><div class="res">'+li('Terre à enlever',m3(b.deblai))+li(b.ajoute?'Terre à ajouter':'Vide à remblayer',m3(b.remblai))+'</div><p class="note">Sous l’emprise seulement, sans les fondations, les talus ni les accès.</p>';
 };
 /* Les deux totaux de terre du projet, à la fin du bilan. */
 M.lignesRelief=()=>{if(!R.actif())return'';const t=R.total();return li('Terre à enlever',m3(t.deblai))+li('Terre à ajouter',m3(t.remblai))};

 /* ---------- les réglages ---------- */
 const REFUS='Cette valeur n’est pas possible ici. L’ancienne est conservée.',CHAMPS={p_alt:'alt'},props=$('props');
 const regler=(champ,v)=>{if(!M.projet.reglerPente(champ,v))$('aide').textContent=REFUS};
 // Avant les écouteurs de la page : ces champs ne sont pas les siens.
 props.addEventListener('change',e=>{const c=CHAMPS[e.target.id];if(!c||!choisi())return;e.stopImmediatePropagation();regler(c,lire(e.target.value))},true);
 const BOUTONS={r_plus:['monter',.1],r_moins:['monter',-.1],r_haut:['haut'],r_milieu:['milieu'],r_bas:['bas']};
 props.addEventListener('click',e=>{const b=BOUTONS[e.target.closest('button')?.id];if(b&&choisi())regler(...b)});
 Object.assign(M.ecrits,{champ,CHAMPS,BOUTONS,regler});
})();
