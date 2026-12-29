/* Atlas · page d'accueil : le nom, les trois onglets, et une fenêtre de navigateur qui montre l'outil désigné.
 * Demande de Simon du 28 décembre 2026 : elle remplace l'atelier illustré et son personnage.
 * Dans chaque fenêtre, un petit film de l'outil en train de servir (/accueil/, projet et fiches d'exemple). */
(()=>{
'use strict';
if(customElements.get('atlas-accueil'))return;
/* Dans l'ordre de l'écran. objet : le nom que atlas-ouverture.js utilise. */
const OUTILS=[
 {objet:'chart',nom:'etude',titre:'Étude de marché',couleur:'#00608f',phrase:'La commune, le marché et le quartier d’une adresse',
  icone:'<path d="M3 3v16a2 2 0 0 0 2 2h16 M18 17V9 M13 17V5 M8 17v-3"/>'},
 {objet:'phone',nom:'contacts',titre:'Contacts',couleur:'#c03f2b',phrase:'Vos interlocuteurs en Loire-Atlantique et en Vendée',
  icone:'<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>'},
 {objet:'model',nom:'maquette',titre:'Maquette 3D',couleur:'#17784a',phrase:'Le terrain et le bâtiment en volume',
  icone:'<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z M0 0m3.3 7 8.7 5 8.7-5 M12 22V12"/>'}
];
const trait='fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
const picto=d=>`<svg viewBox="0 0 24 24" ${trait}>${d}</svg>`;
const onglet=o=>`<a class="tab" tabindex="0" data-action="${o.objet}" style="--o:${o.couleur}"><span class="case"><svg aria-hidden="true" class="symbol" viewBox="0 0 24 24" ${trait}>${o.icone}</svg></span><span class="nom">${o.titre}<small>${o.phrase}</small></span></a>`;
const fenetre=o=>`<div class="fenetre" data-action="${o.objet}" style="--o:${o.couleur}">
 <div class="barre"><span class="pastilles"><i></i><i></i><i></i></span>
  <span class="gauche">${picto('<rect x="3" y="4.500" width="18" height="15" rx="3"/><path d="M9 4.500v15"/>')}${picto('<path d="m15 5-7 7 7 7"/>')}${picto('<path d="m9 5 7 7-7 7"/>')}</span>
  <span class="adresse">${picto('<rect x="5" y="10.500" width="14" height="9.500" rx="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>')}<b>Atlas · ${o.titre}</b></span>
  <span class="droite">${picto('<path d="M12 15V3M8 6.500 12 3l4 3.500M7 10H5v11h14V10h-2"/>')}${picto('<path d="M12 4v16M4 12h16"/>')}${picto('<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 4.500H6.500a2 2 0 0 0-2 2V16"/>')}</span></div>
 <div class="page"><img alt="" decoding="sync"><video muted loop playsinline disablepictureinpicture preload="auto" tabindex="-1"></video></div></div>`;
const STYLE=`
:host{display:block;width:100%;color:#0f2837;font:400 16px/1.3 "DM Sans",Arial,sans-serif;text-align:left;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%;-webkit-tap-highlight-color:transparent}
:host([hidden]){display:none}
*,*::before{box-sizing:border-box}
.cadre{--line:#1e37473f;display:grid;place-items:center;container-type:size;height:100vh;height:100svh;min-height:320px;overflow:hidden;background:#fff}
.layout{--ratio:1.6;--barre:clamp(26px,2.9cqw,44px);display:grid;grid-template-columns:34% 66%;align-items:center;width:min(100%,198cqh);height:100%}
aside{justify-self:end;width:80%}
h1{position:relative;width:max-content;margin:0 0 .32em -.035em;font:400 min(10cqw,16cqh)/.98 AtlasTitre,Georgia,serif;letter-spacing:-.083em}
h1 svg{position:absolute;color:#003f60;right:-.43em;top:.045em;width:.35em;height:.35em}
svg{display:block}
nav{display:grid;gap:min(1cqw,1.6cqh)}
.tab{display:flex;align-items:center;gap:min(1.35cqw,2.3cqh);min-height:max(56px,11.4cqh);padding:min(1cqw,1.6cqh) min(1.4cqw,2.2cqh);border-radius:min(1.4cqw,20px);background:color-mix(in srgb,var(--o) 8%,#fff);color:inherit;text-decoration:none;cursor:pointer;touch-action:manipulation;transition:background .2s,color .2s}
.tab.active{background:var(--o);color:#fff}
.tab:focus-visible{outline:3px solid #0f2837;outline-offset:3px}
.case{flex:none;display:grid;place-items:center;width:max(38px,min(3.75cqw,6.6cqh));aspect-ratio:1;border-radius:28%;background:var(--o);color:#fff;transition:background .2s,color .2s}
.tab.active .case{background:#fff;color:var(--o)}
.symbol{width:50%;height:50%;stroke-width:2;transition:transform .25s}.tab.active .symbol{transform:scale(1.08)}
.nom{min-width:0;font-size:max(16px,min(1.5cqw,2.9cqh));font-weight:600;line-height:1.2;letter-spacing:-.03em}
.nom small{display:block;margin-top:.25em;font-size:max(12.5px,.68em);font-weight:400;line-height:1.35;letter-spacing:-.01em}

/* La fenêtre. Sa page a les proportions de l'écran : à l'ouverture d'un outil, elle grandit jusqu'à le remplir exactement. */
.place{--l:min(58cqw,(86cqh - var(--barre))*var(--ratio));position:relative;justify-self:center;width:var(--l);height:calc(var(--l)/var(--ratio) + var(--barre))}
.fenetre{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;border-radius:12px;background:#fff;cursor:pointer;visibility:hidden;opacity:0;transform:scale(.95);transform-origin:0 var(--depart,50%);box-shadow:0 0 0 1px #0000001f,0 2px 6px #00000014,0 34px 80px -18px #0117254d;transition:transform .28s cubic-bezier(.4,0,.7,.3),opacity .22s,visibility 0s .28s}
/* Elle sort de l'onglet désigné. */
.fenetre.ouverte{z-index:2;visibility:visible;opacity:1;transform:none;animation:ouvrir .56s cubic-bezier(.2,1.12,.32,1);transition:none}
@keyframes ouvrir{from{opacity:0;transform:translateX(-7%) scale(.55)}45%{opacity:1}}
.barre{flex:none;display:flex;align-items:center;gap:calc(var(--barre)*.4);height:var(--barre);padding:0 calc(var(--barre)*.42);background:var(--o);color:#fff}
.barre>*{display:flex;align-items:center}
.pastilles{gap:calc(var(--barre)*.18);padding:calc(var(--barre)*.13) calc(var(--barre)*.18);border-radius:99px;background:#fff}.pastilles i{width:calc(var(--barre)*.28);aspect-ratio:1;border-radius:50%;background:#ff5f57;box-shadow:inset 0 0 0 .5px #0003}.pastilles i:nth-child(2){background:#febc2e}.pastilles i:nth-child(3){background:#28c840}
.gauche,.droite{gap:calc(var(--barre)*.34)}.barre svg{width:calc(var(--barre)*.4);height:calc(var(--barre)*.4);stroke-width:1.7}.gauche svg:last-child{opacity:.45}
.adresse{flex:0 1 46%;min-width:0;margin:0 auto;justify-content:center;gap:.4em;height:64%;padding:0 .8em;border-radius:7px;background:#ffffff2e;color:#fff;font-size:calc(var(--barre)*.31)}
.adresse b{font-weight:500;letter-spacing:-.01em;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.adresse svg{flex:none;width:1em;height:1em;stroke-width:2}
.page{position:relative;flex:1;min-height:0;background:#fff}.page img,.page video{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover;object-position:top}.page img:not([src]),.page video:not(.joue){visibility:hidden}
@container (max-width:970px){aside{width:86%}.nom{font-size:clamp(13px,1.96cqw,17px)}}
@container (max-width:620px){aside{width:92%}.tab{gap:7px}.nom small{display:none}}
@container (max-aspect-ratio:1/1){
 .layout{--ratio:1.5;--barre:clamp(26px,5cqw,40px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4.5cqh;padding:max(10px,env(safe-area-inset-top)) 0 max(12px,env(safe-area-inset-bottom))}
 aside{display:contents}
 h1{order:1;font-size:min(15.5cqw,8.5cqh);margin:0 .12em 0 0}
 .place{--l:min(91cqw,66cqh);order:2;align-self:center;flex:none}.fenetre{transform-origin:50% 100%;box-shadow:0 0 0 1px #0000001f,0 10px 24px -8px #01172533}
 nav{order:3;display:grid;grid-template-columns:1.25fr .88fr 1.07fr;gap:6px;width:min(94%,70cqh);border:0}
 .tab{flex-direction:column;justify-content:center;gap:7px;min-height:clamp(58px,9.5cqh,110px);text-align:center}
 .nom{font-size:clamp(12px,min(3.35cqw,2.4cqh),22px)}.nom small{display:none}
}
@media (prefers-reduced-motion:reduce){*,*::before{transition:none!important;animation:none!important}.tab.active .symbol{transform:none}}`;
const BOUSSOLE='<svg viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(13 24 24)" stroke="currentColor" fill="none"><circle cx="24" cy="24" r="15" stroke-width="1.5"/><path d="M24 1L28 21 45 24 28 27 24 47 20 27 3 24 20 21Z" fill="currentColor" stroke-width="1.4"/><circle cx="24" cy="24" r="2.55" fill="#fff" stroke="none"/></g></svg>';

const calme=matchMedia('(prefers-reduced-motion:reduce)');

/* Seules les adresses web sont acceptées. */
function destination(v){try{const u=new URL(v,document.baseURI);return v&&/^https?:$/.test(u.protocol)?u.href:''}catch{return''}}

class AtlasAccueil extends HTMLElement{
 static get observedAttributes(){return OUTILS.map(o=>o.nom+'-url')}
 constructor(){
  super();
  const ombre=this.attachShadow({mode:'open'});
  ombre.innerHTML=`<style>${STYLE}</style><div class="cadre"><div class="layout"><aside><h1>Atlas${BOUSSOLE}</h1><nav aria-label="Outils d’Atlas">${OUTILS.map(onglet).join('')}</nav></aside><div class="place" aria-hidden="true">${OUTILS.map(fenetre).join('')}</div></div></div>`;
  this.tabs=[...ombre.querySelectorAll('.tab')];this.fenetres=[...ombre.querySelectorAll('.fenetre')];
  this.place=ombre.querySelector('.place');this.layout=ombre.querySelector('.layout');this.wanted='';
  this.films=this.fenetres.map(f=>f.querySelector('video'));
  // Le film ne recouvre son image qu'une fois lancé : la fenêtre n'est jamais vide, même sans film.
  for(const v of this.films){v.muted=true;v.addEventListener('playing',()=>v.classList.add('joue'))}
  for(const t of this.tabs){
   const n=t.dataset.action;
   t.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')this.select(n)});
   t.addEventListener('focus',()=>{if(t.matches(':focus-visible'))this.select(n)});
   t.addEventListener('click',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    this.select(n);
    if(!this.dispatchEvent(new CustomEvent('atlas:ouvrir',{detail:{outil:OUTILS.find(o=>o.objet===n).nom,url:t.href},bubbles:true,composed:true,cancelable:true})))e.preventDefault();
   });
  }
  // Un clic dans la fenêtre vaut un clic sur son onglet.
  for(const f of this.fenetres)f.addEventListener('click',()=>this.tabs.find(t=>t.dataset.action===f.dataset.action).click());
  this.proportions=()=>this.layout.style.setProperty('--ratio',innerWidth>innerHeight?Math.min(2,Math.max(1.5,innerWidth/innerHeight)).toFixed(4):'');
 }
 connectedCallback(){
  this.proportions();addEventListener('resize',this.proportions);this.liens();
  // Les trois images sont préparées d'avance : une fenêtre ne s'ouvre jamais vide.
  const pretes=this.fenetres.map((f,i)=>{const m=f.querySelector('img');m.src=`/accueil/${OUTILS[i].nom}${calme.matches?'':'-debut'}.webp`;return m.decode()});
  pretes.forEach(p=>p.catch(()=>{}));
  // La première fenêtre s'ouvre d'elle-même, dès que son image est prête.
  const premier=()=>{if(!this.wanted&&this.isConnected)this.select(OUTILS[0].objet)};
  pretes[0].then(premier,premier);
  // Les deux autres films attendent que le premier soit chargé.
  this.films[0].addEventListener('canplaythrough',()=>this.films.forEach(v=>this.charger(v)),{once:true});
 }
 disconnectedCallback(){removeEventListener('resize',this.proportions)}
 attributeChangedCallback(){this.liens()}
 liens(){OUTILS.forEach((o,i)=>{const u=destination(this.getAttribute(o.nom+'-url'));u?this.tabs[i].setAttribute('href',u):this.tabs[i].removeAttribute('href')})}
 select(n){
  if(this.wanted===n)return;this.wanted=n;
  for(const t of this.tabs)t.classList.toggle('active',t.dataset.action===n);
  const t=this.tabs.find(t=>t.dataset.action===n),a=t.getBoundingClientRect(),b=this.place.getBoundingClientRect();
  for(const f of this.fenetres){
   const oui=f.dataset.action===n;
   if(oui&&innerWidth>innerHeight)f.style.setProperty('--depart',a.top+a.height/2-b.top+'px');
   f.classList.toggle('ouverte',oui);
  }
  this.jouer();
 }
 charger(v){
  if(calme.matches||v.firstChild)return;
  for(const type of ['mp4','webm']){const s=document.createElement('source');s.src=`/accueil/${OUTILS[this.films.indexOf(v)].nom}.${type}`;s.type='video/'+type;v.append(s)}
  v.load();
 }
 /* Le film de la fenêtre ouverte reprend du début, les autres s'arrêtent. */
 jouer(){
  this.films.forEach((v,i)=>{
   if(OUTILS[i].objet!==this.wanted||calme.matches)return v.pause();
   this.charger(v);if(v.currentTime)v.currentTime=0;v.play().catch(()=>{}); // refusé par le navigateur : l'image reste
  });
 }
 arreter(){this.films.forEach(v=>v.pause())}
 /* La page montrée dans la fenêtre, à l'écran et au repos : c'est de là qu'un outil s'ouvre. */
 cadrePage(){const r=this.place.getBoundingClientRect(),h=this.fenetres[0].firstElementChild.offsetHeight;return{x:r.left,y:r.top+h,l:r.width,h:r.height-h}}
}
customElements.define('atlas-accueil',AtlasAccueil);
})();
