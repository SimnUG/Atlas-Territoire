/* Aménagement fictif de la maquette de référence. Il ne sert qu'aux tests : Atlas ne le charge jamais.
 * Bâtiment d'exemple : un étage courant, un rez-de-chaussée avec hall et locaux. */
'use strict';
const PlanPose=require('../../public/maquette-3d/plan-pose');
 /* etage : 0 rez-de-chaussée, 1 et plus étage courant. attique : dernier niveau en retrait. grands : variante B, moins de logements et plus grands. */
 function niveau(contour,etage,{attique=false,grands=false}={}){
  const {n,nid,mur,ouvrir,piece,repere}=PlanPose.poser(contour,etage);
  let num=0;
  function logement(O,U,V,remplir){
   const log=nid('l');n.logements.push({id:log,nom:String(etage*100+(++num)).padStart(3,'0')});remplir(repere(O,U,V,log));
  }
  const T2=(W,D)=>q=>{
   const s=W-4.05,e=s+1.75,b=3.3,h=D-(D-b)/2;
   q.cloison(s,0,s,D);q.cloison(s,b,W,b);q.cloison(e,b,e,D);
   q.piece(s/2,D/2,'Séjour-cuisine');q.piece((s+W)/2,b/2,'Chambre');q.piece((s+e)/2,h,'Entrée');q.piece((e+W)/2,h,'SDE');
   q.porte(s+.88,D,s+.88,D-1,0,.93);q.porte(s,h,s-1,h,1);q.porte(s+.88,b,s+.88,b-1,1);q.porte(e,h,e+1,h,0,.73);
   q.fenetre(s/2,0,2.4);q.fenetre((s+W)/2,0,1.4);q.balcon(s/2,0,3.4,1.5);
   q.meuble('cuisine',1.55,D-.42,0,1);q.meuble('table',3.3,D-1.6,0,1);q.meuble('canape',.72,1.75,-1,0);q.meuble('lit',W-1.2,b/2,1,0);
   q.meuble('douche',W-.6,D-.6,1,0);q.meuble('wc',W-.5,b+.4,1,0);q.meuble('lavabo',e+.42,b+.32,0,-1);
  };
  const T3=(W,D,loggia)=>q=>{
   const a=3.5,s=W-3.75,b=3.3,h=D-(D-b)/2,e=s+1.75,z=loggia?1.7:0; // z : profondeur de la loggia prise sur le séjour
   if(z){q.cloison(a,z,s,z);q.piece((a+s)/2,z/2,'Loggia');q.fenetre((a+s)/2,z,3.2)}
   q.cloison(a,0,a,D);q.cloison(0,b,a,b);q.cloison(2.05,b,2.05,D);q.cloison(s,0,s,D);q.cloison(s,b,W,b);q.cloison(e,b,e,D);
   q.piece(a/2,b/2,'Chambre 1');q.piece(1,h,'SDB');q.piece(2.8,h,'Dégagement');q.piece((a+s)/2,(D+z)/2,'Séjour-cuisine');q.piece((s+W)/2,b/2,'Chambre 2');q.piece((s+e)/2,h,'Entrée');q.piece((e+W)/2,h,'WC');
   q.porte(s+.88,D,s+.88,D-1,0,.93);q.porte(s,h,s-1,h,1);q.porte(s+.88,b,s+.88,b-1,1);q.porte(e,h,e+1,h,0,.73);
   q.porte(a,h,a+1,h);q.porte(2.05,h,1,h,1,.73);q.porte(2.8,b,2.8,b-1,0);
   q.fenetre((a+s)/2,0,2.4);q.fenetre(a/2,0,1.4);q.fenetre((s+W)/2,0,1.4);if(!z)q.balcon((a+s)/2,0,3.8,1.5);
   q.meuble('lit',1.2,b/2,-1,0);q.meuble('lit',W-1.2,b/2,1,0);q.meuble('baignoire',.52,h,-1,0);q.meuble('lavabo',1.55,D-.33,0,1);
   q.meuble('cuisine',a+1.95,D-.42,0,1);q.meuble('canape',a+.72,1.6+z*.7,-1,0);q.meuble('table',s-1.1,2.6+z*.35,0,1);q.meuble('wc',W-.5,h,1,0);q.meuble('placard',e+.72,b+.36,0,-1);
  };
  const T4=X=>q=>{
   const a=5.05,b=6.7,F=11.7,w=6.15;
   q.cloison(a,0,a,X);q.cloison(b,0,b,X);q.cloison(0,2.95,a,2.95);q.cloison(a,w,b,w);q.cloison(b,2.05,F,2.05);q.cloison(9.3,0,9.3,2.05);q.cloison(b,4.95,F,4.95);
   q.piece(2.5,1.4,'Chambre 3');q.piece(2.5,5.4,'Séjour-cuisine');q.piece(5.87,3.4,'Dégagement');q.piece(5.87,7,'WC');q.piece(8,1,'SDB');q.piece(10.5,1,'Dressing');q.piece(9.2,3.5,'Chambre 1');q.piece(9.2,6.4,'Chambre 2');
   q.porte(5.87,0,5.87,1,0,.93);q.porte(a,2.2,a-1,2.2);q.porte(a,4.3,a-1,4.3);q.porte(b,1.05,b+1,1.05,0,.73);q.porte(b,2.75,b+1,2.75);q.porte(b,5.5,b+1,5.5);q.porte(5.87,w,5.87,w+1,0,.73);q.porte(10.5,2.05,10.5,3,0,.73);
   q.fenetre(0,1.45,1.4);q.fenetre(0,5,1.4);q.fenetre(2.5,X,2.4);q.fenetre(F,3.5,1.4);q.fenetre(F,6.4,1.4);q.balcon(2.5,X,4,1.5);
   q.meuble('lit',1.3,1.55,-1,0);q.meuble('cuisine',.48,X-2.6,-1,0);q.meuble('table',3.4,4.9,0,1);q.meuble('canape',4.4,X-1.4,1,0);q.meuble('wc',5.87,X-.52,0,1);q.meuble('baignoire',8.1,.55,0,-1);q.meuble('lavabo',9.05,1.45,1,0);q.meuble('placard',10.5,.4,0,-1);q.meuble('lit',F-1.3,3.5,1,0);q.meuble('lit',F-1.3,6.4,1,0);
  };
  /* Escalier et ascenseur : au même endroit à tous les niveaux, attique compris. */
  function noyau(){
   mur('mur',[9.6,6.85],[9.6,11.85]);mur('mur',[9.6,9.1],[11.85,9.1]);
   piece([8.2,9.3],'Escalier','commun');piece([10.7,8],'Ascenseur','commun');
   ouvrir('porte',[8.2,6.85],.93,[8.2,8]);ouvrir('coulissante',[10.7,6.85],.9);
   n.meubles.push({id:nid('x'),type:'escalier',p:[8.22,9.35],rot:0},{id:nid('x'),type:'ascenseur',p:[10.72,8],rot:0});
  }
  /* Grand logement en bout d'aile : séjour traversant, deux chambres. s : début du séjour. */
  const Bout=(L,s)=>q=>{
   const c=s/2,X=7.7;
   q.cloison(s,0,s,X);q.cloison(0,6.05,s,6.05);q.cloison(0,3.9,s,3.9);q.cloison(c-1,3.9,c-1,6.05);q.cloison(c+1,3.9,c+1,6.05);q.cloison(c,0,c,3.9);
   q.piece(c/2,2,'Chambre 1');q.piece(c*1.5,2,'Chambre 2');q.piece(c/2-.4,5,'SDB');q.piece(c*1.5+.4,5,'Dressing');q.piece(c,5,'Dégagement');q.piece(1.5,6.9,'Entrée');q.piece((s+L)/2,3.8,'Séjour-cuisine');
   q.porte(0,6.87,1,6.87,0,.93);q.porte(s,6.87,s+1,6.87,1);q.porte(c,6.05,c,5,0);q.porte(c-.5,3.9,c-.5,3,0,.73);q.porte(c+.5,3.9,c+.5,3,1,.73);q.porte(c-1,5,c-2,5,0,.73);q.porte(c+1,5,c+2,5,0,.73);
   q.fenetre(c/2,0,1.4);q.fenetre(c*1.5,0,1.4);q.fenetre((s+L)/2,0,2.4);q.fenetre(L,3.8,2.4);q.balcon((s+L)/2,0,4.4,1.7);
   q.meuble('lit',c/2,1.35,0,-1);q.meuble('lit',c*1.5,1.35,0,-1);q.meuble('baignoire',.95,4.5,0,-1);q.meuble('lavabo',.6,5.72,0,1);q.meuble('placard',s-.75,4.4,0,-1);
   q.meuble('cuisine',s+1.7,X-.5,0,1);q.meuble('table',s+1.6,4.6,0,1);q.meuble('canape',L-1.4,1,0,-1);
  };
  /* L'attique : même escalier, même ascenseur, logements dessinés pour ses 8 m de large. */
  function sousToit(){
   mur('mur',[5.2,5.2],[13.5,5.2]);mur('mur',[5.2,4.6],[5.2,13.5]);mur('mur',[6.85,6.85],[11.85,6.85]);mur('mur',[6.85,6.85],[6.85,11.85]);mur('mur',[6.85,11.85],[9.85,11.85]);mur('mur',[11.85,6.85],[11.85,9.85]);
   mur('mur',[13.5,2.15],[13.5,8.2]);mur('mur',[13.5,8.2],[22,8.2]);mur('mur',[22,2.15],[22,9.85]);
   mur('mur',[2.15,13.5],[8.2,13.5]);mur('mur',[8.2,13.5],[8.2,21.5]);mur('mur',[2.15,21.5],[9.85,21.5]);
   mur('mur',[9.6,6.85],[9.6,9.85]);mur('mur',[9.6,9.85],[9.85,9.85]);mur('mur',[9.6,9.1],[11.85,9.1]);
   piece([8.2,9.3],'Escalier','commun');piece([10.7,8],'Ascenseur','commun');piece([10.7,9.45],'Gaine technique','commun');piece([10,6],'Palier','commun');
   ouvrir('porte',[8.2,6.85],.93,[8.2,8]);ouvrir('coulissante',[10.7,6.85],.9);
   n.meubles.push({id:nid('x'),type:'escalier',p:[8.22,9.35],rot:0},{id:nid('x'),type:'ascenseur',p:[10.72,8],rot:0});
   logement([2.15,2.15],[1,0],[0,1],q=>{
    q.cloison(0,2.45,3.05,2.45);q.cloison(0,4.6,3.05,4.6);q.cloison(0,6.7,3.05,6.7);q.cloison(1.85,4.6,1.85,6.7);
    q.piece(7,1.4,'Séjour-cuisine');q.piece(1.5,3.5,'Entrée');q.piece(.9,5.6,'SDE');q.piece(2.4,5.6,'Dégagement');q.piece(1.5,9,'Chambre');
    q.porte(3.05,3.85,2,3.85,0,.93);q.porte(1.5,2.45,1.5,1.5);q.porte(2.45,4.6,2.45,5.5,0,.73);q.porte(1.85,5.6,1,5.6,0,.73);q.porte(2.45,6.7,2.45,7.6,0,.73);
    q.fenetre(6.5,0,2.4);q.fenetre(2,0,1.4);q.fenetre(0,9,1.4);q.balcon(6.5,0,5,1.7);
    q.meuble('cuisine',9.6,2.55,0,1);q.meuble('table',7.2,1.5,0,1);q.meuble('canape',3.6,.7,0,-1);q.meuble('lit',1.25,9.6,-1,0);q.meuble('douche',.65,5.1,-1,0);q.meuble('wc',.55,6.2,-1,0);
   });
   logement([13.5,2.15],[1,0],[0,1],T2(8.5,6.05));
   logement([22,2.15],[1,0],[0,1],Bout(14.85,8.4));
   logement([2.15,13.5],[0,1],[1,0],T2(8,6.05));
   logement([2.15,21.5],[0,1],[1,0],Bout(11.35,6.4));
   for(const b of n.balcons)b.p=1.7;
  }
  /* Murs entre logements, circulation, escalier et ascenseur. */
  if(attique){sousToit();return n}
  mur('mur',[.15,5.2],[31,5.2]);mur('mur',[6.85,6.85],[31,6.85]);mur('mur',[31,.15],[31,11.85]);
  mur('mur',[5.2,5.2],[5.2,26.5]);mur('mur',[6.85,6.85],[6.85,26.5]);mur('mur',[.15,26.5],[11.85,26.5]);
  mur('mur',[21.6,6.85],[21.6,11.85]);
  mur('mur',[11.85,6.85],[11.85,11.85]);mur('mur',[6.85,11.85],[11.85,11.85]);noyau();
  piece([15,6],'Palier','commun');
  if(grands){
   mur('mur',[15.575,.15],[15.575,5.2]);mur('mur',[.15,15.85],[5.2,15.85]);
   logement([.15,.15],[1,0],[0,1],T3(15.425,5.05,true));logement([15.575,.15],[1,0],[0,1],T3(15.425,5.05,true));
  }else{
   mur('mur',[12.6,.15],[12.6,5.2]);mur('mur',[21.6,.15],[21.6,5.2]);mur('mur',[.15,17.5],[5.2,17.5]);
  logement([.15,.15],[1,0],[0,1],T3(12.45,5.05));
  if(etage)logement([12.6,.15],[1,0],[0,1],T2(9,5.05));
  else{
   mur('mur',[16.6,.15],[16.6,5.2]);mur('mur',[19.6,.15],[19.6,5.2]);
   piece([14.6,2.6],'Hall d’entrée','commun');piece([18,2.6],'Local vélos','commun');piece([20.6,2.6],'Local déchets','commun');
   ouvrir('porte',[14.6,.15],1.4,[14.6,2]);ouvrir('porte',[14.6,5.2],1.2,[14.6,6]);ouvrir('porte',[18.1,5.2],.93,[18.1,4]);ouvrir('porte',[20.6,5.2],.93,[20.6,4]);
  }
  logement([21.6,.15],[1,0],[0,1],T2(9.4,5.05));
  }
  logement([31,.15],[0,1],[1,0],T4(7.85));
  logement([31,11.85],[-1,0],[0,-1],T2(9.4,5));
  logement([21.6,11.85],[-1,0],[0,-1],q=>{T2(9.75,5)(q);q.piece(10.9,1.4,'Dressing');q.porte(9.75,.75,10.7,.75,0,.73)});
  if(grands){logement([.15,5.2],[0,1],[1,0],T3(10.65,5.05));logement([.15,15.85],[0,1],[1,0],T3(10.65,5.05))}
  else{logement([.15,5.2],[0,1],[1,0],T3(12.3,5.05));logement([.15,17.5],[0,1],[1,0],T2(9,5.05))}
  logement([11.85,11.85],[0,1],[-1,0],T3(14.65,5));
  logement([.15,26.5],[1,0],[0,1],T4(8.35));
  if(!etage)n.balcons=[];
  return n;
 }
module.exports={niveau};
