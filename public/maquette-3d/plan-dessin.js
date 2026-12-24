/* Le dessin du plan : murs, pièces, ouvertures, mobilier, cotes et étiquettes, en SVG. */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.Plan2D,{$,fr,esc}=M,C=window.PlanCalculs;
 const {add,sub,dot,cro,lg,uni,mil,morceaux}=window.MaquetteGeometrie,{EPAIS,MEUBLES,sens,long,surMur}=C,{enM2}=window.MaquetteCalculs;
 const {vue,niv,contour,murDe}=T,svg=$('plan'),scene=$('scene2d');
 const COULEURS=['#4c8dd6','#e09a3e','#4fa56a','#b07cc6','#d66a6a','#2fa3a3','#b9a22c','#7d86d8','#cc78a6','#8a9b3f'];
 const couleur=l=>{const i=niv().logements.findIndex(x=>x.id===l);return i<0?null:COULEURS[i%COULEURS.length]};
 const logement=l=>C.logement(l,niv(),T.lu);
 const exterieur=()=>T.nomNiveau().startsWith('Attique')?'Terrasse':'Balcon'; // en attique, le retrait devient une terrasse

 /* ---------- du plan à l'écran ---------- */
 const ec=p=>[vue.x+p[0]*vue.k,vue.y-p[1]*vue.k],pl=q=>[(q[0]-vue.x)/vue.k,(vue.y-q[1])/vue.k];
 const n1=x=>Math.round(x*10)/10,pt=p=>{const q=ec(p);return n1(q[0])+' '+n1(q[1])},ch=ps=>ps.map(p=>'M'+p.map(pt).join('L')+'Z').join('');
 const cadre=ps=>{const x=ps.map(p=>p[0]),y=ps.map(p=>p[1]);return[Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)]};
 /* Tout voir : le plan se met à côté de la pile des niveaux, ou au-dessous, là où il est le plus grand. */
 function cadrer(){
  const [x0,x1,y0,y1]=cadre([...morceaux(contour()),...T.rampes().map(x=>window.PlanParking.coins(x.e))].flat()),r=scene.getBoundingClientRect(),petit=r.width<700,mg=petit?46:78,bas=petit?80:44,pile=$('etages');
  const places=[[pile.offsetLeft+pile.offsetWidth,0],[0,pile.offsetTop+pile.offsetHeight]].map(([x,y])=>{
   const l=r.width-x-(x?mg*.9:mg)-(petit?mg*.8:mg),h=r.height-y-(y?mg*.8:mg)-mg-bas;return{k:Math.min(l/(x1-x0),h/(y1-y0)),x:x+(x?mg*.9:mg)+l/2,y:y+(y?mg*.8:mg)+h/2};
  }),m=places[0].k>=places[1].k?places[0]:places[1];
  // Un petit bâtiment tient au milieu de l'écran sans rien toucher.
  const libre=Math.min((r.width-2*mg)/(x1-x0),(r.height-2*mg-bas)/(y1-y0)),large=(x1-x0)*libre/2+mg*.9+pile.offsetLeft+pile.offsetWidth<=r.width/2;
  vue.k=Math.max(4,large?libre:m.k);vue.x=(large?r.width/2:m.x)-(x0+x1)/2*vue.k;vue.y=(large?(r.height-bas)/2:m.y)+(y0+y1)/2*vue.k;dessiner();
 }
 /* Voir un logement de près. */
 function approcher(l){
  const p=T.lu.pieces.filter(x=>x.t.log===l).flatMap(x=>x.net.flat()),r=scene.getBoundingClientRect();if(!p.length)return;
  const [x0,x1,y0,y1]=cadre(p),mx=r.width<700?20:110;
  vue.k=Math.min(110,(r.width-2*mx)/(x1-x0+2),(r.height-150)/(y1-y0+2));vue.x=r.width/2-(x0+x1)/2*vue.k;vue.y=(r.height-40)/2+(y0+y1)/2*vue.k;dessiner();
 }
 function zoomer(f,q){
  const r=scene.getBoundingClientRect();q=q||[r.width/2,r.height/2];const p=pl(q);
  vue.k=Math.max(4,Math.min(260,vue.k*f));vue.x=q[0]-p[0]*vue.k;vue.y=q[1]+p[1]*vue.k;dessiner();
 }

 /* ---------- éléments ---------- */
 const dessinMeuble={
  lit:(w,h)=>`<rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx=".06"/><rect x="${-w/2+.1}" y="${-h/2+.08}" width="${w/2-.15}" height=".4" rx=".06"/><rect x=".05" y="${-h/2+.08}" width="${w/2-.15}" height=".4" rx=".06"/><path d="M${-w/2} ${-h/2+.62}H${w/2}"/>`,
  canape:(w,h)=>`<rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx=".1"/><path d="M${-w/2+.2} ${h/2}V${-h/2+.25}H${w/2-.2}V${h/2}M0 ${-h/2+.25}V${h/2}"/>`,
  table:(w,h)=>`<rect x="${-w/2}" y="-.42" width="${w}" height=".84" rx=".04"/>${[-.35,.35].map(x=>[-.63,.63].map(y=>`<rect x="${x-.2}" y="${y-.19}" width=".4" height=".38" rx=".08"/>`).join('')).join('')}`,
  cuisine:(w,h)=>`<rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}"/><rect x="${-w/2+.15}" y="${-h/2+.12}" width=".5" height=".38" rx=".05"/><path d="M${-w/2+.8} ${-h/2}V${h/2}M${w/2-.65} ${-h/2}V${h/2}"/>${[[.12,-.12],[.4,-.12],[.12,.13],[.4,.13]].map(([x,y])=>`<circle cx="${x-.05}" cy="${y}" r=".09"/>`).join('')}`,
  baignoire:(w,h)=>`<rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}"/><rect x="${-w/2+.08}" y="${-h/2+.08}" width="${w-.16}" height="${h-.16}" rx=".24"/><circle cx="${-w/2+.28}" cy="0" r=".04"/>`,
  douche:(w,h)=>`<rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}"/><path d="M${-w/2} ${-h/2}L${w/2} ${h/2}M${w/2} ${-h/2}L${-w/2} ${h/2}"/><circle cx="0" cy="0" r=".07"/>`,
  wc:(w,h)=>`<rect x="${-w/2}" y="${-h/2}" width="${w}" height=".18"/><ellipse cx="0" cy=".09" rx="${w/2-.02}" ry=".24"/>`,
  lavabo:(w,h)=>`<rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx=".04"/><ellipse cx="0" cy=".03" rx=".2" ry=".14"/>`,
  placard:(w,h)=>`<rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}"/><path d="M${-w/2} ${h/2-.08}H${w/2}M0 ${h/2-.08}V${h/2}"/>`,
  escalier:(w,h)=>{let d='';const m=9;for(let i=0;i<=m;i++){const y=-h/2+1.1+i*(h-2.2)/m;d+=`M${-w/2} ${y}H-.08M.08 ${y}H${w/2}`}return`<path d="${d}M-.08 ${-h/2+1.1}V${h/2-1.1}H.08V${-h/2+1.1}ZM${-w/4} ${h/2-.6}V${-h/2+.55}H${w/4}V${h/2-1.3}M${w/4-.13} ${h/2-1.6}L${w/4} ${h/2-1.3}L${w/4+.13} ${h/2-1.6}"/>`},
  // Escalier de maison : deux volées tournantes, sans palier large.
  escalierm:(w,h)=>{let d='';for(let i=0;i<=6;i++){const y=-h/2+.75+i*(h-.75)/6;d+=`M${-w/2} ${y}H-.05M.05 ${y}H${w/2}`}return`<path d="${d}M-.05 ${-h/2+.75}V${h/2}M.05 ${-h/2+.75}V${h/2}M0 ${-h/2+.75}V${-h/2}M-.05 ${-h/2+.75}L${-w/2} ${-h/2+.2}M.05 ${-h/2+.75}L${w/2} ${-h/2+.2}M${-w/4} ${h/2-.2}V${-h/2+.4}H${w/4}V${h/2-.3}M${w/4-.12} ${h/2-.55}L${w/4} ${h/2-.3}L${w/4+.12} ${h/2-.55}"/>`},
  ascenseur:(w,h)=>`<rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}"/><path d="M${-w/2} ${-h/2}L${w/2} ${h/2}M${w/2} ${-h/2}L${-w/2} ${h/2}"/>`
 };
 const choisi=(k,id)=>T.sel?.k===k&&T.sel.id===id;
 function dOuverture(o){
  const m=murDe(o);if(!m)return'';
  const u=sens(m),n=[-u[1]*o.cote,u[0]*o.cote],e=EPAIS[m.type]/2,c=add(m.a,u,o.d),a=add(c,u,-o.l/2),b=add(c,u,o.l/2),j=.012,on=choisi('ouv',o.id);
  const trou=[add(a,n,-e-j),add(b,n,-e-j),add(b,n,e+j),add(a,n,e+j)];let d='';
  if(o.type==='fenetre')for(const k of [-e,-.03,.03,e])d+='M'+pt(add(a,n,k))+'L'+pt(add(b,n,k));
  else if(o.type==='parking'){for(const k of [-.05,.05])d+='M'+pt(add(a,n,k))+'L'+pt(add(b,n,k));const s=Math.max(1,Math.round(o.l/.5));for(let i=1;i<s;i++)d+='M'+pt(add(add(a,u,o.l*i/s),n,-.05))+'L'+pt(add(add(a,u,o.l*i/s),n,.05))}
  else if(o.type==='grille'){for(const k of [-e,e])d+='M'+pt(add(a,n,k))+'L'+pt(add(b,n,k));const s=Math.max(2,Math.round(o.l/.25));for(let i=1;i<s;i++)d+='M'+pt(add(add(a,u,o.l*i/s),n,-.08))+'L'+pt(add(add(a,u,o.l*i/s),n,.08))}
  else if(o.type==='ouvert')d+='M'+pt(add(a,n,-.04))+'L'+pt(add(b,n,-.04))+'M'+pt(add(a,n,.04))+'L'+pt(add(b,n,.04));
  else if(o.type==='coulissante')d+='M'+pt(add(a,n,.03))+'L'+pt(add(add(c,u,.04),n,.03))+'M'+pt(add(add(c,u,-.04),n,-.03))+'L'+pt(add(b,n,-.03));
  else{
   const gd=o.l>=1.2,batt=(h,f,l)=>{const x=add(h,n,l+e),s=n1(l*vue.k),bs=add(h,n,e),t=add(f,n,e);const q=ec(x),r=ec(t),w=ec(bs),z=(q[0]-w[0])*(r[1]-w[1])-(q[1]-w[1])*(r[0]-w[0])>0?1:0;return'M'+pt(bs)+'L'+pt(x)+`A${s} ${s} 0 0 ${z} `+pt(t)};
   d+=gd?batt(a,c,o.l/2)+batt(b,c,o.l/2):o.charn?batt(b,a,o.l):batt(a,b,o.l);
  }
  for(const q of [a,b])d+='M'+pt(add(q,n,-e))+'L'+pt(add(q,n,e));
  return`<g class="ouv${on?' on':''}" data-k="ouv" data-i="${o.id}"><path class="trou" d="${ch([trou])}"/><path class="fin" d="${d}"/><path class="prise" d="M${pt(a)}L${pt(b)}"/></g>`;
 }
 function dBalcon(b){
  const m=murDe(b);if(!m)return'';const p=coinsBalcon(b,m),on=choisi('balcon',b.id),c=ec(mil(p[0],p[2])),s=enM2(b.l*b.p);
  return`<g class="balcon${on?' on':''}" data-k="balcon" data-i="${b.id}"><path d="${ch([p])}" style="${b.log&&couleur(b.log)?'fill:'+couleur(b.log)+';fill-opacity:.1':''}"/>${b.l*vue.k>58&&b.p*vue.k>27?`<g transform="translate(${n1(c[0])} ${n1(c[1])})${Math.abs(sens(m)[1])>.7&&b.p*vue.k<62?' rotate(-90)':''}"><text y="-2">${exterieur()}</text><text y="11">${s}</text></g>`:''}</g>`;
 }
 const coinsBalcon=(b,m)=>{const u=sens(m),n=[u[1],-u[0]],e=EPAIS.facade/2,a=add(m.a,u,b.d-b.l/2),z=add(m.a,u,b.d+b.l/2);return[add(a,n,e),add(z,n,e),add(z,n,e+b.p),add(a,n,e+b.p)]};
 /* Corde d'une pièce : longueur libre sur la ligne x=v ou y=v, au droit du point c. */
 function corde(net,axe,v,c){
  const z=[],o=1-axe;for(const p of net)p.forEach((a,i)=>{const b=p[(i+1)%p.length];if((a[axe]>v)!==(b[axe]>v))z.push(a[o]+(b[o]-a[o])*(v-a[axe])/(b[axe]-a[axe]))});
  z.sort((x,y)=>x-y);for(let i=0;i<z.length;i+=2)if(z[i]<=c&&z[i+1]>=c)return[z[i],z[i+1]];return null;
 }
 function dCotesPieces(){
  let h='';
  for(const p of T.lu.pieces){
   const x=p.net.flat().map(a=>a[0]),y=p.net.flat().map(a=>a[1]),x0=Math.min(...x),y0=Math.min(...y),by=y0+Math.min(.28,p.h*.15),bx=x0+Math.min(.28,p.l*.15),H=corde(p.net,1,by,p.c[0]),V=corde(p.net,0,bx,p.c[1]);
   if(H&&H[1]-H[0]>.9)h+=ligneCote([H[0],by],[H[1],by],[0,1],0,fr(H[1]-H[0]),'fine');
   if(V&&V[1]-V[0]>.9)h+=ligneCote([bx,V[0]],[bx,V[1]],[1,0],0,fr(V[1]-V[0]),'fine');
  }
  return h;
 }
 function ligneCote(a,b,n,px,t,cls=''){ // a, b en mètres ; n vers l'extérieur ; px : éloignement à l'écran
  const u=uni(sub(ec(b),ec(a))),v=[n[0],-n[1]],A=add(ec(a),v,px),B=add(ec(b),v,px),m=mil(A,B),L=lg(sub(B,A));
  let w=Math.atan2(u[1],u[0])*180/Math.PI;if(w>89.5)w-=180;else if(w<-90.5)w+=180;
  const tic=q=>`M${n1(q[0]-4)} ${n1(q[1]+4)}L${n1(q[0]+4)} ${n1(q[1]-4)}`;
  return`<g class="cote2 ${cls}"><path d="M${A.map(n1).join(' ')}L${B.map(n1).join(' ')}${tic(A)}${tic(B)}"/>${L>t.length*6.4+4?`<text transform="translate(${n1(m[0])} ${n1(m[1])}) rotate(${n1(w)})" y="-4">${t}</text>`:''}</g>`;
 }
 function dCotes(){
  let h='';
  for(const {a,b,i} of T.cotes(contour())){
   const u=uni(sub(b,a)),n=[u[1],-u[0]],l=lg(sub(b,a)),f=T.lu.murs.find(m=>m.id==='f'+i);
   const av=Math.max(0,...niv().balcons.filter(x=>x.mur==='f'+i).map(x=>x.p))*vue.k,ts=[0,l];
   for(const m of niv().murs)if(m.type==='mur'&&Math.abs(cro(sens(m),u))>.2)for(const q of [m.a,m.b])if(f&&surMur(q,f)){const t=dot(sub(q,a),u);if(!ts.some(x=>Math.abs(x-t)<.3))ts.push(t)}
   ts.sort((x,y)=>x-y);
   if(ts.length>2)for(let k=0;k<ts.length-1;k++)h+=ligneCote(add(a,u,ts[k]),add(a,u,ts[k+1]),n,av+20,fr(ts[k+1]-ts[k]));
   h+=ligneCote(a,b,n,av+(ts.length>2?44:22),fr(l)+' m','forte');
  }
  return h;
 }
 /* Distances libres de part et d'autre du mur choisi, jusqu'aux murs d'en face. */
 function ecarts(m){
  const u=sens(m),r=[],lo=long(m);
  for(const s of [1,-1]){
   const n=[-u[1]*s,u[0]*s];let best=null;
   for(const k of [.5,.3,.7,.15,.85]){
    const c=add(m.a,u,lo*k);let d=null;
    for(const x of T.lu.murs){
     if(x===m)continue;const v=sub(x.b,x.a),q=cro(n,v);if(Math.abs(q)<1e-6)continue;
     const w=sub(x.a,c),t=cro(w,v)/q,z=cro(w,n)/q;if(t>.02&&z>-.001&&z<1.001&&Math.abs(cro(uni(v),u))<.2&&(d===null||t<d.t))d={t,e:EPAIS[x.type]/2};
    }
    if(d&&!best)best={s,n,c,t:d.t,net:d.t-d.e-EPAIS[m.type]/2,e:EPAIS[m.type]/2};
   }
   if(best&&best.net>.02)r.push(best);
  }
  return r;
 }
 function dessiner(){
  if(!T.ouvert)return;
  const n=niv(),lu=T.lu,{sel,actif,trait,mesure,outil}=T,col=$('c_log').checked,surfs=$('c_surf').checked,mob=$('c_mob').checked;let h='',txt='';
  h+=T.dessinPente()+`<path class="sol" d="${ch(morceaux(contour()))}"/>`;
  h+=n.balcons.map(dBalcon).join('');
  for(const p of lu.pieces){
   const cl=col&&couleur(p.t.log),on=choisi('piece',p.t.id)||actif&&p.t.log===actif;
   h+=`<path class="piece${p.t.log==='commun'?' commun':p.t.log?/^(balcon|loggia|terrasse)/i.test(p.t.nom)?' dehors':'':' libre'}${on?' on':''}" data-k="piece" data-i="${p.t.id}" fill-rule="evenodd" d="${ch(p.net)}"${cl?` style="fill:${cl}"`:''}><title>${esc(p.t.nom)}, ${enM2(p.s)}</title></path>`;
  }
  h+=T.dessinTerrain()+T.dessinParking();
  if(mob)for(const m of n.meubles){const [w,l]=MEUBLES[m.type],q=ec(m.p),on=choisi('meuble',m.id);h+=`<g class="meuble${on?' on':vue.k<32?' loin':''}" data-k="meuble" data-i="${m.id}" transform="translate(${n1(q[0])} ${n1(q[1])}) rotate(${-m.rot}) scale(${vue.k})"><rect class="prise" x="${-w/2}" y="${-l/2}" width="${w}" height="${l}"/>${dessinMeuble[m.type](w,l)}</g>`}
  h+=`<path class="pleins" fill-rule="evenodd" d="${ch(lu.pleins)}"/>`;
  for(const m of lu.murs){const on=choisi('mur',m.id);h+=`<path class="mur${on?' on':''}" data-k="mur" data-i="${m.id}" stroke-width="${n1(Math.max(on?0:12,EPAIS[m.type]*vue.k+(on?2:0)))}" d="M${pt(m.a)}L${pt(m.b)}"/>`}
  h+=n.ouvertures.map(dOuverture).join('')+T.dessinEnterrees()+T.dessinDessus();
  if($('c_cotes').checked)h+=dCotes()+(vue.k>46?dCotesPieces():'');
  /* noms, surfaces et étiquettes des logements */
  const larg=t=>t.length*6.1,grandes=new Map();
  for(const l of n.logements){const p=lu.pieces.filter(x=>x.t.log===l.id).sort((a,b)=>b.s-a.s)[0];if(p)grandes.set(p.t.id,l)}
  for(const p of lu.pieces){
   const [x,y]=ec(p.c),W=p.l*vue.k-6,H=p.h*vue.k-4,s=enM2(p.s),l=grandes.get(p.t.id),L=[];let noms=[p.t.nom];
   if(larg(p.t.nom)>W&&/[ -]/.test(p.t.nom))noms=p.t.nom.split(/[ ]|(?<=-)/);
   if(noms.every(t=>larg(t)<=W)&&noms.length*13<=H)L.push(...noms.map(t=>['nom',t]));
   if(surfs&&larg(s)<=W&&(L.length+1)*13<=H)L.push(['s',s]);
   // Place comptée : l'étiquette du logement d'abord, puis la surface, puis le nom entier.
   if(l&&W>54&&H<L.length*13+28)L.splice(0,L.length,...L.filter(x=>x[0]==='s'&&H>41));
   if(!L.length&&!l)continue;
   const haut=l&&H>L.length*13+24&&W>54,y0=y-(L.length-1)*6.5+4+(haut?12:0);
   txt+='<g class="lab">'+L.map(([k,t],i)=>`<text class="${k}" x="${n1(x)}" y="${n1(y0+i*13)}">${esc(t)}</text>`).join('')+'</g>';
   if(haut){const b=logement(l),t=l.nom+' · '+b.type,w=larg(t)+20;txt+=`<g class="puce" data-k="log" data-i="${l.id}"><rect x="${n1(x-w/2)}" y="${n1(y0-37)}" width="${n1(w)}" height="21" rx="10.5" style="fill:${couleur(l.id)}"/><text x="${n1(x)}" y="${n1(y0-22)}">${esc(t)}</text></g>`}
  }
  h+=txt;
  const m=sel?.k==='mur'&&T.trouver();
  if(m&&!T.facade(m.id)&&outil==='choisir'){
   h+=`<path class="axe" d="M${pt(m.a)}L${pt(m.b)}"/>`;
   ecarts(m).forEach((e,i)=>{const a=ec(add(e.c,e.n,e.e)),b=ec(add(e.c,e.n,e.e+e.net)),q=mil(a,b),t=fr(e.net)+' m',w=larg(t)+16;h+=`<g class="ecart" data-k="ecart" data-i="${i}"><path d="M${a.map(n1).join(' ')}L${b.map(n1).join(' ')}"/><rect x="${n1(q[0]-w/2)}" y="${n1(q[1]-12)}" width="${n1(w)}" height="24" rx="6"/><text x="${n1(q[0])}" y="${n1(q[1])+4.5}">${t}</text></g>`});
   for(const k of ['a','b']){const q=ec(m[k]);h+=`<g data-k="bout" data-i="${k}"><circle class="zone" cx="${n1(q[0])}" cy="${n1(q[1])}" r="${n1(Math.max(7,Math.min(16,long(m)*vue.k*.25)))}"/><rect class="pt2" x="${n1(q[0]-5.5)}" y="${n1(q[1]-5.5)}" width="11" height="11"/></g>`}
  }
  if(trait){
   const {a,b}=trait;if(b){const t=fr(lg(sub(b,a)))+' m',q=mil(ec(a),ec(b)),w=larg(t)+16;h+=`<path class="trace" d="M${pt(a)}L${pt(b)}" stroke-width="${n1(Math.max(3,EPAIS[outil]*vue.k))}"/><g class="ecart"><rect x="${n1(q[0]-w/2)}" y="${n1(q[1]-34)}" width="${n1(w)}" height="24" rx="6"/><text x="${n1(q[0])}" y="${n1(q[1])-17.5}">${t}</text></g>`}
   const q=ec(a);h+=`<circle class="pt2" cx="${n1(q[0])}" cy="${n1(q[1])}" r="5"/>`;
  }
  if(mesure){const {a,b}=mesure,q=ec(a);h+=`<circle class="pt2" cx="${n1(q[0])}" cy="${n1(q[1])}" r="5"/>`;if(b){const t=fr(lg(sub(b,a)))+' m',m=mil(ec(a),ec(b)),w=larg(t)+16;h+=`<path class="regle" d="M${pt(a)}L${pt(b)}"/><g class="ecart"><rect x="${n1(m[0]-w/2)}" y="${n1(m[1]-12)}" width="${n1(w)}" height="24" rx="6"/><text x="${n1(m[0])}" y="${n1(m[1])+4.5}">${t}</text></g>`}}
  svg.innerHTML=h;$('nord').style.transform=`rotate(${T.plan.r.w*180/Math.PI}deg)`;
 }


 Object.assign(T,{couleur,logement,exterieur,ec,pl,cadrer,approcher,zoomer,ecarts,dessiner,scene});
})();
