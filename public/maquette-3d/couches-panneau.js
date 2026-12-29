/* Le panneau « Couches » : la liste des parkings, voies et espaces verts, du dessus vers le dessous, et le geste qui change leur ordre. */
(function(){
 'use strict';
 const M=window.Maquette3D,{$,fr,esc,scene}=M,P=M.projet,{etat:E}=P,CO=window.MaquetteCouches,{aire}=window.MaquetteGeometrie,{NOMS}=window.MaquetteDonnees;
 const boite=$('couches'),liste=$('listeCouches'),bouton=$('bCouches');let geste=null,choisie=null;
 const DESSINS={parking:'<path d="M4 4h16v16H4zM10 17V8h3a2.500 2.500 0 010 5h-3"/>',voirie:'<path d="M8 3L4 21M16 3l4 18M12 4v3M12 11v3M12 18v3"/>',vert:'<path d="M5 20C5 10 10 5 20 4c0 10-5 15-13 14M5 20l8-9"/>',terrain:'<path d="M3 5h9v7H3zM12 5h9v14h-9M3 12v7h9"/>'};
 const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
 /* Le nom de la fiche. S'il y en a plusieurs pareils : « Parking 1 », « Parking 2 », dans l'ordre où ils ont été posés. */
 function noms(l){const t=new Map(),n=o=>o.nom||NOMS[o.kind];for(const o of l.slice().sort((a,b)=>a.id-b.id))t.set(n(o),[...(t.get(n(o))||[]),o.id]);return o=>{const m=t.get(n(o));return n(o)+(m.length>1?' '+(m.indexOf(o.id)+1):'')}}
 const cache=o=>{const r=P.recouvert(o),m=Math.round(r.aire);return r.places?r.places+(r.places>1?' places recouvertes':' place recouverte'):r.aire>=.5?m+(m>1?' m² recouverts':' m² recouvert'):''};
 M.couches=()=>{
  bouton.setAttribute('aria-expanded',!boite.hidden);bouton.setAttribute('aria-pressed',!boite.hidden);if(boite.hidden)return;
  const l=P.couches().slice().reverse(),nom=noms(l),T=P.terrains(),actif=liste.contains(document.activeElement)&&document.activeElement.dataset.c,haut=liste.scrollTop;
  liste.innerHTML=l.map((o,i)=>{const c=cache(o),n=esc(nom(o));return`<li data-id="${o.id}" class="${o.id===E.sel?'on':''}${geste?.bouge&&geste.id===o.id?' tenu':''}"><button class="nomme" data-c="n${o.id}" aria-pressed="${o.id===E.sel}">${svg(DESSINS[o.kind])}<span><b>${n}</b><small>${fr(aire(o.pts),0)} m²${c?`<em>${c}</em>`:''}</small></span></button><button data-sens="1" data-c="h${o.id}" aria-label="Monter ${n}" title="Monter"${i?'':' disabled'}>${svg('<path d="M6 15l6-6 6 6"/>')}</button><button data-sens="-1" data-c="b${o.id}" aria-label="Descendre ${n}" title="Descendre"${i<l.length-1?'':' disabled'}>${svg('<path d="M6 9l6 6 6-6"/>')}</button></li>`}).join('')
   +(l.length?'':'<li class="vide">Aucun parking, aucune voie ni aucun espace vert pour l’instant.</li>')
   +(T.length?`<li class="fixe">${svg(DESSINS.terrain)}<span><b>Terrain</b><small>${fr(T.reduce((s,t)=>s+aire(t.pts),0),0)} m², toujours en dessous</small></span>${svg('<path d="M6 11h12v9H6zM9 11V8a3 3 0 016 0v3"/>')}</li>`:'');
  liste.scrollTop=haut;if(actif){const b=liste.querySelector(`[data-c="${actif}"]`);(b?.disabled?b.parentNode.querySelector('.nomme'):b)?.focus({preventScroll:true})}
  if(E.sel!==choisie){choisie=E.sel;if(!geste)liste.querySelector('.on')?.scrollIntoView({block:'nearest'})}
 };
 bouton.onclick=e=>{e.stopPropagation();boite.hidden=!boite.hidden;M.couches()};
 $('fermerCouches').onclick=()=>{boite.hidden=true;M.couches();bouton.focus()};
 const choisir=id=>{if(E.outil!=='choisir')P.prendre('choisir');E.sel=id;M.maj()};
 /* Rien de ce qui se passe dans le panneau ne touche la scène dessous. */
 for(const t of ['pointerdown','pointermove','pointerup','wheel','dblclick','click'])boite.addEventListener(t,e=>e.stopPropagation(),{passive:true});
 liste.addEventListener('click',e=>{
  const b=e.target.closest('button'),li=b?.closest('li');if(!b)return;const id=+li.dataset.id;
  if(b.dataset.sens){const l=P.couches();P.placerCouche(id,l.findIndex(o=>o.id===id)+ +b.dataset.sens)}else if(!e.detail)choisir(id); // au clavier ; à la souris, le relâchement s'en charge
 });
 /* Glisser une ligne : la scène change pendant le geste, et « Annuler » le défait en une fois. */
 liste.addEventListener('pointerdown',e=>{
  const li=e.target.closest('li[data-id]');if(e.button||!li||e.target.closest('[data-sens]'))return;
  geste={id:+li.dataset.id,y:e.clientY,avant:E.S.couches};liste.setPointerCapture(e.pointerId);
 });
 liste.addEventListener('pointermove',e=>{
  if(!geste||!geste.bouge&&Math.abs(e.clientY-geste.y)<5)return;geste.bouge=true;
  const r=liste.getBoundingClientRect();if(e.clientY<r.top+24)liste.scrollTop-=12;else if(e.clientY>r.bottom-24)liste.scrollTop+=12;
  const l=P.couches(),lignes=[...liste.querySelectorAll('li[data-id]')],ici=lignes.filter(x=>+x.dataset.id!==geste.id&&e.clientY>x.getBoundingClientRect().top+x.offsetHeight/2).length;
  if(P.placerCouche(geste.id,l.length-1-ici,false))M.maj();else M.couches();
 });
 const finir=garder=>{
  if(!geste)return;const g=geste;geste=null;
  if(!g.bouge){if(garder)choisir(g.id);return}
  if(!garder){if(g.avant)E.S.couches=g.avant;else delete E.S.couches}
  P.valider();
 };
 liste.addEventListener('pointerup',()=>finir(true));liste.addEventListener('pointercancel',()=>finir(false));
 addEventListener('keydown',e=>{if(e.key==='Escape'&&geste){e.stopImmediatePropagation();finir(false)}},true);
 /* Dans la fiche d'un parking, d'une voie ou d'un espace vert. */
 M.boutonsCouche=o=>{if(!CO.seRange(o))return'';const b=(id,s,t)=>`<button id="${id}"${CO.prochain(E.S,o.id,s)<0?' disabled title="Rien ne se recouvre avec lui de ce côté"':''}>${t}</button>`;return'<div class="act">'+b('dessus',1,'Passer au-dessus')+b('dessous',-1,'Passer en dessous')+'</div>'};
 $('props').addEventListener('click',e=>{const id=e.target.closest('button')?.id;if((id==='dessus'||id==='dessous')&&E.sel!==null)P.sauter(E.sel,id==='dessus'?1:-1)});
})();
