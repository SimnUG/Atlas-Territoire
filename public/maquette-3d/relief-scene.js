/* Le relief dans la scène : le sol, les parcelles et les voisins posés dessus, les courbes de niveau et ce que le terrain porte. */
(function(){
 'use strict';
 const M=window.Maquette3D,{$,A,V,oeil}=M,R=M.projet.relief,T=window.THREE,CL=window.ClipperLib;
 if(!T)return;
 const {add,sub,lg,uni,aire,dans}=window.MaquetteGeometrie,{percer:couper,horsTrou}=window.MaquetteRampes,CO=window.MaquetteCouches;
 const {etat:E,site,voisins,terrains,places}=M.projet;
 const poser=m=>{m.isFacade=true;A.groupe.add(m);return m}; // isFacade : la scène ne les jette pas, ce fichier s'en charge

 /* ---------- la trame du sol ---------- */
 /* Toutes les couches du sol partagent les mêmes triangles : elles restent parallèles, aucune ne perce l'autre. Fine sur le terrain, plus large autour. */
 const FIN=1.5,LARGE=6,COTES=110;
 let trame=null;
 function maille(){
  const s=R.sol();if(trame?.sol===s)return trame;
  const [x0,y0,x1,y1]=s.cadre,[a,b,c,d]=s.fin,REF=s.REF;
  const axe=(g,d,f0,f1)=>{const r=[g],fin=Math.max(FIN,(f1-f0)/COTES),large=Math.max(fin,LARGE,(d-g)/COTES);for(const [u,v,p] of [[g,f0,large],[f0,f1,fin],[f1,d,large]]){const n=v-u>.01?Math.ceil((v-u)/p):0;for(let k=1;k<=n;k++)r.push(u+(v-u)*k/n)}return r};
  const borne=(v,g,d)=>Math.max(g,Math.min(d,v)),xs=axe(x0,x1,borne(a,x0,x1),borne(c,x0,x1)),ys=axe(y0,y1,borne(b,y0,y1),borne(d,y0,y1)),nx=xs.length,ny=ys.length;
  const z=new Float32Array(nx*ny),n=new Float32Array(3*nx*ny),connu=new Uint8Array((nx-1)*(ny-1));
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i,p=[xs[i],ys[j]];z[k]=s.alt(p)-REF;normale(s.alt,p).toArray(n,3*k)}
  for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++)connu[j*(nx-1)+i]=[[0,0],[1,0],[0,1],[1,1]].every(([u,v])=>s.connu([xs[i+u],ys[j+v]]))?1:0;
  geometries=new WeakMap();
  return trame={sol:s,REF,xs,ys,nx,ny,z,n,connu,cadre:[x0,y0,x1,y1],mini:Math.min(...ys.map((_,j)=>Math.min(...z.subarray(j*nx,(j+1)*nx))))};
 }
 /* La pente est un peu accentuée dans la lumière, pas dans la forme : un coteau doux se lit mieux. */
 const normale=(alt,[x,y])=>{const e=.6;return new T.Vector3(-(alt([x+e,y])-alt([x-e,y]))/(2*e)*1.6,1,(alt([x,y+e])-alt([x,y-e]))/(2*e)*1.6).normalize()};
 const rang=(l,v)=>{let a=0,b=l.length-2;while(a<b){const m=(a+b+1)>>1;if(l[m]<=v)a=m;else b=m-1}return a};
 /* Hauteur du sol dessiné en un point : celle de son triangle. */
 function sol(p){
  const {xs,ys,nx,z}=maille(),i=rang(xs,p[0]),j=rang(ys,p[1]),b=v=>Math.max(0,Math.min(1,v)),u=b((p[0]-xs[i])/(xs[i+1]-xs[i])),v=b((p[1]-ys[j])/(ys[j+1]-ys[j])),k=j*nx+i,z00=z[k],z10=z[k+1],z01=z[k+nx],z11=z[k+nx+1];
  return u>=v?z00+u*(z10-z00)+v*(z11-z10):z00+v*(z01-z00)+u*(z11-z01);
 }

 /* ---------- une forme posée sur le sol ---------- */
 const K=1000,chemin=p=>p.map(a=>({X:Math.round(a[0]*K),Y:Math.round(a[1]*K)}));
 /* [contour, trous…] découpé par la trame. h et dz : hauteur en un point, et écart au-dessus. */
 function etaler(ps,dz=0,h=null){const v=[],n=[];remplir(ps,dz,h,maille(),v,n);return forme(v,n)}
 /* t : la trame qui découpe ; penche : normale en un point ; partout : dessiner aussi là où l'IGN n'a rien, pour l'horizon de la perspective. */
 function remplir(ps,dz,h,t,v,n,penche=a=>normale(h||t.sol.alt,a),partout=false){
  const {xs,ys,nx,ny}=t,[p]=ps,x=p.map(a=>a[0]),y=p.map(a=>a[1]);
  const noeud=k=>{const i=k%nx,j=(k/nx)|0;if(h)return mettre([xs[i],ys[j]]);v.push(xs[i],t.z[k]+dz,-ys[j]);n.push(t.n[3*k],t.n[3*k+1],t.n[3*k+2])};
  const mettre=a=>{const q=penche(a);v.push(a[0],(h?h(a):sol(a))+dz,-a[1]);n.push(q.x,q.y,q.z)};
  if(Math.max(...x)<=t.cadre[0]||Math.min(...x)>=t.cadre[2]||Math.max(...y)<=t.cadre[1]||Math.min(...y)>=t.cadre[3])return;
  const i0=rang(xs,Math.min(...x)),i1=rang(xs,Math.max(...x)),j0=rang(ys,Math.min(...y)),j1=rang(ys,Math.max(...y)),large=i1-i0+1,bord=new Uint8Array(large*(j1-j0+1));
  // Les carreaux traversés par un côté sont découpés ; les autres sont pris entiers, ou pas du tout.
  for(const q of ps)q.forEach((a,k)=>{const b=q[(k+1)%q.length],dx=b[0]-a[0],dy=b[1]-a[1];
   for(let j=Math.max(j0,rang(ys,Math.min(a[1],b[1])-1e-6));j<=Math.min(j1,rang(ys,Math.max(a[1],b[1])+1e-6));j++)for(let i=Math.max(i0,rang(xs,Math.min(a[0],b[0])-1e-6));i<=Math.min(i1,rang(xs,Math.max(a[0],b[0])+1e-6));i++){
    let m=Infinity,M=-Infinity;for(const [u,w] of [[0,0],[1,0],[1,1],[0,1]]){const s=dx*(ys[j+w]-a[1])-dy*(xs[i+u]-a[0]);m=Math.min(m,s);M=Math.max(M,s)}
    if(m<=0&&M>=0)bord[(j-j0)*large+i-i0]=1}});
  const chemins=ps.map(chemin);
  for(let j=j0;j<=j1;j++){let dedans=null;for(let i=i0;i<=i1;i++){
   const k=j*nx+i,su=bord[(j-j0)*large+i-i0];if(su)dedans=null;
   if(!partout&&!t.connu[j*(nx-1)+i]){dedans=null;continue}
   if(!su){
    if(dedans===null){const m=[(xs[i]+xs[i+1])/2,(ys[j]+ys[j+1])/2];dedans=dans(m,p)&&!ps.slice(1).some(q=>dans(m,q))}
    if(dedans)for(const q of [k,k+1,k+nx+1,k,k+nx+1,k+nx])noeud(q);continue;
   }
   const a=[xs[i],ys[j]],b=[xs[i+1],ys[j]],c=[xs[i+1],ys[j+1]],d=[xs[i],ys[j+1]];
   for(const tri of [[a,b,c],[a,c,d]]){
    const cl=new CL.Clipper(),r=[];cl.AddPaths(chemins,CL.PolyType.ptSubject,true);cl.AddPath(chemin(tri),CL.PolyType.ptClip,true);cl.Execute(CL.ClipType.ctIntersection,r,CL.PolyFillType.pftEvenOdd,CL.PolyFillType.pftNonZero);
    for(const q of r){if(q.length<3||CL.Clipper.Area(q)<=0)continue;const l=q.map(e=>new T.Vector2(e.X/K,e.Y/K));for(const f of T.ShapeUtils.triangulateShape(l,[]))for(const e of f)mettre([l[e].x,l[e].y])}
   }
  }}
 }
 function forme(v,n){const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(v,3));b.setAttribute('normal',new T.Float32BufferAttribute(n,3));return b}
 /* ---------- pour la perspective : le même sol, vu de près ---------- */
 /* Une rue ou les parcelles d'un quartier ne font qu'une forme immense : elle est coupée en deux, encore et encore, le long de la trame. */
 const MORCEAU=16;
 function tailler(ps,t){
  const [p]=ps,x=p.map(a=>a[0]),y=p.map(a=>a[1]),x0=Math.min(...x),x1=Math.max(...x),y0=Math.min(...y),y1=Math.max(...y),i0=rang(t.xs,x0),i1=rang(t.xs,x1),j0=rang(t.ys,y0),j1=rang(t.ys,y1);
  if(Math.max(i1-i0,j1-j0)<MORCEAU||ps.reduce((s,q)=>s+q.length,0)<24)return[ps];
  const debout=i1-i0>=j1-j0,m=debout?t.xs[(i0+i1+1)>>1]:t.ys[(j0+j1+1)>>1],marge=1;
  return[0,1].flatMap(k=>{
   const [a,b,c,d]=debout?[k?m:x0-marge,y0-marge,k?x1+marge:m,y1+marge]:[x0-marge,k?m:y0-marge,x1+marge,k?y1+marge:m],cl=new CL.Clipper(),r=new CL.PolyTree();
   cl.AddPaths(ps.map(chemin),CL.PolyType.ptSubject,true);cl.AddPath(chemin([[a,b],[c,b],[c,d],[a,d]]),CL.PolyType.ptClip,true);cl.Execute(CL.ClipType.ctIntersection,r,CL.PolyFillType.pftEvenOdd,CL.PolyFillType.pftNonZero);
   return CL.JS.PolyTreeToExPolygons(r).flatMap(e=>tailler([e.outer,...(e.holes||[])].map(q=>q.map(w=>[w.X/K,w.Y/K])),t));
  });
 }
 /* Normale du sol dessiné, entre les nœuds de la trame. */
 function versant(a){
  const {xs,ys,nx,n}=maille(),i=rang(xs,a[0]),j=rang(ys,a[1]),b=v=>Math.max(0,Math.min(1,v)),u=b((a[0]-xs[i])/(xs[i+1]-xs[i])),v=b((a[1]-ys[j])/(ys[j+1]-ys[j])),k=3*(j*nx+i),l=k+3*nx,w=e=>(1-v)*((1-u)*n[k+e]+u*n[k+3+e])+v*((1-u)*n[l+e]+u*n[l+3+e]);
  return new T.Vector3(w(0),w(1),w(2)).normalize();
 }
 /* Des surfaces [contour, trous…] posées sur le sol, en une seule forme. */
 function draper(l,dz,partout=false){const t=maille(),v=[],n=[];for(const ps of l)for(const q of tailler(ps,t))remplir(q,dz,null,t,v,n,versant,partout);return forme(v,n)}
 /* La même chose sur une hauteur h(q) donnée, en carreaux de pas mètres : une dalle, une voie en rampe, une allée qui monte un talus. */
 function dallage(l,dz,h,pas=.5){
  const v=[],n=[];for(const ps of l){
   const x=ps[0].map(a=>a[0]),y=ps[0].map(a=>a[1]),axe=l=>{const a=Math.min(...l)-.01,b=Math.max(...l)+.01,k=Math.max(1,Math.ceil((b-a)/pas));return Array.from({length:k+1},(_,i)=>a+(b-a)*i/k)},xs=axe(x),ys=axe(y);
   remplir(ps,dz,h,{xs,ys,nx:xs.length,ny:ys.length,cadre:[xs[0],ys[0],xs.at(-1),ys.at(-1)]},v,n,undefined,true);
  }return forme(v,n);
 }
 /* Au-delà des altitudes relevées, le sol rejoint doucement une hauteur moyenne : c'est l'horizon de la perspective, un décor. */
 const FONDU=120;
 function horizon(p){
  const t=maille(),[x0,y0,x1,y1]=t.cadre,c=[Math.max(x0,Math.min(x1,p[0])),Math.max(y0,Math.min(y1,p[1]))],d=lg(sub(p,c)),k=Math.min(1,d/FONDU);if(!d)return sol(p);
  if(t.moyenne===undefined){const l=[...t.xs.flatMap(x=>[[x,y0],[x,y1]]),...t.ys.flatMap(y=>[[x0,y],[x1,y]])].map(sol);t.moyenne=l.reduce((a,b)=>a+b,0)/l.length}
  return sol(c)+(t.moyenne-sol(c))*k*k*(3-2*k);
 }
 function lointain(dz){
  const {xs,ys,cadre:[x0,y0,x1,y1]}=maille(),bord=[],v=[],n=[],coin=(p,w)=>{for(let k=1;k<6;k++){const a=w+k*Math.PI/12;bord.push([p,[Math.cos(a),Math.sin(a)]])}};
  for(const x of xs)bord.push([[x,y0],[0,-1]]);coin([x1,y0],-Math.PI/2);for(const y of ys)bord.push([[x1,y],[1,0]]);coin([x1,y1],0);for(const x of xs.slice().reverse())bord.push([[x,y1],[0,1]]);coin([x0,y1],Math.PI/2);for(const y of ys.slice().reverse())bord.push([[x0,y],[-1,0]]);coin([x0,y0],Math.PI);
  const D=[0,12,30,60,90,FONDU,900];bord.forEach(([p,w],i)=>{const [q,z]=bord[(i+1)%bord.length];for(let k=0;k+1<D.length;k++){const c=[add(p,w,D[k]),add(p,w,D[k+1]),add(q,z,D[k+1]),add(q,z,D[k])];for(const a of [0,1,2,0,2,3]){const e=c[a];v.push(e[0],horizon(e)+dz,-e[1]);n.push(0,1,0)}}});
  return forme(v,n);
 }

 let geometries=new WeakMap(); // les parcelles ne changent pas de forme : la leur est gardée tant que le sol est le même
 const parcelle=q=>{maille();if(!geometries.has(q))geometries.set(q,etaler(q));return geometries.get(q)};
 /* Les formes du projet, par contour : la même n'est pas refaite à chaque mouvement. Celles qui ne servent plus sont jetées. */
 const etales=new Map();let servies=new Set();
 function drape(ps,dz,c,id){
  maille();const cle=JSON.stringify([ps,dz]);servies.add(cle);let g=etales.get(cle);if(!g||g.sol!==trame.sol){g?.geo.dispose();g={sol:trame.sol,geo:etaler(ps,dz)};etales.set(cle,g)}
  const m=new T.Mesh(g.geo,matiere(c));m.receiveShadow=true;m.userData={...id,sol:true};return poser(m);
 }

 /* ---------- matières ---------- */
 /* Le sol n'est pas dessiné là où il est creusé : parkings, rampes des sous-sols. Les contours sont donnés à la carte graphique, sans refaire le sol à chaque geste. */
 const POINTS=512,TROUS=32,donnees=T?new Float32Array(4*POINTS):null,texture=new T.DataTexture(donnees,POINTS,1,T.RGBAFormat,T.FloatType),vides={n:{value:0},r:{value:0},p:{value:texture},t:{value:Array.from({length:TROUS},()=>new T.Vector2())}};
 let trous=[];
 /* rampes : les trous des rampes de sous-sol, qui percent tout ; ouvrages : les parkings et les voies, qui ne percent que le vrai sol. */
 function creuser(rampes,ouvrages){
  const l=[...rampes,...ouvrages];trous=[];let d=0;for(const p of l){if(trous.length===TROUS||d+p.length>POINTS)break;vides.t.value[trous.length].set(d,p.length);p.forEach((a,i)=>{donnees[4*(d+i)]=a[0];donnees[4*(d+i)+1]=a[1]});d+=p.length;trous.push(p)}
  vides.n.value=trous.length;vides.r.value=Math.min(trous.length,rampes.length);trous.length=vides.r.value;texture.needsUpdate=true;
 }
 function trouer(m,n=vides.n){
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{tn:n,tp:vides.p,tt:vides.t});
   s.vertexShader='varying vec2 vSol;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 pm=modelMatrix*vec4(position,1.);vSol=vec2(pm.x,-pm.z);');
   s.fragmentShader=`varying vec2 vSol;uniform int tn;uniform vec2 tt[${TROUS}];uniform highp sampler2D tp;
vec2 coin(int i){return texture2D(tp,vec2((float(i)+.5)/${POINTS}.,.5)).xy;}
bool creuse(){for(int k=0;k<${TROUS};k++){if(k>=tn)break;int d=int(tt[k].x),n=int(tt[k].y);bool r=false;vec2 b=coin(d+n-1);for(int i=0;i<${POINTS};i++){if(i>=n)break;vec2 a=coin(d+i);if((a.y>vSol.y)!=(b.y>vSol.y)&&vSol.x<(b.x-a.x)*(vSol.y-a.y)/(b.y-a.y)+a.x)r=!r;b=a;}if(r)return true;}return false;}
`+s.fragmentShader.replace('void main() {','void main() {\n if(creuse())discard;');
  };return m;
 }
 const matieres=new Map(),garder=(cle,faire)=>{if(!matieres.has(cle))matieres.set(cle,faire());return matieres.get(cle)};
 /* Le sol devient transparent quand les sous-sols sont montrés, comme en terrain plat. */
 const verre=()=>A.fond?{transparent:true,opacity:.3,depthWrite:false}:{};
 const matiere=c=>garder('sol'+c+!!A.fond,()=>trouer(new T.MeshLambertMaterial({color:c,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,...verre()})));
 /* Un parking, une voie ou un talus : percé seulement par les rampes. */
 const dalle=c=>garder('dalle'+c+!!A.fond,()=>trouer(new T.MeshLambertMaterial({color:c,side:T.DoubleSide,...verre()}),vides.r)),filet=c=>garder('filet'+c,()=>trouer(new T.LineBasicMaterial({color:c}),vides.r));
 const trait=c=>garder('trait'+c,()=>trouer(new T.LineBasicMaterial({color:c})));
 const libre=c=>garder('libre'+c,()=>new T.MeshLambertMaterial({color:c,side:T.DoubleSide}));

 /* ---------- lignes et parois ---------- */
 /* Les formes refaites à chaque mouvement : celles d'avant sont jetées au suivant. */
 const tempo=[],passer=m=>{tempo.push(m);return poser(m)};
 /* Une ligne, point par point le long du sol. Ce qui sort du cadre connu n'est pas dessiné. */
 const dedans=a=>{const [x0,y0,x1,y1]=maille().cadre;return a[0]>=x0&&a[0]<=x1&&a[1]>=y0&&a[1]<=y1};
 const suivre=(a,b,h,pas=1)=>{const n=Math.max(1,Math.ceil(lg(sub(b,a))/pas)),l=[];let p=a;for(let k=1;k<=n;k++){const q=add(a,sub(b,a),k/n);if(dedans(p)&&dedans(q))l.push(V(p[0],p[1],h(p)),V(q[0],q[1],h(q)));p=q}return l};
 const contour=(p,h,pas)=>p.flatMap((a,i)=>suivre(a,p[(i+1)%p.length],h,pas));
 const segments=(l,m)=>new T.LineSegments(new T.BufferGeometry().setFromPoints(l),m);
 /* Une paroi verticale sous une ligne : de bas(q) à haut(q). */
 function mur(p,bas,haut,ferme=true){
  const v=[];p.forEach((a,i)=>{if(!ferme&&i===p.length-1)return;const b=p[(i+1)%p.length],n=Math.max(1,Math.ceil(lg(sub(b,a))/.7));
   for(let k=0;k<n;k++){const q=add(a,sub(b,a),k/n),r=add(a,sub(b,a),(k+1)/n),[w,x,y,z]=[V(q[0],q[1],bas(q)),V(r[0],r[1],bas(r)),V(r[0],r[1],haut(r)),V(q[0],q[1],haut(q))];v.push(w,x,y,w,y,z)}});
  const b=new T.BufferGeometry().setFromPoints(v);b.computeVertexNormals();return b;
 }
 const plein=(geo,m,id,ombre=true)=>{const x=new T.Mesh(geo,m);x.castShadow=ombre;x.receiveShadow=true;x.userData=id||{};return x};

 /* ---------- les courbes de niveau ---------- */
 /* Tous les 50 cm, plus marquées tous les mètres. Sur un terrain très pentu elles s'espacent, pour rester lisibles. */
 const ESPACES=[[20,.5,1],[45,1,5],[Infinity,2,10]];
 let courbes=null;
 function lesCourbes(){
  const t=maille(),g=R.plusGrand(),pente=g?R.terrain(g.pts).pente:0,[,pas,fort]=ESPACES.find(([p])=>pente<=p);if(courbes?.t===t&&courbes.pas===pas)return courbes;
  courbes?.l.forEach(g=>g.dispose());const {xs,ys,nx,ny,z,REF}=t,fines=[],fortes=[];
  for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){if(!t.connu[j*(nx-1)+i])continue;
   const c=[[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>[xs[i+a],ys[j+b],z[(j+b)*nx+i+a]+REF]);
   for(const f of [[c[0],c[1],c[2]],[c[0],c[2],c[3]]]){const l=f.map(a=>a[2]);
    for(let h=Math.ceil(Math.min(...l)/pas)*pas;h<=Math.max(...l);h+=pas){
     const s=[];f.forEach((a,k)=>{const b=f[(k+1)%3];if((a[2]<h)!==(b[2]<h)){const u=(h-a[2])/(b[2]-a[2]);s.push(V(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,h-REF+.16))}});
     if(s.length===2)(Math.abs(h/fort-Math.round(h/fort))<.01?fortes:fines).push(...s)}}
  }
  return courbes={t,pas,l:[fines,fortes].map(l=>new T.BufferGeometry().setFromPoints(l))};
 }

 /* ---------- le décor : tout ce qui ne bouge pas pendant un geste ---------- */
 /* En vue « Façade », une butte entre l'œil et les bâtiments est coupée là où elle cacherait leur pied. null : rien ne gêne. */
 function devant(){
  const u=[Math.sin(oeil.az),-Math.cos(oeil.az)],n=[-u[1],u[0]],p=M.projet.bats().flatMap(o=>o.pts);if(oeil.mode!=='face'||!p.length||!R.actif())return null;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1],w=p.map(a=>dot(a,n)),d=Math.max(...p.map(a=>dot(a,u)))+.6,w0=Math.min(...w),k=Math.max(2,Math.ceil((Math.max(...w)-w0)/2)),l=Array.from({length:k+1},(_,i)=>add([u[0]*d,u[1]*d],n,w0+(Math.max(...w)-w0)*i/k)),pied=l.map(sol);
  for(let x=1;x<400;x++){const ici=l.map(a=>add(a,u,x));if(!ici.some(dedans))return null;if(ici.some((a,i)=>dedans(a)&&sol(a)>pied[i]+.4))return{u,d:d+x-1}}
  return null;
 }
 let decor={cle:null,objets:[],propres:[]};
 function decorer(C,nuit){
  const s=site(),t=maille(),choix=E.outil==='parcelles',face=oeil.mode==='face',f=devant();
  const cle=JSON.stringify([s.id,s.voisins.length,nuit,choix,face&&f,A.fond>0,E.S.parc,terrains().map(o=>o.pts)]);
  if(decor.cle===cle&&decor.trame===t){for(const m of decor.objets)A.groupe.add(m);return}
  decor.propres.forEach(g=>g.dispose());const propres=[],objets=[],mettre=(m,propre=true)=>{m.isFacade=true;objets.push(m);if(propre)propres.push(m.geometry);return m};
  const cadre=[[t.cadre[0],t.cadre[1]],[t.cadre[2],t.cadre[1]],[t.cadre[2],t.cadre[3]],[t.cadre[0],t.cadre[3]]],socle=()=>t.mini-2,terre=nuit?0x5c3035:0xf4f3f1,fond=plein(etaler([cadre],-.02),matiere(nuit?0x52272c:0xd9d6d1),{sol:true},false);mettre(fond);
  s.parcelles.forEach((p,i)=>{const pris=choix&&E.S.parc.includes(i);for(const q of p.ps){const m=mettre(plein(parcelle(q),matiere(pris?0xe6b4a7:C.sol),{parc:i,sol:true},false),false);m.position.y=pris?.05:.01}});
  mettre(segments(s.parcelles.flatMap(p=>p.ps.flatMap(q=>q.flatMap(c=>contour(c,a=>sol(a)+.1,2)))),trait(C.lim)));
  if(!A.fond)mettre(plein(mur(cadre,socle,sol),libre(terre)));
  if(f&&!A.fond){const o=[f.u[0]*f.d,f.u[1]*f.d],n=[-f.u[1],f.u[0]],k=lg([t.cadre[2]-t.cadre[0],t.cadre[3]-t.cadre[1]]),c=[oeil.c[0]*n[0]+oeil.c[1]*n[1],1],bout=v=>add(o,n,c[0]+v),l=[];for(let v=-k;v<=k;v+=1)if(dedans(bout(v)))l.push(bout(v));if(l.length>1)mettre(plein(mur([l[0],l.at(-1)],socle,sol,false),libre(terre),null,false))}
  // Les bâtiments voisins montent jusqu'à leur gouttière, à son altitude relevée par l'IGN. Sans hauteur connue, ils restent à plat au sol.
  if(!face)for(const v of voisins().dessines)for(const [c,...tr] of v.ps){
   if(!v.h){mettre(plein(etaler([c,...tr],.05),matiere(C.vois),{},false));mettre(segments(contour(c,a=>sol(a)+.12),trait(C.lim)));continue}
   const {bas,haut}=R.voisin(v,c),m=M._.bloc(c,bas-t.REF-.3,haut-bas+.3,C.vois,{voisin:true},tr),l=M._.traits(M._.boucle2(c,haut-t.REF),C.lim);A.groupe.remove(m,l);m.material=libre(C.vois);l.material=trait(C.lim);mettre(m);mettre(l);
  }
  decor={cle,trame:t,objets,propres};for(const m of objets)A.groupe.add(m);
 }
 /* Avant les objets du projet : le sol, percé là où il est creusé. rampes : les trous des rampes de sous-sol. */
 function commencer(C,nuit,creux){
  tempo.splice(0).forEach(m=>m.geometry.dispose());creuser(creux,E.S.objs.filter(o=>R.ouvrage(o)).flatMap(o=>M.projet.visible(o).pieces.map(CO.relier)));decorer(C,nuit);
  if($('c_courbes').checked){const [f,g]=lesCourbes().l;poser(new T.LineSegments(f,trait(nuit?0x6c5147:0xc0aa92)));poser(new T.LineSegments(g,trait(nuit?0x86695e:0x7b5f54)))}
 }
 const finir=()=>{for(const [k,g] of etales)if(!servies.has(k)){g.geo.dispose();etales.delete(k)}servies=new Set()};

 /* ---------- les objets du projet ---------- */
 /* Rend false si l'objet est dessiné ailleurs : un bâtiment ou un arbre. */
 function objet(o,C,choisi,nuit){
  if(o.kind==='bat'||o.kind==='arbre')return false;
  const g=R.ouvrage(o);if(g){ouvrage(o,g,C,choisi,nuit);return true}
  const id={id:o.id},sous=o.kind==='terrain',dz=sous?.05:.12,v=sous?{pieces:[[o.pts]],dessus:[]}:M.projet.visible(o),ligne=choisi||o.kind==='terrain'?0x17784a:C.lim;
  for(const q of v.pieces)drape(q,dz,{terrain:C.ter,vert:C.vert,voirie:C.voi,parking:C.park}[o.kind],id);
  passer(segments(CO.tour(o.pts,v.dessus).flatMap(([a,b])=>suivre(a,b,a=>sol(a)+dz+.06)),trait(ligne)));
  return true;
 }
 /* Un parking plat, ou la voie en rampe qui le touche. Autour : la terre ajoutée descend en talus, de la couleur du sol, avec un trait fin à son pied ;
  * un mur gris ferme ce que le talus n'a pas la place de couvrir, et le côté où le terrain est creusé. */
 function ouvrage(o,g,C,choisi,nuit){
  const id={id:o.id},parc=o.kind==='parking',dz=parc?.05:.02,z=a=>R.auPied(o,a)+dz,gris=nuit?0x71564b:0x886b61,v=M.projet.visible(o);
  for(const q of v.pieces)passer(plein(etaler(q,0,z),dalle(parc?C.park:C.voi),id,false));passer(segments(CO.tour(g.p,v.dessus).flatMap(([a,b])=>suivre(a,b,a=>z(a)+.05)),filet(choisi?0x17784a:C.lim)));
  if(parc)M._.marquage(horsTrou(places(o),trous),nuit?0xd8c1a9:0xffffff,id,z,v.dessus);
  const {talus,murs,pied}=bords(g,dz),forme=l=>{const b=new T.BufferGeometry().setFromPoints(l);b.computeVertexNormals();return b};
  if(talus.length)passer(plein(forme(talus),dalle(C.ter),id));murs.push(...marches(o));if(murs.length)passer(plein(forme(murs),libre(gris),id));if(pied.length)passer(segments(pied,filet(C.lim)));
 }
 /* Les murs entre un ouvrage et les couches plus basses posées dessus. */
 const marches=o=>{const REF=R.REF(),l=[];for(const [a,b,zo,zx] of R.marches(o)){const [p,q,r,s]=[[a,zo[0]],[b,zo[1]],[b,zx[1]],[a,zx[0]]].map(([c,z])=>V(c[0],c[1],z-REF+.03));l.push(p,q,r,p,r,s)}return l};
 /* Le bord d'un ouvrage : triangles du talus et des murs, et ligne au pied du talus. dz : écart de la dalle au-dessus de son niveau. */
 function bords(g,dz){
  const REF=R.REF(),pt=(a,z)=>V(a[0],a[1],z),talus=[],murs=[],pied=[],quad=(l,a,b,c,d)=>l.push(a,b,c,a,c,d),r=g.rayons.map(a=>{
   const h=a.h-REF+dz,bas=a.contre===null?sol(a.pied)-.05:a.contre-REF,plein=a.creuse&&a.contre===null;
   return{...a,h,zp:a.mur>.05&&!a.creuse?h-a.d/1.5:Math.min(h-a.d/1.5,sol(a.pied)-.02),haut:plein?sol(a.a)+.07:h,bas:plein?h-.05:bas,plein};
  });
  r.forEach((a,i)=>{
   if(a.cache)return;const b=r[(i+1)%r.length],creuse=a.plein||b.plein;
   if(a.d>.05||b.d>.05){quad(talus,pt(a.a,a.h),pt(a.pied,a.zp),pt(b.pied,b.zp),pt(b.a,b.h));for(const u of [0,.5]){const f=[u,u+.5].map(t=>{const q=add(a.pied,sub(b.pied,a.pied),t);return pt(q,Math.max(sol(q),a.zp+(b.zp-a.zp)*t)+.09)});pied.push(...f)}}
   if(creuse){if(lg(sub(b.a,a.a))>.01)quad(murs,pt(a.a,a.plein?a.bas:a.h),pt(b.a,b.plein?b.bas:b.h),pt(b.a,Math.max(b.h,b.haut)),pt(a.a,Math.max(a.h,a.haut)))}
   else if(a.zp-a.bas>.06||b.zp-b.bas>.06)quad(murs,pt(a.pied,Math.min(a.bas,a.zp)),pt(b.pied,Math.min(b.bas,b.zp)),pt(b.pied,b.zp),pt(a.pied,a.zp));
  });
  return{talus,murs,pied};
 }
 /* Au pied d'un bâtiment : le vide sous son niveau le plus bas est fermé par un soubassement gris.
  * Bâtiment choisi, onglet « Pente » ouvert : une bande de couleur dit ce qui est dégagé, en partie enterré ou enterré. */
 const TEINTES={degage:0x67863b,partie:0xe0952b,enterre:0x8a5a3a};
 function bas(o,choisi){
  if(o.z0>0)return;const b=R.batiment(o),REF=R.REF(),id={id:o.id},p=window.MaquetteCalculs.auSol(o),z0=b.plancher-REF;
  if(b.plancher-b.bas>.03)passer(plein(mur(p,a=>Math.min(sol(a)-.05,z0),()=>z0),libre(0x886b61),id));
  if(!choisi||!M.voirFacades?.())return;
  const d=b.ajoute?b.dessous:b.premier,par={},direct=aire(p)>0?1:-1;
  b.tour.forEach((c,i)=>{
   const u=uni(sub(c.b,c.a)),w=[u[1]*direct,-u[0]*direct],e=d.cotes[i].e,n=e.length-1,pt=k=>add(add(c.a,u,k*c.L/n),w,.09);
   for(let k=0;k<n;k++){const f=pt(k),g=pt(k+1),y=q=>Math.max(z0,sol(q))+.02,[a,h]=[y(f),y(g)];(par[R.teinte((e[k]+e[k+1])/2)]??=[]).push(V(f[0],f[1],a),V(g[0],g[1],h),V(g[0],g[1],h+.3),V(f[0],f[1],a),V(g[0],g[1],h+.3),V(f[0],f[1],a+.3))}
  });
  for(const [t,v] of Object.entries(par))passer(plein(new T.BufferGeometry().setFromPoints(v),garder('bande'+t,()=>new T.MeshBasicMaterial({color:TEINTES[t],side:T.DoubleSide})),id,false));
 }
 M.reliefScene={commencer,objet,bas,finir,sol,suivre,devant,mur,bords,marches,draper,dallage,horizon,lointain,cadre:()=>maille().cadre,percee:a=>trous.some(p=>dans(a,p))};
})();
