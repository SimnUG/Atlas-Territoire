/* Les styles d'architecture : des règles d'habillage, pas des modèles. Aucun ne contient de dimension de bâtiment ni de surface. */
(function(root){
 'use strict';
 const STYLES={
  blanche:{nom:'Maquette blanche',note:'Neutre, pour travailler les volumes.',mur:'lisse',murC:'#fdfdfc',cadreC:'#c9ccd1',vitreC:'#9fb0bf',fen:'normale',garde:'verre',gardeC:'#b9bec6',toit:'lisse',toitC:'#b9aca0',traits:true}
 };
 /* Le style complet d'un bâtiment. Sans choix, la maquette blanche. */
 const complet=()=>({...STYLES.blanche,id:'blanche'});
 const api={STYLES,complet};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.MaquetteStyles=api;
})(typeof window==='undefined'?globalThis:window);
