/* La fiche d'une place, d'une rampe, d'un poteau ou de plusieurs éléments choisis ensemble, et les phrases d'aide des outils du parking. */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.Plan2D,{fr,esc}=M,S=window.PlanParking,K=window.MaquetteCalculs;
 const NOMS={place:['place','places'],rampe:['rampe','rampes'],poteau:['poteau','poteaux']},EPIS=[['0','Droite'],['30','En épi, 30°'],['45','En épi, 45°'],['60','En épi, 60°']];
 const allee=()=>fr(M.projet.dimensions().allee)+' m';
 /* La valeur que partagent tous les éléments, sinon rien. */
 const commune=(l,f)=>l.every(e=>f(e)===f(l[0]))?f(l[0]):null,nombre=v=>v===null?'':fr(v),angle=e=>Math.round(((e.rot%360)+360)%360*10)/10%360;
 const choix=(id,nom,liste,v)=>{const l=liste.some(([k])=>k===v)?liste:[[v??'','Différents'],...liste];return`<div class="lig"><label for="${id}">${nom}</label><select class="champ" id="${id}">${T.options(l,v??'')}</select></div>`};
 const actions=(plus='')=>`<div class="act"><button id="q_ptourner">Tourner</button><button id="q_pdup">Dupliquer</button><button id="q_suppr">Supprimer</button></div>${plus?`<div class="act">${plus}</div>`:''}`;
 const tourne=l=>T.champ('q_ang','Angle, degrés',nombre(commune(l,angle)).replace(/,?0+$/,'')||(commune(l,angle)===0?'0':''));
 const champsPlaces=l=>choix('q_pmr','Type',[['non','Place'],['oui','Place PMR']],commune(l,e=>e.pmr?'oui':'non'))+T.champ('q_pl','Largeur, m',nombre(commune(l,e=>e.l)))+T.champ('q_plong','Longueur, m',nombre(commune(l,e=>e.L)))+choix('q_epi','Position',EPIS,(v=>v===null?null:String(v))(commune(l,e=>e.epi||0)))+tourne(l);
 const toutes=()=>T.niv().places.length>1?'<button id="q_toutes">Choisir toutes les places</button>':'';

 T.fichesParking={
  place(o){
   const s=T.etats().get(o.id),n=S.rangees(T.niv().places).find(g=>g.includes(o)).length;
   return`<h2>${o.pmr?'Place PMR':'Place'}</h2>`+(s.ok?'':`<p class="alerte">Cette place n’est pas comptée. ${esc(s.raison)}</p>`)+(s.sansAllee?`<p class="note">Elle n’a pas ${allee()} de circulation devant elle.</p>`:'')
    +champsPlaces([o])+actions((n>1?`<button id="q_rangee">Choisir la rangée (${n})</button>`:'')+toutes())+'<p class="note">Glisser pour déplacer. Pour tourner, tirer le point rose. Maj et clic : choisir plusieurs éléments.</p>';
  },
  poteau:o=>'<h2>Poteau</h2>'+T.champ('q_pl','Largeur, m',fr(o.l))+T.champ('q_plong','Longueur, m',fr(o.L))+tourne([o])+actions(),
  rampe(o){
   const h=T.rampes().find(x=>x.e.id===o.id)?.e.H??K.hautSous(T.objet()),L=S.longueurRampe(h,o.pente),dehors=!T.dansTerrain({...o,L}),haut=!T.niv().rampes?.includes(o);
   return`<h2>Rampe</h2>`+(dehors?'<p class="alerte">Cette rampe dépasse du terrain : elle ne compte pas et ne se voit pas en 3D.</p>':'')+T.champ('q_pl','Largeur, m',fr(o.l))+T.champ('q_pente','Pente, %',fr(o.pente,1).replace(',0',''))+tourne([o])
    +`<div class="res"><div><span>Longueur</span><strong>${fr(L)} m</strong></div><div><span>Hauteur à franchir</span><strong>${fr(h)} m</strong></div></div>`+(o.pente>S.RAMPE.forte?`<p class="alerte">Pente de plus de ${S.RAMPE.forte} %.</p>`:'')+actions()
    +`<p class="note">${haut?'Elle part du niveau du dessous et arrive ici. ':'La flèche monte vers le niveau du dessus. '}Glisser pour déplacer. Pour tourner, tirer le point rose.</p>`;
  },
  lot(l){
   const sortes=new Set(T.sel.l.map(x=>x.k)),k=sortes.size===1?[...sortes][0]:null,n=l.length;
   return`<h2>${n} ${k?NOMS[k][n>1?1:0]:'éléments'}</h2>`+(k==='place'?champsPlaces(l):k==='poteau'?T.champ('q_pl','Largeur, m',nombre(commune(l,e=>e.l)))+T.champ('q_plong','Longueur, m',nombre(commune(l,e=>e.L)))+tourne(l):'')+actions(k==='place'&&n<T.niv().places.length?toutes():'')+'<p class="note">Glisser un élément pour les déplacer tous. Maj et clic : en ajouter ou en retirer.</p>';
  }
 };
 T.aidesParking={
  place:'Cliquer pour poser une place. Elle s’aligne sur le mur ou sur la place voisine. Échap pour arrêter.',pmr:'Cliquer pour poser une place PMR. Elle s’aligne sur le mur ou sur la place voisine. Échap pour arrêter.',
  rangee:'Glisser le long d’un mur : autant de places que la longueur le permet. Échap pour arrêter.',rampe:'Cliquer pour poser une rampe, puis la tourner. Elle peut sortir du bâtiment, sans dépasser du terrain.',
  poteau:'Cliquer pour poser un poteau. Échap pour arrêter.',parking:'Cliquer sur une façade pour y poser une porte de parking.',grille:'Cliquer sur une façade pour y poser une ouverture grillagée.'
 };
})();
