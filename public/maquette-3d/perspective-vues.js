/* Prendre la vue, et « Mes vues » : les images gardées avec la maquette. */
(function(){
 'use strict';
 const M=window.Maquette3D,R=window.RenduReel,X=window.Perspective;if(!X)return;
 const {$}=M,{vues}=M.projet,{VUES_MAX}=window.MaquetteBibliotheque,{etat,FORMATS,heure,image}=X,cv=$('pToile'),Images=window.MaquetteImages;
 const vis=document.createElement('dialog');vis.className='p-vis';vis.id='pVis';vis.setAttribute('aria-label','Vue');
 vis.innerHTML=`<div class="p-cadre"><img alt=""><img class="avant" alt="" hidden><i hidden><svg viewBox="0 0 24 24"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/></svg></i><em class="gau" hidden>Original</em><em class="dro" hidden>Réaliste, par IA</em></div>
 <label class="p-compare" hidden><span>Comparer avec l’original</span><input type="range" min="0" max="100" value="0" step="1"></label>
 <p data-p="petite" hidden></p><p data-p="dire" role="status" hidden></p>
 <footer data-p="agir"><b></b><button data-a="aller">Revenir à ce point de vue</button><button data-a="realiste">Rendre réaliste</button><button data-a="sauver">Télécharger l’image</button><button data-a="jeter">Supprimer</button><button data-a="fermer">Fermer</button></footer>
 <footer data-p="question" role="alertdialog" aria-label="Supprimer la vue" hidden><b></b><button data-a="tout">Supprimer les deux</button><button data-a="garder">Garder l’image réaliste</button><button data-a="annuler">Annuler</button></footer>`;document.body.append(vis);
 const partie=n=>vis.querySelector(`[data-p=${n}]`),geste=a=>vis.querySelector(`[data-a=${a}]`),cadre=vis.querySelector('.p-cadre'),[grande,avant,trait,gauche,droite]=cadre.children,curseur=vis.querySelector('.p-compare input');
 const grandes=new Map(); // images en grand, le temps de la visite : numéro de la vue → { url, blob, taille }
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
   return blob&&{url:URL.createObjectURL(blob),blob,petite:petite.toDataURL('image/jpeg',.82),taille:`${l} × ${h}`};
  }finally{prise=null;$('pPrise').hidden=true;X.bouge()}
 }
 const arreter=()=>{if(!prise)return false;prise.stop=true;return true};
 $('pPriseStop').onclick=arreter;

 /* ---------- prendre la vue ---------- */
 const avis=t=>{$('pAvis').textContent=t||'';$('pAvis').hidden=!t};
 async function prendre(passes){
  if(prise)return;
  if(toutes().filter(o=>!o.ia).length>=VUES_MAX){etat.onglet='vues';X.champs();avis(VUES_MAX+' vues au plus sont gardées. En supprimer une pour en prendre une autre.');return}
  const x=X.lireVue(),r=await calculer(x,passes);if(!r)return;
  const n=Math.max(0,...toutes().map(o=>Number(/^Vue (\d+)$/.exec(o.nom)?.[1])||0))+1,o={id:Date.now().toString(36)+Math.random().toString(36).slice(2,8).padEnd(6,'0'),nom:'Vue '+n,date:new Date().toISOString(),...x,image:r.petite};
  grandes.set(o.id,r);const gardee=vues.ajouter(o);if(!gardee)provisoires.unshift(o);
  galerie();avis(gardee?'':'Ce navigateur n’a pas pu enregistrer cette vue. Télécharger l’image avant de quitter la page.');voir(o);return o;
 }
 $('pPrendre').onclick=()=>prendre();

 /* ---------- « Mes vues » ---------- */
 function galerie(){
  const l=toutes();$('pOngVues').textContent=l.length?`Mes vues (${l.length})`:'Mes vues';$('pVide').hidden=!!l.length;
  $('pGalerie').replaceChildren(...l.map(o=>{const b=document.createElement('button'),i=document.createElement('img'),s=document.createElement('span');i.src=grandes.get(o.id)?.url||o.image;i.alt='';s.textContent=`${o.nom}, ${heure(o.h)}`;if(o.ia){const e=document.createElement('em');e.textContent='Réaliste, par IA';s.append(e)}b.append(i,s);b.onclick=()=>voir(o);return b}));
 }
 let montree=null;
 /* La grande image d'une vue : en mémoire, ou gardée dans ce navigateur avec sa version réaliste. null sinon. */
 async function lireGrande(o){
  if(!grandes.has(o.id)){const g=await Images.lire(o.id);if(g&&!grandes.has(o.id))grandes.set(o.id,{...g,url:URL.createObjectURL(g.blob)})}
  return grandes.get(o.id)||null;
 }
 const originalDe=o=>o.ia&&toutes().find(v=>v.id===o.ia)||null,realistesDe=o=>toutes().filter(v=>v.ia===o.id);
 const placer=n=>{curseur.value=n;cadre.style.setProperty('--x',n+'%');gauche.classList.toggle('peu',n<18);droite.classList.toggle('peu',n>74)};
 /* La vue ouverte, avec ce que l'on a sous la main. « cherche » : la grande image est peut-être encore à lire. */
 function peindre(o,cherche=false){
  const g=grandes.get(o.id),avec=originalDe(o);grande.src=g?.url||o.image;grande.alt=o.nom+(o.ia?', image réaliste':'');cadre.style.setProperty('--f',FORMATS[o.format]);vis.classList.toggle('petite',!g);
  for(const x of [avant,trait,gauche,droite,curseur.parentElement])x.hidden=!avec;if(avec){avant.src=grandes.get(avec.id)?.url||avec.image;avant.alt=avec.nom+', image d’origine'}
  partie('petite').textContent=o.ia?'La grande image est restée dans le navigateur où elle a été créée.':'Petite image gardée avec la maquette. « Télécharger l’image » la recalcule en grand, avec le projet tel qu’il est aujourd’hui.';partie('petite').hidden=!!g||cherche;
  partie('agir').querySelector('b').textContent=[o.nom,o.ia&&'Réaliste, par IA',g?.taille,o.date&&new Date(o.date).toLocaleDateString('fr-FR',{day:'numeric',month:'long'})].filter(Boolean).join(' · ');
  X.peindreRealiste?.(o);
 }
 function voir(o){
  const autre=montree!==o||!vis.open;montree=o;if(autre){placer(0);questionner(null)}
  peindre(o,true);if(!vis.open)vis.showModal();
  Promise.all([o,originalDe(o)].filter(Boolean).map(lireGrande)).then(()=>{if(montree===o&&vis.open)peindre(o)});
 }
 curseur.oninput=()=>placer(+curseur.value);
 /* Le trait se tire aussi directement sur l'image. */
 const tirer=e=>{const r=cadre.getBoundingClientRect();placer(Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*100))};
 cadre.addEventListener('pointerdown',e=>{if(avant.hidden||e.button)return;e.preventDefault();cadre.setPointerCapture(e.pointerId);tirer(e)});
 cadre.addEventListener('pointermove',e=>{if(cadre.hasPointerCapture(e.pointerId))tirer(e)});
 /* La grande image n'est plus en mémoire : la recalculer depuis son point de vue, puis revenir où l'on était. */
 async function agrandir(o){
  const ici=X.lireVue();vis.close();X.mettreVue(o);
  if(!X.libre(o.p)){X.mettreVue(ici);etat.onglet='vues';X.champs();avis('Un bâtiment est maintenant à cet endroit : cette image ne peut plus être recalculée.');return null}
  const r=await calculer(o);if(etat.ouvert)X.mettreVue(ici);if(r){grandes.set(o.id,r);galerie()}return r;
 }
 const enregistrer=(o,url)=>{const a=document.createElement('a');a.href=url;a.download=`Atlas-${o.nom.replace(/[^\p{L}\p{N}]+/gu,'-')}${o.ia?'-realiste':''}.jpg`;document.body.append(a);a.click();a.remove()};
 /* « Télécharger l'image » donne l'image affichée. Une image réaliste ne se recalcule pas : à défaut de la grande, c'est la petite. */
 async function telecharger(o){
  const g=await lireGrande(o)||(o.ia?{url:o.image}:await agrandir(o));if(!g)return;
  enregistrer(o,g.url);voir(o);const b=geste('sauver');b.textContent='Image téléchargée';setTimeout(()=>{b.textContent='Télécharger l’image'},1800);
 }
 function jeter(o){
  const g=grandes.get(o.id);if(g)URL.revokeObjectURL(g.url);grandes.delete(o.id);
  if(provisoires.includes(o))provisoires=provisoires.filter(x=>x!==o);else vues.retirer(o.id);
  if(!M.projet.biblio.vueGardee(o.id))Images.retirer([o.id]); // une copie de la maquette peut encore montrer cette image
  avis('');galerie();
 }
 /* Supprimer un original demande si son image réaliste part aussi. */
 function questionner(o){
  const n=o?realistesDe(o).length:0;partie('question').hidden=!n;partie('agir').hidden=!!n;if(!n)return false;
  partie('question').querySelector('b').textContent=n>1?`Supprimer aussi les ${n} images réalistes de cette vue ?`:'Supprimer aussi l’image réaliste de cette vue ?';
  geste('tout').textContent=n>1?'Tout supprimer':'Supprimer les deux';geste('garder').textContent=n>1?'Garder les images réalistes':'Garder l’image réaliste';geste('annuler').focus();return true;
 }
 vis.addEventListener('click',e=>{
  const a=e.target.closest('[data-a]')?.dataset.a,o=montree;if(e.target===vis||a==='fermer')return vis.close();
  if(a==='sauver')return telecharger(o);
  if(a==='realiste')return X.realiste?.(o);
  if(a==='aller'){vis.close();etat.onglet='reglages';if(X.libre(o.p))X.mettreVue(o);else{etat.onglet='vues';X.champs();avis('Un bâtiment est maintenant à cet endroit : ce point de vue n’est plus possible.')}}
  if(a==='jeter'&&!questionner(o)){vis.close();jeter(o)}
  if(a==='annuler'){questionner(null);geste('jeter').focus()}
  if(a==='garder'||a==='tout'){const l=a==='tout'?realistesDe(o):[];vis.close();for(const x of [o,...l])jeter(x)}
 });
 addEventListener('storage',e=>{if(e.key===null||e.key.startsWith(window.MaquetteBibliotheque.VUES))galerie()});
 galerie();Object.assign(X,{prendre,arreter,occupee:()=>!!prise,toutes,galerie});
 /* Ce dont « Rendre réaliste » a besoin. */
 X.vues={vis,grandes,partie,geste,avis,voir,lireGrande,agrandir,enregistrer,ouverte:()=>vis.open?montree:null,provisoire:o=>{const i=provisoires.findIndex(x=>x.id===o.ia);provisoires.splice(i+1,0,o)}};
})();
