/* Le plan 2D dans la pente : la terre devant les façades du niveau affiché, et les ouvertures qu'elle cache.
 * Rien n'est supprimé : une fenêtre ou une porte derrière la terre est seulement signalée. */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.Plan2D,R=M.projet.relief,F=window.MaquetteFacades,S=window.MaquetteStyles;
 const {add,sub,uni,lg}=window.MaquetteGeometrie,n1=x=>Math.round(x*10)/10,pt=p=>{const q=T.ec(p);return n1(q[0])+' '+n1(q[1])};
 const BANDE=.9,PAS=.45; // largeur de la bande et écart des hachures, en mètres
 /* La terre dehors, contre le mur : hachures brunes là où la façade est enterrée, orange là où elle l'est en partie. */
 T.dessinPente=()=>{
  const d=R.devant(T.objet(),T.iv);if(!d)return'';const c=T.contour(),traits={enterre:'',partie:''},fonds={enterre:'',partie:''};
  c.forEach((a,i)=>{
   const v=sub(c[(i+1)%c.length],a),L=lg(v),u=uni(v),dehors=[u[1],-u[0]],e=d.cotes[i]?.e;if(!e)return;const n=e.length-1,teinte=j=>R.teinte((e[j]+e[j+1])/2);
   for(let j=0,m;j<n;j=m){
    const t=teinte(j);for(m=j+1;m<n&&teinte(m)===t;)m++;if(!(t in traits))continue;const [t0,t1]=[L*j/n,L*m/n],p=(s,k)=>pt(add(add(a,u,s),dehors,k));
    fonds[t]+=`M${p(t0,0)}L${p(t1,0)}L${p(t1,BANDE)}L${p(t0,BANDE)}Z`;
    // Des traits penchés, coupés au bord du morceau.
    for(let s=t0-BANDE;s<t1;s+=PAS){const x0=Math.max(s,t0),x1=Math.min(s+BANDE,t1);if(x1-x0>.02)traits[t]+=`M${p(x0,x0-s)}L${p(x1,x1-s)}`}
   }
  });
  return Object.keys(traits).map(t=>`<path class="terre2 t-${t}" d="${fonds[t]}"/><path class="hachures t-${t}" d="${traits[t]}"/>`).join('');
 };
 /* Vrai si la terre monte devant cette ouverture. */
 T.enterree=q=>{
  if(q.mur[0]!=='f')return false;const o=T.objet(),d=R.devant(o,T.iv);if(!d)return false;
  const n=T.niv(),s=S.complet(o),m=T.murDe(q);return!!m&&R.enterree(o,T.iv,+q.mur.slice(1),q.d,q.l,F.hauteurs(q,0,d.h,F.devant(n,m,q),s.allege,s.fen)[0]);
 };
 /* Une barre brune sur chaque ouverture cachée, et le mot « Enterrée » le long du mur partout où il tient. */
 T.dessinEnterrees=()=>{
  const pris=[],w=62,h=16;
  return T.niv().ouvertures.filter(T.enterree).map(q=>{
   const m=T.murDe(q),u=uni(sub(m.b,m.a)),c=add(m.a,u,q.d),e=T.ec(c),f=T.ec(add(c,u,1)),d=uni(sub(f,e)),n=uni(sub(T.ec(add(c,[u[1],-u[0]],1)),e)),p=add(e,n,h/2+3+.15*T.vue.k);
   let a=Math.atan2(d[1],d[0])*180/Math.PI;if(a>89.5)a-=180;else if(a<-90.5)a+=180;
   const libre=!pris.some(o=>lg(sub(o,p))<w+4);if(libre)pris.push(p);
   return`<g class="enterree" data-k="ouv" data-i="${q.id}"><title>Enterrée : la terre monte devant cette ouverture</title><path d="M${pt(add(c,u,-q.l/2))}L${pt(add(c,u,q.l/2))}"/>${libre?`<g transform="translate(${n1(p[0])} ${n1(p[1])}) rotate(${n1(a)})"><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="5"/><text y="4">Enterrée</text></g>`:''}</g>`;
  }).join('');
 };
 /* La même chose en une phrase, dans le panneau. */
 T.motEnterrees=()=>{const n=T.niv().ouvertures.filter(T.enterree).length;return n?`<p class="alerte">${n>1?n+' ouvertures sont enterrées : la terre monte devant elles. Elles sont gardées':'Une ouverture est enterrée : la terre monte devant elle. Elle est gardée'}, en brun sur le plan.</p>`:''};
 /* ---------- le mur commun avec une autre partie d'un bâtiment séparé (road book 9) ---------- */
 T.murees=()=>{const o=T.objet();return window.PlanProjet.murees(o,T.iv,T.contour(),R.actif()?R.rdj(o)?.h||0:0)};
 const COLLE='Ce mur touche l’autre partie du bâtiment : ni fenêtre, ni porte, ni balcon.';
 T.muree=q=>q.mur[0]==='f'&&window.PlanProjet.muree(T.murees(),q);
 T.refusMure=q=>T.muree(q)?COLLE:'';
 T.motMurees=()=>{
  const n=T.niv(),k=[...n.ouvertures,...n.balcons].filter(T.muree).length;
  return k?`<p class="alerte">${k>1?k+' éléments (fenêtres, portes ou balcons) sont contre l’autre partie du bâtiment : ils sont gardés':'Une fenêtre, une porte ou un balcon est contre l’autre partie du bâtiment : cet élément est gardé'}, mais ne se voi${k>1?'ent':'t'} pas en 3D.</p>`:'';
 };
 /* Une partie sans escalier dans aucun de ses étages, alors que ce niveau est dessiné. */
 T.motEscalier=()=>T.objet().souche===undefined||T.sousTerre()||!window.PlanProjet.dessine(T.niv())||T.niv().meubles.some(m=>/^escalier/.test(m.type))?'':'<p class="note">Pas encore d’escalier ici.</p>';
 /* Ni porte ni grille de parking derrière la terre, ni contre l'autre partie du bâtiment. */
 T.libre=()=>{
  const o=T.objet(),d=R.devant(o,T.iv),l=T.murees();return d||l.length?(mur,x,bas)=>!(d&&R.enterree(o,T.iv,+mur.slice(1),x,.4,bas))&&!l.some(m=>m.mur===mur&&x>m.t0-.05&&x<m.t1+.05):undefined;
 };
 /* Les altitudes sont arrivées, ou la pente a changé, pendant que le plan 2D était ouvert. */
 T.niveler=()=>{if(!T.ouvert)return;T.P.brancher();if(!T.numeros().includes(T.iv))T.changerNiveau(0);else T.tout()};
})();
