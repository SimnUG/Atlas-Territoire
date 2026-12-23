/* Prendre la vue, et « Mes vues » : les images gardées avec la maquette. */
(function(){
 'use strict';
 const M=window.Maquette3D,R=window.RenduReel,X=window.Perspective;if(!X)return;
 const {$}=M,{vues}=M.projet,{VUES_MAX}=window.MaquetteBibliotheque,{etat,FORMATS,heure,image}=X,cv=$('pToile');
 const vis=document.createElement('dialog');vis.className='p-vis';vis.id='pVis';vis.setAttribute('aria-label','Vue');
 vis.innerHTML='<img alt=""><p hidden>Petite image gardée avec la maquette. « Télécharger l’image » la recalcule en grand, avec le projet tel qu’il est aujourd’hui.</p><footer><b></b><button data-a="aller">Revenir à ce point de vue</button><button data-a="sauver">Télécharger l’image</button><button data-a="jeter">Supprimer</button><button data-a="fermer">Fermer</button></footer>';document.body.append(vis);
 const grandes=new Map(); // images en grand, le temps de la visite : numéro de la vue → adresse
 let provisoires=[]; // vues que ce navigateur n'a pas pu enregistrer
 const toutes=()=>[...provisoires,...vues.lire()];

 /* ---------- calculer une image ---------- */
 let prise=null;
 const pause=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=()=>r();c.port2.postMessage(0)});
 const DUREE=45000,MINIMUM=40; // millisecondes au plus, et passages au moins
 /* L'image en grand de la vue x, et sa petite image de 320 px. null si elle est annulée. */
 async function calculer(x,passes=256){
  if(prise)return null;
  const a=FORMATS[x.format],max=Math.min(x.taille,R.rendu().capabilities.maxTextureSize),l=a>=1?max:Math.round(max*a),h=a>=1?Math.round(max/a):max;
  const moi=prise={stop:false};$('pPrise').hidden=false;$('pPriseBarre').value=0;
  try{
   await R.pret();await image();await image();if(moi.stop)return null;
   R.tailler(l,h);R.neuf();R.brins(x.p);R.preparer(x);const t=performance.now();let i=0,vu=t;
   while(i<passes&&!moi.stop){
    R.passage(x,i++,false);R.rendu().getContext().finish();const n=performance.now();
    if(n-vu>90){$('pPriseBarre').value=Math.max(i/passes,(n-t)/DUREE);R.montrer();vu=n;await image()}else if(i%4===0)await pause();
    if(n-t>DUREE&&i>=MINIMUM)break;
   }
   if(moi.stop)return null;
   R.montrer(); // à faire dans le même élan que la lecture de la toile, qui s'efface ensuite
   const k=320/Math.max(l,h),petite=document.createElement('canvas');petite.width=Math.round(l*k);petite.height=Math.round(h*k);const c=petite.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(cv,0,0,petite.width,petite.height);
   const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg',.94));
   return blob&&{url:URL.createObjectURL(blob),petite:petite.toDataURL('image/jpeg',.82),taille:`${l} × ${h}`};
  }finally{prise=null;$('pPrise').hidden=true;X.bouge()}
 }
 const arreter=()=>{if(!prise)return false;prise.stop=true;return true};
 $('pPriseStop').onclick=arreter;

 /* ---------- prendre la vue ---------- */
 const avis=t=>{$('pAvis').textContent=t||'';$('pAvis').hidden=!t};
 async function prendre(passes){
  if(prise)return;
  if(toutes().length>=VUES_MAX){etat.onglet='vues';X.champs();avis(VUES_MAX+' vues au plus sont gardées. En supprimer une pour en prendre une autre.');return}
  const x=X.lireVue(),r=await calculer(x,passes);if(!r)return;
  const n=Math.max(0,...toutes().map(o=>Number(/^Vue (\d+)$/.exec(o.nom)?.[1])||0))+1,o={id:Date.now().toString(36)+Math.random().toString(36).slice(2,8).padEnd(6,'0'),nom:'Vue '+n,date:new Date().toISOString(),...x,image:r.petite};
  grandes.set(o.id,r);const gardee=vues.ajouter(o);if(!gardee)provisoires.unshift(o);
  galerie();avis(gardee?'':'Ce navigateur n’a pas pu enregistrer cette vue. Télécharger l’image avant de quitter la page.');voir(o);return o;
 }
 $('pPrendre').onclick=()=>prendre();

 /* ---------- « Mes vues » ---------- */
 function galerie(){
  const l=toutes();$('pOngVues').textContent=l.length?`Mes vues (${l.length})`:'Mes vues';$('pVide').hidden=!!l.length;
  $('pGalerie').replaceChildren(...l.map(o=>{const b=document.createElement('button'),i=document.createElement('img'),s=document.createElement('span');i.src=grandes.get(o.id)?.url||o.image;i.alt='';s.textContent=`${o.nom}, ${heure(o.h)}`;b.append(i,s);b.onclick=()=>voir(o);return b}));
 }
 let montree=null;
 function voir(o){
  montree=o;const g=grandes.get(o.id),i=vis.querySelector('img');i.src=g?.url||o.image;i.alt=o.nom;vis.classList.toggle('petite',!g);vis.querySelector('p').hidden=!!g;
  vis.querySelector('b').textContent=[o.nom,g?.taille,o.date&&new Date(o.date).toLocaleDateString('fr-FR',{day:'numeric',month:'long'})].filter(Boolean).join(' · ');if(!vis.open)vis.showModal();
 }
 /* La grande image n'est plus en mémoire : la recalculer depuis son point de vue, puis revenir où l'on était. */
 async function agrandir(o){
  const ici=X.lireVue();vis.close();X.mettreVue(o);
  if(!X.libre(o.p)){X.mettreVue(ici);etat.onglet='vues';X.champs();avis('Un bâtiment est maintenant à cet endroit : cette image ne peut plus être recalculée.');return null}
  const r=await calculer(o);if(etat.ouvert)X.mettreVue(ici);if(r){grandes.set(o.id,r);galerie()}return r;
 }
 async function telecharger(o){
  const g=grandes.get(o.id)||await agrandir(o);if(!g)return;
  const a=document.createElement('a');a.href=g.url;a.download=`Atlas-${o.nom.replace(/[^\p{L}\p{N}]+/gu,'-')}.jpg`;document.body.append(a);a.click();a.remove();
  voir(o);const b=vis.querySelector('[data-a=sauver]');b.textContent='Image téléchargée';setTimeout(()=>{b.textContent='Télécharger l’image'},1800);
 }
 function jeter(o){const g=grandes.get(o.id);if(g)URL.revokeObjectURL(g.url);grandes.delete(o.id);if(provisoires.includes(o))provisoires=provisoires.filter(x=>x!==o);else vues.retirer(o.id);avis('');galerie()}
 vis.addEventListener('click',e=>{
  const a=e.target.closest('[data-a]')?.dataset.a,o=montree;if(e.target===vis||a==='fermer')return vis.close();
  if(a==='sauver')return telecharger(o);
  if(a==='aller'){vis.close();etat.onglet='reglages';if(X.libre(o.p))X.mettreVue(o);else{etat.onglet='vues';X.champs();avis('Un bâtiment est maintenant à cet endroit : ce point de vue n’est plus possible.')}}
  if(a==='jeter'){vis.close();jeter(o)}
 });
 addEventListener('storage',e=>{if(e.key===null||e.key.startsWith(window.MaquetteBibliotheque.VUES))galerie()});
 galerie();Object.assign(X,{prendre,arreter,occupee:()=>!!prise,toutes,galerie});
})();
