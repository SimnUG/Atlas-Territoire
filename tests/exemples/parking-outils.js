'use strict';
/* De quoi essayer les parkings : l'exemple de référence, et toutes les formes de bâtiment. */
const G=require('../../public/maquette-3d/geometrie'),K=require('../../public/maquette-3d/calculs'),C=require('../../public/maquette-3d/plan-calculs'),L=require('../../public/maquette-3d/plans'),S=require('../../public/maquette-3d/parking'),D=require('../../public/maquette-3d/donnees'),Gr=require('../../public/maquette-3d/plan-granulometrie');
const lireExemple=()=>JSON.parse(JSON.stringify(require('../fixtures/perspective-exemple.json')));
const bat=(pts,plus={})=>({id:1,kind:'bat',pts:pts.map(p=>p.slice()),n:3,h1:3,h:2.8,z0:0,toit:'plat',ret:2,pente:35,nom:'Bâtiment',...plus});
/* L'exemple avec ses deux variantes : les bâtiments, les plans, et les totaux du projet. */
function exemple(){
 const e=lireExemple(),bats=()=>e.S.objs.filter(o=>o.kind==='bat'),P=L.creer({batiments:bats});P.charger(L.controler(e.plans,bats().map(o=>o.id)));P.brancher();
 return{e,P,A:bats()[0],B:bats()[1],plan:(o=bats()[0])=>P.active.plans.get(o.id),
  totaux(){const t=K.totaux(e.S.objs,.93,{info:o=>P.info(P.active,o)}),d=P.total(P.active);return{...t,logements:d.n,shab:d.s}}};
}
const FORMES={...D.FORMES,grandPlot:[[0,0],[25,0],[25,25],[0,25]],libre:[[0,0],[34,-4],[45,14],[22,22],[4,18]],profonde:[[0,0],[50,0],[50,17],[0,17]]};
const tourner=(pts,w)=>pts.map(p=>G.add(G.tour(p,w),[31.7,-12.3]));
/* Un rez-de-chaussée composé de logements, ou vide si la forme n'en permet pas. */
function compose(o,n=4){
 const p=L.neuf(o);for(const demande of [[{type:'T3',n,m:62}],[{type:'T2',n:2,m:42}],[{type:'T4',n:1,m:84}]]){const r=Gr.composer({contour:p.contours[0],etage:0,niveau:p.niv[0],autres:[],etages:p.contours.slice(1),balconDedans:false,demande});if(r.niveau){p.niv[0]=r.niveau;break}}
 return p;
}
module.exports={G,K,C,L,S,D,Gr,lireExemple,exemple,bat,FORMES,tourner,compose};
