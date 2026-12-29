/* L'outil « Séparer » : deux clics sur deux façades, un trait rose, et le bâtiment devient deux parties (road book 9). */
(function(){
 'use strict';
 const M=window.Maquette3D,{$,A,fr,P,auSol,touche}=M,V=window.MaquetteSeparer,R=M.relief;
 const {sub,lg,mil,aire,centre,dans}=window.MaquetteGeometrie,{hautMur}=window.MaquetteCalculs,{etat:E,obj,choisi,bats}=M.projet;
 const ACCROCHE=12; // pixels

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
  $('aide').textContent='Bâtiment séparé : « '+r.ids.map(i=>obj(i).nom).join(' » et « ')+' ».'+dire(r.perdus);demander(r.ids);
 };
 /* ---------- « Le même bâtiment » ou « Deux cages d'escalier » ---------- */
 /* La question posée juste après la coupe. La fermer garde deux cages, le choix de départ. */
 const boite=document.createElement('div');let paire=null;
 boite.className='question';boite.hidden=true;boite.setAttribute('role','dialog');boite.setAttribute('aria-labelledby','q_titre');
 boite.innerHTML='<div class="q-tete"><b id="q_titre">Ces deux parties, c’est…</b><button class="q-fermer" aria-label="Fermer sans répondre"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><button data-meme="oui"><b>Le même bâtiment</b><small>Une seule cage d’escalier pour les deux.</small></button><button data-meme="non"><b>Deux cages d’escalier</b><small>Chaque partie a son entrée et son escalier.</small></button>';
 document.querySelector('.app').append(boite);
 const fermer=()=>{if(boite.hidden)return false;boite.hidden=true;paire=null;$('reinit').hidden=!cible();return true};
 function demander(ids){paire=ids;boite.hidden=false;$('reinit').hidden=!cible()}
 boite.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const l=paire;fermer();if(b.dataset.meme==='oui')M.choisirMeme(obj(l[0]),obj(l[1]),true);else $('aide').textContent=DEUX});
 addEventListener('keydown',e=>{if(e.key==='Escape'&&fermer()){e.stopImmediatePropagation();e.preventDefault()}},true);
 /* À chaque changement : la question s'en va si ses deux parties ne sont plus là, ou si un autre outil est pris. */
 M.suivreQuestion=()=>{if(paire&&(E.outil!=='choisir'||paire.some(i=>!obj(i))||!V.voisines(obj(paire[0])).some(v=>v.o.id===paire[1])))fermer()};
 const DEUX='Deux cages d’escalier : chaque partie a son entrée et son escalier.';
 M.choisirMeme=(a,b,oui)=>{
  if(!a||!b)return;const de=M.projet.memeBatiment(a,b,oui);
  $('aide').textContent=oui?'« '+M.projet.nomDe(a).nom+' » : une seule cage d’escalier et un seul plan 2D pour toutes ses parties.'+(de?' Altitude et hauteurs reprises de « '+de+' ».':''):DEUX;
 };
 /* ---------- « Réinitialiser » (road book 11) ---------- */
 /* Ce que le bouton défait maintenant : 'trait', le premier point posé ; sinon le bâtiment dont la dernière coupe s'annule ; ou null, et le bouton n'est pas montré. */
 const cible=()=>{if(E.outil==='separer'&&E.trait)return'trait';const o=paire?obj(paire[0]):E.outil==='separer'?choisi():null;return o&&M.projet.derniereCoupe(o)?o:null};
 M.aReinitialiser=()=>!!cible();
 const liste=l=>l.length>1?l.slice(0,-1).join(', ')+' et '+l.at(-1):l[0]||'';
 function direReunion(r){
  if(r.meme)return'Bâtiment réuni, comme avant la séparation.';
  const p=r.perdus.reduce((s,x)=>({logements:[...s.logements,...x.logements],...Object.fromEntries(['escaliers','ouvertures','balcons','meubles','places'].map(k=>[k,(s[k]||0)+x[k]])),autres:s.autres||x.autres}),{logements:[]}),n=(k,un,des)=>k>0?[k>1?k+' '+des:'1 '+un]:[];
  const l=[...(p.logements.length?[(p.logements.length>1?'logements ':'logement ')+p.logements.join(', ')]:[]),...n(p.escaliers,'escalier ou ascenseur','escaliers ou ascenseurs'),...n(p.ouvertures,'porte ou fenêtre','portes ou fenêtres'),...n(p.balcons,'balcon','balcons'),...n(p.meubles,'meuble','meubles'),...n(p.places,'place','places')];
  return'Bâtiment réuni, avec '+(r.niveaux>1?'les '+r.niveaux+' niveaux':'le niveau')+' de '+r.de+'.'+(r.sans.length?' Non repris : '+liste(r.sans)+'.':'')+(l.length?' Sans place dans les plans 2D : '+l.join(', ')+'.':'')+(p.autres?' D’autres variantes ont aussi perdu des éléments.':'')+(r.sans.length||l.length||p.autres?' « Annuler » rend tout.':'');
 }
 $('reinit').onclick=()=>{
  const o=cible();if(!o)return;if(o==='trait'){E.trait=null;M.maj();return}
  const r=M.projet.reinitialiser(o);if(r.refus!==undefined){if(r.refus)$('aide').textContent=r.refus;return}
  fermer();M.projet.prendre('separer');$('aide').textContent=direReunion(r)+' '+M.aideSeparer();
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
