/* Composer un niveau dans un bâtiment à angles droits, en barre, en L ou en U : le calcul de la maquette de référence.
 * Les autres formes passent par plan-formes.js. */
(function(root){
 'use strict';
 const node=typeof module==='object'&&module.exports;
 const {add,sub,cro,dot,lg,uni,dans}=node?require('./geometrie'):root.MaquetteGeometrie,C=node?require('./plan-calculs'):root.PlanCalculs,{poser}=node?require('./plan-pose'):root.PlanPose;
 const ECART=3,PALIER=1.65,FA=.15,HORS=C.HORS_SHAB;

 /* ---------- le bâtiment : barre, L ou U à angles droits ---------- */
 /* Ramener le contour à : corps [0,A]x[0,h], aile gauche [0,wl]x[0,Hl], aile droite [A-wr,A]x[0,Hr]. */
 function forme(contour){
  const p=contour.filter((a,i,l)=>{const u=uni(sub(a,l[(i-1+l.length)%l.length])),v=uni(sub(l[(i+1)%l.length],a));return Math.abs(cro(u,v))>.02}),n=p.length;
  const droit=p.every((a,i)=>Math.abs(dot(uni(sub(a,p[(i-1+n)%n])),uni(sub(p[(i+1)%n],a))))<.02),creux=p.map((a,i)=>cro(sub(a,p[(i-1+n)%n]),sub(p[(i+1)%n],a))<0?i:-1).filter(i=>i>=0);
  if(!droit||![4,6,8].includes(n)||creux.length!==(n-4)/2)return null;
  const L=i=>lg(sub(p[(i+1)%n],p[i%n])),v=i=>p[((i%n)+n)%n];let O,X,Y,f;
  if(n===4){const i=L(0)>=L(1)?0:1;O=v(i);X=uni(sub(v(i+1),O));Y=uni(sub(v(i-1),O));f={A:L(i),h:L(i+1)}}
  else if(n===6){
   const c=creux[0]+3,a=L(c%n),b=L((c+5)%n);O=v(c);
   if(a>=b){X=uni(sub(v(c+1),O));Y=uni(sub(v(c-1),O));f={A:a,h:L((c+1)%n),wl:L((c+4)%n),Hl:b}}
   else{X=uni(sub(v(c-1),O));Y=uni(sub(v(c+1),O));f={A:b,h:L((c+4)%n),wl:L((c+1)%n),Hl:a}}
  }else{
   let [r,s]=creux;if((r+1)%n!==s){[r,s]=[s,r];if((r+1)%n!==s)return null}
   const c=s+3;O=v(c);X=uni(sub(v(c+1),O));Y=uni(sub(v(c-1),O));f={A:L(c%n),wr:L((c+2)%n),Hr:L((c+1)%n),wl:L((c+6)%n),Hl:L((c+7)%n)};f.h=f.Hr-L((c+3)%n);
  }
  const vers=q=>add(add(O,X,q[0]),Y,q[1]),de=q=>{const d=sub(q,O);return[dot(d,X),dot(d,Y)]};
  return{...f,vers,de,dir:d=>add([X[0]*d[0],X[1]*d[0]],Y,d[1])};
 }

 /* ---------- modèles de logements ---------- */
 /* Largeurs d'un logement en bande : séjour, puis chambres ; derrière, dégagement et pièces d'eau. */
 /* Balcon par typologie, en m² : plus grand quand le logement est plus grand. */
 const BALCON={T1:5,T2:6,T3:7,T4:8,T5:9},MUR_EXT=.3;let dedans=false; // dedans : balcons pris dans l'emprise du bâtiment
 const surfBalcon=k=>BALCON['T'+(k+1)];
 const pris=(k,D)=>dedans?(surfBalcon(k)+MUR_EXT*3.7)/(D-.24):0; // largeur de séjour à ajouter pour garder un séjour correct
 const REPERES={eau:2.25,rang:1.75,sejour:3.4,chambre:9.3};
 function largeurs(k,W,D){
  const b=D-REPERES.rang,c=Math.max(2.65,REPERES.chambre/(b-.19)+.07),z=REPERES.eau,fin=k?Math.max(c,z+(k===1?1.6:.95)):0,wc=k>2?.55:0;
  const mini=(k?REPERES.sejour+c*(k-1)+fin+wc:4.3)+pris(k,D),e=W-mini,plus=k?e*.35/k:0;
  return{b,z,mini,s:W-(k?(c+plus)*(k-1)+fin+plus+wc:0),wc,c:c+plus,fin:fin+plus};
 }
 /* SHAB d'un logement en bande : pente (m² par mètre de large) et surface perdue en cloisons. */
 function mesure(k,D){
  const g=W=>{const l=largeurs(k,W,D),d=D-FA-.09,av=l.b-FA-.035;return(W-.18)*d-.07*(k?d+(k-1)*av+(W-l.s-.12)+(REPERES.rang-.125)+(k>2?2.5:0):3.75+2*(REPERES.rang-.125))-(dedans?surfBalcon(k)+MUR_EXT*3.7:0)};
  const a=g(20)-g(19);return{pente:a,base:g(20)-20*a,mini:largeurs(k,20,D).mini};
 }
 /* Balcon devant un séjour qui occupe [u0,u1] le long de la façade v=0. Rend la profondeur prise au séjour. */
 function balconSejour(q,k,u0,u1,fMax=2.4,bas=0,sens=1,prof=1.7,ouvert=false){
  const S=surfBalcon(k),m=(u0+u1)/2,g=u1-u0-.12;
  if(!dedans){const p=Math.min(2,Math.max(prof,S/(g-.1))),l=Math.min(g-.1,S/p);q.balcon(m,bas,l,Math.round(p*100)/100);q.fenetre(m,bas,Math.min(fMax,g-.6));return 0}
  // Mesures nettes : la façade et le mur du séjour font 30 cm.
  let l=S/1.6,plein=!ouvert&&l>g-1.3;if(plein)l=g;else if(ouvert)l=Math.min(l,g-.2);const p=S/l,v=bas+sens*(FA+p+MUR_EXT/2),u=plein?u1:u0+.05+l+MUR_EXT/2;
  q.ext(u0,v,u,v);if(!plein)q.ext(u,bas,u,v);
  const c=plein?m:(u0+u)/2;q.piece(c,bas+sens*(FA+p/2),'Balcon');q.garde(c,bas,l-.1);q.fenetre(c,v,Math.min(2.4,Math.max(.8,l-.7)));if(!plein&&u1-u>1.2)q.fenetre((u+u1)/2,bas,Math.min(1.4,u1-u-.5));
  return p+MUR_EXT;
 }
 function bande(q,k,W,D,porteMin,porteMax){
  const l=largeurs(k,W,D),{b,s,z}=l,h=D-REPERES.rang/2,noms=k>1?i=>'Chambre '+i:()=>'Chambre';
  if(!k){
   const a=W-3.75,e=W-2.2;q.cloison(a,b,W,b);q.cloison(a,b,a,D);q.cloison(e,b,e,D);
   q.piece(W-1.2,b-.6,'Séjour-cuisine');q.piece((a+e)/2,h,'Entrée');q.piece((e+W)/2,h,'SDE');
   q.porte((a+e)/2,D,(a+e)/2,D-1,0,.93);q.porte(a,h,a-1,h,1);q.porte(e,h,e+1,h,0,.73);const r=balconSejour(q,k,0,W-2.6,2.4,0,1,1.7,true);if(!r)q.fenetre(W-1.2,0,1.2);else q.fenetre(W-1.3,0,1.2);
   if(a>2.6)q.meuble('cuisine',1.4,D-.42,0,1);q.meuble('lit',W-1.2,1.2,1,0);if(!r)q.meuble('table',1.2,1.7,0,1);q.meuble('douche',W-.6,D-.6,1,0);q.meuble('wc',e+.5,D-.48,0,1);return;
  }
  q.cloison(s,0,s,D);q.cloison(s,b,W,b);q.cloison(W-z,b,W-z,D);if(k>2){q.cloison(s,b-1,s+1.55,b-1);q.cloison(s+1.55,b-1,s+1.55,b);q.piece(s+.8,b-.5,'WC');q.porte(s+.85,b,s+.85,b+1,0,.7)}
  q.piece(s/2,D-1,'Séjour-cuisine');q.piece((s+W-z)/2,h,k>1?'Dégagement':'Entrée');q.piece(W-REPERES.eau/2,h,k>1?'SDB':'SDE');
  const p=Math.max(s+.56,Math.min(W-z-.56,Math.max(porteMin,Math.min(porteMax,s+.8))));
  q.porte(p,D,p,D-1,0,.93);q.porte(s,h,s-1,h,1);
  q.porte(W-z,h,W-1,h,0,.73);
  let x=s;for(let i=1;i<=k;i++){
   const w=i===k?l.fin:l.c+(i===1?l.wc:0);if(i>1)q.cloison(x,0,x,b);
   q.piece(x+w/2,1.1,noms(i));q.porte(i===k?Math.min(x+.5,W-z-.47):x+(i===1&&k>2?2.15:.55),b,x+(i===1&&k>2?2.15:.55),b-1,1);q.fenetre(x+w/2,0,1.4);q.meuble('lit',x+w/2+.25,1.2,0,-1);x+=w;
  }
  const r=balconSejour(q,k,0,s);
  q.meuble('cuisine',1.55,D-.42,0,1);q.meuble('table',Math.min(s-.95,2.9+(r?.8:0)),D-1.75,0,1);q.meuble('canape',.72,r?r+1.15:1.75,-1,0);
  if(k>1)q.meuble('baignoire',W-.98,D-.5,0,1);else q.meuble('douche',W-.6,D-.6,1,0);if(k>2)q.meuble('wc',s+.42,b-.5,-1,0);else q.meuble('wc',W-.5,b+.42,1,0);q.meuble('lavabo',W-1.65,b+.3,0,-1);
 }
 /* Bout d'aile de 10 à 15 m de large, face au palier : trois façades. T3 ou T4. */
 function bout(q,k,X,F,a,b){
  const t=2,u=Math.max(4.7,(t+X)/2);
  q.cloison(a,0,a,X);q.cloison(b,0,b,X);const w=X-1.7;q.cloison(a,w,b,w);q.cloison(b,t,F,t);q.cloison(b+2.6,0,b+2.6,t);q.cloison(b,u,F,u);
  if(k===3){q.cloison(0,2.95,a,2.95);q.piece(a/2,1.4,'Chambre 3');q.porte(a,2.2,a-1,2.2);q.fenetre(0,1.45,1.4);q.meuble('lit',1.3,1.55,-1,0)}
  q.piece(a/2,(2.95+X)/2-(dedans?1:0),'Séjour-cuisine');q.piece((a+b)/2,w/2,'Dégagement');q.piece((a+b)/2,X-.85,'WC');q.piece(b+1.3,1,'SDB');q.piece((b+2.6+F)/2,1,'Dressing');q.piece((b+F)/2,(t+u)/2,'Chambre 1');q.piece((b+F)/2,(u+X)/2,'Chambre 2');
  q.porte((a+b)/2,0,(a+b)/2,1,0,.93);q.porte(a,4.3,a-1,4.3);q.porte(b,1,b+1,1,0,.73);q.porte(b,t+.7,b+1,t+.7);q.porte(b,Math.min(u+.55,w-.45),b+1,u+.55);q.porte((a+b)/2,w,(a+b)/2,w+1,0,.73);q.porte(b+3.6,t,b+3.6,t+1,0,.73);
  q.fenetre(0,4.8,1.4);q.fenetre(F,(t+u)/2,1.4);q.fenetre(F,(u+X)/2,1.4);const r=balconSejour(q,k,0,a,2.4,X,-1);
  q.meuble('cuisine',.48,X-2.2-r,-1,0);q.meuble('table',3.4,4.7,0,1);q.meuble('canape',a-.65,X-1.3-r,1,0);q.meuble('wc',(a+b)/2,X-.52,0,1);q.meuble('baignoire',b+1.35,.55,0,-1);q.meuble('lavabo',b+2.3,1.4,1,0);q.meuble('placard',b+3.8,.4,0,-1);q.meuble('lit',F-1.3,(t+u)/2,1,0);q.meuble('lit',F-1.3,(u+X)/2,1,0);
 }
 /* Bout d'un attique étroit : séjour traversant, deux chambres. */
 function traversant(q,L,X,cp){
  const s=Math.max(6,L*.565),c=s/2,y=cp,m=y-2.15;
  q.cloison(s,0,s,X);q.cloison(0,y,s,y);q.cloison(0,m,s,m);q.cloison(c-1,m,c-1,y);q.cloison(c+1,m,c+1,y);q.cloison(c,0,c,m);
  q.piece(c/2,m/2,'Chambre 1');q.piece(c*1.5,m/2,'Chambre 2');q.piece((c-1)/2,y-1,'SDB');q.piece((c+1+s)/2,y-1,'Dressing');q.piece(c,y-1,'Dégagement');q.piece(1.5,(y+X)/2,'Entrée');q.piece((s+L)/2,X/2,'Séjour-cuisine');
  const e=(y+X)/2;q.porte(0,e,1,e,0,.93);q.porte(s,e,s+1,e,1);q.porte(c,y,c,y-1);q.porte(c-.5,m,c-.5,m-1,0,.73);q.porte(c+.5,m,c+.5,m-1,1,.73);q.porte(c-1,y-1,c-2,y-1,0,.73);q.porte(c+1,y-1,c+2,y-1,0,.73);
  q.fenetre(c/2,0,1.4);q.fenetre(c*1.5,0,1.4);const r=balconSejour(q,2,s,L);q.fenetre(L,X/2,1.8);
  q.meuble('lit',c/2,1.35,0,-1);q.meuble('lit',c*1.5,1.35,0,-1);q.meuble('baignoire',.95,m+.55,0,-1);q.meuble('cuisine',s+1.7,X-.5,0,1);q.meuble('table',s+1.6,X-3,0,1);q.meuble('canape',L-1.4,r?r+.75:1,0,-1);
 }
 /* Angle d'un attique étroit : logement en L autour du palier. R : longueur de la branche droite ; H : hauteur de l'autre. */
 function angle(q,k,R,H,d){
  q.cloison(0,d-.6,d,d-.6);q.cloison(0,d+1.55,d,d+1.55);q.cloison(0,d+3.65,d,d+3.65);q.cloison(1.85,d+1.55,1.85,d+3.65);
  if(k===2){q.cloison(R-3.45,0,R-3.45,d);q.piece(R-1.7,d/2,'Chambre 2');q.porte(R-3.45,d-.7,R-2,d-.7);q.fenetre(R-1.5,0,1.4);q.meuble('lit',R-1.5,1.25,0,-1)}
  const z=dedans?surfBalcon(k)/(d-.24):0,S=k===2?R-3.45:R-(z?z+.3:0);if(z){q.ext(S,0,S,d);q.piece(R-z/2-.1,d/2,'Balcon');q.garde(R-z/2-.1,0,z-.1);q.fenetre(S,d/2,1.6)}
  q.piece(S*.6,d/2-.3,'Séjour-cuisine');q.piece(d/2,d+.5,'Entrée');q.piece(.9,d+2.6,k===2?'SDB':'SDE');q.piece(2.4,d+2.6,'Dégagement');q.piece(d/2,(d+3.65+H)/2,k===2?'Chambre 1':'Chambre');
  q.porte(d,d+.8,d-1,d+.8,0,.93);q.porte(d/2,d-.6,d/2,d-1.6);q.porte(2.45,d+1.55,2.45,d+2.5,0,.73);q.porte(1.85,d+2.6,1,d+2.6,0,.73);q.porte(2.45,d+3.65,2.45,d+4.6,0,.73);
  q.fenetre(S*.62,0,2.4);q.fenetre(0,(d+3.65+H)/2,1.4);if(!z)q.balcon(S*.62,0,Math.min(S-1.5,surfBalcon(k)/1.7),1.7);
  q.meuble('cuisine',S-1.5,d-.5,0,1);q.meuble('table',S*.6,1.5,0,1);q.meuble('canape',2.2,.7,0,-1);q.meuble('lit',1.25,(d+3.65+H)/2,-1,0);q.meuble('douche',.65,d+2.05,-1,0);q.meuble('wc',.55,d+3.15,-1,0);
 }

 /* ---------- ce qui reste en place ---------- */
 /* Escalier, ascenseur et locaux gardés, avec leurs bords dans le repère du bâtiment. */
 const situer=(g,f)=>{const q=g.face.map(f.de),x=q.map(a=>a[0]),y=q.map(a=>a[1]);return{...g,x0:Math.min(...x),x1:Math.max(...x),y0:Math.min(...y),y1:Math.max(...y)}};
 const boite=l=>l.length?{x0:Math.min(...l.map(k=>k.x0)),x1:Math.max(...l.map(k=>k.x1)),y0:Math.min(...l.map(k=>k.y0)),y1:Math.max(...l.map(k=>k.y1))}:null;

 /* ---------- place disponible ---------- */
 /* Rend les bandes à découper, les bouts d'aile et les murs du palier, ou un refus. */
 function place(f,gardes){
  const noyau=boite(gardes.filter(g=>g.coeur)),l={bandes:[],bouts:[],murs:[],paliers:[],coin:null,neuf:null},F=FA;
  const double=w=>w>=10.2&&w<=19,simple=w=>w>=7.4&&w<10.2;
  if(double(f.h)&&(!f.wl||double(f.wl))&&(!f.wr||double(f.wr))){
   const mi=(w,cote)=>{const c=(w-PALIER)/2;return noyau&&Math.abs(cote-c-PALIER)<.9?cote-PALIER:c};
   const y0=mi(f.h,noyau?noyau.y0:1e9),y1=y0+PALIER,g=f.wl?mi(f.wl,noyau?noyau.x0:1e9):null,d=f.wr?f.A-(f.wr-PALIER)/2-PALIER:null;
   const x0=f.wl?g:F,x1=f.wr?d+PALIER:f.A-F,nord0=f.wl?f.wl-F:F,nord1=f.wr?f.A-f.wr+F:f.A-F;
   const sud={O:[F,F],U:[1,0],V:[0,1],L:f.A-2*F,D:y0-F,porte:[x0-F,x1-F],de:F},nord={O:[nord0,f.h-F],U:[1,0],V:[0,-1],L:nord1-nord0,D:f.h-F-y1,porte:[-9,99],de:nord0,miroir:true};
   l.bandes.push(sud,nord);
   const ligne=(a,b)=>l.murs.push([a,b]);
   l.palier=[[x0,y0,x1,y1]];
   if(!f.wl)l.bouts.push({cote:'g',type:'bout',O:[F,F],bandes:[[sud,'debut'],[nord,'debut']],F:f.h-2*F,a:y0-F,b:y1-F,horiz:true,sens:-1});
   if(!f.wr)l.bouts.push({cote:'d',type:'bout',bandes:[[sud,'fin'],[nord,'fin']],F:f.h-2*F,a:y0-F,b:y1-F,horiz:true,sens:1,base:f.A-F});
   const aile=(w,H,c,dr)=>{ // aile montante : c = début du palier
    const ext={O:dr?[f.A-F,y0]:[F,y0],U:[0,1],V:dr?[-1,0]:[1,0],L:H-F-y0,D:dr?f.A-F-c-PALIER:c-F,porte:[-9,99],de:y0},xi=dr?f.A-f.wr+F:f.wl-F;
    const int={O:[xi,f.h-F],U:[0,1],V:dr?[1,0]:[-1,0],L:H-f.h,D:dr?c-xi:xi-c-PALIER,porte:[-9,99],de:f.h-F};
    l.bandes.push(ext,int);l.palier.push([c,y1,c+PALIER,H-F]);
    l.bouts.push({type:'bout',bandes:[[ext,'fin'],[int,'fin']],F:w-2*F,a:c-(dr?f.A-w+F:F),b:c+PALIER-(dr?f.A-w+F:F),horiz:false,x:dr?f.A-w+F:F,base:H-F,sens:1});
    return dr?{x0:xi,x1:c,y0:y1,y1:f.h-F}:{x0:c+PALIER,x1:xi,y0:y1,y1:f.h-F}; // recoin sans façade
   };
   l.recoins=[];if(f.wl)l.recoins.push({...aile(f.wl,f.Hl,g,false),nord,cote:'debut'});if(f.wr)l.recoins.push({...aile(f.wr,f.Hr,d,true),nord,cote:'fin'});
   if(!noyau)l.neuf=l.recoins[0]||{milieu:nord};
   return l;
  }
  if(simple(f.h)&&!f.wl&&!f.wr){ // barre étroite : palier le long d'une façade
   const y0=f.h-F-PALIER,b={O:[F,F],U:[1,0],V:[0,1],L:f.A-2*F,D:y0-F,porte:[-9,99],de:F};
   l.bandes.push(b);l.palier=[[F,y0,f.A-F,f.h-F]];l.etroit=true;l.recoins=[];l.bouts.push({type:'traversant',bandes:[[b,'fin']],X:f.h-2*F,cp:y0-F,base:f.A-F,horiz:true});if(!noyau)l.neuf={milieu:b};return l;
  }
  if(simple(f.h)&&f.wl&&simple(f.wl)&&!f.wr){ // attique en L : palier autour de l'escalier, puis le long des façades intérieures
   const n=noyau||{x0:f.wl/2+.85,x1:f.wl+1.85,y0:f.h/2+.85,y1:f.h+1.85},gx=n.x0-PALIER,gy=n.y0-PALIER,xd=Math.max(n.x1,f.wl-F)+PALIER,yh=Math.max(n.y1,f.h-F)+PALIER,cy=f.h-F-PALIER,cx=f.wl-F-PALIER;
   if(gx<2.8||gy<2.8||xd>f.A-10||yh>f.Hl-10)return l.refus='escalier',l;
   const s={O:[xd,F],U:[1,0],V:[0,1],L:f.A-F-xd,D:cy-F,porte:[-9,99],de:xd},o={O:[F,yh],U:[0,1],V:[1,0],L:f.Hl-F-yh,D:cx-F,porte:[-9,99],de:yh};
   l.bandes.push(s,o);l.recoins=[];l.etroit=true;l.sansNoyau=!noyau;
   l.bouts.push({type:'traversant',bandes:[[s,'fin']],X:f.h-2*F,cp:cy-F,base:f.A-F,horiz:true},{type:'traversant',bandes:[[o,'fin']],X:f.wl-2*F,cp:cx-F,base:f.Hl-F,horiz:false});
   l.coin={d:gx-F,dy:gy-F,R:xd-F,H:yh-F,gx,gy,xd,yh,cx,cy,n};return l;
  }
  l.refus='dimensions';return l;
 }

 /* ---------- répartition ---------- */
 const surfBout=(b,k,X)=>b.type==='bout'?{pente:b.F-.3-.14-.0,mini:7.3,maxi:10.5}:{pente:b.X-.3-.07,mini:10.2,maxi:17};
 /* Chercher où ranger chaque logement. items : {i: typologie, k: chambres, m: moyenne}. */
 function ranger(items,bandes,JEU,budget,arret){
  const nb=bandes.length,mes=new Map(),M=(k,D)=>{const c=k+'|'+D.toFixed(3);if(!mes.has(c))mes.set(c,mesure(k,D));return mes.get(c)};
  const large=(k,D,a)=>(a-M(k,D).base)/M(k,D).pente,reste=bandes.map(b=>b.L-JEU),choix=new Array(items.length),trouves=[];let essais=0;
  const mini=(it,b)=>Math.max(M(it.k,b.D).mini,large(it.k,b.D,it.m-ECART+.05));
  function regler(){
   const g=new Map();items.forEach((it,n)=>{const c=it.i+'|'+choix[n];if(!g.has(c))g.set(c,{it,j:choix[n],n:0,a:it.m});g.get(c).n++});
   const l=[...g.values()],vide=bandes.map((b,j)=>b.L-JEU-l.filter(x=>x.j===j).reduce((s,x)=>s+x.n*large(x.it.k,b.D,x.a),0));
   const bas=x=>Math.max(x.it.m-ECART,M(x.it.k,bandes[x.j].D).base+M(x.it.k,bandes[x.j].D).mini*M(x.it.k,bandes[x.j].D).pente);
   for(const x of l){const manque=bas(x)-x.a;if(manque>0){x.a+=manque;vide[x.j]-=x.n*manque/M(x.it.k,bandes[x.j].D).pente;x.dette=x.n*manque;
    for(const y of l){if(y.it.i!==x.it.i||y===x||x.dette<1e-9)continue;const t=Math.min(x.dette,y.n*(y.a-bas(y)));if(t>0){y.a-=t/y.n;vide[y.j]+=t/M(y.it.k,bandes[y.j].D).pente;x.dette-=t}}
    if(x.dette>1e-6)return null}}
   for(let tour=0;tour<4;tour++)for(let j=0;j<nb;j++){
    if(vide[j]>=-1e-9)continue;
    for(const x of l.filter(x=>x.j===j))for(const y of l){
     if(y===x||y.it.i!==x.it.i||vide[j]>=-1e-9)continue;const px=M(x.it.k,bandes[j].D).pente,py=M(y.it.k,bandes[y.j].D).pente;
     const t=Math.min(-vide[j]*px,x.n*(x.a-bas(x)),y.n*(y.it.m+ECART-y.a),Math.max(0,vide[y.j])*py);
     if(t>1e-9){x.a-=t/x.n;y.a+=t/y.n;vide[j]+=t/px;vide[y.j]-=t/py}
    }
   }
   if(vide.some(v=>v<-1e-6))return null;
   return{l,vide,ecart:Math.max(0,...l.map(x=>Math.abs(x.a-x.it.m)))};
  }
  (function placer(n){
   if(essais>budget||Date.now()>arret||trouves.length&&trouves[0].ecart<1e-6)return;
   if(n===items.length){essais++;const r=regler();if(r&&(!trouves.length||r.ecart<trouves[0].ecart-1e-6))trouves.unshift({...r,choix:choix.slice()});return}
   const it=items[n],debut=n&&items[n-1].i===it.i?choix[n-1]:0;
   for(let j=debut;j<nb;j++){const w=mini(it,bandes[j]);if(w>reste[j]+1e-9){essais+=.02;continue}reste[j]-=w;choix[n]=j;placer(n+1);reste[j]+=w}
  })(0);
  return trouves[0]||null;
 }

 /* ---------- composer ---------- */
 /* demande : [{type:'T2', n:4, m:42}, …]. Rend {niveau, lu, tous, reste, ecart}, {refus} hors de ce calcul, ou {plein}. */
 function composer(o){
  const f=forme(o.contour);if(!f)return{refus:'forme'};dedans=!!o.dedans;
  const arret=Date.now()+(o.limite??1000),b=place(f,(o.gardes||[]).map(g=>situer(g,f))).neuf?.milieu;if(!b)return essayer(o,f,arret);
  // Escalier neuf dans une barre : au milieu si possible, sinon là où il laisse de chaque côté la longueur utile.
  let bon=null;for(const x of placesNeuf(b,f,o)){const r=essayer(o,f,arret,x);if(!r.plein&&(!bon||r.ecart<bon.ecart-1e-6))bon=r;if(bon&&bon.ecart<1e-6||Date.now()>arret)break}
  return bon||{plein:true};
 }
 /* Places d'un escalier neuf dans la bande b, de la plus proche du milieu à la plus éloignée : contre un ou plusieurs logements demandés. */
 const LN=5;
 function placesNeuf(b,f,{demande,etages=[],permis=()=>true}){
  const w=demande.filter(d=>d.n>0).map(d=>{const m=mesure(+d.type[1]-1,b.D);return{n:d.n,w:Math.max(m.mini,(d.m-m.base)/m.pente)}}),longueurs=new Set([0]),fin=b.L-LN,milieu=Math.max(.2,b.L/2-LN/2);
  const suite=(i,x)=>{if(x>fin)return;longueurs.add(x);for(let j=i;j<w.length;j++){let y=x;for(let n=1;n<=w[j].n&&(y+=w[j].w)<=fin;n++)suite(j+1,y)}};suite(0,0);
  const l=[milieu];for(const x of [...longueurs].flatMap(x=>{const y=x?x+.35:0;return[y,fin-y]}).filter(x=>x>=0&&x<=fin).sort((p,q)=>Math.abs(p-milieu)-Math.abs(q-milieu)))if(!l.some(y=>Math.abs(x-y)<.3))l.push(x);
  // Il doit pouvoir continuer dans les autres étages.
  const coins=x=>[[x+.1,b.D-.1],[x+LN-.1,b.D-.1],[x+.1,.1],[x+LN-.1,.1]].map(([u,v])=>f.vers(add(add(b.O,b.U,u),b.V,v))),continu=x=>etages.every(e=>coins(x).every(p=>dans(p,e)));
  return l.filter((x,i)=>permis(coins(x))&&(!i||continu(x))).slice(0,12);
 }
 function essayer({contour,etage,gardes:gardees=[],demande},f,arret,ou=null){
  let gardes=gardees.map(g=>situer(g,f));
  const lieu=place(f,gardes);if(lieu.refus)return{refus:lieu.refus};
  const items=demande.filter(d=>d.n>0).flatMap(d=>Array.from({length:d.n},()=>({i:d.type,k:+d.type[1]-1,m:d.m}))).sort((a,b)=>b.m-a.m||b.k-a.k);
    // Un local commun déjà placé coupe la bande où il se trouve.
  const morceler=b=>{
   const pris=gardes.filter(g=>!g.coeur||lieu.neuf===null).map(g=>{const c=[[g.x0,g.y0],[g.x1,g.y1]].map(p=>[dot(sub(p,b.O),b.U),dot(sub(p,b.O),b.V)]),u=c.map(p=>p[0]).sort((x,y)=>x-y),v=c.map(p=>p[1]).sort((x,y)=>x-y);return{u,v}}).filter(c=>c.v[0]<b.D-.2&&c.v[1]>.2&&c.u[0]<b.L-.2&&c.u[1]>.2).map(c=>c.u).sort((x,y)=>x[0]-y[0]);
   const r=[];let x=0;for(const [a,z] of [...pris,[b.L,b.L]]){if(a-x>.3)r.push({...b,O:add(b.O,b.U,x),L:a-x,porte:[b.porte[0]-x,b.porte[1]-x],parent:b,x});x=Math.max(x,z)}return r;
  };
  if(lieu.neuf?.milieu){ // escalier et ascenseur neufs, au milieu de la bande
   const b=lieu.neuf.milieu,x=ou;gardes=[...gardes,{neuf:true,x0:Math.min(b.O[0]+b.U[0]*x,b.O[0]+b.U[0]*(x+LN)),x1:Math.max(b.O[0]+b.U[0]*x,b.O[0]+b.U[0]*(x+LN)),y0:Math.min(b.O[1],b.O[1]+b.V[1]*b.D),y1:Math.max(b.O[1],b.O[1]+b.V[1]*b.D)}];lieu.neuf={boite:gardes.at(-1)};
  }else if(lieu.neuf)lieu.neuf={boite:lieu.neuf,recoin:true};
  let meilleur=null;
  // Chaque bout d'aile est soit un grand logement, soit la fin du palier. L'angle d'un attique est un logement ou rien.
  const options=[[]];
  for(const b of lieu.bouts){const l=options.splice(0);for(const o of l){options.push([...o,null]);for(const t of new Set(items.map(x=>x.i))){const it=items.find(x=>x.i===t),ok=b.type==='bout'?it.k===2||it.k===3:it.k===2;if(ok)options.push([...o,it])}}}
  const essais=[];for(const o of options)for(const c of lieu.coin?[...new Set(items.filter(x=>x.k===1||x.k===2).map(x=>x.i)),null]:[null])essais.push({o,c});
  const compte=e=>e.o.filter(Boolean).length+(e.c?1:0);essais.sort((a,b)=>compte(b)-compte(a));
  for(const e of essais){
   if(Date.now()>arret)break;if(meilleur&&meilleur.ecart<1e-6)break;
   const reste=items.slice(),prendre=t=>{const i=reste.findIndex(x=>x.i===t);return i<0?null:reste.splice(i,1)[0]};let ok=true;
   const coupes=new Map(),fixes=[];
   e.o.forEach((it,n)=>{
    const b=lieu.bouts[n];if(!it)return;const x=prendre(it.i);if(!x){ok=false;return}
    const s=mesBout(b,x.k),X=(x.m-s.base)/s.pente;if(X<s.mini||X>s.maxi){ok=false;return}
    fixes.push({bout:b,it:x,X,a:x.m});for(const [bd,c] of b.bandes){const y=coupes.get(bd)||{debut:0,fin:0};y[c]=X;coupes.set(bd,y)}
   });
   if(!ok)continue;
   let coin=null;
   if(e.c){const x=prendre(e.c);if(!x)continue;const s=mesCoin(lieu.coin,x.k,x.m);if(!s)continue;coin={it:x,...s,a:x.m};if(s.plus){const b=lieu.bandes[0];const y=coupes.get(b)||{debut:0,fin:0};y.debut=s.plus;coupes.set(b,y)}}
   const bandes=lieu.bandes.flatMap(b=>{const c=coupes.get(b)||{debut:0,fin:0};return morceler({...b,O:add(b.O,b.U,c.debut),L:b.L-c.debut-c.fin,porte:[b.porte[0]-c.debut,Math.min(b.porte[1],b.L-c.fin)-c.debut],origine:b})}).filter(b=>b.L>4);
   for(const jeu of [.1,.3,.6]){ // un peu plus de marge si la mise au point échoue
    const r=ranger(reste,bandes,jeu,meilleur?250:900,arret);if(!r||meilleur&&r.ecart>=meilleur.ecart-1e-6)break;
    const c=construire({...r,reste,bandes,fixes,coin});if(c){meilleur=c;break}
   }
  }
  return meilleur||{plein:true};

  function mesBout(b,k){ // mesuré une fois sur un cas type, puis proportionnel
   b.mes=b.mes||{};if(b.mes[k])return b.mes[k];
   const s=X=>{const w=b.type==='bout'?b.F:b.X,c=[[0,0],[X+6,0],[X+6,w+.3],[0,w+.3]],P=poser(c,0,'z'),q=P.repere([6-.15,.15],b.type==='bout'?[0,1]:[1,0],b.type==='bout'?[1,0]:[0,1],'l');P.mur('mur',[5.85,.15],[5.85,w+.15]);if(b.type==='bout')bout(q,k,X,b.F,b.a,b.b);else traversant(q,X,b.X,b.cp);return somme(C.lire(P.n,c),'l')};
   const x0=(b.type==='bout'?7.5:11)+(dedans?1.8:0),A=s(x0),B=s(x0+1);return b.mes[k]={pente:B-A,base:A-(B-A)*x0,mini:(b.type==='bout'?7.3:10.2)+(dedans?1.5:0),maxi:(b.type==='bout'?10.5:17)+(dedans?1.8:0)};
  }
  function mesCoin(c,k,m){
   if(dedans&&k===2)return null; // pas la place d'un balcon et de deux chambres dans l'angle
   if(c.dy<2.7||Math.abs(c.d-c.dy)>.05)return null;
   const s=(R,H)=>R*(c.d-.24)+(H-c.d)*(c.d-.24)-.0-.07*(3*(c.d-.24)+2+(k===2?c.d-.24:0))-.4-(dedans?surfBalcon(k)+.3*(c.d-.24):0),base=s(c.R,c.H),p=c.d-.24,mini=k===2?9.9:7.4;
   let R=c.R+(m-base)/p,H=c.H;if(R>c.R+4)return null;if(R<mini){H=c.H-(mini-R);R=mini;if(H<c.d+3.65+2.9)return null}
   return{R,H,p,plus:Math.max(0,R-c.R)};
  }
  /* Dessiner, mesurer, corriger les largeurs jusqu'à la surface demandée. */
  function construire(e){
   const L=e.bandes.map((b,j)=>({b,l:[]})),parType={};
   for(const x of e.l)for(let i=0;i<x.n;i++)L[x.j].l.push({it:x.it,a:x.a});
   const tous=[...L.flatMap(x=>x.l),...e.fixes,...(e.coin?[e.coin]:[])];
   // Surfaces au dixième, total exact par typologie.
   for(const t of new Set(tous.map(x=>x.it.i))){const g=tous.filter(x=>x.it.i===t),tot=Math.round(g.length*g[0].it.m*10);g.forEach(x=>{x.a=Math.round(x.a*10)/10});let d=tot-Math.round(g.reduce((s,x)=>s+x.a*10,0));const libres=g.filter(x=>!x.bout&&x!==e.coin);const q=libres.length?libres:g;for(let i=0;d;i=(i+1)%q.length){const v=Math.sign(d);if(Math.abs(q[i].a+v*.1-q[i].it.m)<=ECART+1e-9||i===0&&Math.abs(d)>999)q[i].a=Math.round((q[i].a+v*.1)*10)/10;d-=v}}
   for(const {b,l} of L){const mi=k=>mesure(k,b.D);l.forEach(x=>{const m=mi(x.it.k);x.w=(x.a-m.base)/m.pente;x.pente=m.pente;x.mini=m.mini});l.sort((x,y)=>y.w-x.w)}
   e.fixes.forEach(x=>{const s=mesBout(x.bout,x.it.k);x.X=(x.a-s.base)/s.pente;x.pente=s.pente});
   let P=null,lu=null;
   for(let tour=0;tour<6;tour++){
    P=dessiner(e,L);if(!P)return null;lu=C.lire(P.n,contour);let pire=0;
    for(const x of tous){const s=somme(lu,x.log),d=x.a-s;x.s=s;pire=Math.max(pire,Math.abs(d));if(x.bout)x.X+=d/x.pente;else if(x===e.coin){if(x.H<lieu.coin.H)x.H+=d/x.p;else x.R+=d/x.p}else x.w+=d/x.pente}
    if(pire<.004)break;if(tour===5)return null;
   }
   if(L.some(({b,l})=>l.reduce((s,x)=>s+x.w,0)>b.L+.01)||L.some(({l})=>l.some(x=>x.w<x.mini-.05)))return null;
   if(lu.perdues.length||lu.pieces.some(p=>!p.t))return null;
   const res=[];for(const d of demande.filter(d=>d.n>0)){const g=tous.filter(x=>x.it.i===d.type);res.push({type:d.type,n:g.length,m:d.m,total:g.reduce((s,x)=>s+x.s,0),mini:Math.min(...g.map(x=>x.s)),maxi:Math.max(...g.map(x=>x.s))})}
   // Contrôle final : jamais plus de 3 m² d'écart, jamais un total faux.
   if(res.some(r=>Math.abs(r.total-r.n*r.m)>.06||r.maxi-r.m>ECART+.01||r.m-r.mini>ECART+.01))return null;
   const vide=lu.pieces.filter(p=>p.t.log===null).reduce((s,p)=>s+p.s,0);
   return{niveau:P.n,lu,tous:tous.map(x=>({i:x.it.i,k:x.it.k,m:x.it.m,s:x.s,log:x.log})),reste:vide,ecart:Math.max(...tous.map(x=>Math.abs(x.a-x.it.m)))};
  }
  function dessiner(e,L){
   const P=poser(contour,etage,'g'),{n}=P,v=f.vers,mur=(a,b)=>P.mur('mur',v(a),v(b));let num=0;
   const loger=(x,O,U,V,g)=>{x.log=P.nid('l');n.logements.push({id:x.log,nom:String(etage*100+(++num)).padStart(3,'0')});g(P.repere(v(O),f.dir(U),f.dir(V),x.log))};
   // Palier
   const fin=b=>e.fixes.find(x=>x.bout.bandes.some(([bd])=>bd===b.origine));
   if(lieu.coin){
    const c=lieu.coin,R=e.coin?F0(e.coin.R):F0(c.R),H=e.coin?F0(e.coin.H):F0(c.H),xs=e.fixes.find(x=>x.bout===lieu.bouts[0]),ys=e.fixes.find(x=>x.bout===lieu.bouts[1]),xf=xs?f.A-FA-xs.X:f.A-FA,yf=ys?f.Hl-FA-ys.X:f.Hl-FA,dr=Math.max(c.xd,R);
    mur([c.gx,c.gy],[R,c.gy]);mur([R,FA],[R,c.gy]);if(R<c.xd)mur([c.xd,FA],[c.xd,c.cy]);else{if(R>c.xd+.02)mur([R,c.gy],[R,c.cy]);else mur([c.xd,c.gy],[c.xd,c.cy])}
    mur([dr,c.cy],[xf,c.cy]);mur([c.gx,c.gy-.6],[c.gx,H]);mur([FA,H],[c.gx,H]);if(H<c.yh)mur([FA,c.yh],[c.cx,c.yh]);else mur([c.gx,c.yh],[c.cx,c.yh]);mur([c.cx,c.yh],[c.cx,yf]);
    if(xs)mur([xf,FA],[xf,f.h-FA]);if(ys)mur([FA,yf],[f.wl-FA,yf]);
    if(e.coin)loger(e.coin,[FA,FA],[1,0],[0,1],q=>angle(q,e.coin.it.k,e.coin.R,e.coin.H,c.d));
    else P.piece(v([3,1.5]),'Surface restante',null);
    P.piece(v([(c.gx+c.gx+PALIER)/2,(c.gy+c.n.y0)/2]),'Palier','commun');
   }else{
    const [p0,...ailes]=lieu.palier,bd=e.fixes.find(x=>x.bout.cote==='d'),bg=e.fixes.find(x=>x.bout.cote==='g'),tr=lieu.etroit&&e.fixes[0],xa=bg?FA+bg.X:p0[0],xb=bd?f.A-FA-bd.X:tr?f.A-FA-tr.X:p0[2];
    if(lieu.etroit){mur([FA,p0[1]],[xb,p0[1]]);if(tr)mur([xb,FA],[xb,f.h-FA])}
    else{
     mur([f.wl?FA:xa,p0[1]],[f.wr?f.A-FA:xb,p0[1]]);const g=ailes[0]&&f.wl?ailes[0]:null,d=f.wr?ailes.at(-1):null;
     mur([g?g[2]:xa,p0[3]],[d?d[0]:xb,p0[3]]);if(bd)mur([xb,FA],[xb,f.h-FA]);if(bg)mur([xa,FA],[xa,f.h-FA]);
     ailes.forEach((a,i)=>{
      const dr=f.wr&&i===ailes.length-1&&(i||!f.wl),b=e.fixes.find(x=>!x.bout.horiz&&(x.bout.x>1)===!!dr),y=b?a[3]-b.X:a[3],x0=dr?f.A-f.wr+FA:FA,x1=dr?f.A-FA:f.wl-FA;
      mur([a[0],dr?p0[3]:p0[1]],[a[0],y]);mur([a[2],dr?p0[1]:p0[3]],[a[2],y]);if(b)mur([x0,y],[x1,y]);
     });
     for(const r of lieu.recoins){mur([r.x0,r.y1],[r.x1,r.y1]);mur([r.cote==='debut'?r.x1:r.x0,r.y0],[r.cote==='debut'?r.x1:r.x0,r.y1])}
    }
    P.piece(v([(Math.max(xa,p0[0])+xb)/2,(p0[1]+p0[3])/2]),'Palier','commun');
   }
   // Escalier, ascenseur et locaux gardés
   for(const g of gardes)if(!g.neuf){
    const poly=g.face;poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length];if(!C.facades(contour).some(m=>C.surMur(a,m,.05)&&C.surMur(b,m,.05)))P.mur('mur',a,b)});
    P.piece(g.c,g.nom,'commun');g.meubles.forEach(m=>n.meubles.push({...m,id:P.nid('x')}));
    for(const o of g.ouvertures){const m=P.cible(o.p);if(m&&!n.ouvertures.some(z=>z.mur===m.id&&Math.abs(z.d-dot(sub(o.p,m.a),C.sens(m)))<.1))n.ouvertures.push({id:P.nid('o'),type:o.type,mur:m.id,l:o.l,charn:o.charn,d:dot(sub(o.p,m.a),C.sens(m)),cote:dot(o.u,C.sens(m))>0?o.cote:-o.cote})}
   }
   if(lieu.neuf){const b=lieu.neuf.boite,q=(x,y)=>v([x,y]),xm=b.x0+Math.min(2.75,(b.x1-b.x0)*.55),ym=b.y0+2.25;
    if(b.x1-b.x0>4.3){mur([b.x0,b.y0],[b.x0,b.y1]);mur([b.x1,b.y0],[b.x1,b.y1]);mur([xm,b.y0],[xm,b.y1]);mur([xm,ym],[b.x1,ym]);
     P.piece(q((b.x0+xm)/2,(b.y0+b.y1)/2),'Escalier','commun');P.piece(q((xm+b.x1)/2,(b.y0+ym)/2),'Ascenseur','commun');P.piece(q((xm+b.x1)/2,(ym+b.y1)/2),'Gaine technique','commun');
     P.ouvrir('porte',q((b.x0+xm)/2,b.y0),.93,q((b.x0+xm)/2,b.y0+1));P.ouvrir('coulissante',q((xm+b.x1)/2,b.y0),.9);
     P.meuble('escalier',q((b.x0+xm)/2,(b.y0+b.y1)/2),f.dir([0,1]));P.meuble('ascenseur',q((xm+b.x1)/2,(b.y0+ym)/2),f.dir([0,1]))}
    else return null;}
   // Recoin derrière l'ascenseur : dressing du logement voisin, sinon gaine
   // Logements des bandes
   for(const {b,l} of L){
    let x=0;const ordre=b.miroir&&!b.x?l:l;
    for(const it of ordre){
     const W=it.w,la=largeurs(it.it.k,W,b.D);
     // La porte doit donner sur le palier : au besoin, le logement est retourné, ou décalé s'il reste de la place.
     const essai=x=>{const q0=b.porte[0]-x+.6,q1=b.porte[1]-x-.6,bon=m=>{const [p0,p1]=m?[W-q1,W-q0]:[q0,q1];return(it.it.k?p0<=W-la.z-.5&&p1>=la.s+.5:p0<=W-2.7&&p1>=W-3.2)&&{m,p0,p1}};return bon(!!b.miroir)||bon(!b.miroir)};
     let sens=essai(x);if(!sens&&!x)for(let d=1.4;d<=b.L-l.reduce((s,z)=>s+z.w,0);d+=.2)if(sens=essai(d)){x=d;P.mur('mur',v(add(b.O,b.U,x)),v(add(add(b.O,b.U,x),b.V,b.D)));P.piece(v(add(add(b.O,b.U,x/2),b.V,b.D/2)),'Surface restante',null);break}
     if(!sens)return null;
     const {m,p0,p1}=sens,O=add(b.O,b.U,m?x+W:x),U=m?[-b.U[0],-b.U[1]]:b.U;
     loger(it,O,U,b.V,q=>bande(q,it.it.k,W,b.D,p0,p1));x+=W;
     if(x<b.L-.03||b.x+x<(b.parent.L||0)-.03)P.mur('mur',v(add(b.O,b.U,x)),v(add(add(b.O,b.U,x),b.V,b.D)));
    }
    const r=b.L-x;if(r>.3&&l.length||!l.length){const c=v(add(add(b.O,b.U,x+r/2),b.V,b.D/2));if(r>1.3){P.piece(c,'Surface restante',null);P.ouvrir('porte',v(add(add(b.O,b.U,x+r/2),b.V,b.D)),.83,c)}else{P.piece(c,'Gaine technique','commun');n.pieces.at(-1).auto=true}}
   }
   for(const x of e.fixes){
    const b=x.bout,X=x.X;
    if(b.type==='traversant')loger(x,b.horiz?[b.base-X,FA]:[FA,b.base-X],b.horiz?[1,0]:[0,1],b.horiz?[0,1]:[1,0],q=>traversant(q,X,b.X,b.cp));
    else if(b.horiz)loger(x,[b.sens>0?b.base-X:FA+X,FA],[0,1],[b.sens,0],q=>bout(q,x.it.k,X,b.F,b.a,b.b));
    else loger(x,[b.x,b.base-X],[1,0],[0,1],q=>bout(q,x.it.k,X,b.F,b.a,b.b));
   }
      // Ce qui n'a pas reçu de nom : recoins fermés
   const lu=C.lire(n,contour);for(const p of lu.pieces)if(!p.t){n.pieces.push({id:P.nid('p'),p:p.c.slice(),nom:p.s>1.3?'Local commun':'Gaine technique',log:'commun',auto:true})}
   return P;
  }
 }
 const F0=x=>x+FA;
 const somme=(lu,log)=>lu.pieces.filter(p=>p.t&&p.t.log===log&&!HORS.test(p.t.nom)).reduce((s,p)=>s+p.s,0);

 /* Plus petite SHAB d'une typologie dans ce bâtiment, ou null si la forme n'est pas pour ce calcul. */
 function minimum({contour,gardes=[],k,dedans:avec=false}){
  dedans=avec;const f=forme(contour);if(!f)return null;const l=place(f,gardes.map(g=>situer(g,f)));if(l.refus||!l.bandes.length)return null;
  return Math.min(...l.bandes.map(b=>{const m=mesure(k,b.D);return m.base+m.pente*m.mini}));
 }
 const api={composer,minimum,forme};
 if(node)module.exports=api;
 else root.PlanDroit=api;
})(typeof window==='undefined'?globalThis:window);
