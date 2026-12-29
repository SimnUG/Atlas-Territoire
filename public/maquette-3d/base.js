/* Base commune aux fichiers de la page : raccourcis, projet en cours et état de l'affichage. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const fr=(x,d=2)=>x.toLocaleString('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d});
 const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const M=window.Maquette3D={$,fr,esc,scene:$('scene'),
  /* affichage : taille de la scène, image à refaire, contenu 3D, plus grande dimension du terrain cadré, profondeur des sous-sols montrés */
  A:{larg:1,haut:1,etendue:0,fond:0,sale:true,monde:null,groupe:null},
  oeil:{c:[25,24],d:105,az:.55,pol:.92,ortho:false,mode:'3d',face:0}};
 M.projet=window.MaquetteProjet.creer({stockage:()=>localStorage,surChange:()=>M.maj()});
 M.relief=M.projet.relief;
})();
