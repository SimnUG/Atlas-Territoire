/* L'outil Perspective : se placer au sol, regarder, marcher et régler l'image. Il lit le projet et ne le modifie jamais.
 * La prise de vue et « Mes vues » sont dans perspective-vues.js. */
(function(){
 'use strict';
 const M=window.Maquette3D,R=window.RenduReel;if(!M||!R)return;
 const {$,A,oeil}=M,{etat:E,plans,site,voisins,bats,relief:Z}=M.projet,{add,sub,lg}=window.MaquetteGeometrie,{hautTout}=window.MaquetteCalculs;
 const qa=(s,r)=>[...r.querySelectorAll(s)],app=document.querySelector('.app'),tete=app.querySelector('header'),bouton=$('vpersp'),borne=(x,a,b)=>Math.max(a,Math.min(b,x));
 const el=h=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstChild},ic=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
 const I={perso:'<circle cx="12" cy="5" r="2.500"/><path d="M12 8v7M8 11.500l4-2 4 2M12 15l-3 6M12 15l3 6"/>',photo:'<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.500"/>',haut:'<path d="M12 19V6M6.500 11L12 5.500 17.500 11"/>',bas:'<path d="M12 5v13M6.500 13L12 18.500 17.500 13"/>',gau:'<path d="M19 12H6M11 6.500L5.500 12 11 17.500"/>',dro:'<path d="M5 12h13M13 6.500L18.500 12 13 17.500"/>'};
 const FORMATS={'16:9':16/9,'3:2':1.5,'1:1':1,'4:5':.8},FOCALES={'20':'Très large','28':'Large','40':'Naturel','60':'Serré'},HEURES=[['9','Matin'],['14.5','Midi'],['17.5','Après-midi'],['20.9','Soir']];
 const DECOR=[['arbres','Arbres'],['haies','Haies et massifs'],['personnes','Personnes'],['voitures','Voitures'],['voisins','Voisins']];
 /* phase : 'placer' dans la maquette, ou 'vue' à hauteur d'œil. */
 const etat={ouvert:false,phase:'placer',format:'16:9',taille:1920,onglet:'reglages',decor:Object.fromEntries(DECOR.map(([k])=>[k,true]))};
 /* Le point de vue : place de l'œil, hauteur, direction, inclinaison, cadrage, murs verticaux, heure et ciel. */
 const v={p:[0,0],z:1.65,cap:0,tang:.1,focale:28,droit:true,h:17.5,nu:'nuages'};let place=false; // vrai dès qu'un premier point de vue est choisi

 /* ---------- les éléments de l'écran ---------- */
 const boutons=(l,k)=>`<div class="p-choix" role="group" data-reg="${k}">${l.map(([a,t])=>`<button data-v="${a}">${t}</button>`).join('')}</div>`,pas=(k,nom)=>`<button data-pas="${k}" title="${nom}" aria-label="${nom}">${ic(I[k])}</button>`;
 const pano=el(`<section class="persp" id="persp" hidden aria-label="Perspective">
  <div class="p-scene" id="pScene"><canvas id="pToile" tabindex="0" aria-label="Vue à hauteur d’œil"></canvas><i class="p-affine" id="pAffine"></i><p class="p-aide" id="pAide"></p>
   <div class="p-barre"><button id="pReplacer" title="Me replacer" aria-label="Me replacer">${ic(I.perso)}<span>Me replacer</span></button><hr>${pas('gau','Aller à gauche')}${pas('haut','Avancer')}${pas('bas','Reculer')}${pas('dro','Aller à droite')}<hr><button class="p-prendre" id="pPrendre" title="Prendre la vue" aria-label="Prendre la vue">${ic(I.photo)}<span>Prendre la vue</span></button></div>
   <div class="p-prise" id="pPrise" hidden><div><b id="pPriseTexte">Prise de vue en cours</b><progress id="pPriseBarre" max="1" value="0"></progress><button id="pPriseStop">Annuler</button></div></div></div>
  <aside class="p-fiche" aria-label="Réglages de la perspective"><div class="onglets" id="pOnglets" role="tablist"><button role="tab" data-tab="reglages">Réglages</button><button role="tab" data-tab="vues" id="pOngVues">Mes vues</button></div>
   <div data-page="reglages"><canvas id="pPlan" width="600" height="420" aria-label="Plan : ma position"></canvas><p class="note">Déplacer le point pour marcher, tourner autour pour regarder ailleurs.</p>
    <div class="p-lieux" id="pLieux"></div>
    <h3>Cadrage</h3>${boutons(Object.entries(FOCALES),'focale')}${boutons(Object.keys(FORMATS).map(k=>[k,k]),'format')}
    <label class="p-ligne">Hauteur des yeux<output id="pZt"></output><input type="range" id="pZ" min="0.8" max="12" step="0.05"></label>
    <label class="p-case"><input type="checkbox" id="pDroit">Murs bien verticaux</label>
    <h3>Lumière</h3>${boutons(HEURES,'h')}
    <label class="p-ligne">Heure<output id="pHt"></output><input type="range" id="pH" min="7" max="21.5" step="0.25"></label>
    ${boutons([['degage','Ciel bleu'],['nuages','Nuages'],['couvert','Couvert']],'nu')}
    <h3>Décor</h3><div class="p-decor">${DECOR.map(([k,t])=>`<label class="p-case"><input type="checkbox" data-decor="${k}" checked>${t}</label>`).join('')}</div>
    <p class="note">Rue, haies, plantations, personnes et voitures sont un décor. Les voisins sont de simples volumes.</p>
    <h3>Taille de l’image</h3>${boutons([['1920','Écran'],['3200','Impression']],'taille')}</div>
   <div data-page="vues" hidden><p class="note" id="pVide">Aucune vue pour l’instant. « Prendre la vue » garde ici l’image et le point de vue.</p><p class="note" id="pAvis" role="status" hidden></p><div class="p-galerie" id="pGalerie"></div></div></aside></section>`);
 app.append(pano);
 const fantome=el('<svg class="p-fantome" id="pFantome" hidden aria-hidden="true"><path class="cone"/><ellipse/><g><circle cx="0" cy="-46" r="6"/><path d="M0-39v20M-9-30l9-5 9 5M0-19l-6 19M0-19l6 19"/></g></svg>');$('scene').append(fantome);
 const cv=$('pToile'),zone=$('pScene'),image=()=>new Promise(r=>requestAnimationFrame(r));
 const calerHaut=()=>{pano.style.top=tete.offsetHeight+'px'};new ResizeObserver(calerHaut).observe(tete);

 /* ---------- se placer dans la maquette ---------- */
 const terrain=()=>R.terrain(),libre=p=>terrain().libre(p);
 let pris=null; // glissé en cours : p, le point choisi ; cap, la direction du regard si la main s'est éloignée
 const ecran=(p,z=0)=>{const w=M.V(p[0],p[1],z+terrain().hauteur(p)).project(M.vue());return[(w.x+1)/2*A.larg,(1-w.y)/2*A.haut]};
 const sous=e=>{const r=$('scene').getBoundingClientRect();return M.placeSous([e.clientX-r.left,e.clientY-r.top])};
 const possible=p=>libre(p)&&terrain().proche(p);
 /* Le bâtiment du projet le plus proche. */
 const voisinDe=p=>{let m=null;for(const o of bats()){const c=[0,1].map(k=>o.pts.reduce((s,a)=>s+a[k],0)/o.pts.length),d=Math.min(...o.pts.map(a=>lg(sub(a,p))),lg(sub(c,p)));if(!m||d<m.d)m={d,c,o}}return m};
 const vers=(p,c)=>Math.atan2(c[1]-p[1],c[0]-p[0]);
 function viser(p){
  const m=voisinDe(p);if(!m)return;
  v.cap=vers(p,m.c);const ty=18/v.focale/FORMATS[etat.format],haut=Math.atan(ty*.46),pente=Z.actif(),pose=pente?Z.pied(m.o)-m.o.z0-terrain().hauteur(p):0; // en contrebas ou en surplomb du bâtiment
  v.tang=borne(Math.atan((pose+hautTout(m.o)*.52-v.z)/Math.max(6,m.d))*.9,pente?-haut:0,haut);
 }
 function dessinerFantome(p,ok,cap){
  fantome.toggleAttribute('hidden',!p);if(!p)return;
  const a=ecran(p),b=ecran(p,1.7),k=Math.max(.75,lg(sub(a,b))/50),[cone,rond,corps]=fantome.children;
  corps.setAttribute('transform',`translate(${a}) scale(${k})`);for(const [n,x] of [['cx',a[0]],['cy',a[1]],['rx',11*k],['ry',5*k]])rond.setAttribute(n,x);fantome.classList.toggle('non',!ok);
  const o=Math.atan(18/v.focale),pt=w=>ecran(add(p,[Math.cos(w),Math.sin(w)],16)).map(x=>x.toFixed(1)).join(' ');
  cone.setAttribute('d',cap===undefined?'':`M${a}L${[-1,-.5,0,.5,1].map(i=>pt(cap+i*o)).join('L')}Z`);
 }
 const QUESTION=['Où veux-tu te placer ?','Clique au sol. En glissant avant de relâcher, tu choisis où regarder.'];
 const REFUS={bati:'Ici, c’est un bâtiment. Clique au sol, dehors.',loin:'C’est trop loin du terrain. Clique plus près.'};
 /* Le bandeau du choix : la question, ou la raison d'un refus. Sans rien, il disparaît. */
 const guider=t=>{if(t===undefined)return M.guider();const [a,b='']=t?[t]:QUESTION;M.guider(a,b,'Annuler',()=>place&&libre(v.p)?phase('vue'):fermer())};
 const enPlacement=()=>etat.ouvert&&etat.phase==='placer',surScene=e=>$('scene').contains(e.target)&&!e.target.closest('.p-guide,.zoom');
 /* Un seul calcul par image : viser dans un quartier entier demande un peu de temps. */
 let prochain=null;
 function suivre(){
  const e=prochain;prochain=null;if(!enPlacement())return;
  if(pris){const s=sous(e);if(s?.p)pris.v=s.p;const d=sub(pris.v,pris.p);pris.cap=lg(d)>1.2?Math.atan2(d[1],d[0]):undefined;const m=voisinDe(pris.p);dessinerFantome(pris.p,true,pris.cap??(m?vers(pris.p,m.c):undefined));return}
  const p=surScene(e)&&!e.buttons&&sous(e)?.p;if(!p)return dessinerFantome(null);
  const m=voisinDe(p);dessinerFantome(p,possible(p),m?vers(p,m.c):undefined);
 }
 addEventListener('pointermove',e=>{if(!enPlacement())return;if(pris)e.stopImmediatePropagation();if(!prochain)requestAnimationFrame(suivre);prochain=e},true);
 addEventListener('pointerdown',e=>{
  if(!enPlacement()||!surScene(e)||e.button||e.shiftKey)return; // clic droit et Maj : la maquette se déplace comme d'habitude
  const s=sous(e);if(!s)return;
  e.stopImmediatePropagation();e.preventDefault();
  if(s.bati||!libre(s.p))return guider(REFUS.bati);if(!possible(s.p))return guider(REFUS.loin);
  pris={p:s.p,v:s.p};
 },true);
 addEventListener('pointerup',e=>{if(!enPlacement()||!pris)return;e.stopImmediatePropagation();if(prochain)suivre();const a=pris;pris=null;v.p=a.p;viser(a.p);if(a.cap!==undefined)v.cap=a.cap;place=true;phase('vue')},true);
 addEventListener('pointercancel',()=>{pris=null},true);
 for(const k of ['click','dblclick'])addEventListener(k,e=>{if(enPlacement()&&surScene(e)&&!e.shiftKey)e.stopImmediatePropagation()},true);

 /* ---------- ouvrir, fermer ---------- */
 /* Ce que l'image montre : elle n'est refaite que si l'un de ces éléments a changé. */
 const signature=()=>JSON.stringify([E.S.objs,site().id,site().parcelles.length,voisins().dessines.length,bats().map(o=>{const b=plans.active.plans.get(o.id);return b&&[b.contours,Object.keys(b.reserve),[...b.niv,...(b.rdj?[b.rdj]:[])].map(n=>[n.murs,n.ouvertures,n.balcons,n.pieces]),b.ss?.[0]?.rampes,b.rdj?.rampes]}),Z.actif()&&[Z.sol().REF,Z.sol().cadre,E.S.rdj,E.S.places]]);
 let sig='',essaye=false;
 function accorder(){
  const s=signature();if(s===sig)return;
  const premier=!sig;sig=s;R.charger();for(const k in etat.decor)montrerDecor(k);R.eclairer(v.h,v.nu);fond=null;proposer();bouge();
  if(premier)R.pret().then(()=>{R.neuf();bouge()});
 }
 const montrerDecor=k=>{const o=etat.decor[k];R.G[k].visible=o;if(k==='haies')R.G.balcons.visible=o;if(k==='arbres')R.G.loin.visible=o;R.neuf()};
 function phase(f){
  if(f==='vue'){accorder();if(!libre(v.p))f='placer'} // le projet a changé : un bâtiment est venu là où l'on se tenait
  const vue=f==='vue';etat.phase=f;pano.hidden=!vue;guider(vue?undefined:'');dessinerFantome(null);touches.clear();app.classList.toggle('en-persp',vue);app.classList.toggle('en-pose',!vue);
  if(!vue){A.sale=true;return}
  calerHaut();pano.classList.remove('entre');void pano.offsetWidth;pano.classList.add('entre');champs();mesurer();cv.focus({preventScroll:true});if(!boucle.vive){boucle.vive=true;avant=performance.now();requestAnimationFrame(boucle)}
 }
 const impossible=()=>{fermer();M.guider('Cet ordinateur ne peut pas calculer la perspective.','','Fermer')};
 async function ouvrir(){
  if(etat.ouvert)return;
  if(window.Plan2D.ouvert)$('v2d').click();if(oeil.mode==='face')$('v3d').click(); // de face, on ne voit pas le sol
  if(!R.demarrer(cv))return impossible();
  etat.ouvert=M.perspective=true;bouton.setAttribute('aria-pressed','true');M.fermerSaisie?.(true);
  if(signature()!==sig||!essaye){
   M.guider('Préparation du décor…','','Annuler',fermer);await image();await image();if(!etat.ouvert)return;
   try{accorder();if(!essaye){await R.pret();if(!etat.ouvert)return;R.essayer(v);essaye=true}}catch(e){console.error(e);return impossible()}
  }
  phase(place?'vue':'placer');
 }
 function fermer(){
  if(!etat.ouvert)return;
  etat.ouvert=M.perspective=false;etat.phase='placer';pris=null;touches.clear();window.Perspective.arreter?.();pano.hidden=true;guider();dessinerFantome(null);app.classList.remove('en-persp','en-pose');bouton.setAttribute('aria-pressed','false');A.sale=true;
 }
 const basculer=()=>etat.ouvert?fermer():ouvrir();
 $('pReplacer').onclick=()=>phase('placer');
 for(const b of [$('v2d'),$('v3d'),$('vplan'),$('vface')])b.addEventListener('click',fermer,true);
 cv.addEventListener('webglcontextlost',e=>{e.preventDefault();impossible()});
 /* Annuler, rétablir, ou un changement venu d'un autre onglet : l'image suit. */
 const maj=M.maj;let attente=0;
 M.maj=()=>{maj();if(etat.ouvert&&!attente)attente=setTimeout(()=>{attente=0;if(!etat.ouvert)return;if(etat.phase==='vue'){accorder();if(!libre(v.p))phase('placer')}else accorder()},60)};

 /* ---------- regarder et marcher ---------- */
 let change=true,rang=0,dernier=0,cadre=[1,1];
 function bouge(){change=true;rang=0;dernier=performance.now()}
 function mesurer(){const w=zone.clientWidth-24,h=zone.clientHeight-98,a=FORMATS[etat.format],l=Math.min(w,h*a);cadre=[Math.max(80,l),Math.max(80,l/a)];cv.style.width=cadre[0]+'px';cv.style.height=cadre[1]+'px';bouge()}
 new ResizeObserver(()=>{if(etat.ouvert&&etat.phase==='vue')mesurer()}).observe(zone);
 const touches=new Set(),TOUCHE={arrowup:'haut',z:'haut',w:'haut',arrowdown:'bas',s:'bas',arrowleft:'gau',q:'gau',a:'gau',arrowright:'dro',d:'dro',pageup:'monte',pagedown:'descend'};let vite=false;
 const saisie=e=>e.target.closest?.('input:not([type=checkbox]),select,textarea,dialog,[role=tab]');
 addEventListener('keydown',e=>{
  if(!etat.ouvert||e.target.closest?.('dialog'))return;
  if(e.key==='Escape'){if(e.target.closest?.('.champ'))return;e.stopImmediatePropagation();if(window.Perspective.arreter?.())return;return etat.phase==='placer'&&place&&libre(v.p)?phase('vue'):fermer()}
  if(etat.phase!=='vue'||e.ctrlKey||e.metaKey||e.altKey||saisie(e))return;
  const k=TOUCHE[e.key.toLowerCase()];vite=e.shiftKey;if(k){$('pAide').hidden=true;touches.add(k);e.preventDefault()}
 },true);
 addEventListener('keyup',e=>{const k=TOUCHE[e.key.toLowerCase()];vite=e.shiftKey;if(k)touches.delete(k)},true);addEventListener('blur',()=>touches.clear());
 for(const b of qa('[data-pas]',pano)){const k=b.dataset.pas,f=()=>touches.delete(k);b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);vite=e.shiftKey;touches.add(k)});for(const n of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,f);b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){touches.add(k);setTimeout(f,250)}})}
 function avance(d,l){const p=terrain().avancer(v.p,v.cap,d,l);if(p===v.p)return;v.p=p;bouge()}
 const doigts=new Map();let ecart=0;
 cv.addEventListener('pointerdown',e=>{$('pAide').hidden=true;cv.setPointerCapture(e.pointerId);doigts.set(e.pointerId,[e.clientX,e.clientY]);cv.focus({preventScroll:true});ecart=0});
 cv.addEventListener('pointermove',e=>{
  const a=doigts.get(e.pointerId);if(!a)return;const b=[e.clientX,e.clientY];doigts.set(e.pointerId,b);
  if(doigts.size>1){const l=[...doigts.values()],d=lg(sub(l[0],l[1]));if(ecart)avance((d-ecart)*.05,0);ecart=d;return}
  const k=36/v.focale/cadre[0];v.cap+=(b[0]-a[0])*k;v.tang=borne(v.tang+(b[1]-a[1])*k,-.75,.75);bouge();
 });
 for(const k of ['pointerup','pointercancel'])cv.addEventListener(k,e=>doigts.delete(e.pointerId));
 cv.addEventListener('wheel',e=>{e.preventDefault();avance(-Math.sign(e.deltaY)*Math.min(1.2,Math.abs(e.deltaY)*.01),0)},{passive:false});

 /* ---------- la boucle : vite pendant le mouvement, de plus en plus fin à l'arrêt ---------- */
 const PASSES=220;let avant=0,net=1,lot=1,temps=[],suite=false,leger=0;
 function boucle(t){
  if(!etat.ouvert||etat.phase!=='vue'){boucle.vive=false;suite=false;return}requestAnimationFrame(boucle);if(window.Perspective.occupee?.()||document.hidden){avant=t;suite=false;return}
  const ecoule=t-avant,dt=Math.min(.1,ecoule/1000);avant=t;
  if(touches.size){const p=dt*(vite?6.5:2.4),h=k=>touches.has(k);avance((h('haut')-h('bas'))*p,(h('gau')-h('dro'))*p);if(h('monte')||h('descend')){v.z=borne(v.z+(h('monte')-h('descend'))*p*.8,.8,12);bouge();champs()}}
  const d=Math.min(devicePixelRatio||1,1.5),immobile=performance.now()-dernier>170&&!touches.size&&!doigts.size,k=immobile?d:d*net,l=Math.round(cadre[0]*k),h=Math.round(cadre[1]*k);
  if(!immobile){
   if(!change){suite=false;return}
   change=false;R.tailler(l,h);R.brins(v.p);R.preparer({...v,vite:true});
   const caches=[R.G.herbe,R.G.loin].slice(0,leger).filter(g=>g.visible);for(const g of caches)g.visible=false;R.passage(v,0,true);for(const g of caches)g.visible=true;R.montrer();rang=0;
   /* La finesse suit la vitesse de l'ordinateur : viser au moins 25 images par seconde. Si l'image la plus légère
      reste lente, l'herbe puis les arbres au loin attendent l'arrêt. Jamais les façades. */
   if(suite)temps.push(ecoule);suite=true;if(temps.length>6){const x=temps.sort((p,q)=>p-q)[3];temps=[];if(x>50&&net<=.35&&leger<2)leger++;if(x>40)net=Math.max(.35,net*.8);else if(x<20)net=Math.min(1,net*1.15)}
  }else{
   suite=false;
   if(rang<PASSES){
    // Plusieurs passages par image si l'ordinateur suit, un seul sinon : la page doit rester fluide.
    if(rang)lot=ecoule>34?Math.max(1,lot-1):Math.min(6,lot+1);else{R.tailler(l,h);R.brins(v.p);R.preparer(v);lot=1}
    for(let i=0;i<lot&&rang<PASSES;i++)R.passage(v,rang++,false);R.montrer();
   }
  }
  $('pAffine').style.width=immobile?100*rang/PASSES+'%':0;$('pAffine').classList.toggle('fini',rang>=PASSES);dessinerPlan();
 }

 /* ---------- le petit plan ---------- */
 const pl=$('pPlan'),cx=pl.getContext('2d');let ech=1,org=[0,0],fond=null,planVu='';
 const surPlan=p=>[(p[0]-org[0])*ech+300,210-(p[1]-org[1])*ech],duPlan=q=>[(q[0]-300)/ech+org[0],(210-q[1])/ech+org[1]];
 /* Le quartier ne bouge pas pendant la marche : il est dessiné une fois. */
 function dessinerFond(){
  const {zones:z,centre,etendue}=terrain(),c=document.createElement('canvas');c.width=600;c.height=420;const x=c.getContext('2d');org=centre;ech=Math.min(600/(etendue*1.05+34),420/(etendue*.72+34));
  const trace=(l,f,t)=>{for(const q of l){x.beginPath();for(const r of q){r.forEach((p,i)=>{const a=surPlan(p);i?x.lineTo(...a):x.moveTo(...a)});x.closePath()}x.fillStyle=f;x.fill('evenodd');if(t){x.strokeStyle=t;x.lineWidth=2;x.stroke()}}};
  x.fillStyle=site().id?'#dcdad2':'#e4e6d8';x.fillRect(0,0,600,420);trace(z.autres,terrain().ville?'#e3e1da':'#e4e6d8');trace(z.rue,'#c9c8c5');trace(z.ter.map(t=>[t]),'#cfdcb4','#8b9a68');trace(z.dur,'#b9b8b5');trace(z.chemins,'#e8e4da');trace(voisins().dessines.filter(w=>w.h).flatMap(w=>w.ps),'#d3cfc6','#c2bdb2');
  for(const o of E.S.objs)if(o.kind==='arbre'){x.fillStyle='#8fae6a';x.beginPath();x.arc(...surPlan(o.pts[0]),ech*o.h*.25,0,7);x.fill()}
  trace(z.bat,'#5b606a');return c;
 }
 function dessinerPlan(){
  if(etat.onglet!=='reglages')return;const s=JSON.stringify([v.p,v.cap,v.focale,etat.format]);if(fond&&s===planVu)return;planVu=s;fond??=dessinerFond();cx.drawImage(fond,0,0);
  const a=surPlan(v.p),o=Math.atan(18*Math.min(1,FORMATS[etat.format])/v.focale),g=cx.createRadialGradient(...a,8,...a,120);g.addColorStop(0,'rgba(213,10,113,.6)');g.addColorStop(1,'rgba(213,10,113,.05)');cx.fillStyle=g;cx.beginPath();cx.moveTo(...a);cx.arc(...a,120,-v.cap-o,-v.cap+o);cx.fill();
  cx.fillStyle='#d50a71';cx.strokeStyle='#fff';cx.lineWidth=5;cx.beginPath();cx.arc(...a,12,0,7);cx.fill();cx.stroke();
 }
 let geste='';const surPl=e=>{const r=pl.getBoundingClientRect();return[(e.clientX-r.left)*600/r.width,(e.clientY-r.top)*420/r.height]};
 function agir(e){
  const s=surPl(e),a=surPlan(v.p);
  if(geste==='point'){const p=duPlan(s);if(possible(p)){v.p=p;bouge()}}
  else if(geste==='cap'){v.cap=Math.atan2(a[1]-s[1],s[0]-a[0]);bouge()}
 }
 pl.addEventListener('pointerdown',e=>{
  pl.setPointerCapture(e.pointerId);const s=surPl(e),d=lg(sub(s,surPlan(v.p)));geste=d<34?'point':d<130?'cap':'';
  if(geste==='cap')agir(e);else if(!geste){const p=duPlan(s);if(possible(p)){v.p=p;viser(p);bouge()}}
 });
 pl.addEventListener('pointermove',e=>{if(geste)agir(e)});for(const k of ['pointerup','pointercancel'])pl.addEventListener(k,()=>{geste=''});

 /* ---------- points de vue proposés ---------- */
 let propositions=[];
 function proposer(){propositions=terrain().lieux();$('pLieux').replaceChildren(...propositions.map(l=>{const b=document.createElement('button');b.textContent=l.nom;b.onclick=()=>aller(l.p,l.vers);return b}))}
 function aller(p,c){v.p=p.slice();viser(p);v.cap=vers(p,c);place=true;bouge();champs()}

 /* ---------- réglages ---------- */
 const heure=h=>`${Math.floor(h)} h ${String(Math.round(h%1*60)).padStart(2,'0')}`;
 const montrerOnglet=M.onglets('pOnglets',k=>{etat.onglet=k;planVu='';champs();dessinerPlan()});
 function champs(){
  $('pZ').value=v.z;$('pZt').textContent=v.z.toFixed(2).replace('.',',')+' m';$('pH').value=v.h;$('pHt').textContent=heure(v.h);$('pDroit').checked=v.droit;
  for(const g of qa('[data-reg]',pano)){const k=g.dataset.reg,x=String(k in v?v[k]:etat[k]);for(const b of g.children)b.setAttribute('aria-pressed',b.dataset.v===x)}
  for(const i of qa('[data-decor]',pano))i.checked=etat.decor[i.dataset.decor];
  for(const p of qa('[data-page]',pano))p.hidden=p.dataset.page!==etat.onglet;montrerOnglet(etat.onglet);
 }
 pano.addEventListener('click',e=>{
  const b=e.target.closest('[data-reg] button');if(!b)return;const r=b.parentNode.dataset.reg,x=b.dataset.v;
  if(r in v){v[r]=r==='nu'?x:+x;if(r==='h'||r==='nu')R.eclairer(v.h,v.nu)}else etat[r]=r==='taille'?+x:x;
  if(r==='format')mesurer();if(r!=='taille')bouge();champs();
 });
 $('pZ').oninput=e=>{v.z=+e.target.value;bouge();champs()};$('pH').oninput=e=>{v.h=+e.target.value;R.eclairer(v.h,v.nu);bouge();champs()};$('pDroit').onchange=e=>{v.droit=e.target.checked;bouge()};
 pano.addEventListener('change',e=>{const k=e.target.dataset?.decor;if(k){etat.decor[k]=e.target.checked;montrerDecor(k);bouge()}});
 $('pAide').textContent=matchMedia('(pointer:coarse)').matches?'Glisse pour regarder. Les flèches font marcher.':'Glisse pour regarder. Flèches ou ZQSD pour marcher, Maj pour aller plus vite.';

 /* Le point de vue et ses réglages, à garder ; et y revenir. */
 const lireVue=()=>({p:v.p.slice(),z:v.z,cap:Math.atan2(Math.sin(v.cap),Math.cos(v.cap)),tang:v.tang,focale:v.focale,droit:v.droit,h:v.h,nu:v.nu,format:etat.format,taille:etat.taille,decor:{...etat.decor}});
 function mettreVue(x){
  for(const k in v)v[k]=k==='p'?x.p.slice():x[k];etat.format=x.format;etat.taille=x.taille;Object.assign(etat.decor,x.decor);
  for(const k in etat.decor)montrerDecor(k);R.eclairer(v.h,v.nu);planVu='';mesurer();champs();
 }
 champs();
 window.Perspective={etat,v,FORMATS,ouvrir,fermer,basculer,phase,aller,bouge,mesurer,champs,heure,lireVue,mettreVue,libre,avance,image,propositions:()=>propositions,rang:()=>rang};
})();
