/* Le relief à l'écran : bouton « Terrain plat | Relief », chargement des altitudes, fiche du terrain et étiquettes. */
(function(){
 'use strict';
 const M=window.Maquette3D,R=M.relief,{$,fr,P}=M,Z=window.MaquetteRelief,G=window.MaquetteTerrain;
 const {sub,lg,uni,dot,cro}=window.MaquetteGeometrie,{etat:E,site,terrains,voisins}=M.projet;
 const li=(a,b)=>`<div><span>${a}</span><strong>${b}</strong></div>`,alti=z=>fr(z,2)+' m',m3=v=>fr(Math.round(v),0)+' m³';

 /* ---------- la barre posée sur la scène ---------- */
 const barre=document.createElement('div');barre.className='r-barre';
 barre.innerHTML='<div class="seg" role="group" aria-label="Terrain"><button id="r_plat">Terrain plat</button><button id="r_relief">Relief</button></div><button class="r-bt" id="r_coupe" aria-pressed="false">Coupe</button><p id="r_mots" role="status"></p>';
 $('scene').append(barre);barre.addEventListener('pointerdown',e=>e.stopPropagation());
 $('r_plat').onclick=()=>basculer(false);$('r_relief').onclick=()=>basculer(true);
 /* voulu : le relief est demandé, mais ses altitudes ne sont pas encore là. etat : « chargement », « panne », ou rien. */
 let voulu=false,etat='',pret=false,encours=null;
 const reel=()=>!!site().id;
 async function basculer(v){
  voulu=v;if(R.actif()===v){if(!v&&E.S.relief)M.projet.montrerRelief(false);else M.maj();return}
  if(v&&!R.complet()){
   if(!await charger()||!voulu)return; // refus déjà écrit à l'écran, ou « Terrain plat » choisi entre-temps
  }
  M.projet.montrerRelief(v);M.viserHauteur();M.maj();
 }
 M.montrerRelief=basculer;

 /* ---------- les altitudes ---------- */
 const PANNE='Le relief n’a pas pu être chargé. La maquette reste utilisable en terrain plat.',MANQUE='Altitudes indisponibles ici : le terrain reste plat.',MARGE=5; // mètres où les deux trames se raccordent
 /* Ce qu'il faut demander à l'IGN, ou null : le terrain est déjà couvert par ses points les plus fins. */
 function besoin(){
  const s=site(),t=terrains();if(!s.id||s.perdu||!s.centre||!t.length)return null;
  const c=Z.cadres(t.map(o=>o.pts),voisins().dessines),sol=R.sol();if(!sol)return c;
  const [a,b,d,e]=sol.fin,[x0,y0,x1,y1]=c.terrain;return x0>=a+MARGE&&y0>=b+MARGE&&x1<=d-MARGE&&y1<=e-MARGE?null:c;
 }
 /* Rend true si toutes les altitudes du terrain sont là. Une seule demande à la fois. */
 function charger(){
  return encours??=(async()=>{
   etat='chargement';M.majRelief();
   try{
    const s=site();if(s.perdu||!s.centre)throw Error('parcelles');
    // Une maquette d'avant le relief n'a pas gardé l'altitude des toits voisins.
    if(s.voisins.some(v=>v.h)&&!s.voisins.some(v=>v.toit!==undefined))await M.chargerBatiments(true);
    for(let i=0,c;i<4&&(c=besoin());i++){
     const deg=G.enDegres(s.centre),rect=([a,b,d,e])=>[...deg([a,b]),...deg([d,e])].map(x=>x.toFixed(6)).join(',');
     const r=await fetch('/api/maquette-3d/relief?'+new URLSearchParams({emprise:rect(c.tout),terrain:rect(c.terrain)}),{signal:AbortSignal.timeout(40000)}),d=await r.json();
     if(!r.ok)throw Error(d.erreur);if(site()!==s)return false;
     M.projet.poserRelief(s.id,Z.preparer(d,G.repere(s.centre),c.terrain));
     if(!R.sol())throw Error('altitudes');
    }
    etat='';return R.complet();
   }catch{etat='panne';return false}
   finally{encours=null;M.maj();window.Plan2D.niveler()}
  })();
 }
 /* À l'ouverture, après les bâtiments voisins : seulement si la maquette montre le relief. */
 M.chargerRelief=async()=>{pret=true;if(E.S.relief&&reel()&&besoin())await charger()};
 /* Le terrain s'est agrandi au-delà des points fins : les redemander, une fois le choix des parcelles posé. */
 let attente=0;
 function suivre(){
  if(!pret||!E.S.relief||encours||etat==='panne'||!besoin()){clearTimeout(attente);attente=0;return}
  attente||=setTimeout(()=>{attente=0;if(besoin())charger()},700);
 }

 /* ---------- la fiche du terrain et les sources ---------- */
 M.ficheTerrain=o=>{if(!R.actif())return'';const t=R.terrain(o.pts);return li('Point haut',alti(t.haut))+li('Point bas',alti(t.bas))+li('Dénivelé',fr(t.haut-t.bas)+' m')+li('Pente moyenne',fr(t.pente,1)+' %')+(t.pente<.05?'':li('Descend vers',M.versLe(t.descend)))+li('Surface le long de la pente',fr(t.reelle,0)+' m²')};
 M.noteTerrain=()=>R.actif()?'<p class="note">Altitudes de l’IGN, en mètres au-dessus du niveau de la mer. Le projet garde la surface à plat, celle du cadastre.</p>':'';
 M.sourceRelief=()=>{const s=R.actif()&&R.sol();return s?`Altitudes : RGE ALTI de l’IGN, un point tous les ${fr(s.ecart,1)} m au plus sur le terrain${s.espace?', écartés car le terrain est très grand':''}.`:''};

 /* ---------- étiquettes d'altitude ---------- */
 /* Les vrais coins d'un terrain : là où le contour tourne, assez loin l'un de l'autre. */
 const coins=p=>{const r=[];p.forEach((a,i)=>{const u=uni(sub(a,p[(i-1+p.length)%p.length])),v=uni(sub(p[(i+1)%p.length],a));if(Math.abs(Math.atan2(cro(u,v),dot(u,v)))>.35&&!r.some(b=>lg(sub(a,b))<5))r.push(a)});return r};
 const ECART=62; // points d'écran entre deux étiquettes : de loin, un contour compliqué n'en garde que quelques-unes
 M.etiquettesRelief=lab=>{
  if(!R.actif()||M.perspective||!$('c_alt').checked)return;
  for(const t of terrains()){const vus=[];for(const a of coins(t.pts)){const q=P(a,R.hauteur(a));if(!q[2]||vus.some(b=>Math.hypot(b[0]-q[0],b[1]-q[1])<ECART))continue;vus.push(q);lab(q[0],q[1]+15,'alt. '+fr(R.alt(a),1)+' m','alt',null)}}
 };

 /* ---------- mise à jour ---------- */
 M.majRelief=()=>{
  const v=R.actif(),r=$('r_relief'),mots=$('r_mots'),g=v&&R.plusGrand(),attendu=!v&&(voulu||E.S.relief)&&reel();
  $('r_plat').setAttribute('aria-pressed',!v);r.setAttribute('aria-pressed',v);
  r.disabled=!reel()||!terrains().length;r.title=!reel()?'L’exemple est un terrain fictif : il n’a pas d’altitudes.':r.disabled?'Choisir d’abord un terrain.':'';$('r_coupe').disabled=r.disabled;$('r_coupe').title=r.title;
  let t='';
  if(g){const i=R.terrain(g.pts);t=`Dénivelé <b>${fr(i.haut-i.bas,1)} m</b> · Pente <b>${fr(i.pente,1)} %</b>`+(i.pente<.05?'':` vers ${M.versLe(i.descend)}`)}
  else if(etat==='chargement')t='Chargement des altitudes…';
  else if(attendu&&etat==='panne')t=PANNE;
  else if(attendu&&R.sol()&&!R.complet()&&!besoin())t=MANQUE;
  if(mots.innerHTML!==t)mots.innerHTML=t;mots.hidden=!t;
  document.querySelector('.app').classList.toggle('en-relief',v);M.majCoupe();suivre();
 };
 M.versLe=c=>(/^[aeo]/.test(c)?'l’':'le ')+c;
 Object.assign(M,{ecrits:{li,alti,m3},barreRelief:barre});
})();
