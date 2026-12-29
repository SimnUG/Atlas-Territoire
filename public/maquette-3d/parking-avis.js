/* Les avis sur un niveau de parking : ils préviennent, sans rien bloquer. Aucun lien avec l'écran. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const S=node?require('./parking'):root.PlanParking,K=node?require('./calculs'):root.MaquetteCalculs,L=node?require('./plans'):root.PlanProjet,G=node?require('./geometrie'):root.MaquetteGeometrie;
 const {lg,sub}=G,{enM2}=K,MEME=.3; // écart permis entre deux éléments qui doivent se superposer, en mètres
 const nb=(n,un,des)=>n+' '+(n>1?des:un),virgule=x=>String(Math.round(x*100)/100).replace('.',',');
 /* Places PMR demandées pour n places : 5 %, arrondi au-dessus. */
 const pmrDemandees=n=>n>0?Math.ceil(n*S.PART_PMR-1e-9):0;
 /* p : plan du bâtiment o ; i : niveau, en parking ; plans : les plans du projet (P) ; allee : circulation demandée devant les places ;
  * projet : {places, pmr} de tout le projet ; dansTerrain : dit si une rampe reste sur le terrain ; nom : nom d'un niveau par son numéro.
  * Rend une liste d'avis {texte, l} ; l : les éléments concernés, {k, id}, à montrer. */
 function avis(p,i,o,{plans:P,allee,projet,dansTerrain=()=>true,nom=i=>i===0?'RDC':i===K.RDJ?'RDJ':String(i)}){
  const x=L.lireNiv(p,i),r=[],etat=P.etats(p,i,o,allee),dire=(texte,k,l)=>r.push({texte,l:(l||[]).map(e=>({k,id:e.id}))}),rampes=P.rampes(p,i,o);
  const rouges=x.places.filter(e=>!etat.get(e.id).ok),seules=x.places.filter(e=>etat.get(e.id).sansAllee);
  if(rouges.length)dire(nb(rouges.length,'place n’est pas comptée. '+etat.get(rouges[0].id).raison,'places ne sont pas comptées : elles touchent un mur, un poteau, une rampe ou une autre place, ou elles dépassent.'),'place',rouges);
  if(seules.length)dire(nb(seules.length,'place n’a pas ','places n’ont pas ')+virgule(allee)+' m de circulation devant '+(seules.length>1?'elles.':'elle.'),'place',seules);
  /* ---------- entrer ---------- */
  const bonnes=rampes.propres.filter(dansTerrain),dehors=[...rampes.propres,...rampes.dessous].filter(e=>!dansTerrain(e));
  if(dehors.length)dire(nb(dehors.length,'rampe dépasse du terrain. Elle n’est pas dessinée en 3D.','rampes dépassent du terrain. Elles ne sont pas dessinées en 3D.'),'rampe',dehors);
  if(L.estSous(i)&&!bonnes.length)dire('Aucune rampe ne mène à ce sous-sol.');
  const portes=x.ouvertures.filter(q=>q.type==='parking'&&q.mur[0]==='f');
  if(!L.estSous(i)&&!portes.length&&!(i<0&&bonnes.length))dire('Ce '+nom(i)+' en parking n’a pas de porte de parking.');
  // Une zone fermée où l'on a rangé des places, sans porte de parking ni rampe, alors qu'une autre zone en a.
  const lu=P.lire(x,L.contourDe(p,i)),zones=lu.pieces.filter(z=>S.estParking(z.t));
  if(zones.length>1){
   const murs=new Map(lu.murs.map(m=>[m.id,m])),touche=(z,q)=>S.pieceEn({pieces:[z]},q),entrees=[...x.ouvertures.filter(q=>q.type==='parking'&&murs.has(q.mur)).flatMap(q=>{const m=murs.get(q.mur),u=G.uni(sub(m.b,m.a)),c=G.add(m.a,u,q.d);return[.6,-.6].map(d=>G.add(c,[-u[1],u[0]],d))}),...[...rampes.propres,...rampes.dessous].flatMap(e=>[e.p,...[-.4,.4,-.53,.53].map(k=>G.add(e.p,G.tour([0,k*e.L],e.rot*Math.PI/180)))])];
   const fermees=!entrees.length?[]:zones.map(z=>({z,l:x.places.filter(e=>etat.get(e.id).ok&&touche(z,e.p))})).filter(({z,l})=>l.length&&!entrees.some(q=>touche(z,q)));
   if(fermees.length)dire((fermees.length>1?fermees.length+' parties du parking ('+fermees.map(f=>enM2(f.z.s)).join(', ')+') n’ont pas':'Une partie du parking ('+enM2(fermees[0].z.s)+') n’a pas')+' d’entrée pour les voitures : ajoute une porte de parking, une rampe, ou supprime un mur.','place',fermees.flatMap(f=>f.l));
  }
  const raides=[...rampes.propres,...rampes.dessous].filter(e=>e.pente>S.RAMPE.forte);
  if(raides.length)dire(nb(raides.length,'rampe a une pente de plus de ','rampes ont une pente de plus de ')+S.RAMPE.forte+' %.','rampe',raides);
  /* ---------- d'un niveau à l'autre ---------- */
  const voisins=[P.dessous(o,i),P.dessus(o,i)].map(j=>({j,n:L.lireNiv(p,j)})).filter(v=>v.n),decale=(l,autres)=>l.filter(e=>!autres.some(f=>lg(sub(f.p,e.p))<=MEME));
  for(const {j,n} of voisins){
   const t=n.poteaux?.length?decale(x.poteaux,n.poteaux):[];
   if(t.length)dire(nb(t.length,'poteau ne tombe pas','poteaux ne tombent pas')+' au même endroit qu’au niveau '+nom(j)+'.','poteau',t);
   for(const [types,un,des] of [[['escalier','escalierm'],'escalier ne tombe pas','escaliers ne tombent pas'],[['ascenseur'],'ascenseur ne tombe pas','ascenseurs ne tombent pas']]){
    const de=v=>v.meubles.filter(m=>types.includes(m.type)),autres=de(n),l=autres.length?decale(de(x),autres):[];if(l.length)dire(nb(l.length,un,des)+' au même endroit qu’au niveau '+nom(j)+'.','meuble',l);
   }
  }
  const manque=pmrDemandees(projet.places)-projet.pmr;
  if(projet.places&&manque>0)dire('Places PMR : '+projet.pmr+' sur '+nb(projet.places,'place','places')+' du projet. Il en faut au moins '+pmrDemandees(projet.places)+', soit 5 % (arrêté du 24 décembre 2015, article 3).');
  return r;
 }
 const api={avis,pmrDemandees};
 if(node)module.exports=api;
 else root.ParkingAvis=api;
})(typeof window==='undefined'?globalThis:window);
