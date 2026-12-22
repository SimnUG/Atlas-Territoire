/* Les façades dans la scène : matières, dessin d'un bâtiment, et mémoire de ce qui est déjà dessiné. */
(function(){
 'use strict';
 const M=window.Maquette3D,{A}=M,T=window.THREE,S=window.MaquetteStyles,F=window.MaquetteFacades,L=window.PlanProjet,P=M.projet.plans;
 if(!T)return;
 const trianguler=p=>T.ShapeUtils.triangulateShape(p.map(a=>new T.Vector2(a[0],a[1])),[]);

 /* ---------- matières ---------- */
 /* Une matière par couleur, gardée d'une image à l'autre et partagée par les bâtiments. */
 const matieres=new Map();
 function matiere(c,plus={}){
  const cle=c+JSON.stringify(plus);if(matieres.has(cle))return matieres.get(cle);
  // Les faces reculent d'un rien : les arêtes, dessinées au même endroit, restent nettes.
  const m=new T.MeshLambertMaterial({color:c,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,...plus});matieres.set(cle,m);return m;
 }
 const melange=(a,b,t)=>'#'+new T.Color(a).lerp(new T.Color(b),t).getHexString();
 const HABITS={
  mur:s=>matiere(s.murC),appui:s=>matiere(melange(s.murC,'#9a9a98',.28)),cadre:s=>matiere(s.cadreC),vitre:s=>matiere(s.vitreC,{emissive:'#1b242b'}),porte:s=>matiere(s.cadreC),
  dalle:s=>matiere(melange(s.murC,'#9a9a98',.28)),plafond:s=>matiere(melange(s.murC,'#ffffff',.3)),sol:()=>matiere('#c9c4ba'),couvertine:()=>matiere('#ffffff'),garde:s=>matiere(s.gardeC),
  verre:()=>matiere('#a9c3cf',{transparent:true,opacity:.38,side:T.DoubleSide,depthWrite:false}),
  indicatif:s=>matiere(melange(s.murC,s.vitreC,.38)),terrasse:()=>matiere('#f6f5f2'),toit:s=>matiere(s.toitC)
 };
 const LIGNES={choisi:new T.LineBasicMaterial({color:0xd50a71}),nette:new T.LineBasicMaterial({color:0x4c4f56})};

 /* ---------- un bâtiment ---------- */
 /* Le bâtiment o en objets prêts à poser, une forme par matière. plan : null pour le volume seul. */
 function dresser(o,plan,s){
  const r=F.construire(o,plan,P.lire,s,trianguler),objets=[],forme=l=>{const g=new T.BufferGeometry();for(const [nom,v,k] of l)g.setAttribute(nom,new T.Float32BufferAttribute(v,k));return g};
  for(const [k,m] of Object.entries(r.lots)){
   const x=new T.Mesh(forme([['position',m.p,3],['normal',m.n,3],['uv',m.u,2]]),HABITS[k](s));x.castShadow=k!=='indicatif'&&k!=='verre';x.receiveShadow=true;objets.push(x);
  }
  const traits=new T.LineSegments(forme([['position',r.traits.flat(),3]]),LIGNES.nette);objets.push(traits);
  for(const m of objets){m.isFacade=true;m.userData={id:o.id}}
  return{objets,traits,compte:r.compte};
 }
 /* Bâtiments déjà dessinés, par numéro. attente : le volume suit un geste, les façades du plan ne sont pas encore revenues. */
 const faits=new Map(),jeter=g=>{clearTimeout(g?.attente);g?.objets.forEach(m=>m.geometry.dispose())};
 const PAUSE=200; // millisecondes entre la fin d'un geste et le retour des façades du plan
 M.comptes={};
 /* Les objets d'un bâtiment. Ils ne sont refaits que si sa forme, son plan ou son style ont changé : le déplacer ou le tourner les garde. */
 M.habiller=(o,choisi)=>{
  const s=S.complet(o),brut=P.active.plans.get(o.id),dessine=!!brut?.niv.some(L.dessine);
  const forme=JSON.stringify([L.local(o).map(q=>q.map(x=>Math.round(x*1e4))),o.n,o.toit,o.ret]);let g=faits.get(o.id);
  if(g&&dessine&&g.forme!==forme){
   jeter(g);const n=g={forme,...dresser(o,null,s)};
   // Une main qui ralentit n'a pas fini son geste : les façades ne reviennent qu'une fois la poignée lâchée.
   const revenir=()=>{if(M.enGeste?.()){n.attente=setTimeout(revenir,PAUSE);return}n.attente=0;M.construire();M.noterFacades();A.sale=true};
   n.attente=setTimeout(revenir,PAUSE);faits.set(o.id,n);
  }else if(!g?.attente){
   // La clé vient du plan tel qu'il est gardé : le recaler sur une nouvelle forme est long, et ne se fait que pour redessiner.
   const cle=JSON.stringify([forme,o.h1,o.h,o.z0,o.pente,s,dessine&&[brut.contours,Object.keys(brut.reserve),brut.niv.map(n=>[n.murs,n.ouvertures,n.balcons,n.pieces])]]);
   if(g?.cle!==cle){jeter(g);g={cle,forme,...dresser(o,dessine?P.vue(P.active,o).p:null,s)};faits.set(o.id,g);M.comptes[o.id]=g.compte}
  }
  const r=L.repere(o);for(const m of g.objets){m.position.set(r.o[0],0,-r.o[1]);m.rotation.y=r.w}
  g.traits.material=choisi?LIGNES.choisi:LIGNES.nette;return g.objets;
 };
 /* Oublier les bâtiments supprimés. vus : numéros encore présents. */
 M.garderFacades=vus=>{for(const [k,g] of faits)if(!vus.has(k)){jeter(g);faits.delete(k);delete M.comptes[k]}};
})();
