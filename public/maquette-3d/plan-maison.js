/* Une maison ou un petit bâtiment : un seul logement au niveau, sans palier, avec l'escalier à l'intérieur.
 * Un dégagement au milieu, des pièces de chaque côté, et le séjour au bout, d'une façade à l'autre. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {add,sub,dot,aire}=node?require('./geometrie'):root.MaquetteGeometrie,C=node?require('./plan-calculs'):root.PlanCalculs,K=node?require('./plan-circulation'):root.PlanCirculation;
 const Lo=node?require('./plan-logements'):root.PlanLogements,F=node?require('./plan-formes'):root.PlanFormes,{poser}=node?require('./plan-pose'):root.PlanPose;
 const DEG=1.1,MARCHE=2.15; // largeur du dégagement et de l'escalier
 /* La bande qui part d'une ligne vers la façade, autour de l'abscisse u. */
 function rangee(R,I,u){
  const s=K.profil(R,[I],-60,60).map(x=>({...x,ok:!x.vide&&x.sol&&x.fac})),i=s.findIndex(x=>x.ok&&x.a<=u&&x.b>=u);if(i<0)return null;
  let a=i,b=i;while(a>0&&s[a-1].ok)a--;while(b<s.length-1&&s[b+1].ok)b++;return K.bande(R,s.slice(a,b+1),[0,0]);
 }
 /* Largeur d'une chambre de 9 m² au moins, avec fenêtre, à partir de x. */
 function chambre(B,x,plus,fin){
  for(let w=2.45;w<6.5&&x+w<=fin;w+=.05){const q=Lo.lecteur(B,x,x+w,1);if(q.net(0,w,0,x<B.u0+.02?.15:.035,.035)>=9.1&&q.fenetre(0,w,1.4))return w+plus}
  return null;
 }
 function large({contour,etage,gardes=[],item,dedans,escalier=true,limite=700}){
  const depart=Date.now(),I=C.facades(contour).map(f=>f.a);if(I.length<3||gardes.some(g=>!g.coeur))return null;
  const noyau=K.noyauDe(gardes),c=I.reduce((s,p)=>add(s,p,1/I.length),[0,0]),essais=[];
  const axes=noyau&&noyau.portes[0]?[noyau.portes[0].n].map(n=>[-n[0],-n[1]]):K.directions(I,null).flatMap(u=>[u,[-u[1],u[0]],[-u[0],-u[1]],[u[1],-u[0]]]);
  for(const V of axes)for(const U of [[V[1],-V[0]],[-V[1],V[0]]]){
   const v=I.map(p=>dot(p,V)),bas=Math.min(...v),haut=Math.max(...v);
   for(const part of noyau?[0]:item.k?[.54,.6,.48,.66]:[.52,.44,.6,.36,.68,.28]){
    const y=noyau?dot(noyau.portes[0].p,V)-DEG:bas+Math.max(2.7,(haut-bas-DEG)*part),O=[V[0]*y,V[1]*y],R1=K.repere(add(O,V,.002),U,[-V[0],-V[1]]),R2=K.repere(add(O,V,DEG-.002),U,V);
    const x=noyau?dot(noyau.portes[0].p,U):dot(c,U),A=rangee(R1,I,x),B=rangee(R2,I,x);if(!A||!B)continue;
    const fin=Math.min(A.u1,B.u1),l=(A.surface(A.u0,fin)+B.surface(B.u0,fin))/Math.max(1,fin-Math.min(A.u0,B.u0))+DEG;if(fin-Math.max(A.u0,B.u0)<5)continue;
    for(let nf=item.k;nf>=0;nf--)for(const plus of [.9,.45,0])for(const wc of item.k>1?[true,false]:[false])for(const cran of item.k?[false,true]:[false]){const r=disposer({A,B,fin,l,nf,plus,wc,cran,V,U,O});if(r)essais.push(r)}
   }
  }
  essais.sort((a,b)=>b.x-a.x);
  for(const e of essais.slice(0,24)){if(Date.now()-depart>limite)break;const r=construire(e);if(r)return r}
  return null;

  /* Pièces de chaque côté du dégagement. Le séjour prend la suite, à partir de s. */
  function disposer(o){
   const {A,B,fin,nf,plus}=o,k=item.k,devant=[],derriere=[];let x=A.u0;
   for(let i=0;i<nf;i++){const w=chambre(A,x,plus,fin);if(!w)return null;devant.push({t:'chambre',a:x,b:x+w});x+=w}
   let e=null,y=B.u0;const bloc=noyau&&(()=>{const u=noyau.p.map(p=>B.de(p)[0]);return[Math.min(...u),Math.max(...u)]})();
   if(!noyau&&escalier){if(B.mini(B.u0,B.u0+MARCHE)<2.55)return null;e=[y,y+MARCHE];y+=MARCHE}
   const reste=[...(o.wc?[{t:'wc',w:1.05}]:[]),{t:'eau',w:k?2.15:2.3},...Array.from({length:k-nf},()=>({t:'chambre'}))];
   for(const p of reste){
    for(let g=0;g<2;g++){const w=p.t==='chambre'?chambre(B,y,plus,bloc&&y<bloc[0]?bloc[0]:fin):p.w;if(bloc&&y<bloc[1]&&(w===null||y+w>bloc[0]+.01)){if(bloc[0]-y>.35)derriere.push({t:'rangement',a:y,b:bloc[0]});y=bloc[1];continue}if(w===null)return null;derriere.push({...p,a:y,b:y+w});y+=w;break}
   }
   if(bloc&&y<bloc[1]){if(bloc[0]-y>.35)derriere.push({t:'rangement',a:y,b:bloc[0]});y=bloc[1]}
   // T1 dans un bâtiment profond : l'escalier et la salle d'eau ne vont pas jusqu'à la façade arrière.
   const fond=!k&&!noyau&&B.mini(B.u0,y)>3.9?2.8:0,B0=fond?{...B,d:()=>fond,mini:()=>fond,surface:(a,b)=>(b-a)*fond}:B,l=fond?A.surface(A.u0,fin)/Math.max(1,fin-A.u0)+DEG+fond:o.l;
   const s=Math.max(x,y),sA=o.cran&&k?x:s,sB=o.cran&&k?y:s;if(o.cran&&(Math.abs(x-y)<.3||!devant.length))return null;
   // Les pièces les plus courtes s'étirent jusqu'au séjour, ou bien le séjour prend la place libre.
   if(devant.length&&sA-x>.01){const d=(s-x)/devant.length;devant.forEach((p,i)=>{p.a+=d*i;p.b+=d*(i+1)})}
   if(sB-y>.01){const d=derriere.at(-1),v=s-y,colle=d&&d.b>=y-.01;if(v>1.7||!colle&&v>.7)derriere.push({t:'rangement',a:y,b:s});else if(colle)d.b=s;else return null}
   const tout=A.surface(A.u0,fin)+B0.surface(B.u0,fin)+DEG*(fin-Math.max(A.u0,B.u0)),avant=(k?A.surface(A.u0,sA):0)+B0.surface(B.u0,sB)+DEG*(s-Math.max(A.u0,B.u0));
   const sejour=item.m-(avant*.86-(e||bloc?(e?MARCHE:bloc[1]-bloc[0])*B0.d((e||bloc)[0]+.3):0));const perte=dedans?Lo.surfBalcon(k)+1.8:0;if(sejour<(k?14.5:12)||sejour+perte>(tout-avant)*1.02+(k?0:A.surface(A.u0,s)))return null;
   const f=s+Math.max(k&&!o.cran?2.4:1.05,(sejour+perte-(k?A.surface(sA,s)+B.surface(sB,s):A.surface(A.u0,s)*.9))/l*1.04);if(f>fin+.6||k&&Math.max(f-sA,f-sB)<2.4)return null;
   // Bâtiment profond : le séjour garde une bonne largeur et s'arrête avant la façade arrière.
   const w=k&&!o.cran&&f<s+3.1&&fin>s+3?fin-s<5?fin-.02:s+3.5:0;
   return{...o,B0,fond,l,devant,derriere,s,sA,sB,e,f:w||Math.min(f,fin-.02),coupe:w?Math.max(.1,Math.min(B.mini(s+.02,w)-.7,sejour*1.06/(w-s)-A.mini(s+.02,w)-DEG)):null,x:Math.min(sejour,item.m*.42)+Math.min(plus,.45)*4+(o.wc?1:0)-(w?2:0)-(o.cran?1:0)-Math.abs(devant.length-(k>1?2:k))};
  }
  function construire(o){
   let f=o.f,w=o.coupe;const c={i:item.i,k:item.k,m:item.m,a:item.m};
   for(let t=0;t<9;t++){
    const r=dessiner(o,f,c,w);if(!r)return null;c.s=F.somme(r.lu,c.log);const d=c.a-c.s;if(Math.abs(d)<.004)return finir(r,c);
    if(w!==null){w+=d/(f-o.s-.2);if(w<.05||w>o.B.mini(o.s+.02,f)-.5)return null;continue}
    f+=d/(o.l-.3);if(f>o.fin-.01||f<o.s+(!item.k?.6:o.cran?.98:2.2))return null;
   }
   return null;
  }
  function dessiner(o,f,c,coupe){
   const {A,B,B0,fond,V,s,sA,sB,e,devant,derriere}=o,P=poser(contour,etage,'m'),trait=F.traceur(P,contour),{n}=P;c.log=P.nid('l');n.logements.push({id:c.log,nom:String(etage*100+1).padStart(3,'0')});
   for(const g of gardes)F.garder(P,g,trait,contour);
   const a=P.repere(A.O,A.U,A.V,c.log),b=P.repere(B.O,B.U,B.V,c.log),x0=Math.max(A.u0,B.u0),k=item.k;
   if(k)a.cloison(A.u0,0,s,0);b.cloison(B.u0,0,s,0);if(k)a.cloison(sA,0,sA,A.d(sA-.001));b.cloison(sB,0,sB,B0.d(sB-.001));if(k)b.cloison(s,-DEG,s,0);
   if(f<o.fin-.03)trait(A.vers(f,A.d(f)),B.vers(f,B0.d(f)));
   if(coupe!==null)trait(B.vers(s,coupe),B.vers(f,coupe));
   if(fond)trait(B.vers(B.u0,fond),B.vers(f,fond));
   let num=0;
   const piece=(d,q,p,derniere)=>{
    const m=(p.a+p.b)/2,L=p.b-p.a;if(!derniere)d.cloison(p.b,0,p.b,q.d(p.b));
    if(p.t==='chambre'){const w=Lo.lecteur(q,p.a,p.b,1),z=w.fenetre(0,L,1.4);if(!z)return;d.piece(m,1.2,k>1?'Chambre '+(++num):'Chambre');d.fenetre(p.a+z.t,z.v,z.l);d.porte(p.b-.6,0,p.b-.6,1);d.meuble('lit',m-.15,q.d(m)-1.2,0,1)}
    else if(p.t==='eau'){d.piece(m,1,k>1?'SDB':'SDE');d.porte(p.a+.6,0,p.a+.6,1,0,.73);d.meuble(k>1?'baignoire':'douche',m,q.d(m)-(k>1?.55:.65),0,1);if(!o.wc)d.meuble('wc',p.b-.5,.9,1,0);d.meuble('lavabo',p.b-.35,1.45,1,0)}
    else if(p.t==='wc'){d.piece(m,1,'WC');d.porte(m,0,m,1,0,.73);d.meuble('wc',m,Math.min(1.5,q.d(m)-.5),0,1)}
    else{d.piece(m,Math.min(1,q.d(m)/2),'Rangement');if(L>.95)d.porte(m,0,m,1,0,.73)}
   };
   devant.forEach((p,i)=>piece(a,A,p,i===devant.length-1));
   if(e){b.cloison(e[1],0,e[1],B0.d(e[1]));P.piece(B.vers((e[0]+e[1])/2,1.2),'Escalier','commun');b.garde((e[0]+e[1])/2+.05,0,.95);P.meuble('escalierm',B.vers((e[0]+e[1])/2+.04,Math.max(1.35,B0.mini(...e)-1.45)),B.V)}
   derriere.forEach(p=>piece(b,B0,p,p.b>sB-.01));
   b.piece(k?(x0+s)/2:x0+.8,-DEG/2,k?'Dégagement':'Séjour-cuisine');
   if(k){b.piece(s+.7,-DEG/2,'Séjour-cuisine');P.ouvrir('porte',B.vers(s,-DEG/2),.83,B.vers(s+1,-DEG/2))}
   if(!etage){ // la porte d'entrée, au bout du dégagement
    const p=B.vers(x0-.0,-DEG/2),m=C.facades(contour).map(w=>{const u=C.sens(w),q=dot(sub(p,w.a),u);return{p:add(w.a,u,q),d:Math.abs(dot(sub(p,w.a),[-u[1],u[0]])),q,l:C.long(w)}}).filter(w=>w.q>.6&&w.q<w.l-.6&&!K.cachee(w.p,.6)).sort((x,y)=>x.d-y.d)[0];if(m)P.ouvrir('porte',m.p,.93,add(m.p,B.U));
   }
   // Le séjour, d'une façade à l'autre : balcon devant, fenêtre derrière.
   const g=k?sA:A.u0,q=Lo.lecteur(A,g,f,1),d=P.repere(q.O,q.U,q.V,c.log);d.k=k;
   if(dedans){
    const dB=Math.min(1.4,(coupe??B.mini(s+.05,f-.05))-.4),R=K.repere(add(A.O,V,DEG+dB),A.U,A.V),S=sA<s-.01||dB<0?A:rangee(R,I,(s+f)/2);if(!S)return null;
    const w=Lo.lecteur(S,k?sA:Math.max(S.u0,A.u0),f,1),bal=Lo.loggia(w,k,w.W,false);if(!bal)return null;const z=P.repere(w.O,w.U,w.V,c.log);z.k=k;Lo.exterieur(z,w,0,w.W,k,bal);
   }else{const der=Lo.lecteur(B,sB,f,1),dd=P.repere(der.O,der.U,der.V,c.log),avant2=Lo.lecteur(A,Math.max(A.u0,g-1.8),f,1),dl=P.repere(avant2.O,avant2.U,avant2.V,c.log);d.balconDehors=(z,x,y,S)=>F.balconDehors(P,contour,[[d,z,x,y],...(coupe===null&&!fond?[[dd,der,0,der.W]]:[]),...(k?[[dl,avant2,0,avant2.W]]:[])],S);if(!q.fenetre(0,q.W,2.4,1))return null;Lo.exterieur(d,q,0,q.W,k,null);if(P.manque)return null}
   const w=Lo.lecteur(B,sB,f,1),z=coupe===null&&!fond&&w.fenetre(0,w.W,1.8,.8);if(z)P.ouvrir('fenetre',w.B.vers(sB+z.t,z.v),z.l);
   b.meuble('cuisine',sB+1.4,(coupe??B0.d(sB+1.4)-.06)-.42,0,1);d.meuble('table',q.W-1.4,.2,0,1);d.meuble('canape',q.W-.75,1.6,1,0);
   const lu=C.lire(n,contour);if(lu.perdues.length)return null;return{P,n,lu};
  }
 }
 /* Bâtiment étroit : le dégagement longe une façade, toutes les pièces sont de l'autre côté, le séjour prend toute la largeur. */
 function etroite({contour,etage,gardes=[],item,dedans,limite=400}){
  const depart=Date.now(),I=C.facades(contour).map(f=>f.a);if(I.length<3||gardes.some(g=>!g.coeur))return null;
  const noyau=K.noyauDe(gardes),c=I.reduce((s,p)=>add(s,p,1/I.length),[0,0]),k=item.k,essais=[];
  const axes=noyau&&noyau.portes[0]?[noyau.portes[0].n]:K.directions(I,null).flatMap(u=>[u,[-u[1],u[0]],[-u[0],-u[1]],[u[1],-u[0]]]);
  for(const V of axes)for(const U of [[V[1],-V[0]],[-V[1],V[0]]]){
   const x=noyau?dot(noyau.portes[0].p,U):dot(c,U),R0=K.repere(add([U[0]*x,U[1]*x],V,dot(c,V)),U,V),haut=rangee(R0,I,0);if(!haut)continue;
   const y=noyau?dot(noyau.portes[0].p,V):dot(c,V)+haut.d(0)-.15-DEG,W=[-V[0],-V[1]],A=rangee(K.repere([V[0]*y,V[1]*y],U,W),I,x),T=rangee(K.repere([V[0]*(y+DEG-.01),V[1]*(y+DEG-.01)],U,W),I,x),H=rangee(K.repere([V[0]*y,V[1]*y],U,V),I,x);if(!A||!T||!H)continue;
   const u0=Math.max(A.u0,T.u0),fin=Math.min(A.u1,T.u1,H.u1);
   for(const plus of [.8,.4,0])for(const wc of k>1?[true,false]:[false]){
    if(!k&&A.mini(u0,u0+4)>4.3)continue;const l=[];let u=u0,bon=true;const bloc=noyau&&(()=>{const v=noyau.p.map(p=>A.de(p)[0]);return[Math.min(...v),Math.max(...v)]})();
    if(!bloc){if(A.mini(u,u+MARCHE)<2.55)continue;l.push({t:'escalier',a:u,b:u+=MARCHE})}
    for(const p of [{t:'eau',w:!plus&&A.mini(u0,u0+4)>3.2?1.8:k?2.1:2.2},...(wc?[{t:'wc',w:1.05}]:[]),...Array.from({length:k},()=>({t:'chambre'}))])for(let g=0;g<2;g++){
     const w=p.t==='chambre'?chambre(A,u,plus,bloc&&u<bloc[0]?bloc[0]:fin):p.w;
     if(bloc&&u<bloc[1]&&(w===null||u+w>bloc[0]+.01)){if(bloc[0]-u>.35)l.push({t:'rangement',a:u,b:bloc[0]});u=bloc[1];continue}
     if(w===null){bon=false;break}l.push({...p,a:u,b:u+w});u+=w;break;
    }
    if(!bon)continue;if(bloc&&u<bloc[1]){if(bloc[0]-u>.35)l.push({t:'rangement',a:u,b:bloc[0]});u=bloc[1]}
    const s=u,large=T.surface(s,fin)/Math.max(.1,fin-s),avant=T.surface(u0,s)-(A.surface(u0,u0+MARCHE)),f=s+(item.m-avant*.84+(dedans?Lo.surfBalcon(k)+1.6:0))/large*1.06;
    if(f>fin+.7||f<s+(k?2.42:.3))continue;if(H.mini(u0,s)<DEG)continue;essais.push({V,U,A,T,H,u0,fin,s,l,large,f:Math.min(f,fin-.02),wc,x:plus+(wc?.5:0)+Math.min(6,f-s)});
   }
  }
  essais.sort((a,b)=>b.x-a.x);
  for(const o of essais.slice(0,14)){if(Date.now()-depart>limite)break;let f=o.f;const c={i:item.i,k,m:item.m,a:item.m};
   for(let t=0;t<9;t++){const r=dessiner(o,f,c);if(!r)break;c.s=F.somme(r.lu,c.log);const d=c.a-c.s;if(Math.abs(d)<.004){const z=finir(r,c);if(z)return z;break}f+=d/(o.large-.2);if(f>o.fin-.01||f<o.s+(k?2.35:.2))break}
  }
  return null;
  function dessiner({V,U,A,T,H,u0,fin,s,l},f,c){
   const P=poser(contour,etage,'m'),trait=F.traceur(P,contour),{n}=P;c.log=P.nid('l');n.logements.push({id:c.log,nom:String(etage*100+1).padStart(3,'0')});for(const g of gardes)F.garder(P,g,trait,contour);
   const a=P.repere(A.O,A.U,A.V,c.log),v=-DEG/2;a.cloison(A.u0,0,s,0);a.cloison(s,k?-H.d(s):0,s,A.d(s-.001));if(f<fin-.03)trait(H.vers(f,H.d(f)),A.vers(f,A.d(f)));let num=0;
   for(const p of l){const m=(p.a+p.b)/2,D=A.d(m);if(p.b<s-.01)a.cloison(p.b,0,p.b,A.d(p.b));
    if(p.t==='escalier'){P.piece(A.vers(m,1.2),'Escalier','commun');a.garde(m+.05,0,.95);P.meuble('escalierm',A.vers(m+.04,Math.max(1.35,A.mini(p.a,p.b)-1.45)),A.V)}
    else if(p.t==='chambre'){const z=Lo.lecteur(A,p.a,p.b,1).fenetre(0,p.b-p.a,1.4);if(!z)return null;a.piece(m,1.2,k>1?'Chambre '+(++num):'Chambre');a.fenetre(p.a+z.t,z.v,z.l);a.porte(p.b-.6,0,p.b-.6,1);a.meuble('lit',m-.15,D-1.2,0,1)}
    else if(p.t==='eau'){a.piece(m,1,k>1?'SDB':'SDE');a.porte(p.a+.6,0,p.a+.6,1,0,.73);a.meuble(k>1?'baignoire':'douche',m,D-(k>1?.55:.65),0,1);if(!l.some(x=>x.t==='wc'))a.meuble('wc',p.b-.5,.9,1,0);a.meuble('lavabo',p.b-.35,1.45,1,0)}
    else if(p.t==='wc'){a.piece(m,1,'WC');a.porte(m,0,m,1,0,.73);a.meuble('wc',m,Math.min(1.5,D-.5),0,1)}
    else{a.piece(m,1,'Rangement');if(p.b-p.a>.95)a.porte(m,0,m,1,0,.73)}
   }
   if(k){a.piece((u0+s)/2,v,'Dégagement');a.piece(s+.7,.8,'Séjour-cuisine');P.ouvrir('porte',A.vers(s,v),.83,A.vers(s+1,v))}else a.piece(u0+.8,v,'Séjour-cuisine');
   if(!etage){const p=A.vers(u0,v),m=C.facades(contour).map(w=>{const u=C.sens(w),q=dot(sub(p,w.a),u);return{p:add(w.a,u,q),d:Math.abs(dot(sub(p,w.a),[-u[1],u[0]])),q,l:C.long(w)}}).filter(w=>w.q>.55&&w.q<w.l-.55&&!K.cachee(w.p,.55)).sort((x,y)=>x.d-y.d)[0];if(m)P.ouvrir('porte',m.p,.93,add(m.p,U))}
   const g=s,q=Lo.lecteur(T,g,f,1),d=P.repere(q.O,q.U,q.V,c.log);d.k=k;
   if(dedans){const bal=Lo.loggia(q,k,q.W,false);if(!bal)return null;Lo.exterieur(d,q,0,q.W,k,bal)}
   else{if(!q.fenetre(0,q.W,2.4,1))return null; // séjour court : le balcon peut aller aussi sur la façade du dégagement
    const b=rangee(K.repere(T.vers(0,T.d((s+f)/2)-.2),T.U,V),I,(s+f)/2),w=b&&Lo.lecteur(b,g,f,1),e=w&&P.repere(w.O,w.U,w.V,c.log);
    d.balconDehors=(z,x,y,S)=>F.balconDehors(P,contour,[[d,z,x,y],...(w?[[e,w,0,w.W]]:[])],S);Lo.exterieur(d,q,0,q.W,k,null);if(P.manque)return null}
   a.meuble('cuisine',s+1.4,-DEG+.45,0,-1);d.meuble('table',q.W-1.4,1.9,0,1);d.meuble('canape',q.W-.75,q.D(q.W/2)-1.3,1,0);
   const lu=C.lire(n,contour);if(lu.perdues.length)return null;return{P,n,lu};
  }
 }
 /* Nommer la place libre, retirer les meubles qui gênent, contrôler. */
 function finir({P,n,lu},c){
  let reste=0;
  for(const p of lu.pieces)if(!p.t){const g=p.s>3;p.t={id:P.nid('p'),p:p.c.slice(),nom:g?'Surface restante':p.s>1.3?'Local commun':'Gaine technique',log:g?null:'commun',...(g?{}:{auto:true})};if(g)reste+=p.s;n.pieces.push(p.t)}
  F.ranger2(n,lu);if(F.controle(n,lu,[c],true))return null;
  return{niveau:n,lu,tous:[c],reste,ecart:Math.abs(c.s-c.m)};
 }
 const api={composer:o=>large(o)||etroite(o)};
 if(node)module.exports=api;
 else root.PlanMaison=api;
})(typeof window==='undefined'?globalThis:window);
