/* Données de départ de la maquette 3D. Parcelles et voisins sont fictifs. */
(function(root){
 'use strict';
 const {tour,regrouper}=typeof module==='object'&&module.exports?require('./geometrie'):root.MaquetteGeometrie;
 const PENTE=-.1, R=p=>p.map(a=>tour(a,PENTE));
 const PARC=[['AB 101',[[0,0],[28,0],[28,30],[0,30]]],['AB 102',[[28,0],[50,0],[50,30],[28,30]]],['AB 103',[[0,30],[28,30],[28,52],[2,49]]],['AB 104',[[28,30],[50,30],[62,30],[60,55],[28,52]]],
 ['AB 105',[[50,0],[74,0],[74,30],[62,30],[50,30]]],['AB 100',[[-26,0],[0,0],[0,30],[-24,30]]],['AB 99',[[-24,30],[0,30],[2,49],[-22,47]]],['AB 106',[[74,0],[98,0],[98,32],[74,30]]],['AB 107',[[62,30],[74,30],[98,32],[96,58],[60,55]]],
 ['AC 12',[[-26,-42],[10,-42],[10,-12],[-26,-12]]],['AC 13',[[10,-42],[50,-42],[50,-12],[10,-12]]],['AC 14',[[50,-42],[98,-42],[98,-12],[50,-12]]]].map(([nom,p])=>({nom,p:R(p)}));
 const VOISINS=[[1,32,8,11,9,6],[3,36,36,12,10,6],[4,54,8,13,10,6],[5,-20,8,12,11,3.2],[6,-17,33,11,9,6],[7,79,8,13,11,6],[8,73,38,14,11,3.2],[9,-18,-27,14,10,6],[10,18,-28,24,11,9],[11,60,-28,13,11,6],[11,80,-27,11,10,3.200]].map(([i,x,y,l,w,h])=>({i,h,p:R([[x,y],[x+l,y],[x+l,y+w],[x,y+w]])}));
 /* Contenu de l'exemple. « neuf » crée un objet et lui donne son numéro. */
 const exemple=neuf=>({parc:[0,1,2],mes:[],objs:[
  ...regrouper([0,1,2].map(i=>PARC[i].p)).map(p=>neuf('terrain',p,{nom:'Terrain',src:'parc'})),
  neuf('vert',R([[17.5,31],[27,31],[27,50.5],[4,47.5],[4,41.5],[17.5,41.5]]),{nom:'Jardin'}),
  neuf('voirie',R([[45,0],[49.5,0],[49.5,19],[45,19]]),{nom:'Accès'}),
  neuf('parking',R([[20,19],[49.5,19],[49.5,29],[20,29]]),{nom:'Parking'}),
  neuf('bat',R([[4,5],[43,5],[43,17],[16,17],[16,40],[4,40]]),{nom:'Bâtiment A',toit:'attique'}),
  ...[[21,45,8],[24,35,7],[9,44.5,6],[19,33,6]].map(([x,y,h])=>neuf('arbre',R([[x,y]]),{nom:'Arbre',h}))]});
 const FORMES={barre:[[0,0],[30,0],[30,12],[0,12]],l:[[0,0],[28,0],[28,12],[12,12],[12,26],[0,26]],u:[[0,0],[34,0],[34,24],[23,24],[23,12],[11,12],[11,24],[0,24]],plot:[[0,0],[17,0],[17,17],[0,17]],maison:[[0,0],[10,0],[10,8],[0,8]]};
 const NOMS={bat:'Bâtiment',terrain:'Terrain',vert:'Espace vert',voirie:'Voirie',parking:'Parking',arbre:'Arbre'};
 const api={PARC,VOISINS,FORMES,NOMS,exemple};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.MaquetteDonnees=api;
})(typeof window==='undefined'?globalThis:window);
