/* Poser des murs, des ouvertures, des pièces et des meubles sur un niveau. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {add,sub,pied}=node?require('./geometrie'):root.MaquetteGeometrie,{facades,sens,surMur}=node?require('./plan-calculs'):root.PlanCalculs;
 function poser(contour,etage,marque=''){
  let id=0;const n={murs:[],ouvertures:[],pieces:[],meubles:[],balcons:[],logements:[]},fs=facades(contour);
  const nid=x=>x+marque+etage+'_'+(++id),mur=(type,a,b)=>n.murs.push({id:nid('m'),type,a,b});
  const cible=(q,jeu=.12)=>[...n.murs,...fs].filter(m=>surMur(q,m,jeu)).sort((a,b)=>Math.abs(pied(q,a.a,a.b).t-.5)-Math.abs(pied(q,b.a,b.b).t-.5))[0];
  function ouvrir(type,q,l,vers,charn=0){
   const m=cible(q);if(!m)return;const u=sens(m),d=(q[0]-m.a[0])*u[0]+(q[1]-m.a[1])*u[1],w=vers?sub(vers,q):[0,0];
   n.ouvertures.push({id:nid('o'),type,mur:m.id,d,l,cote:u[0]*w[1]-u[1]*w[0]>=0?1:-1,charn});
  }
  const balcon=(q,l,p,log)=>{const m=fs.find(f=>surMur(q,f,.12));if(!m)return;const u=sens(m);n.balcons.push({id:nid('b'),mur:m.id,d:(q[0]-m.a[0])*u[0]+(q[1]-m.a[1])*u[1],l,p,log})};
  const piece=(p,nom,log)=>n.pieces.push({id:nid('p'),p,nom,log});
  const meuble=(type,p,dos)=>n.meubles.push({id:nid('x'),type,p,rot:((Math.round(Math.atan2(dos[1],dos[0])*1800/Math.PI)/10-90)%360+360)%360});
  /* Un logement se décrit dans son repère : u le long de la façade ou du couloir, v en profondeur. */
  function repere(O,U,V,log){
   const P=(u,v)=>add(add(O,U,u),V,v),D=(u,v)=>add([U[0]*u,U[1]*u],V,v);
   return{log,cloison:(a,b,c,d)=>mur('cloison',P(a,b),P(c,d)),mur:(a,b,c,d)=>mur('mur',P(a,b),P(c,d)),ext:(a,b,c,d)=>mur('facade',P(a,b),P(c,d)),garde:(u,v,l)=>ouvrir('ouvert',P(u,v),l),piece:(u,v,nom)=>piece(P(u,v),nom,log),porte:(u,v,vu,vv,ch=0,l=.83)=>ouvrir('porte',P(u,v),l,P(vu,vv),ch),
    fenetre:(u,v,l)=>ouvrir('fenetre',P(u,v),l),meuble:(t,u,v,du,dv)=>meuble(t,P(u,v),D(du,dv)),balcon:(u,v,l,p)=>balcon(P(u,v),l,p,log)};
  }
  return{n,nid,mur,cible,ouvrir,balcon,piece,meuble,repere};
 }
 const api={poser};
 if(node)module.exports=api;
 else root.PlanPose=api;
})(typeof window==='undefined'?globalThis:window);
