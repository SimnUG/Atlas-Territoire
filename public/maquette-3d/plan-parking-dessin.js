/* Le dessin d'un parking dans le plan 2D : places, rampes, poteaux, limite du terrain, élément choisi et aperçu de ce qui va être posé. */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.Plan2D,{esc,fr}=M,{P}=T,L=window.PlanProjet,S=window.PlanParking;
 const {add,sub,tour,lg,mil,dans}=window.MaquetteGeometrie;
 const n1=x=>Math.round(x*10)/10,pt=p=>{const q=T.ec(p);return n1(q[0])+' '+n1(q[1])},ch=ps=>ps.map(p=>'M'+p.map(pt).join('L')+'Z').join('');
 const deg=e=>e.rot+(e.epi||0);
 /* Du terrain au plan du niveau. */
 const ici=p=>tour(sub(p,T.plan.r.o),-T.plan.r.w);

 /* ---------- ce qui est sur le niveau ---------- */
 /* Les rampes du niveau affiché : celles qui en partent vers le haut, et celles qui arrivent du niveau d'en dessous. */
 const rampes=()=>{const r=P.rampes(T.plan,T.iv,T.objet());return[...r.propres.map(e=>({e,bas:true})),...r.dessous.map(e=>({e,bas:false}))]};
 const terrain=()=>M.projet.terrains().map(t=>t.pts.map(ici));
 /* Une rampe peut sortir du bâtiment, jamais du terrain. Sans terrain dessiné, rien ne l'arrête. */
 function dansTerrain(e){const t=terrain();return!t.length||S.coins(e).every(q=>t.some(c=>dans(q,c)||c.some((a,i)=>{const b=c[(i+1)%c.length],d=sub(b,a),k=Math.max(0,Math.min(1,((q[0]-a[0])*d[0]+(q[1]-a[1])*d[1])/(d[0]*d[0]+d[1]*d[1]||1)));return lg(sub(q,add(a,d,k)))<.02})))}
 /* Chaque place : comptée ou non, et pourquoi. Gardé tant que rien ne bouge. */
 let vu={k:null,r:null};
 function etats(){
  const n=T.niv(),allee=M.projet.dimensions().allee,k=JSON.stringify([n.murs,n.meubles,n.places,n.poteaux,T.contour(),allee,rampes().map(x=>x.e)]);
  if(vu.k!==k)vu={k,r:P.etats(T.plan,T.iv,T.objet(),allee)};return vu.r;
 }

 /* ---------- dessin ---------- */
 const pris=(k,id)=>T.sel&&(T.sel.k==='lot'?T.sel.l.some(x=>x.k===k&&x.id===id):T.sel.k===k&&T.sel.id===id)?' on':'';
 const etiquette=(e,t,l)=>{const q=T.ec(e.p);let w=-deg(e);w=((w%180)+180)%180;if(w>90)w-=180;return`<text transform="translate(${n1(q[0])} ${n1(q[1])}) rotate(${n1(w)})" y="4">${esc(t)}</text>`};
 function dPlace(e,etat,classe=''){
  const c=S.coins(e),mal=etat&&!etat.ok,nom=e.pmr?'Place PMR':'Place';
  return`<g class="place${e.pmr?' pmr':''}${mal?' mal':''}${classe||pris('place',e.id)}"${classe?'':` data-k="place" data-i="${e.id}"`}><path class="fond" d="${ch([c])}"/><path class="lignes" d="M${[c[3],c[0],c[1],c[2]].map(pt).join('L')}"/>${e.pmr&&T.vue.k*e.l>26?etiquette(e,'PMR'):''}${classe?'':`<title>${mal?nom+' non comptée. '+esc(etat.raison):nom+', '+fr(e.l)+' × '+fr(e.L)+' m'}</title>`}</g>`;
 }
 function dPoteau(e,classe=''){const g=Math.max(0,12-e.l*T.vue.k);return`<path class="poteau${classe||pris('poteau',e.id)}"${classe?'':` data-k="poteau" data-i="${e.id}"`} stroke-width="${n1(g)}" d="${ch([S.coins(e)])}"/>`}
 function dRampe({e,bas},classe=''){
  const c=S.coins(e),k=e.L/2,fl=[[0,-k+.6],[0,k-.6]].map(q=>add(e.p,tour(q,e.rot*Math.PI/180))),pointe=[-.5,.5].map(x=>add(e.p,tour([x,k-1.3],e.rot*Math.PI/180))),hors=!dansTerrain(e),texte=hors?'Rampe hors du terrain':'Rampe '+fr(e.pente,1)+' %'+(T.vue.k>9?', '+(bas?'monte au niveau du dessus':'descend au niveau du dessous'):'');
  const place=e.L*T.vue.k>texte.length*6.4+8;
  return`<g class="rampe${bas?'':' haut'}${hors?' mal':''}${classe||pris('rampe',e.id)}"${classe?'':` data-k="rampe" data-i="${e.id}"`}><path class="fond" d="${ch([c])}"/><path class="fleche" d="M${pt(fl[0])}L${pt(fl[1])}M${pt(pointe[0])}L${pt(fl[1])}L${pt(pointe[1])}"/>${place&&e.l*T.vue.k>20?etiquette({p:add(e.p,tour([-e.l*.27,0],e.rot*Math.PI/180)),rot:e.rot+90},texte):''}${classe?'':`<title>${texte}</title>`}</g>`;
 }
 /* Limite du terrain : jusqu'où une rampe peut aller. */
 T.dessinTerrain=()=>L.enParking(T.niv())&&(rampes().length||T.outil==='rampe')?`<path class="limite" d="${ch(terrain())}"/>`:'';
 /* Sous les murs : les rampes et les places. */
 T.dessinParking=()=>{
  const n=T.niv(),r=T.iv<=0?rampes():[];if(!L.enParking(n))return r.map(x=>dRampe(x)).join('');
  const e=etats();return r.map(x=>dRampe(x)).join('')+n.places.map(x=>dPlace(x,e.get(x.id))).join('');
 };
 /* Par-dessus les murs : les poteaux, l'aperçu et la poignée qui tourne. */
 T.dessinDessus=()=>{
  const n=T.niv();let h=L.enParking(n)?n.poteaux.map(e=>dPoteau(e)).join(''):'';const f=T.fantome;
  if(f)h+=(f.places||[]).map(e=>dPlace(e,e.etat,' essai')).join('')+(f.poteau?dPoteau(f.poteau,' essai'):'')+(f.rampe?dRampe({e:f.rampe,bas:true},' essai'):'')+(f.ligne?`<path class="regle" d="M${pt(f.ligne[0])}L${pt(f.ligne[1])}"/>`:'');
  for(const g of T.guides||[])h+=`<path class="guide" d="M${pt(g[0])}L${pt(g[1])}"/>`;
  const p=T.pivot?.();if(p){const a=T.ec(p.c),b=T.ec(p.q);h+=`<path class="regle" d="M${a.map(n1).join(' ')}L${b.map(n1).join(' ')}"/><g data-k="pivot"><circle class="zone" cx="${n1(b[0])}" cy="${n1(b[1])}" r="17"/><circle class="pt2" cx="${n1(b[0])}" cy="${n1(b[1])}" r="7"/><title>Tourner</title></g>`}
  return h;
 };
 Object.assign(T,{rampes,etats,dansTerrain,deg});
})();
