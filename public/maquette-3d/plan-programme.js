/* L'onglet « Composer » : la granulométrie, pour composer un niveau à partir d'un nombre de logements et de surfaces moyennes.
 * Les réglages appartiennent à un niveau, d'un bâtiment, d'une variante : niveau.gran (ce qui a été appliqué)
 * et niveau.essai (ce qui est saisi, pas encore appliqué). */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.Plan2D,{$,fr}=M,{P,li,niv}=T,G=window.PlanGranulometrie,L=window.PlanProjet;
 const {enM2}=window.MaquetteCalculs,{morceaux}=window.MaquetteGeometrie,{TYPES}=G,MOYENNES={T1:28,T2:42,T3:62,T4:84,T5:100},MAXI=40;
 const pluriel=n=>n+(n>1?' logements':' logement');
 let bilan=null; // résultat ou refus du dernier « Appliquer » : {niv, cle, html, conseil}
 const cle=n=>JSON.stringify([n.murs,n.pieces,n.logements,n.balcons.length]);

 /* Le formulaire : ce qui est saisi, sinon ce qui est dessiné au niveau. */
 function reglages(){
  const n=niv(),r={total:0,balcon:!!n.gran?.balcon,l:Object.fromEntries(TYPES.map(t=>[t,{n:0,m:MOYENNES[t],s:0}]))};
  if(n.essai){r.total=n.essai.total;r.balcon=n.essai.balcon;for(const d of n.essai.demande)Object.assign(r.l[d.type],{n:d.n,m:d.m});return r}
  for(const x of n.logements){const b=T.logement(x),c=r.l[b.type];if(c){c.n++;c.s+=b.s;r.total++}}
  for(const c of Object.values(r.l))if(c.n)c.m=Math.round(c.s/c.n*10)/10;
  // La moyenne demandée se réaffiche telle quelle tant que le dessin la respecte.
  for(const d of n.gran?.demande||[]){const c=r.l[d.type];if(!c.n||c.n===d.n&&Math.abs(c.m-d.m)<.11)c.m=d.m}
  return r;
 }
 function retenir(r){niv().essai={total:r.total,demande:TYPES.map(t=>({type:t,n:r.l[t].n,m:r.l[t].m})),balcon:r.balcon};bilan=null;P.enregistrer()}
 const repartis=r=>TYPES.reduce((s,t)=>s+r.l[t].n,0),pret=r=>r.total>0&&repartis(r)===r.total;

 /* ---------- affichage ---------- */
 function resume(r){
  const n=repartis(r),d=r.total-n,s=TYPES.reduce((a,t)=>a+r.l[t].n*r.l[t].m,0);
  return`<div class="res">${li('Répartis',n+' sur '+r.total)}${li('SHAB demandée',enM2(s))}</div>`+(d?`<p class="alerte">${d>0?'Il reste '+pluriel(d)+' à répartir par typologie.':'La répartition compte '+pluriel(-d)+' de trop.'}</p>`:'');
 }
 const texteBalcon=v=>v?'Dans l’emprise du bâtiment, devant les séjours. Hors SHAB.':'À l’extérieur de l’emprise du bâtiment.';
 function formulaire(){
  const r=reglages(),n=niv(),pas=(c,v,nom)=>`<div class="pas"><button data-g="${c}" data-d="-1" aria-label="${nom} : un de moins">−</button><output>${v}</output><button data-g="${c}" data-d="1" aria-label="${nom} : un de plus">+</button></div>`;
  const vu=bilan&&bilan.niv===n&&bilan.cle===cle(n);
  return`<div class="lig"><span>Nombre de logements</span>${pas('total',r.total,'Nombre de logements')}</div>
   <div class="gran"><span></span><small>Nombre</small><small>Surface moyenne</small>${TYPES.map(t=>{const c=r.l[t];return`<b>${t}</b>${pas(t,c.n,t)}<label class="moyenne${c.n?'':' eteint'}"><input class="champ" id="g_${t}" inputmode="decimal" autocomplete="off" value="${String(c.m).replace('.',',')}" aria-label="Surface moyenne des ${t}, en mètres carrés"${c.n?'':' disabled'}>m²</label>`}).join('')}</div>
   <label class="balc"><input type="checkbox" id="g_balcon"${r.balcon?' checked':''}><span><b>Balcon</b><small>${texteBalcon(r.balcon)}</small></span></label>
   <div id="g_resume">${resume(r)}</div><div id="g_bilan" role="status">${vu?bilan.html:''}</div>
   <div class="act"><button class="rose" id="g_ok"${pret(r)?'':' disabled'}>Appliquer</button></div>
   <p class="note">Appliquer redessine les logements de ce niveau. L’escalier, l’ascenseur et les locaux communs restent en place. « Annuler » rend l’ancien plan.</p>`;
 }

 /* ---------- appliquer ---------- */
 function annoncer(html,conseil=null){bilan={niv:niv(),cle:cle(niv()),html,conseil};T.panneau();$('g_bilan')?.scrollIntoView({block:'nearest'})}
 /* Des parties réunies : le contour des plus hautes, si toutes ne montent pas aussi haut. */
 function haute(){
  const o=T.objet();if(!o.parts)return{};const l=window.MaquetteCalculs.reunis(o),haut=l.at(-1).l;if(haut.length===o.parts.length)return{};
  const r=L.repere(o),{tour,sub}=window.MaquetteGeometrie;return{haute:haut.map(j=>o.parts[j].pts.map(a=>tour(sub(a,r.o),-r.w)))};
 }
 function composer(){
  const r=reglages(),n=niv(),i=T.iv,demande=TYPES.map(t=>({type:t,n:r.l[t].n,m:r.l[t].m})).filter(d=>d.n),plan=T.plan;
  const autres=T.numeros().filter(k=>!T.sousTerre(k)&&k!==i).map(k=>({niveau:L.lireNiv(plan,k),contour:L.contourDe(plan,k),k})).filter(x=>L.dessine(x.niveau)).sort((a,b)=>Math.abs(a.k-i)-Math.abs(b.k-i));
  const rdj=i<0,etage=rdj?0:i; // au rez-de-jardin, les logements se composent comme au rez-de-chaussée, puis prennent leurs numéros J01, J02…
  // Un attique en plusieurs morceaux : le plus grand, qui est le premier, reçoit les logements et l'escalier.
  const x=G.composer({contour:morceaux(T.contour())[0],murs:T.murees().filter(x=>+x.mur.slice(1)<morceaux(T.contour())[0].length).map(x=>[x.a,x.b]),etage,niveau:n,autres,...haute(),etages:plan.contours.filter((_,k)=>k!==i).map(c=>morceaux(c)[0]),balconDedans:r.balcon,demande});
  if(!x.niveau)return annoncer(`<p class="alerte">${x.refus}</p>`+(x.conseil?`<p class="note">Ce qui tiendrait, avec les mêmes nombres : ${x.conseil.map(d=>d.n+' '+d.type+' de '+enM2(d.m)).join(', ')}.</p><div class="act"><button id="g_conseil">Reprendre ces surfaces</button></div>`:''),x.conseil);
  T.debut();if(rdj)L.renumeroter(x.niveau,0,i);x.niveau.gran={demande,balcon:r.balcon};if(n.autre)x.niveau.autre=n.autre; // le parking mis de côté au rez-de-chaussée reste
  L.mettreNiv(plan,i,x.niveau);T.sel=T.actif=null;T.relire();T.fin();
  const o=x.resultat;
  annoncer(`<table class="niveaux obtenu"><thead><tr><th scope="col">Obtenu</th><th scope="col">Total</th><th scope="col">De … à …</th></tr></thead><tbody>${o.lignes.map(l=>`<tr><th scope="row">${l.n} ${l.type}</th><td>${enM2(l.total)}</td><td>${fr(l.mini,1)} à ${fr(l.maxi,1)}</td></tr>`).join('')}</tbody></table>`
   +(o.reste>1?`<p class="note">Surface restante, à attribuer à la main : ${enM2(o.reste)}.</p>`:'')+(x.avis?`<p class="alerte">${x.avis}</p>`:'')+(morceaux(T.contour()).length>1?'<p class="note">Ce niveau est en plusieurs morceaux : seul le plus grand est composé.</p>':''));
  T.dire(T.nomNiveau()+' composé : '+o.lignes.map(l=>l.n+' '+l.type).join(', ')+', SHAB '+enM2(o.shab)+'. « Annuler » rend l’ancien plan.');
 }
 /* Le calcul peut prendre une ou deux secondes : le dire avant de commencer. */
 function appliquer(b){
  const n=niv();b.disabled=true;b.textContent='Calcul en cours…';T.dire('Calcul en cours…');
  setTimeout(()=>{if(!T.ouvert||niv()!==n)return;composer();if(!bilan?.html.includes('obtenu'))T.dire('Le plan n’a pas changé : voir l’explication dans le panneau.')},40);
 }

 const borne=v=>Math.max(0,Math.min(MAXI,v));
 $('props2d').addEventListener('click',e=>{
  const g=e.target.closest('[data-g]');
  if(g){
   const r=reglages(),c=g.dataset.g,d=+g.dataset.d;if(c==='total')r.total=borne(r.total+d);else r.l[c].n=borne(r.l[c].n+d);
   retenir(r);T.panneau();document.querySelector(`[data-g="${c}"][data-d="${d}"]`)?.focus({preventScroll:true});
  }
  else if(e.target.id==='g_ok')appliquer(e.target);
  else if(e.target.id==='g_conseil'){const r=reglages();for(const d of bilan.conseil)r.l[d.type].m=d.m;retenir(r);T.panneau();$('g_ok')?.focus({preventScroll:true})}
 });
 $('props2d').addEventListener('input',e=>{
  if(!/^g_T/.test(e.target.id))return;const v=T.nombre(e.target.value);if(v===null||v<=0||v>1000)return;
  const r=reglages();r.l[e.target.id.slice(2)].m=v;retenir(r);$('g_resume').innerHTML=resume(r);$('g_bilan').innerHTML='';
 });
 $('props2d').addEventListener('change',e=>{
  if(e.target.id==='g_balcon'){const r=reglages();r.balcon=e.target.checked;retenir(r);T.panneau();$('g_balcon').focus({preventScroll:true})}
  else if(/^g_T/.test(e.target.id))e.target.value=String(reglages().l[e.target.id.slice(2)].m).replace('.',','); // une saisie impossible rend l'ancienne valeur
 });
 Object.assign(T,{granulometrie:formulaire});
})();
