/* L'outil « Séparer » : deux clics sur deux façades, un trait rose, et le bâtiment devient deux parties (road book 9). */
(function(){
 'use strict';
 const M=window.Maquette3D,{$,A,fr,P,auSol,touche}=M,V=window.MaquetteSeparer,R=M.relief;
 const {sub,lg,mil,aire,centre,dans}=window.MaquetteGeometrie,{hautMur}=window.MaquetteCalculs,{etat:E,obj,choisi,bats}=M.projet;
 const ACCROCHE=12; // pixels
 /* Le bouton reste caché en ligne jusqu'à la fin de l'étape 5 du road book 9. */
 M.separable=/^(localhost|127\.)/.test(location.hostname);
 for(const b of document.querySelectorAll('[data-outil=separer]'))b.hidden=!M.separable;

 const haut=o=>R.pied(o)+hautMur(o);
 /* Le point de façade visé en q sur le bâtiment o : exactement là, ou sur un coin à moins de 12 pixels. d : son écart à la souris, en pixels. */
 function viserSur(o,q){
  // Un clic sur le mur lui-même vaut ce point du mur ; ailleurs, le bord du haut des murs, là où le trait est dessiné.
  const t=touche(q),c=t?.object.userData.id===o.id&&[t.point.x,-t.point.z],h=haut(o),sur=c&&t.point.y<h+.05&&V.surContour(o.pts,c).d<.4,s=sur?c:auSol(q,h);if(!s)return null;
  let m=null;for(const a of o.pts)for(const z of sur?[t.point.y,h]:[h]){const d=lg(sub(P(a,z),q));if(d<ACCROCHE&&(!m||d<m.d))m={q:a.slice(),d}}
  m||=V.surContour(o.pts,s);return{o,q:m.q,d:sur?0:lg(sub(P(m.q,h),q))};
 }
 function viser(q){
  if(E.trait){const o=obj(E.trait.o);if(!o)return null;
   if(!E.droits)return viserSur(o,q);
   // « Angles droits » : la coupe part tout droit de la première façade. Depuis un coin, la souris choisit laquelle des deux.
   const s=viserSur(o,q),l=V.cotesDe(o.pts,E.trait.a).map(i=>V.enFace(o.pts,i,E.trait.a)).filter(Boolean).sort((a,b)=>s?lg(sub(a,s.q))-lg(sub(b,s.q)):0);return l.length?{o,q:l[0]}:null}
  const c=choisi(),l=(c?.kind==='bat'?[c]:bats()).map(o=>viserSur(o,q)).filter(Boolean).sort((a,b)=>a.d-b.d);return l[0]||null;
 }
 /* Ce qui était sur le trait des plans 2D, en une phrase, ou rien. */
 function dire(p){
  const n=(k,un,des)=>k?[k>1?k+' '+des:'1 '+un]:[],l=[...n(p.ouvertures,'porte ou fenêtre','portes ou fenêtres'),...n(p.balcons,'balcon','balcons'),...n(p.meubles,'meuble','meubles'),...n(p.places,'place','places')];
  return(p.escaliers?p.escaliers>1?' Les escaliers étaient sur le trait : à reposer.':' L’escalier était sur le trait : à reposer.':'')+(l.length?' Retiré des plans 2D, car sur le trait : '+l.join(', ')+'.':'')+(p.autres?' Les plans d’autres variantes ont aussi perdu des éléments sur le trait.':'')+(p.escaliers||l.length||p.autres?' « Annuler » rend tout.':'');
 }
 M.cliquerSeparer=q=>{
  const v=viser(q);if(!v||!E.trait&&v.d>60)return;
  if(!E.trait){E.sel=v.o.id;E.trait={o:v.o.id,a:v.q};M.maj();return}
  const r=M.projet.separer(v.o,E.trait.a,v.q);if(r.refus){$('aide').textContent=r.refus;return}
  $('aide').textContent='Bâtiment séparé : « '+r.ids.map(i=>obj(i).nom).join(' » et « ')+' ».'+dire(r.perdus);M.apresSeparation?.(r);
 };
 M.aideSeparer=()=>!bats().length?'Dessiner d’abord un bâtiment.':E.trait?'Cliquer sur un second point, sur une autre façade.':'Cliquer sur un premier point d’une façade.';
 /* Appelé à chaque image : le trait et les deux surfaces, là où le clic les poserait. */
 M.dessinSeparer=(souris,lab)=>{
  if(E.outil!=='separer')return'';const v=souris&&viser(souris),t=E.trait,o=t?obj(t.o):v?.o;if(!o||!t&&v.d>60)return'';
  const z=haut(o)+.05,rond=a=>{const [x,y]=P(a,z);return`<circle class="pt" cx="${x}" cy="${y}" r="5"/>`};if(!t)return rond(v.q);
  let s='';if(v){
   const a=P(t.a,z),b=P(v.q,z),bas=[t.a,v.q].map(q=>P(q,R.pied(o)));s=`<path d="M${bas[0].slice(0,2)}L${a.slice(0,2)}L${b.slice(0,2)}L${bas[1].slice(0,2)}" fill="none" stroke="var(--plein)" stroke-width="2.500"/>`;
   const c=V.couper(o.pts,t.a,v.q);for(const p of c.morceaux||[]){let m=centre(p);if(!dans(m,p)){const [i]=p.map((a,i)=>[i,lg(sub(p[(i+1)%p.length],a))]).sort((x,y)=>y[1]-x[1])[0];const f=V.enFace(p,i,mil(p[i],p[(i+1)%p.length]));if(f)m=mil(f,mil(p[i],p[(i+1)%p.length]))}const q=P(m,z);lab(q[0],q[1],fr(aire(p),1)+' m²','r',null,true)}
   s+=rond(v.q);
  }
  return s+rond(t.a);
 };
})();
