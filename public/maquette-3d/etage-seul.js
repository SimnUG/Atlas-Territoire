/* Un seul étage à l'écran (road book 9, partie 6) : le double-clic qui le choisit, sa mise en couleur et sa fiche. */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.THREE,K=window.MaquetteCalculs,H=window.MaquetteEtages,{$,fr,A,V,oeil}=M,R=M.relief;
 const G=window.MaquetteGeometrie,{add,sub,lg,mil,pied,dans,surface,morceaux}=G,{lettre,lire}=window.MaquetteProjet;
 const {etat:E,plans:P,etage,choisirEtage,contourNiveau,contourCommun,modifiables,tirerEtage,memeSorte}=M.projet;
 const nom=(o,i)=>R.nomNiveau(o,i),SEUL=' Double-cliquer sur un étage pour le modifier seul.';
 M.aideEtage=()=>{const e=etage();return e?'Tirer ou pousser une façade, un coin ou un « + » : seul cet étage bouge. Échap ou « Tout le bâtiment » pour finir.':SEUL};
 /* Hauteurs du plancher et du plafond de l'étage i, à l'écran. */
 const altitudes=(o,i)=>{const p=R.pied(o),bas=i<o.n?p+(i?o.h1+(i-1)*o.h:0):p+K.hautMur(o)+(i-o.n)*o.h;return[bas,bas+(i?o.h:o.h1)]};
 M.hautEtage=(o,i)=>altitudes(o,i)[1];

 /* ---------- quel étage est sous le curseur ---------- */
 /* t : ce que la scène a trouvé, sur le bâtiment o. Le point touché est rentré de quelques centimètres dans le volume : dessus, dessous ou façade, c'est toujours l'étage qui porte cette face.
  * Rend {i, m}, ou {non : pourquoi ce niveau garde son contour}. */
 function etageSous(t,o){
  const n=t.face?t.face.normal.clone().transformDirection(t.object.matrixWorld):new T.Vector3(),q=t.point.clone().addScaledVector(n,-.06),a=[q.x,-q.z],z=q.y-R.pied(o);
  if(z<0)return{non:'Le rez-de-jardin et les sous-sols gardent leur contour.'};
  const mur=K.hautMur(o),l=modifiables(o);let i=z<o.h1?0:z<mur?1+Math.floor((z-o.h1)/o.h):o.n+Math.floor((z-mur)/o.h);
  if(o.toit==='pente'&&z>mur)return{non:'Les combles gardent leur contour : modifier le dernier étage.'};
  i=Math.min(i,l.length-1);
  // La dalle d'un balcon est sous le plancher de son étage.
  const dehors=!G.dedans(a,contourNiveau(o,i)),fin=altitudes(o,i)[1]-R.pied(o);if(dehors&&fin-z<.3&&l.includes(i+1)&&Math.abs(n.y)<.5)i++;
  const ps=morceaux(contourNiveau(o,i)),loin=p=>dans(a,p)?0:Math.min(...p.map((b,k)=>{const c=p[(k+1)%p.length],f=pied(a,b,c);return lg(sub(a,add(b,sub(c,b),Math.max(0,Math.min(1,f.t)))))}));
  return{i,m:ps.reduce((m,p,k)=>loin(p)<loin(ps[m])?k:m,0)};
 }
 /* Double-clic sur le bâtiment o. */
 M.entrerEtage=(t,o)=>{
  if(oeil.mode==='plan')return;const e=etageSous(t,o);liste=false;
  if(e.non){E.etage=null;M.maj();$('aide').textContent=e.non;return}
  choisirEtage(o,e.i,e.m);M.maj();
 };
 M.sortirEtage=()=>{if(!E.etage)return false;E.etage=null;liste=false;M.maj();return true};

 /* ---------- en couleur dans la scène ---------- */
 /* L'étage choisi s'éclaire en rose ; les matières du reste du bâtiment pâlissent. */
 const pales=new Map(),clair=T&&new T.Color(0xdcd9d5);
 M.palir=m=>{if(!pales.has(m)){const c=m.clone();c.color.lerp(clair,.6);if(c.emissive)c.emissive.lerp(clair,.12);pales.set(m,c)}return pales.get(m)};
 M.etageDe=o=>{const e=etage();return e&&e.o===o?e:null};
 M.eclairer=o=>{
  const e=M.etageDe(o);if(!e)return;const [bas,haut]=altitudes(o,e.i),d=window.MaquetteSeparer;
  for(const [k,p] of morceaux(contourNiveau(o,e.i)).entries()){
   const q=d.ecarter(p,()=>.05),m=M._.bloc(q,bas-.02,haut-bas+.04,0x17784a,{id:o.id});Object.assign(m.material,{transparent:true,opacity:k===e.m?.42:.24,depthWrite:false});m.castShadow=m.receiveShadow=false;m.renderOrder=2;
   M._.traits([...M._.boucle2(q,bas),...M._.boucle2(q,haut),...q.flatMap(a=>[V(a[0],a[1],bas),V(a[0],a[1],haut)])],0x17784a);
  }
 };

 /* ---------- tirer, pousser, saisir ---------- */
 M.tirerEtage=p=>{const e=etage();return e?tirerEtage(e.o,e.i,e.m,p):false};
 const morceau=e=>morceaux(contourNiveau(e.o,e.i))[e.m];M.contourEtage=()=>{const e=etage();return e&&morceau(e)};
 /* Donner la longueur x au côté k de l'étage. Rend false, ou une phrase, si c'est impossible. */
 M.longueurEtage=(k,x)=>{const e=etage();if(!e||x===null||x<G.COTE_MIN)return false;const p=M.projet.mesurer(morceau(e),k,x,M.projet.voisines(e.o).flatMap(v=>morceaux(contourNiveau(v.o,Math.min(e.i,v.o.n-1)))));if(!p)return E.angles?false:M.projet.SEUL;const r=M.tirerEtage(p);return r===null?true:r};
 /* Ce qu'il faut dire après un geste : un étage qui ne tenait plus sur rien. */
 M.direRepris=()=>{if(E.repris.length)$('aide').textContent=E.repris.join(', ')+(E.repris.length>1?' ont repris':' a repris')+' le contour du bâtiment : '+(E.repris.length>1?'ils ne tenaient':'il ne tenait')+' plus sur rien.'};

 /* ---------- la fiche ---------- */
 let liste=false;
 const li=(a,b)=>`<div><span>${a}</span><strong>${b}</strong></div>`;
 const GARDE='La forme du bâtiment a trop changé : cet étage a gardé son contour.';
 /* Ce que le plan 2D de l'étage a perdu, en phrases. */
 M.ditsEtage=(d,court)=>[d.escalier?'L’escalier dépasse de cet étage.':'',...(court&&d.coupes.length?[(d.coupes.length>1?'Logements ':'Logement ')+d.coupes.map(c=>c.nom).join(', ')+(d.coupes.length>1?' coupés.':' coupé.')]:d.coupes.map(c=>`Logement ${c.nom} coupé\u00a0: ${fr(c.avant,1)} m² avant, ${fr(c.reste,1)} m² maintenant.`)),d.retires.length?(d.retires.length>1?'Logements ':'Logement ')+d.retires.join(', ')+' hors de cet étage.':'',
  (l=>l.length?'Hors de cet étage\u00a0: '+l.join(', ')+'.':'')([['murs','mur','murs'],['ouvertures','fenêtre ou porte','fenêtres ou portes'],['balcons','balcon','balcons'],['meubles','meuble','meubles'],['places','place','places']].filter(([k])=>d[k]).map(([k,un,plus])=>d[k]+' '+(d[k]>1?plus:un)))].filter(Boolean).map(window.Maquette3D.esc).join(' ');
 function duPlan(o,i){
  if(M.enGeste?.())return'';const u=M.projet.unites().find(u=>u===o||u.parts?.includes(o)),v=u&&P.garde(u)&&P.vue(P.active,u),d=v&&(v.dits||[]).concat(v.p.dits||[]).find(d=>d.i===i);return d?`<p class="alerte">Plan 2D. ${M.ditsEtage(d)}</p>`:'';
 }
 M.ficheEtage=()=>{
  const e=etage(),{o,i,m}=e,c=contourNiveau(o,i),p=morceau(e),base=contourCommun(o,i),bouge=H.ecarts(base,c),cle=K.cleNiveau(o,i),vu=M.projet.info(o),ligne=K.etages(o,M.projet.ratio(),vu)[i];let de=0;morceaux(c).forEach((q,k)=>{if(k<m)de+=q.length});
  const sous=i?H.porteAFaux(c,contourNiveau(o,i-1)):0,autres=memeSorte(o,i);
  return`<h3 class="etage-nom">${nom(o,i)}</h3>`+(o.propres?.[cle]?.fixe?`<p class="alerte">${GARDE}</p>`:'')+duPlan(o,i)
   +'<div class="res">'+li('Surface de l’étage',fr(surface(c),1)+' m²')+(ligne?li('Surface de plancher',K.enM2(ligne.plancher)):'')+'</div>'
   +(bouge.length?'<ul class="bouge">'+bouge.map(b=>`<li>Façade ${lettre(b.j)} : ${b.d>0?'avancée':'reculée'} de ${fr(Math.abs(b.d))} m</li>`).join('')+'</ul>':o.propres?.[cle]?'<p class="note">Contour propre à cet étage.</p>':'<p class="note">Même contour que le bâtiment.</p>')
   +(sous>.02?`<p class="note">Porte-à-faux : ${fr(sous)} m</p>`:'')
   +'<h3>Longueur des côtés, en mètres</h3><div class="cotes">'+p.map((a,k)=>`<label for="e${k}">${lettre(de+k)}<input class="champ" id="e${k}" data-cote="${k}" inputmode="decimal" autocomplete="off" value="${fr(lg(sub(p[(k+1)%p.length],a)))}"></label>`).join('')+'</div>'+M.garderAngles()
   +`<div class="act"><button id="e_reprendre"${o.propres?.[cle]?'':' disabled'}>Reprendre le contour du bâtiment</button><button id="e_aussi" aria-expanded="${liste}"${autres.length?'':' disabled'}>Appliquer aussi à…</button></div>`
   +(liste&&autres.length?'<fieldset class="aussi"><legend>Donner ce contour à</legend>'+autres.map(k=>`<label class="r-case"><input type="checkbox" value="${k}">${nom(o,k)}</label>`).join('')+'<div class="act"><button id="e_appliquer" class="rose">Appliquer</button></div></fieldset>':'')
   +'<div class="act fin"><button id="e_tout">Tout le bâtiment</button></div>';
 };
 /* Dans l'onglet « Volume » : les étages qui ont leur contour, et ceux qui n'ont pas pu suivre le bâtiment. */
 M.ligneEtages=o=>{
  const l=K.modifies(o);if(!l.length)return'';const fixes=l.filter(i=>o.propres[K.cleNiveau(o,i)].fixe).map(i=>nom(o,i));
  return`<p class="note" id="propres">Contour propre : ${l.map(i=>nom(o,i)).join(', ')}</p>`+(fixes.length?`<p class="alerte">${fixes.join(', ')} : contour gardé, la forme du bâtiment a trop changé.</p>`:'');
 };
 const dire=r=>{if(typeof r==='string')$('aide').textContent=r;else if(r===false)$('aide').textContent='Cette valeur n\'est pas possible ici. L\'ancienne est conservée.'};
 $('props').addEventListener('change',e=>{const k=e.target.dataset.cote;if(k===undefined)return;e.stopImmediatePropagation();const r=M.longueurEtage(+k,lire(e.target.value));if(M.projet.conclure())dire(r)},true);
 $('props').addEventListener('click',e=>{
  const id=e.target.closest('button')?.id,s=etage();if(!s||!id?.startsWith('e_'))return;
  if(id==='e_tout'){M.sortirEtage();return}
  if(id==='e_aussi'){liste=!liste;M.panneau();return}
  if(id==='e_reprendre'){const r=M.projet.reprendreContour(s.o,s.i);dire(r);return}
  if(id==='e_appliquer'){const l=[...$('props').querySelectorAll('.aussi input:checked')].map(x=>+x.value);if(!l.length){$('aide').textContent='Cocher au moins un étage.';return}
   const r=M.projet.appliquerAussi(s.o,s.i,l);if(r===null){liste=false;M.panneau()}dire(r)}
 });
})();
