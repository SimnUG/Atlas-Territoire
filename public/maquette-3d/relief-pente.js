/* L'onglet « Pente » d'un bâtiment : altitude, façades dépliées, hauteurs depuis le vrai sol, terrassement. Et les lignes du relief dans le bilan. */
(function(){
 'use strict';
 const M=window.Maquette3D,R=M.relief,{$,fr}=M,{li,alti,m3}=M.ecrits,{rond,RAIDE}=window.MaquetteRelief,{lettre,lire}=window.MaquetteProjet,{enM2,rdj}=window.MaquetteCalculs,{choisi}=M.projet;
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

 /* ---------- le rez-de-jardin ---------- */
 let regleOuverte=false; // « Quand appeler un niveau « RDJ » » ouvert
 /* Atlas dit ce qui est dégagé et ce qui ne l'est pas. Il ne propose jamais l'usage du RDJ. */
 function blocRdj(o,b){
  const r=R.regle(),dit=d=>`${fr(d.long,1)} m de façade dégagés sur au moins ${fr(r.h)} m`,j=M.projet.info(o)?.rdj;let h='';
  const compter=()=>j?.parking?'<p>RDJ en parking couvert dans cette variante : il compte 0 m² de surface de plancher et de surface habitable.</p>':`<label class="r-case"><input type="checkbox" id="p_rdjCompte"${o.rdjCompte?' checked':''}>Compter ses ${enM2(rdj(o,undefined,{rdj:{}}).plancher)} en surface de plancher</label>`;
  if(b.ajoute)h=`<div class="r-carte"><b>RDJ</b><p>${dit(b.dessous)}. Le reste est enterré, en tout ou en partie.${j?.parking||j?.logements?'':' L’usage reste à choisir.'}</p>${champ('p_hj','Hauteur du RDJ, m',fr(b.hj))}${compter()}<div class="act"><button id="r_oter">Retirer le RDJ</button></div></div>`;
  else if(b.possible)h=`<div class="r-carte"><b>Un RDJ tient ici</b><p>${dit(b.dessous)}. Sans lui, ce volume est remblayé.</p><div class="act"><button class="rose" id="r_mettre">Remettre le RDJ</button></div></div>`;
  else if(b.lui)h=`<div class="r-carte"><b>Le niveau bas devient le RDJ</b><p>${dit(b.premier)}. Le niveau au-dessus devient le RDC. Les surfaces ne changent pas.</p></div>`;
  else if(b.sousSol)h=`<div class="r-carte"><b>Le niveau bas est un sous-sol</b><p>${b.premier.long<.1?'Aucune façade n’est assez dégagée':fr(b.premier.long,1)+' m de façade seulement sont assez dégagés'} pour un RDJ.</p></div>`;
  else h=`<p class="note">Pas de RDJ ici : sous le rez-de-chaussée, ${b.dessous.long<.1?`le côté bas n’est dégagé que de ${fr(Math.max(0,b.dessous.max))} m au plus`:`${fr(b.dessous.long,1)} m de façade seulement sont assez dégagés`}.</p>`;
  return h+`<button class="plusfin" id="r_regle" aria-expanded="${regleOuverte}">Quand appeler un niveau « RDJ »</button>`+(regleOuverte?champ('p_rh','Hauteur dégagée, m',fr(r.h))+champ('p_rp','Longueur de façade dégagée, m',fr(r.long,1).replace(',0',''))+'<p class="note">Pour tout le projet. Il doit aussi être enterré au moins à moitié à un autre endroit.</p>':'');
 }

 /* ---------- la fiche ---------- */
 M.fichePente=o=>{
  if(o.z0>0)return'<p class="note">Ce volume est posé en hauteur : il ne touche pas le sol.</p>';const b=R.batiment(o);
  return M.blocAltitude('p_alt','Altitude du '+(b.lui?'RDJ':b.sousSol?'sous-sol':'RDC'),b.rdc,[['r_haut',b.auto,'Côté haut'],['r_milieu',rond(b.milieu),'Milieu'],['r_bas',rond(b.bas),'Côté bas']])
   +`<h3>${b.ajoute?'Façades du RDJ':'Façades du niveau bas'}</h3>`+depliee(o,b)+blocRdj(o,b)
   +'<h3>Hauteur depuis le vrai sol</h3><div class="res">'+li('Côté haut, sol à '+alti(b.haut),fr(b.depuisHaut)+' m')+li('Côté bas, sol à '+alti(b.bas),fr(b.depuisBas)+' m')+'</div>'
   +'<h3>Terrassement estimé</h3><div class="res">'+li('Terre à enlever',m3(b.deblai))+li(b.ajoute?'Terre à ajouter':'Vide à remblayer',m3(b.remblai))+'</div><p class="note">Sous l’emprise seulement, sans les fondations, les talus ni les accès.</p>';
 };
 /* ---------- la fiche d'un parking, ou d'une voie qui en touche un ---------- */
 /* Les lignes à zéro ne s'affichent pas. */
 const bilanTerre=g=>[[g.remblai>.5,'Terre à ajouter',m3(g.remblai)],[g.talus>.5,'dont le talus',m3(g.talus)],[g.deblai>.5,'Terre à enlever',m3(g.deblai)],[g.haut>.05,'Remblai, hauteur au plus',fr(g.haut)+' m'],[g.large>.15,'Talus, largeur au plus',fr(g.large,1)+' m'],[g.creux>.05,'Creusé, profondeur au plus',fr(g.creux)+' m'],[g.murLong>.5,'Mur à prévoir',fr(g.murLong,1)+' m, haut de '+fr(g.murHaut)+' m']].filter(l=>l[0]).map(([,a,b])=>li(a,b)).join('');
 const choixBord=o=>`<div class="lig"><label for="p_bord">Bord du remblai</label><select class="champ" id="p_bord"><option value="0"${o.mur?'':' selected'}>Talus de terre</option><option value="1"${o.mur?' selected':''}>Mur</option></select></div>`;
 M.ficheParking=o=>{
  const g=R.ouvrage(o);if(!g)return'';
  if(o.kind==='voirie'){const r=R.raccord(o);return choixBord(o)+'<div class="res">'+li('Pente de la rampe',fr(r.pente,1)+' %')+li('Longueur de la rampe',fr(r.L,1)+' m')+bilanTerre(g)+'</div>'+(r.pente>RAIDE?'<p class="alerte">Rampe raide : l’allonger, ou baisser le parking.</p>':'')}
  const n=R.niveau(o),terre=bilanTerre(g);
  return M.blocAltitude('p_palt','Altitude du parking',R.altParking(o),[['r_haut',n.haut,'Côté haut'],['r_milieu',n.milieu,'Milieu'],['r_bas',n.bas,'Côté bas']])+choixBord(o)
   +'<h3>Terrassement estimé</h3>'+(terre?'<div class="res">'+terre+'</div>':'')+'<p class="note">'+(terre?'':'Ni terre à ajouter, ni terre à enlever. ')+'Le parking est toujours plat. Talus : 3 m de large pour 2 m de haut.</p>';
 };
 /* Le RDJ dont l'usage reste à choisir et les deux totaux de terre du projet, à la fin du bilan. b : le bilan. */
 M.lignesRelief=b=>{if(!R.actif())return'';const t=R.total();return(b.rdjLibre?li('RDJ, usage à choisir',enM2(b.rdjLibre)):'')+li('Terre à enlever',m3(t.deblai))+li('Terre à ajouter',m3(t.remblai))};

 /* ---------- les réglages ---------- */
 const REFUS='Cette valeur n’est pas possible ici. L’ancienne est conservée.',props=$('props');
 const dire=bon=>{if(!bon)$('aide').textContent=REFUS},regler=(champ,v)=>dire(M.projet.reglerPente(champ,v)),nombre=k=>e=>regler(k,lire(e.value)),regle=k=>e=>dire(M.projet.reglerRdj(k,lire(e.value)));
 const CHAMPS={p_alt:nombre('alt'),p_palt:nombre('alt'),p_bord:e=>regler('mur',e.value==='1'),p_hj:nombre('hj'),p_rh:regle('h'),p_rp:regle('long'),p_rdjCompte:e=>regler('compter',e.checked)};
 // Avant les écouteurs de la page : ces champs ne sont pas les siens.
 props.addEventListener('change',e=>{const c=CHAMPS[e.target.id];if(!c||!choisi())return;e.stopImmediatePropagation();c(e.target)},true);
 const BOUTONS={r_plus:['monter',.1],r_moins:['monter',-.1],r_haut:['haut'],r_milieu:['milieu'],r_bas:['bas'],r_oter:['oter'],r_mettre:['mettre']};
 props.addEventListener('click',e=>{const id=e.target.closest('button')?.id,b=BOUTONS[id];if(id==='r_regle'){regleOuverte=!regleOuverte;M.panneau();$('r_regle')?.focus({preventScroll:true})}if(b&&choisi())regler(...b)});
 Object.assign(M.ecrits,{champ,CHAMPS,BOUTONS,regler});
})();
