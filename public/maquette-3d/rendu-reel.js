/* Le moteur d'image de la perspective, chargé au premier clic. Une scène à part, faite des mêmes façades, styles et plans que la maquette.
 * Une image est la moyenne de nombreux passages : le soleil bouge un peu à chaque fois (ombres douces), et une lampe parcourt le ciel (lumière du jour, coins sombres). */
(function(){
 'use strict';
 const M=window.Maquette3D,T=window.THREE,F=window.MaquetteFacades,S=window.MaquetteStyles,L=window.PlanProjet,K=window.MaquetteCalculs,{creer:lireTerrain,ranger}=window.PerspectiveTerrain,{percer}=window.MaquetteRampes,{add,sub,lg,uni,dot,dans,aire}=window.MaquetteGeometrie;
 const {etat:E,site,voisins,bats,plans:P,relief:Z}=M.projet,RS=M.reliefScene;if(!T)return;
 const V=(x,y,z=0)=>new T.Vector3(x,z,-y),lin=c=>new T.Color(c).convertSRGBToLinear(),lisse=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)},mel=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 let graine=1;const semer=n=>{graine=(n*7919+13)%2147483647||1},hz=(a=1,b=0)=>{graine=graine*16807%2147483647;return b+(a-b)*(graine-1)/2147483646};
 const trianguler=p=>T.ShapeUtils.triangulateShape(p.map(a=>new T.Vector2(a[0],a[1])),[]);

 /* ---------- ressources : ciels, feuillages, personnes et voiture ---------- */
 const BIENS=window.RenduBiens;if(!BIENS)return;const octets=t=>{const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<u.length;i++)u[i]=s.charCodeAt(i);return u.buffer},attentes=[];
 const deq=(q,n)=>{const a=new Uint16Array(octets(q.d)),r=new Float32Array(a.length);for(let i=0;i<a.length;i++)r[i]=q.m[i%n]+a[i]/65535*q.e[i%n];return r};
 function photo(src,srgb=true){const i=new Image(),t=new T.Texture(i);t.encoding=srgb?T.sRGBEncoding:T.LinearEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;attentes.push(new Promise(ok=>{i.onload=i.onerror=()=>{t.needsUpdate=true;ok()}}));i.src=src;return t}
 function solide(o){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(deq(o.p,3),3));g.setAttribute('normal',new T.BufferAttribute(Float32Array.from(new Int8Array(octets(o.n)),v=>v/127),3));g.setAttribute('uv',new T.BufferAttribute(o.u?deq(o.u,2):new Float32Array(g.attributes.position.count*2),2));g.setIndex(new T.BufferAttribute(new(o.g?Uint32Array:Uint16Array)(octets(o.i)),1));return g}

 /* ---------- images des matières, dessinées ici ---------- */
 function toile(l,h,f,fond='#fff'){const c=document.createElement('canvas');c.width=l;c.height=h;const x=c.getContext('2d');if(fond){x.fillStyle=fond;x.fillRect(0,0,l,h)}f(x,l,h);return c}
 const g=v=>{v=Math.max(0,Math.min(255,Math.round(v)));return`rgb(${v},${v},${v})`};
 const grain=(x,l,h,n,a,b,t=1.5)=>{for(let i=0;i<n;i++){x.fillStyle=g(hz(b,a));x.globalAlpha=.55;x.fillRect(hz(l),hz(h),t,t)}x.globalAlpha=1};
 const MOTIFS={ // t : taille en mètres ; r : rugosité ; b : relief en mètres
  enduit:{t:[2,2],r:.93,b:.006,f:(x,l,h)=>{x.fillStyle=g(236);x.fillRect(0,0,l,h);grain(x,l,h,60000,205,255,2)}},
  beton:{t:[2.8,2.8],r:.85,b:.006,f:(x,l,h)=>{x.fillStyle=g(236);x.fillRect(0,0,l,h);for(let i=0;i<70;i++){x.globalAlpha=.05;x.fillStyle=g(hz()>.5?200:255);x.beginPath();x.ellipse(hz(l),hz(h),hz(160,30),hz(90,20),hz(3),0,7);x.fill()}x.globalAlpha=1;grain(x,l,h,9000,185,250,2);x.fillStyle=g(170);x.fillRect(0,0,l,4);x.fillRect(0,0,4,h)}},
  bois:{t:[1.12,3.2],r:.72,b:.012,f:(x,l,h)=>{const n=8,w=l/n;for(let i=0;i<n;i++){const v=hz(250,205);x.fillStyle=g(v);x.fillRect(i*w,0,w,h);for(let k=0;k<46;k++){x.globalAlpha=hz(.16,.03);x.fillStyle='#5a3a1c';const a=i*w+hz(w);x.beginPath();x.moveTo(a,0);x.bezierCurveTo(a+hz(5,-5),h*.3,a+hz(5,-5),h*.7,a+hz(3,-3),h);x.lineWidth=hz(1.8,.5);x.strokeStyle='#5a3a1c';x.stroke()}x.globalAlpha=1;x.fillStyle='#241608';x.fillRect(i*w,0,7,h);const j=hz(h);x.fillRect(i*w,j,w,2)}}},
  metal:{t:[.9,1],r:.45,m:.35,b:.03,f:(x,l,h)=>{x.fillStyle=g(238);x.fillRect(0,0,l,h);for(let i=0;i<3;i++){const a=i*l/3,d=x.createLinearGradient(a,0,a+46,0);d.addColorStop(0,g(120));d.addColorStop(.35,g(255));d.addColorStop(.75,g(255));d.addColorStop(1,g(215));x.fillStyle=d;x.fillRect(a,0,46,h)}}},
  zinc:{t:[1,1],r:.42,m:.4,b:.02,f:(x,l,h)=>{x.fillStyle=g(240);x.fillRect(0,0,l,h);for(const i of [0,l/2]){x.fillStyle=g(140);x.fillRect(i,0,8,h);x.fillStyle=g(255);x.fillRect(i+8,0,9,h)}}},
  pierre:{t:[2.7,1.8],r:.92,b:.014,f:(x,l,h)=>{x.fillStyle='#d9d5cc';x.fillRect(0,0,l,h);grain(x,l,h,9000,185,235,2);const hs=[.13,.17,.11,.16,.14,.12,.17];let y=0;for(const k of hs){const H=k*h;let a=0;while(a<l-20){let w=hz(300,110);if(a+w>l-95)w=l-a;const v=hz(250,206),c=hz(9,-7),j=()=>hz(4,-1);x.fillStyle=`rgb(${v+c|0},${v|0},${v-c*1.3|0})`;x.beginPath();x.moveTo(a+5+j(),y+5+j());x.lineTo(a+w-4-j(),y+5+j());x.lineTo(a+w-4-j(),y+H-4-j());x.lineTo(a+5+j(),y+H-4-j());x.closePath();x.lineJoin='round';x.lineWidth=5;x.strokeStyle=x.fillStyle;x.fill();x.stroke();for(let m=0;m<150;m++){x.globalAlpha=.13;x.fillStyle=g(v+hz(26,-52));x.beginPath();x.ellipse(a+8+hz(w-18),y+8+hz(H-16),hz(14,2),hz(5,1),hz(.5,-.5),0,7);x.fill()}x.globalAlpha=1;a+=w}y+=H}}},
  schiste:{t:[2.2,1.4],r:.88,b:.03,f:(x,l,h)=>{x.fillStyle=g(70);x.fillRect(0,0,l,h);const r=15,H=h/r;for(let j=0;j<r;j++){let a=0;while(a<l-10){let w=hz(220,60);if(a+w>l-50)w=l-a;const v=hz(255,150);x.fillStyle=`rgb(${v|0},${v*.97|0},${v*.92|0})`;x.beginPath();x.moveTo(a+3,j*H+hz(7,2));x.lineTo(a+w-3,j*H+hz(7,2));x.lineTo(a+w-hz(9,2),(j+1)*H-hz(7,2));x.lineTo(a+hz(9,2),(j+1)*H-hz(7,2));x.fill();a+=w}}grain(x,l,h,9000,120,250,2)}},
  brique:{t:[.88,.6],r:.9,b:.012,f:(x,l,h)=>{x.fillStyle=g(214);x.fillRect(0,0,l,h);const r=8,H=h/r,w=l/4;for(let j=0;j<r;j++)for(let i=-1;i<5;i++){const v=hz(255,205),k=((i+4)%4);semer(j*17+k*5+3);x.fillStyle=g(hz(255,200));x.fillRect(i*w+(j%2)*w/2+6,j*H+6,w-12,H-12);void v}grain(x,l,h,7000,185,255,2)}},
  tuile:{t:[1.32,1.4],r:.85,b:.05,f:(x,l,h)=>{const n=6,r=4,w=l/n,H=h/r;for(let j=0;j<r;j++)for(let i=0;i<n;i++){const v=hz(255,185),d=x.createLinearGradient(i*w,0,i*w+w,0);d.addColorStop(0,g(v*.42));d.addColorStop(.5,g(v));d.addColorStop(1,g(v*.42));x.fillStyle=d;x.fillRect(i*w,j*H,w,H);x.fillStyle='rgba(30,10,4,.55)';x.fillRect(i*w,j*H+H-12,w,12)}grain(x,l,h,8000,120,240,2)}},
  ardoise:{t:[1.2,1],r:.55,m:.05,b:.012,f:(x,l,h)=>{const n=5,r=5,w=l/n,H=h/r;for(let j=0;j<r;j++)for(let i=-1;i<=n;i++){semer(j*31+((i+n)%n)*7+1);x.fillStyle=g(hz(255,180));x.fillRect(i*w+(j%2)*w/2,j*H,w,H);x.fillStyle='rgba(0,0,0,.6)';x.fillRect(i*w+(j%2)*w/2,j*H,3.5,H);x.fillRect(i*w+(j%2)*w/2,j*H+H-6,w,6)}grain(x,l,h,7000,150,240,2)}},
  asphalte:{t:[4.4,4.4],r:.93,b:.004,f:x=>x},
  pre:{t:[2.6,2.6],r:1,b:.01,f:x=>x},
  bitume:{t:[3,3],r:.95,b:.006,f:(x,l,h)=>{x.fillStyle=g(200);x.fillRect(0,0,l,h);grain(x,l,h,90000,130,255,2)}},
  dalle:{t:[2.4,1.2],r:.85,b:.006,f:(x,l,h)=>{for(let j=0;j<2;j++)for(let i=0;i<4;i++){x.fillStyle=g(hz(250,228));x.fillRect(i*l/4,j*h/2,l/4,h/2);x.fillStyle=g(150);x.fillRect(i*l/4,j*h/2,3,h/2);x.fillRect(i*l/4,j*h/2,l/4,3)}grain(x,l,h,16000,190,255,2)}},
  gazon:{t:[3.7,3.7],r:1,b:.02,f:(x,l,h)=>{x.fillStyle=g(150);x.fillRect(0,0,l,h);for(let i=0;i<42000;i++){x.globalAlpha=.6;x.strokeStyle=g(hz(255,70));x.lineWidth=1.3;const a=hz(l),b=hz(h);x.beginPath();x.moveTo(a,b);x.lineTo(a+hz(5,-5),b-hz(11,4));x.stroke()}x.globalAlpha=1}}
 };
 const images=new Map();
 function image(k){
  if(!MOTIFS[k])return null;if(images.has(k))return images.get(k);const m=MOTIFS[k];if(k==='asphalte'||k==='pre'){const f=e=>{const t=photo(BIENS.img[k==='pre'?'herbe':k],e);t.repeat.set(1/m.t[0],1/m.t[1]);return t},r={couleur:f(true),relief:f(false)};images.set(k,r);return r}semer(k.length*31+k.charCodeAt(0));
  const c=toile(1024,1024,m.f),t=e=>{const x=new T.CanvasTexture(c);x.wrapS=x.wrapT=T.RepeatWrapping;x.repeat.set(1/m.t[0],1/m.t[1]);x.anisotropy=8;x.encoding=e;return x},r={couleur:t(T.sRGBEncoding),relief:t(T.LinearEncoding)};images.set(k,r);return r;
 }
 /* Nuances du temps : une façade n'est jamais d'une seule teinte, et son pied est un peu plus sombre. */
 const BRUIT='float hh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float nn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}float ff(vec3 p){return .5*nn(p)+.25*nn(p*2.03)+.125*nn(p*4.1)+.0625*nn(p*8.3);}\n';
 function nuancer(m,force,pied){
  m.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 vMonde;\n'+(pied?'attribute float pose;varying float vPose;\n':'')+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvMonde=(modelMatrix*vec4(transformed,1.)).xyz;'+(pied?'vPose=pose;':''));
   s.fragmentShader='varying vec3 vMonde;\n'+(pied?'varying float vPose;\n':'')+BRUIT+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\ndiffuseColor.rgb*=1.+${force.toFixed(3)}*(ff(vMonde*vec3(.55,.22,.55))-.47)*2.;${pied?'diffuseColor.rgb*=mix(.80,1.,smoothstep(-.05,.55,vMonde.y-vPose+.25*nn(vMonde*3.)));':''}`);
  };m.customProgramCacheKey=()=>'n'+force+pied;return m;
 }
 const matieres=new Map();
 function mat(c,k='lisse',p={}){
  const cle=c+k+JSON.stringify(p);if(matieres.has(cle))return matieres.get(cle);
  const {force=.05,pied=true,...q}=p,i=image(k),d=MOTIFS[k]||{r:.7};
  const m=nuancer(new T.MeshStandardMaterial({color:lin(c),map:i?.couleur||null,bumpMap:i?.relief||null,bumpScale:d.b||0,roughness:d.r,metalness:d.m||0,...q}),k==='lisse'?force*.4:force,pied);matieres.set(cle,m);return m;
 }

 /* ---------- la scène ---------- */
 const R={larg:1,haut:1},sc=new T.Scene(),cam=new T.PerspectiveCamera(50,1,.12,900),G={};
 for(const k of ['projet','sol','voisins','arbres','haies','personnes','voitures','balcons','herbe','loin'])sc.add(G[k]=new T.Group());
 /* Rendre la mémoire des formes remplacées. partage : forme gardée pour la suite ; jetable : matière faite pour cette fois. */
 const vider=q=>{q.traverse(m=>{if(!m.isMesh)return;if(!m.partage)m.geometry.dispose();for(const x of [m.material].flat())if(x.jetable)x.dispose();if(m.isInstancedMesh)m.dispose()});q.clear()};
 const jetable=m=>{m.jetable=true;return m};
 const maille=(geo,m,o={})=>{const x=new T.Mesh(geo,m);x.castShadow=o.ombre!==false;x.receiveShadow=true;return x};
 const forme=ps=>{const [c,...t]=ps,s=new T.Shape(c.map(a=>new T.Vector2(a[0],a[1])));s.holes=t.map(q=>new T.Path(q.map(a=>new T.Vector2(a[0],a[1]))));return s};
 function nappe(l,z,m,ou=G.sol){if(!l.length)return;const q=new T.ShapeGeometry(l.map(forme));q.rotateX(-Math.PI/2);const x=maille(q,m,{ombre:false});x.position.y=z;ou.add(x);return x}
 function bloc(l,z,h,m,ou,ombre=true){if(!l.length)return;const q=new T.ExtrudeGeometry(l.map(forme),{depth:h,bevelEnabled:false});q.rotateX(-Math.PI/2);const x=maille(q,m,{ombre});x.position.y=z;ou.add(x);return x}

 /* Sur la pente : une matière demande où placer son motif. Vue du ciel sur le sol, le long du mur sinon. */
 function motiver(q){const p=q.attributes.position,n=q.attributes.normal,u=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=n.getX(i),c=n.getZ(i),l=Math.hypot(a,c);if(Math.abs(n.getY(i))>.6||!l){u[2*i]=x;u[2*i+1]=-z}else{u[2*i]=(x*c-z*a)/l;u[2*i+1]=y}}q.setAttribute('uv',new T.BufferAttribute(u,2));return q}
 const etendre=(q,m,ombre=false)=>{const x=maille(motiver(q),m,{ombre});G.sol.add(x);return x};
 const facettes=(l,m,ombre)=>{if(!l.length)return;const q=new T.BufferGeometry().setFromPoints(l);q.computeVertexNormals();return etendre(q,m,ombre)};
 /* Une surface au sol, à plat ou posée sur le relief. */
 const couvrir=(l,z,m)=>{if(l.length)return Z.actif()?etendre(RS.draper(l,z),m):nappe(l,z,m)};

 /* ---------- vitrages : le reflet du dehors, et une pièce derrière ---------- */
 const reflets=new T.WebGLCubeRenderTarget(512,{type:T.HalfFloatType,format:T.RGBAFormat,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),sonde=new T.CubeCamera(.3,900,reflets);
 const commun={uCiel:{value:reflets.texture},uJour:{value:1},uSoir:{value:0}};
 const vitre=(o,teinte)=>jetable(new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...commun,uH1:{value:o.z0+o.h1},uH:{value:o.h},uZ0:{value:o.z0},uJ:{value:Z.rdj(o)?.h||0},uT:{value:lin(teinte)},uG:{value:o.id%97}},
  vertexShader:'varying vec3 vP,vN;varying vec2 vU;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;vU=uv;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:`uniform samplerCube uCiel;uniform float uJour,uSoir,uH1,uH,uZ0,uJ,uG;uniform vec3 uT;varying vec3 vP,vN;varying vec2 vU;
   float h1(vec2 p){p=fract(p*vec2(.1031,.1030)+uG*.013);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
   void main(){
    vec3 N=normalize(vN),D=normalize(vP-cameraPosition);if(dot(N,D)>0.)N=-N;
    vec3 re=reflect(D,N);vec3 env=textureCube(uCiel,re).rgb;
    float c=clamp(-dot(D,N),0.,1.),F=.085+.915*pow(1.-c,4.6);
    vec3 U=normalize(vec3(N.z,1e-5,-N.x));vec3 d=vec3(dot(D,U),D.y,max(1e-3,-dot(D,N)));if(abs(d.x)<1e-4)d.x=1e-4;if(abs(d.y)<1e-4)d.y=1e-4;
    float niv=uJ>0.&&vU.y<uZ0?-2.:vU.y<uH1?-1.:floor((vU.y-uH1)/uH),bas=niv<-1.5?uZ0-uJ:niv<0.?uZ0:uH1+niv*uH,H=(niv<-1.5?uJ:niv<0.?uH1-uZ0:uH)-.22,W=4.3,X=vU.x+niv*1.37,cel=floor(X/W);
    vec3 o=vec3(X-cel*W,clamp(vU.y-bas,.02,H-.02),0.);float a=h1(vec2(cel,niv)),b=h1(vec2(cel+7.,niv+3.)),P=3.4+2.*a;
    vec3 t=vec3((d.x>0.?W-o.x:-o.x)/d.x,(d.y>0.?H-o.y:-o.y)/d.y,P/d.z);float m=min(t.x,min(t.y,t.z));vec3 q=o+d*m,col;
    if(m==t.y)col=d.y>0.?vec3(.86):mix(vec3(.42,.29,.18),vec3(.55,.50,.45),step(.6,b))*(.9+.1*step(.5,fract(q.x*6.)));
    else if(m==t.z){col=mix(vec3(.80,.77,.72),vec3(.55,.62,.62),step(.75,a));float px=q.x/W,py=q.y;if(px>.60&&px<.80&&py<2.05)col=vec3(.62,.55,.47);if(px>.16&&px<.45&&py>1.25&&py<1.95)col=mix(vec3(.30,.34,.38),vec3(.75,.55,.35),b);if(px>.08&&px<.52&&py<.75)col=mix(vec3(.30,.30,.31),vec3(.48,.36,.27),a);}
    else col=vec3(.76,.74,.70);
    float jour=exp(-q.z*.42)*.55+.05;vec3 dedans=col*(jour*uJour*.62+uSoir*step(.45,a)*vec3(1.25,.86,.5)*(.5+.5*q.y/H));
    float r=h1(vec2(cel+2.,niv+9.)),pli=.5+.5*sin(X*52.+3.*sin(X*7.));
    if(r>.42){float x=o.x/W,cote=step(.5,b);float dans=mix(step(x,.36*r),step(1.-.36*r,x),cote);if(r>.86)dans=1.;vec3 vo=vec3(.86,.85,.82)*(.62+.38*pli)*uJour*.34+uSoir*.25*vec3(1.,.8,.55);dedans=mix(dedans,vo,dans*(r>.86?.72:.9));}
    vec3 e=mix(dedans*mix(vec3(1.),uT*1.6+.35,.35)*.82,env,F);gl_FragColor=vec4(e,1.);
   }`}));

 /* ---------- les bâtiments du projet : mêmes formes que la maquette ---------- */
 const mix2=(a,b,t)=>'#'+new T.Color(a).lerp(new T.Color(b),t).getHexString();
 const voile=opacity=>({transparent:true,opacity,side:T.DoubleSide,depthWrite:false,pied:false});
 function habits(o,s){
  const metal={roughness:.4,metalness:.45,pied:false},peint={roughness:.5,pied:false};
  return{mur:()=>mat(s.murC,s.mur==='lisse'?'enduit':s.mur),rdc:()=>mat(s.rdcC,s.rdc),haut:()=>mat(s.hautC,s.haut,{pied:false}),fond:()=>mat(s.fondC,s.fond,{pied:false}),socle:()=>mat(s.socleC,'enduit'),
   appui:()=>mat(mix2(s.murC,'#9a9a98',.28),'beton',{pied:false}),dalle:()=>mat(mix2(s.murC,'#a9a7a2',.3),'beton',{pied:false}),plafond:()=>mat(mix2(s.murC,'#ffffff',.4),'enduit',{pied:false}),sol:()=>mat('#b9b2a6','dalle',{pied:false}),
   cadre:()=>mat(s.cadreC,'lisse',peint),vitre:()=>vitre(o,s.vitreC),porte:()=>mat(s.volets==='oui'?s.voletC:mix2(s.cadreC,'#7a5a3c',.35),'lisse',peint),volet:()=>mat(s.voletC,'lisse',peint),encadre:()=>mat(s.encadreC,'enduit'),
   garde:()=>s.garde==='bois'?mat(s.gardeC,'lisse',{roughness:.7,pied:false}):mat(s.gardeC,'lisse',metal),plein:()=>mat(s.pleinC||s.murC,s.plein||s.mur,{pied:false}),
   verre:()=>jetable(new T.MeshStandardMaterial({color:lin('#bcd0d4'),roughness:.05,metalness:0,envMap:R.ambiance||null,envMapIntensity:1.2,...(({pied,...v})=>v)(voile(.26))})),tole:()=>mat(s.gardeC,'lisse',voile(.8)),grille:()=>mat(s.gardeC,'lisse',voile(.5)),
   deco:()=>mat(s.decoC,'enduit',{pied:false}),colombage:()=>mat(s.boisC,'lisse',{roughness:.75,pied:false}),claustra:()=>mat(s.boisC,'lisse',{roughness:.75,pied:false}),sousToit:()=>mat(s.boisC,'bois',{pied:false}),rive:()=>mat(s.colombages==='oui'?s.boisC:s.toitC,'lisse',peint),
   toit:()=>mat(s.toitC,s.toit==='lisse'?'zinc':s.toit,{pied:false}),terrasse:()=>mat('#b5b2aa','bitume',{pied:false}),couvertine:()=>mat(s.traits?'#d8d8d6':s.corniche==='oui'||s.bandeaux!=='non'?s.decoC:s.haut!=='non'?s.hautC:s.cadreC,'lisse',metal),
   creux:()=>mat('#1b1d21','lisse',{roughness:1,pied:false}),indicatif:()=>mat(mix2(s.murC,s.vitreC,.38),'lisse')};
 }
 const planDe=o=>{const b=P.garde(o);return b?.niv.some(L.dessine)||b?.rdj&&Z.rdj(o)&&L.dessine(b.rdj)?P.vue(P.active,o).p:null};
 /* Ce que l'on sait du terrain : rue, murs, portes, balcons. Relu par charger(). */
 let ici=null;
 function batir(){
  vider(G.projet);
  for(const o of bats()){
   const s=S.complet(o),r=F.construire(o,planDe(o),P.lire,s,trianguler,M.auPied(o)),h=habits(o,s),w=L.repere(o),pose=Z.actif()?Z.pied(o)-o.z0:0,co=Math.cos(w.w),si=Math.sin(w.w);
   for(const [k,m] of Object.entries(r.lots)){
    const geo=new T.BufferGeometry();for(const [n,v,t] of [['position',m.p,3],['normal',m.n,3],['uv',m.u,2]])geo.setAttribute(n,new T.Float32BufferAttribute(v,t));
    if(Z.actif()){const n=m.p.length/3,y=new Float32Array(n);for(let i=0;i<n;i++){const a=m.p[3*i],b=-m.p[3*i+2];y[i]=ici.hauteur([w.o[0]+a*co-b*si,w.o[1]+a*si+b*co])}geo.setAttribute('pose',new T.BufferAttribute(y,1))}
    const x=maille(geo,(h[k]||h.mur)(),{ombre:!['verre','tole','grille','vitre','indicatif'].includes(k)});x.position.set(w.o[0],pose,-w.o[1]);x.rotation.y=w.w;x.lot=k;G.projet.add(x);
   }
  }
 }

 /* ---------- le sol ---------- */
 let zones={},sur={};
 const NEUTRE='#aaa596'; // là où Atlas ne connaît rien, et dans les cours du centre-ville
 function poserSol(){
  vider(G.sol);zones=ici.zones;sur={rue:ranger(zones.rue),trottoir:ranger(zones.trottoir),pelouse:ranger(zones.pelouse),herbe:ranger(ici.ville?zones.pelouse:[...zones.pelouse,...zones.autres]),chemins:ranger(zones.chemins),passage:ranger([...zones.dur,...zones.chemins]),voisines:ranger(zones.autres),terrain:ranger(zones.ter.map(t=>[t]))};
  const herbeM=mat('#a3a869','pre',{force:.22,pied:false}),champ=mat('#a9ab72','pre',{force:.28,pied:false}),bit=mat('#8f8a83','asphalte',{force:.12,pied:false}),neutre=mat(NEUTRE,'bitume',{force:.12,pied:false});
  if(Z.actif())poserRelief(site().id?neutre:champ);
  else if(zones.trous.length)nappe([[[[-800,-800],[800,-800],[800,800],[-800,800]],...zones.trous]],-.06,site().id?neutre:champ);
  else{const loin=maille(new T.PlaneGeometry(1600,1600),site().id?neutre:champ,{ombre:false});loin.geometry.rotateX(-Math.PI/2);const uv=loin.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*1600,uv.getY(i)*1600);loin.position.y=-.06;G.sol.add(loin)}
  couvrir(zones.rue,-.02,bit);couvrir(zones.autres,.0,ici.ville?neutre:champ);couvrir(zones.pelouse,.0,herbeM);couvrir(zones.verts,.012,mat('#a0a765','pre',{force:.2,pied:false}));
  const pave=mat('#c3c0b9','dalle',{pied:false}),allee=mat('#cbc6bb','dalle',{pied:false});if(Z.actif()){couvrir(zones.trottoir,.12,pave);for(const q of zones.trottoir)for(const c of q)etendre(RS.mur(c,a=>RS.sol(a)-.04,a=>RS.sol(a)+.12),mat('#c3c0b9','dalle',{pied:false,side:T.DoubleSide}));if(zones.chemins.length)etendre(RS.dallage(zones.chemins,.03,ici.hauteur),allee)}else{bloc(zones.trottoir,-.02,.14,pave,G.sol,false);nappe(zones.chemins,.03,allee)}
  couvrir(zones.bordure,.02,mat('#a9a498','bitume',{pied:false}));
  const enrobe=mat('#92908d','asphalte',{force:.12,pied:false});if(Z.actif())amenager(bit,enrobe);else{nappe(zones.voirie,.02,bit);nappe(zones.parking,.03,enrobe)}
  zones.rampes.forEach(descendre);zones.places=[];
  for(const o of E.S.objs)if(o.kind==='parking'){const CO=window.MaquetteCouches,{dessus}=M.projet.visible(o),c=window.MaquetteRampes.horsTrou(M.projet.places(o),zones.trous).cases,caches=CO.placesCachees(c,dessus);zones.places.push(...c.filter(x=>!caches.includes(x)));const q=[],t=(a,b,d)=>{const e=uni(sub(b,a));for(const [p,s] of CO.dehors([a,d],dessus))q.push([[p,add(p,e,.05),add(s,e,.05),s]])};for(const [a,b,h,d] of c){t(a,b,d);t(b,a,h)}nappe(q.map(p=>p[0]).map(p=>[aire(p)>0?p:p.slice().reverse()]),.036+(Z.actif()?Z.pied(o):0),mat('#e9e9e6','lisse',{pied:false}))}
 }

 /* Le vrai sol sous tout le reste, jusqu'à l'horizon, et le soubassement des bâtiments qui le dépassent. */
 function poserRelief(fond){
  const [x0,y0,x1,y1]=RS.cadre();etendre(RS.draper(percer([[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]],[...zones.trous,...zones.creux]),-.06,true),fond);etendre(RS.lointain(-.06),fond);
  const beton=mat('#b3afa6','beton',{pied:false,side:T.DoubleSide});for(const o of bats()){if(o.z0>0)continue;const b=Z.batiment(o),z=b.plancher-Z.REF();if(b.plancher-b.bas>.03)etendre(RS.mur(window.MaquetteCalculs.auSol(o),a=>Math.min(RS.sol(a)-.1,z),()=>z),beton,true)}
 }
 /* Parkings et voies : à leur niveau, avec leur talus d'herbe et leurs murs. Une voie sans parking suit le sol. */
 function amenager(route,enrobe){
  const beton=mat('#b3afa6','beton',{pied:false,side:T.DoubleSide}),pre=mat('#a3a869','pre',{force:.22,pied:false,side:T.DoubleSide});
  for(const o of E.S.objs){
   if(o.kind!=='voirie'&&o.kind!=='parking')continue;const g=Z.ouvrage(o),l=M.projet.visible(o).pieces.flatMap(q=>percer(q,zones.trous)),parc=o.kind==='parking',m=parc?enrobe:route;if(!g){couvrir(l,parc?.03:.02,m);continue}
   if(l.length)etendre(RS.dallage(l,parc?.03:.02,a=>Z.auPied(o,a),parc?60:1),m);const {talus,murs}=RS.bords(g,.02);murs.push(...RS.marches(o));facettes(talus,pre,true);facettes(murs,beton,true);
  }
 }

 /* La descente d'une rampe : la pente, ses murs, l'entrée sombre sous la façade et le muret autour. */
 function descendre(x){
  const v=(q,z)=>[q[0],z,-q[1]],pose=(l,m)=>{if(!l.length)return;const q=new T.BufferGeometry(),p=l.flatMap(s=>s[0]);q.setAttribute('position',new T.Float32BufferAttribute(p,3));q.setAttribute('uv',new T.Float32BufferAttribute(l.flatMap(s=>s[1]),2));q.computeVertexNormals();G.sol.add(maille(q,m))};
  const pente=[],murs=[],noir=[],lisere=Z.actif()?.04:0;
  for(const c of x.sol){const p=aire(c)>0?c:c.slice().reverse();for(const f of trianguler(p))for(const i of f)pente.push([v(p[i],x.z(p[i])),p[i]])}
  for(const {a,b,za,zb,ouvert} of x.murs){const l=lg(sub(b,a)),A=[v(a,x.dessus(a)+lisere),[0,0]],B=[v(b,x.dessus(b)+lisere),[l,0]];(ouvert?noir:murs).push(A,B,[v(b,zb),[l,zb]],A,[v(b,zb),[l,zb]],[v(a,za),[0,za]])}
  const deux={side:T.DoubleSide,pied:false};pose(pente,mat('#8c8a86','bitume',deux));pose(murs,mat('#bdb9b0','beton',deux));pose(noir,mat('#1b1d21','lisse',{...deux,roughness:1}));if(Z.actif())murets(x);else bloc(x.bord,0,.35,mat('#c9c5bc','beton',{pied:false}),G.sol);
 }

 /* Le muret autour d'une rampe suit la pente du terrain. */
 function murets(x){
  const l=[],v=(q,z)=>V(q[0],q[1],x.dessus(q)+z);
  for(const [c,...t] of x.bord){const p=aire(c)>0?c:c.slice().reverse(),tous=[p,...t].flat();for(const f of T.ShapeUtils.triangulateShape(p.map(a=>new T.Vector2(...a)),t.map(q=>q.map(a=>new T.Vector2(...a)))))for(const i of f)l.push(v(tous[i],.35));
   for(const g of [p,...t])g.forEach((a,i)=>{const b=g[(i+1)%g.length];l.push(v(a,-.05),v(b,-.05),v(b,.35),v(a,-.05),v(b,.35),v(a,.35))})}
  facettes(l,mat('#c9c5bc','beton',{pied:false,side:T.DoubleSide}),true);
 }

 /* ---------- végétation ---------- */
 const solV={value:new T.Vector3(0,1,0)},solC={value:new T.Color(1,1,1)},especes={};
 for(const k in BIENS.feuilles){const t=photo(BIENS.feuilles[k]);especes[k]={t,d:new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:t,alphaTest:.4,side:T.DoubleSide})}}
 /* Une feuille reçoit la lumière sur une face et la laisse passer par l'autre. */
 const feuillage=(k,c)=>{const m=new T.MeshStandardMaterial({color:new T.Color(...c),map:especes[k].t,alphaTest:.34,side:T.DoubleSide,roughness:.9,vertexColors:true});m.onBeforeCompile=s=>{s.uniforms.uSolV=solV;s.uniforms.uSolC=solC;s.fragmentShader='uniform vec3 uSolV,uSolC;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 geometryNormal=normal;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat contre=max(dot(normalize(-vViewPosition),uSolV),0.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.08,1.,.6)*uSolC*(.025+.20*contre*contre*contre);').replace('vec3 outgoingLight =','reflectedLight.directSpecular*=0.;reflectedLight.indirectSpecular*=0.;vec3 outgoingLight =').replace('#include <alphatest_fragment>','diffuseColor.a*=1.+.55*max(0.,log2(max(length(dFdx(vUv)),length(dFdy(vUv)))*512.));\n#include <alphatest_fragment>')};m.customProgramCacheKey=()=>'f';m.ombre=especes[k].d;return m};
 const F1={ash:feuillage('ash',[1.0,.82,.72]),ashp:feuillage('ash',[1.35,1.0,.78]),oak:feuillage('oak',[.62,.50,.50]),oakp:feuillage('oak',[.86,.62,.58]),aspen:feuillage('aspen',[.27,.60,.62]),orange:feuillage('aspen',[.74,.55,.6]),pin:feuillage('pine',[.8,.72,.66])};
 const ecorce=new T.MeshStandardMaterial({color:lin('#a89a88'),map:photo(BIENS.img.ecorce),roughness:.95});
 const haieM=feuillage('ash',[.86,.70,.62]);
 /* Des cartes de feuilles posées une à une : haies et jardinières. */
 function cartes(l){
  const p=[],n=[],u=[],c=[];
  for(const f of l){const a=new T.Vector3(hz(1,-1),hz(1,-1),hz(1,-1)).normalize(),b=new T.Vector3(hz(1,-1),hz(1,-1),hz(1,-1)).cross(a).normalize(),s=f.s/2;const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[f.p.x+(a.x*i+b.x*j)*s,f.p.y+(a.y*i+b.y*j)*s,f.p.z+(a.z*i+b.z*j)*s]);for(const i of [0,1,2,0,2,3]){p.push(...q[i]);n.push(f.n.x,f.n.y,f.n.z);u.push([0,1,1,0][i],[0,0,1,1][i]);c.push(f.c,f.c,f.c)}}
  const x=new T.BufferGeometry();x.setAttribute('position',new T.Float32BufferAttribute(p,3));x.setAttribute('normal',new T.Float32BufferAttribute(n,3));x.setAttribute('uv',new T.Float32BufferAttribute(u,2));x.setAttribute('color',new T.Float32BufferAttribute(c,3));return x;
 }
 /* Un arbre ou un buisson de 1 m de haut, à agrandir. */
 const modeles=new Map();
 function vegetal(nom){
  if(modeles.has(nom))return modeles.get(nom);const o=BIENS.arbres[nom],p=deq(o.f,3),n=p.length/3,no=new Float32Array(p.length),uv=new Float32Array(n*2),co=new Float32Array(p.length),ix=new Uint32Array(n/4*6);semer(nom.length*7+1);
  const mi=[9,9,9],ma=[-9,-9,-9];for(let i=0;i<p.length;i++){mi[i%3]=Math.min(mi[i%3],p[i]);ma[i%3]=Math.max(ma[i%3],p[i])}const ce=mi.map((v,i)=>(v+ma[i])/2),ra=mi.map((v,i)=>(ma[i]-v)/2);
  for(let k=0;k<n/4;k++){const m=[0,1,2].map(a=>(p[k*12+a]+p[k*12+3+a]+p[k*12+6+a]+p[k*12+9+a])/4),e=m.map((v,a)=>(v-ce[a])/ra[a]),r=Math.hypot(...e),q=[e[0]+hz(.5,-.5),e[1]+.3+hz(.5,-.5),e[2]+hz(.5,-.5)],d=Math.hypot(...q)||1,c=Math.min(1.12,.40+.62*r*r+hz(.16,-.04)+.12*e[1]);
   for(let j=0;j<4;j++){const i=k*4+j;for(let a=0;a<3;a++){no[i*3+a]=q[a]/d;co[i*3+a]=c}uv[i*2]=o.uv[j][0];uv[i*2+1]=o.uv[j][1]}ix.set([0,1,2,0,2,3].map(v=>v+k*4),k*6)}
  const f=new T.BufferGeometry();f.setAttribute('position',new T.BufferAttribute(p,3));f.setAttribute('normal',new T.BufferAttribute(no,3));f.setAttribute('uv',new T.BufferAttribute(uv,2));f.setAttribute('color',new T.BufferAttribute(co,3));f.setIndex(new T.BufferAttribute(ix,1));
  const b=new T.BufferGeometry();b.setAttribute('position',new T.BufferAttribute(deq(o.bp,3),3));b.setAttribute('normal',new T.BufferAttribute(new Int8Array(octets(o.bn)),3,true));b.setAttribute('uv',new T.BufferAttribute(deq(o.bu,2),2));b.setIndex(new T.BufferAttribute(new Uint16Array(octets(o.bi)),1));
  const m={bois:b,feuilles:f};modeles.set(nom,m);return m;
 }
 /* Plusieurs formes en une seule. */
 function fusion(l){
  const q=l.map(x=>x.index?x.toNonIndexed():x),x=new T.BufferGeometry();
  for(const [nom,k] of [['position',3],['normal',3],['uv',2]]){const v=new Float32Array(q.reduce((n,y)=>n+y.attributes[nom].array.length,0));let i=0;for(const y of q){v.set(y.attributes[nom].array,i);i+=y.attributes[nom].array.length}x.setAttribute(nom,new T.BufferAttribute(v,k))}
  return x;
 }
 let mottes=null;
 const mx=(x,y,z,s,w,sy=s)=>new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),w),new T.Vector3(s,sy,s));
 const COMP={frene:['Ash Medium',F1.ash],frenep:['Ash Medium',F1.ashp],chene:['Oak Medium',F1.oak],chenep:['Oak Medium',F1.oakp],tremble:['Aspen Medium',F1.aspen],loin:['Oak Small',F1.oak,1],loinp:['Oak Small',F1.oakp,1],b1:['Bush 1',F1.ashp,1],b2:['Bush 2',F1.oakp,1],b3:['Bush 3',F1.pin,1],b4:['Bush 2',F1.orange,1],b5:['Bush 1',F1.oak,1],b6:['Bush 2',F1.aspen,1]};
 function planter(ou,l,ombre=true){ // l : {x,y,z,h,w,k}
  const co=new T.Color();for(const k of new Set(l.map(a=>a.k))){const [nom,mt,sansBois]=COMP[k],m=vegetal(nom),q=l.filter(a=>a.k===k);for(const [geo,ma,dep] of [...(sansBois?[]:[[m.bois,ecorce,null]]),[m.feuilles,mt,mt.ombre]]){const x=new T.InstancedMesh(geo,ma,q.length);x.partage=true;q.forEach((a,i)=>{x.setMatrixAt(i,mx(a.x,a.y,a.z||0,a.h*(a.e||1),a.w,a.h));if(dep){const v=.86+((a.x*7.3+a.y*3.1)%1+1)%1*.28;x.setColorAt(i,co.setRGB(v*1.04,v,v*.96))}});x.castShadow=ombre;x.receiveShadow=ombre;if(dep)x.customDepthMaterial=dep;x.frustumCulled=false;ou.add(x)}}
 }
 /* Fleurs : de petites corolles piquées dans les massifs et le pré. */
 const corolle=(()=>{const p=[],n=[],c=[];for(let i=0;i<6;i++){const a=i/6*6.283,b=a+.42,d=a-.42;for(const [r,w,h] of [[0,a,0],[1,d,.25],[1,b,.25]]){p.push(Math.cos(w)*r,h,Math.sin(w)*r);n.push(0,1,0);c.push(...(r?[1,1,1]:[1,.75,.2]))}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Array(p.length/3*2).fill(0),2));return g})(),corolleM=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.8});
 function fleurir(ou,l){if(!l.length)return;const m=new T.InstancedMesh(corolle,corolleM,l.length),co=new T.Color(),q=new T.Quaternion();m.partage=true;l.forEach((f,i)=>{q.setFromEuler(new T.Euler(hz(.9,-.9),hz(6),hz(.9,-.9)));m.setMatrixAt(i,new T.Matrix4().compose(f.p,q,new T.Vector3(f.s,f.s,f.s)));m.setColorAt(i,co.setRGB(...f.c))});m.frustumCulled=false;m.receiveShadow=true;ou.add(m)}
 function verdir(){
  const loin=q=>Z.actif()?RS.horizon(q):0;vider(G.arbres);vider(G.loin);semer(11);const K=['frenep','chenep','tremble','frene'];
  planter(G.arbres,E.S.objs.filter(o=>o.kind==='arbre').map((o,i)=>({x:o.pts[0][0],y:o.pts[0][1],z:ici.hauteur(o.pts[0]),h:o.h*1.05,k:K[i%4],w:i*1.7})));
  const reel=!!site().id,p=reel?[]:site().parcelles.flatMap(q=>q.ps.flatMap(r=>r[0])),x=p.map(a=>a[0]),y=p.map(a=>a[1]),bx=reel?ici.boite.map((v,i)=>v+(i%2?28:-28)):[Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)],cx=(bx[0]+bx[1])/2,cy=(bx[2]+bx[3])/2,ra=Math.max(bx[1]-bx[0],bx[3]-bx[2])/2+34,l=[];
  // les jardins des voisins : de vrais arbres, à distance des murs et de la rue. Un grand arbre demande plus de place : rien dans une cour étroite.
  const jar=[];for(let i=0;i<1500&&jar.length<34;i++){const q=[hz(bx[1]+16,bx[0]-16),hz(bx[3]+16,bx[2]-16)],h=hz(13,7);if(sur.rue(q)||sur.trottoir(q)||sur.terrain(q)||reel&&!sur.voisines(q)||ici.bati(q)||ici.loinDe(q)<Math.max(3,h*.42)||jar.some(a=>lg(sub([a.x,a.y],q))<7))continue;if([[4,0],[-4,0],[0,4],[0,-4]].some(e=>sur.rue(add(q,e))))continue;jar.push({x:q[0],y:q[1],z:loin(q),h,k:K[hz(4)|0],w:hz(6)})}planter(G.loin,jar);
  // En centre-ville, des arbres au loin dépasseraient des toits : il n'y en a pas.
  for(let i=0;i<190&&!ici.ville;i++){const w=i/190*6.283*2,r=ra+(i/95|0)*16+hz(15),q=[cx+Math.cos(w)*r,cy+Math.sin(w)*r],h=hz(23,15);if(reel&&(sur.rue(q)||ici.bati(q)||ici.loinDe(q)<6))continue;l.push({x:q[0],y:q[1],h,z:loin(q)-2.5,e:1.05,k:hz()<.5?'loin':'loinp',w:hz(6)})}planter(G.loin,l,false);
 }
 function haies(){
  vider(G.haies);semer(21);const ter=zones.ter,l=[],coeur=[];
  // Un très grand terrain garde ses haies, avec moins de feuilles au mètre, un peu plus grandes.
  const tour=ter.reduce((s,t)=>s+t.reduce((v,a,i)=>v+lg(sub(t[(i+1)%t.length],a)),0),0),dense=Math.max(.3,Math.min(1,320/tour)),gros=Math.min(1.4,1/Math.sqrt(dense));
  for(const t of ter)t.forEach((a,i)=>{
   const b=t[(i+1)%t.length],L0=lg(sub(b,a)),u=uni(sub(b,a));let n=[u[1],-u[0]];if(aire(t)<0)n=n.map(v=>-v);
   for(let s=.45;s<L0-.3;s+=.5){
    const m=add(a,u,s),rue=sur.rue(add(m,n,1.2)),h=(rue?.7:1.3)*(1+.08*Math.sin(s*2.1+i)),p=add(m,n,-.55);
    if([0,.9,-.9].some(e=>sur.passage(add(add(m,n,-.6),u,e))||sur.passage(add(add(m,n,-1.6),u,e)))||ici.occupe(p)||ici.occupe(add(p,n,-.6)))continue;
    const pose=ici.hauteur(p),c=new T.BoxGeometry(.5,h*.8,.2);c.rotateY(Math.atan2(u[1],u[0]));const q=V(p[0],p[1],pose+h*.4);c.translate(q.x,q.y,q.z);coeur.push(c);
    for(let k=0,m2=(rue?120:210)*dense;k<m2;k++){const e=hz(.28,-.28),f=hz(1,-1),haut=hz()<.3,z=haut?h*hz(1.04,.9):h*hz(.98,.04),d=haut?f*.3:(f>0?.3:-.3)*hz(1.15,.55),o=add(add(p,u,e),n,d);l.push({p:V(o[0],o[1],pose+z),s:hz(.27,.15)*gros,n:haut?new T.Vector3(hz(.4,-.4),1,hz(.4,-.4)).normalize():V(n[0]*Math.sign(d)+hz(.5,-.5),n[1]*Math.sign(d)+hz(.5,-.5),.35).normalize(),c:haut?hz(1.1,.8):.4+.55*z/h})}
   }
  });
  if(l.length){const x=maille(cartes(l),haieM);x.customDepthMaterial=haieM.ombre;G.haies.add(x,maille(fusion(coeur),mat('#3a4524','lisse',{pied:false})))}
  semer(51);{
   const l=[],fl=[],ok=(p,d)=>sur.pelouse(p)&&!ici.occupe(p)&&![[d,0],[-d,0],[0,d],[0,-d]].some(e=>sur.passage(add(p,e))),T1=['b1','b2','b3','b5','b6','b1','b2','b4'],W=[[1,.98,.93],[1,.98,.93],[1,.86,.45],[.95,.72,.78]];
   const pose=(p,h,k=T1[hz(8)|0])=>{const sol=ici.hauteur(p);l.push({x:p[0],y:p[1],z:sol-.04,h,k,w:hz(6.28),e:hz(1.1,.85)});if(hz()<.45&&k!=='b4'){const c=W[hz(4)|0];for(let i=0;i<60;i++){const a=hz(6.28),r=h*.5*Math.sqrt(hz(1,.1)),z=h*hz(1,.45)*(1-.35*r/(h*.5));fl.push({p:V(p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r,sol+z),s:hz(.034,.018),c})}}};
   for(const p of ici.pieds)if(ok(p,.6)&&hz()<.8)pose([p[0]+hz(.2,-.2),p[1]+hz(.2,-.2)],hz(1.05,.5));
   // quelques massifs libres dans la pelouse
   const t=zones.ter.flat(),x=t.map(a=>a[0]),y=t.map(a=>a[1]);for(let i=0,n=0;i<900&&n<11;i++){const c=[hz(Math.max(...x),Math.min(...x)),hz(Math.max(...y),Math.min(...y))];if(!ok(c,2.2)||ici.loinDe(c)<2.4||ici.portes.some(d=>lg(sub(d.p,c))<6))continue;n++;for(let j=0;j<6;j++){const q=[c[0]+hz(1.7,-1.7),c[1]+hz(1.2,-1.2)];if(ok(q,.8))pose(q,hz(1.15,.45))}}
   if(l.length)planter(G.haies,l);fleurir(G.haies,fl);
  }
  vider(G.balcons);semer(33);const f=[],bac=[];
  for(const p of ici.pots){if(hz()<.2)continue;const n=1+(hz(2.2)|0);for(let i=0;i<n;i++){const e=p.u?add(p.p,p.u,-i*.5):p.p,s=hz(.21,.14),h=hz(.42,.28),q=V(e[0],e[1],p.z),c=new T.CylinderGeometry(s,s*.78,h,14);c.translate(q.x,q.y+h/2,q.z);bac.push(c);f.push({x:e[0],y:e[1],z:p.z+h-.08,h:hz(1.15,.55),e:hz(.85,.6),k:['b1','b2','b5','b6','b3','b4'][hz(5.6)|0],w:hz(6)})}}
  if(f.length){planter(G.balcons,f);G.balcons.add(maille(fusion(bac),mat('#a59c90','enduit',{pied:false})))}
 }
 /* Brins d'herbe autour de l'œil : au-delà, la texture suffit. */
 let herbeIci=null;
 function brins(pos){if(!(herbeIci&&lg(sub(herbeIci,pos))<4))Z.figer(()=>semerHerbe(pos))}
 function semerHerbe(pos){
  herbeIci=pos.slice();R.ombre=false;vider(G.herbe);
  if(!mottes){semer(3);const p=[],n=[],c=[];for(let i=0;i<12;i++){const w=hz(6.28),r=hz(.1),x=Math.cos(w)*r,z=Math.sin(w)*r,h=hz(.13,.05),e=.0042,q=hz(6.28),a=hz(.035,-.035),b=hz(.035,-.035);for(const [dx,y] of [[-e,0],[e,0],[0,h]]){p.push(x+dx*Math.cos(q)+(y?a:0),y,z+dx*Math.sin(q)+(y?b:0));n.push(a*4,1,b*4);const v=y?1.2:.55;c.push(v,v,v*.85)}}mottes=new T.BufferGeometry();mottes.setAttribute('position',new T.Float32BufferAttribute(p,3));mottes.setAttribute('normal',new T.Float32BufferAttribute(n,3));mottes.setAttribute('color',new T.Float32BufferAttribute(c,3));mottes.setAttribute('uv',new T.Float32BufferAttribute(new Array(p.length/3*2).fill(0),2))}
  semer(77);const l=[];
  for(let i=0;i<90000&&l.length<38000;i++){const r=27*Math.sqrt(hz())**1.4,w=hz(6.2832),p=[pos[0]+r*Math.cos(w),pos[1]+r*Math.sin(w)];if(sur.herbe(p)&&!ici.occupe(p))l.push([p,hz(6.28),hz(1.35,.7)*(1-r/40)])}
  if(!l.length)return;const m=new T.InstancedMesh(mottes,G.herbe.m=G.herbe.m||new T.MeshStandardMaterial({color:lin('#a9ad66'),vertexColors:true,side:T.DoubleSide,roughness:.9}),l.length),co=new T.Color();m.partage=true;
  l.forEach(([p,w,s],i)=>{m.setMatrixAt(i,mx(p[0],p[1],ici.hauteur(p),s,w));const v=hz(1.12,.72);m.setColorAt(i,co.setRGB(v*hz(1.25,.92),v,v*hz(.9,.6)))});m.frustumCulled=false;m.receiveShadow=true;G.herbe.add(m);
  const fl=[];for(let i=0;i<l.length&&fl.length<420;i+=37){const p=l[i][0];if(Math.sin(p[0]*.55)+Math.cos(p[1]*.47)<.35)continue;fl.push({p:V(p[0],p[1],ici.hauteur(p)+hz(.16,.08)),s:hz(.017,.010),c:[[1,.99,.95],[1,.99,.95],[1,.82,.25],[.86,.7,.92]][hz(4)|0]})}fleurir(G.herbe,fl);
 }

 /* ---------- voisins, voitures, personnes ---------- */
 function entourer(){
  vider(G.voisins);const m=['#e6e0d4','#ddd9d0','#ebe5da','#d9d3c6'],l=[[],[],[],[]],toits=[];
  // Tous les murs d'une même teinte ne font qu'une forme : un quartier de plusieurs centaines de bâtiments reste rapide.
  voisins().dessines.forEach((v,i)=>{if(!v.h)return;for(const q of v.ps){const r=Z.actif()&&Z.voisin(v,q[0]),bas=r?r.bas-Z.REF()-.3:0,haut=r?r.haut-Z.REF():v.h,c=new T.ExtrudeGeometry(forme(q),{depth:haut-bas,bevelEnabled:false}),d=new T.ShapeGeometry(forme(q));if(bas)c.translate(0,0,bas);d.translate(0,0,haut+.01);l[i%4].push(c);toits.push(d)}});
  const poser=(q,mt,ombre)=>{if(!q.length)return;const x=fusion(q);q.forEach(y=>y.dispose());x.rotateX(-Math.PI/2);G.voisins.add(maille(x,mt,{ombre}))};
  l.forEach((q,i)=>poser(q,mat(m[i],'enduit'),true));poser(toits,mat('#a39c92','bitume',{pied:false}),false);
 }
 let modeleAuto=null;
 function garer(){
  vider(G.voitures);semer(8);if(!modeleAuto){modeleAuto={t:{}};for(const k in BIENS.auto)modeleAuto[k]=solide(BIENS.auto[k]);for(const k in BIENS.autoT)modeleAuto.t[k]=photo(BIENS.autoT[k])}
  const a=modeleAuto,teintes=['#cfd0d0','#4a5058','#a5abb0','#3f5670','#f2f1ed','#7a6f66'],mm=(c,o)=>jetable(new T.MeshStandardMaterial({userData:{reflet:1},color:lin(c),envMap:R.ambiance||null,envMapIntensity:.8,...o})),commune={vitres:mm('#0d1216',{roughness:.22,envMapIntensity:.7,side:T.DoubleSide}),dedans:mm('#ffffff',{map:a.t.dedans,roughness:.8,envMapIntensity:.1}),roues:mm('#ffffff',{map:a.t.roues,roughness:.5,metalness:.2,envMapIntensity:.4})};
  commune.caisse=mm('#ffffff',{map:a.t.caisse,roughness:.3,metalness:.12});
  const garees=zones.places.filter(()=>hz()<.6).map(c=>{const m=[0,1].map(k=>(c[0][k]+c[1][k]+c[2][k]+c[3][k])/4),e=sub(c[3],c[0]),f=sub(c[1],c[0]),d=lg(e)>lg(f)?e:f;return mx(m[0],m[1],ici.hauteur(m)+.04,1,Math.atan2(d[1],d[0])+(hz()<.5?Math.PI:0)-Math.PI/2)});if(!garees.length)return;
  for(const k of ['caisse','vitres','dedans','roues']){const x=new T.InstancedMesh(a[k],commune[k],garees.length);x.partage=true;x.castShadow=x.receiveShadow=true;x.frustumCulled=false;garees.forEach((q,i)=>{x.setMatrixAt(i,q);if(k==='caisse')x.setColorAt(i,lin(teintes[i%6]))});G.voitures.add(x)}
 }
 /* Personnes : de vrais volumes habillés, éclairés comme le reste. */
 let habilles=null;
 /* Rien juste devant l'œil, aux points de vue proposés : ni passant trop près, ni candélabre au milieu de l'image. */
 const gene=(p,loin,angle)=>ici.vues.some(l=>{const d=sub(p,l.p),n=lg(d);return n<1||n<loin&&dot(uni(d),uni(sub(l.vers,l.p)))>Math.cos(angle)});
 function peupler(){
  vider(G.personnes);habilles=habilles||BIENS.gens.map(g=>g.map(o=>{const t=photo(o.t),m=new T.MeshStandardMaterial({map:t,roughness:.82,side:o.a?T.DoubleSide:T.FrontSide,alphaTest:o.a?.4:0,color:new T.Color(1.25,1.22,1.18)});m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('vec3 outgoingLight =','reflectedLight.directSpecular*=.25;reflectedLight.indirectSpecular*=.2;vec3 outgoingLight =')};m.customProgramCacheKey=()=>'p';return{geo:solide(o),m,d:o.a?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:t,alphaTest:.4,side:T.DoubleSide}):undefined}}));
  const poser=(k,p,z,w)=>{const gr=new T.Group();for(const o of habilles[k]){const x=maille(o.geo,o.m);x.partage=true;x.customDepthMaterial=o.d;gr.add(x)}gr.position.copy(V(p[0],p[1],z));gr.rotation.y=Math.atan2(Math.cos(w),-Math.sin(w));G.personnes.add(gr)};
  semer(64);const pris=[],bx=ici.boite.map((v,i)=>v+(i%2?5:-5));
  // dans quel sens va le chemin, à cet endroit ?
  const sensDe=(la,p)=>{let m=[0,-1];for(let i=0;i<24;i++){const w=i/24*6.2832;let k=0;while(k<9&&la(add(p,[Math.cos(w),Math.sin(w)],k)))k+=.5;if(k>m[1])m=[w,k]}return m[0]};
  let tour=0;const SCENES=[[[1,0,0],[0,.75,.1]],[[3,0,0]],[[2,0,0,'face'],[4,.95,0,'dos']],[[5,0,0],[6,-.7,.25],[7,-.55,-.55]],[[0,0,0]],[[4,0,0,'face'],[2,.9,0,'dos'],[1,.45,.8,'cote']]];
  const place=(la,n,z)=>{for(let i=0,k=0;i<1500&&k<n;i++){const p=[hz(bx[1],bx[0]),hz(bx[3],bx[2])],marge=[[.5,0],[-.5,0],[0,.5],[0,-.5]];if(!marge.every(e=>la(add(p,e)))||ici.occupe(p)||ici.portes.some(d=>lg(sub(d.p,p))<4)||pris.some(q=>lg(sub(q,p))<7)||gene(p,7,.65))continue;pris.push(p);k++;const w=sensDe(la,p)+(hz()<.5?0:Math.PI)*(la===sur.trottoir?1:0),u=[Math.cos(w),Math.sin(w)],t=[-u[1],u[0]];for(const [g,a,b,r] of SCENES[tour++%SCENES.length]){const q=add(add(p,t,a),u,b);if(![la,sur.pelouse,sur.trottoir,sur.rue].some(f=>f(q)))continue;poser(g,q,z+ici.hauteur(q),r==='face'?w+Math.PI/2:r==='dos'?w-Math.PI/2:r==='cote'?w+Math.PI:w)}}};
  place(sur.trottoir,6,.12);place(sur.chemins,2,.03);place(sur.pelouse,3,.01);
  ici.pots.forEach((b,i)=>{if(i%7===3&&b.n)poser([2,4,2,1][(i/7|0)%4],add(add(b.p,b.u,-1.15),b.n,-.25),b.z,Math.atan2(b.n[1],b.n[0])+.5)});
 }
 /* Candélabres de rue : sur le trottoir, le bras vers la chaussée. */
 function eclairage(){
  semer(19);const route=q=>sur.rue(q)&&!sur.trottoir(q),l=[],bx=ici.boite.map((v,i)=>v+(i%2?12:-12));for(let i=0;i<3000&&l.length<5;i++){const p=[hz(bx[1],bx[0]),hz(bx[3],bx[2])];if(!sur.trottoir(p)||l.some(q=>lg(sub(q.p,p))<24)||ici.loinDe(p)<(site().id?1.5:5)||gene(p,12,.85)||gene(p,24,.45))continue;let w=0,m=9;for(let k=0;k<16;k++){const a=k/16*6.283,u=[Math.cos(a),Math.sin(a)];let d=.2;while(d<m&&!route(add(p,u,d)))d+=.2;if(d<m){m=d;w=a}}if(m<.5||m>1.5)continue;l.push({p,w})}
  const g0=[],cy=(a,b,h,x,y,z,r)=>{const c=new T.CylinderGeometry(a,b,h,12);if(r)c.rotateZ(r);c.translate(x,y,z);g0.push(c)};if(!l.length)return;cy(.05,.085,7.2,0,3.6,0);cy(.035,.045,1.5,.72,7.32,0,-1.42);const t=new T.BoxGeometry(.62,.07,.2);t.translate(1.65,7.42,0);g0.push(t);const geo=fusion(g0),m=mat('#6d7276','lisse',{roughness:.45,metalness:.5,pied:false});
  for(const q of l){const x=maille(geo,m);x.partage=true;x.position.copy(V(q.p[0],q.p[1],ici.hauteur(q.p)+.1));x.rotation.y=q.w;G.loin.add(x)}
 }

 /* ---------- ciel et lumière ---------- */
 const SOLEIL={dir:new T.Vector3(0,1,0),el:45},ciel={uZen:{value:new T.Vector3()},uHor:{value:new T.Vector3()},uSol:{value:new T.Vector3()},uDir:{value:SOLEIL.dir},uNu:{value:.5},uGris:{value:0},uPhoto:{value:null},uTour:{value:0},uTeinte:{value:new T.Vector3(1,1,1)}};
 const CIEL=BRUIT+`uniform vec3 uZen,uHor,uSol,uDir;uniform float uNu,uGris,uTour;uniform sampler2D uPhoto;uniform vec3 uTeinte;
  vec3 couleurCiel(vec3 d){
   vec2 e=vec2(fract(atan(d.z,d.x)/6.2831853+uTour),clamp(asin(clamp(d.y,0.,1.))/1.5707963,.003,.997));
   vec3 c=pow(texture2D(uPhoto,e).rgb,vec3(2.4))*7.*uTeinte;float s=max(dot(d,uDir),0.);c+=uSol*(.05*pow(s,5.)+.16*pow(s,40.))*(1.-uGris);
   vec3 gris=mix(vec3(.80,.83,.87),vec3(.62,.66,.72),pow(max(d.y,0.),.6))*(.86+.28*ff(vec3(d.xz/(max(d.y,0.)+.2)*1.6,2.)));return mix(c,gris*1.05,uGris);
  }`;
 const ciels={};for(const k in BIENS.ciels){const t=photo(BIENS.ciels[k],false);t.anisotropy=1;t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.wrapT=T.ClampToEdgeWrapping;ciels[k]=t}
 const grille=k=>{const t=ciels[k];if(t.grille)return t.grille;if(!t.image.naturalWidth)return null;const c=toile(64,16,x=>x.drawImage(t.image,0,0,64,16)),d=c.getContext('2d').getImageData(0,0,64,16).data;return t.grille=Array.from({length:1024},(_,i)=>[0,1,2].map(a=>Math.pow(d[i*4+a]/255,2.4)*7))};
 const voute=new T.Mesh(new T.SphereGeometry(800,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:false,uniforms:{...ciel,uFond:{value:null},uTaille:{value:new T.Vector2(1,1)},uDirect:{value:1}},
  vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:CIEL+'varying vec3 vD;uniform sampler2D uFond;uniform vec2 uTaille;uniform float uDirect;void main(){gl_FragColor=vec4(uDirect>.5?couleurCiel(normalize(vD)):texture2D(uFond,gl_FragCoord.xy/uTaille).rgb,1.);\n#include <encodings_fragment>\n}'}));
 voute.frustumCulled=false;voute.renderOrder=-10;sc.add(voute);
 const soleil=new T.DirectionalLight(0xffffff,1),jour=new T.DirectionalLight(0xffffff,1),rebond=new T.DirectionalLight(0xffffff,1),hemi=new T.HemisphereLight(0xffffff,0xffffff,1);sc.add(soleil,soleil.target,jour,jour.target,rebond,rebond.target,hemi);sc.fog=new T.FogExp2(0xffffff,.0026);
 let couleurs={};
 /* h : heure légale d'été ; nu : 'degage' | 'nuages' | 'couvert'. Position du soleil fin août, quand la lumière est la plus dorée, là où se trouve le terrain. */
 const ICI=[-1.5,47.2]; // longitude et latitude de l'exemple, qui n'est nulle part
 function eclairer(h,nu){
  const [lon,lat]=ici?.lieu||ICI,ph=lat*Math.PI/180,de0=13*Math.PI/180,H=(h-(2-lon/15)-12)*15*Math.PI/180,se=Math.sin(ph)*Math.sin(de0)+Math.cos(ph)*Math.cos(de0)*Math.cos(H),el=Math.max(.10,Math.asin(se)),az=Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(ph)-Math.tan(de0)*Math.cos(ph));
  SOLEIL.el=el*180/Math.PI;const e2=Math.max(el,.035);SOLEIL.dir.copy(V(-Math.sin(az)*Math.cos(e2),-Math.cos(az)*Math.cos(e2),Math.sin(e2)));
  const t=lisse(2,38,SOLEIL.el),bas=1-lisse(6,24,SOLEIL.el),gris=nu==='couvert'?1:0,sc0=mel([1,.60,.33],[1,.90,.76],lisse(2,44,SOLEIL.el)),si=(2.5+.75*t)*lisse(-3,4,SOLEIL.el)*(1-gris);
  const k=nu==='degage'?'pur':h>19.4?'rose':'jour';R.ciel=k;ciel.uPhoto.value=ciels[k];const te=mel({pur:[.74,.80,.88],rose:[.92,.80,.78],jour:[.80,.82,.86],dore:[.70,.70,.72]}[k],[.86,.62,.52],bas*(k==='rose'?.12:.4));ciel.uTeinte.value.set(...te);
  ciel.uTour.value=.5-Math.atan2(SOLEIL.dir.z,SOLEIL.dir.x)/6.2831853;
  couleurs={sol:sc0.map(v=>v*si)};ciel.uSol.value.set(...sc0.map(v=>v*(1.0+.6*t)));ciel.uGris.value=gris;
  soleil.color.setRGB(...sc0);soleil.intensity=si;solC.value.setRGB(...couleurs.sol);commun.uJour.value=(.62+.6*t)*(gris?.75:1);commun.uSoir.value=.6*(1-lisse(3,20,SOLEIL.el));
  R.pose=gris?.80:.72+.26*(1-t);R.neuf=true;R.ombre=false;
 }
 const cielVers=d=>{if(ciel.uGris.value)return[.82,.85,.90].map(v=>v*(.95+.1*d.y));const q=grille(R.ciel),te=ciel.uTeinte.value.toArray();if(!q)return te;const x=Math.floor(((Math.atan2(d.z,d.x)/6.2831853+ciel.uTour.value)%1+1)%1*64)%64,y=15-Math.min(15,Math.floor(Math.asin(Math.max(0,Math.min(1,d.y)))/1.5708*16));const o=q[y*64+x].map((v,i)=>Math.min(v,3.2)*te[i]*.88),m=(o[0]+o[1]+o[2])/3;return o.map(v=>v+(m-v)*.5)};

 /* ---------- le rendu ---------- */
 let rendu,rt={},quad,qs,qc,pmrem;
 function demarrer(cv){
  if(rendu)return true;
  try{rendu=new T.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance'})}catch{return false}
  if(!rendu.capabilities.isWebGL2||!rendu.extensions.get('EXT_color_buffer_float')){rendu.dispose();rendu=null;return false}
  rendu.setPixelRatio(1);rendu.shadowMap.enabled=true;rendu.shadowMap.type=T.PCFShadowMap;rendu.outputEncoding=T.LinearEncoding;rendu.toneMapping=T.NoToneMapping;rendu.info.autoReset=true;
  const fin=matchMedia('(pointer:coarse)').matches||rendu.capabilities.maxTextureSize<8192;R.fin=fin?2048:4096;
  for(const [l,n] of [[soleil,R.fin],[jour,R.fin/2],[rebond,1024]]){l.shadow.mapSize.set(n,n);l.shadow.bias=-.0003;l.shadow.normalBias=.035}
  qs=new T.Scene();qc=new T.OrthographicCamera(-1,1,1,-1,0,1);quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;qs.add(quad);
  const vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  R.moyenne=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{a:{value:null},b:{value:null},k:{value:1}},vertexShader:vs,fragmentShader:'varying vec2 v;uniform sampler2D a,b;uniform float k;void main(){vec3 n=texture2D(b,v).rgb;if(!(n.r+n.g+n.b<1e4))n=vec3(.3);n=min(n,vec3(9.));gl_FragColor=vec4(mix(texture2D(a,v).rgb,n,k),1.);}'});
  R.flou=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{a:{value:null},d:{value:new T.Vector2()},s:{value:0}},vertexShader:vs,fragmentShader:'varying vec2 v;uniform sampler2D a;uniform vec2 d;uniform float s;void main(){vec3 c=vec3(0.);float t=0.;for(int i=-8;i<=8;i++){float w=exp(-float(i*i)/28.);vec3 x=min(texture2D(a,v+d*float(i)).rgb,vec3(6.));c+=w*(s>0.?x*smoothstep(s*.5,s*1.6,dot(x,vec3(.3,.6,.1))):x);t+=w;}gl_FragColor=vec4(c/t,1.);}'});
  R.final=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{a:{value:null},b:{value:null},e:{value:1},px:{value:new T.Vector2()}},vertexShader:vs,fragmentShader:`varying vec2 v;uniform sampler2D a,b;uniform float e;uniform vec2 px;
   vec3 film(vec3 x){mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
   void main(){vec3 c=texture2D(a,v).rgb,f=(texture2D(a,v+vec2(px.x,0.)).rgb+texture2D(a,v-vec2(px.x,0.)).rgb+texture2D(a,v+vec2(0.,px.y)).rgb+texture2D(a,v-vec2(0.,px.y)).rgb)*.25;c=max(c+clamp(c-f,-.25,.25)*.3,vec3(0.));
    c+=texture2D(b,v).rgb*.07;c*=e*1.42;
    // ombres ouvertes : on remonte les tons sombres avant la courbe de film
    float l=dot(c,vec3(.2126,.7152,.0722));c*=1.+.42*exp(-l*5.);c=film(c);l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(l),c,1.05);c=pow(c,vec3(1./2.2));l=dot(c,vec3(.3,.59,.11));
    c*=mix(vec3(.985,1.0,1.045),vec3(1.028,1.004,.955),smoothstep(.15,.8,l));c=c*.982+.012;
    vec2 q=v-.5;c*=1.-.16*dot(q,q)*1.6;gl_FragColor=vec4(c,1.);}`});
  pmrem=new T.PMREMGenerator(rendu);return true;
 }
 function passe(m,cible){quad.material=m;rendu.setRenderTarget(cible);rendu.render(qs,qc)}
 function tailler(l,h){
  if(R.larg===l&&R.haut===h&&rt.s)return;for(const k in rt)rt[k].dispose();const o={format:T.RGBAFormat,type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false};
  R.larg=l;R.haut=h;rendu.setSize(l,h,false);rt={s:new T.WebGLRenderTarget(l,h,{...o,stencilBuffer:true}), // 24 bits de profondeur au lieu de 16 : le sol ne scintille pas au loin
   f:new T.WebGLRenderTarget(l,h,{...o,depthBuffer:false}),a:new T.WebGLRenderTarget(l,h,{...o,type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false}),b:new T.WebGLRenderTarget(l,h,{...o,type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false}),h1:new T.WebGLRenderTarget(Math.ceil(l/4),Math.ceil(h/4),{...o,depthBuffer:false}),h2:new T.WebGLRenderTarget(Math.ceil(l/4),Math.ceil(h/4),{...o,depthBuffer:false})};R.final.uniforms.px.value.set(1/l,1/h);
 }
 /* vue : {p:[x,y], z, cap, tang, focale, droit}. */
 /* Hauteur du sol sous l'œil, relue seulement quand il bouge. 0 en terrain plat. */
 let pieds={};const sousLesPieds=p=>{if(!ici||!Z.actif())return 0;if(pieds.ici!==ici||pieds.x!==p[0]||pieds.y!==p[1])pieds={ici,x:p[0],y:p[1],z:Z.figer(()=>ici.hauteur(p))};return pieds.z};
 function viserVue(v,dx=0,dy=0){
  const as=R.larg/R.haut,ty=18/v.focale/as;cam.aspect=as;cam.fov=2*Math.atan(ty)*180/Math.PI;cam.position.copy(V(v.p[0],v.p[1],v.z+sousLesPieds(v.p)));
  const t=v.droit?0:v.tang,q=[Math.cos(v.cap)*Math.cos(t),Math.sin(v.cap)*Math.cos(t)];cam.up.set(0,1,0);cam.lookAt(cam.position.clone().add(V(q[0],q[1],Math.sin(t))));cam.updateProjectionMatrix();
  if(v.droit)cam.projectionMatrix.elements[9]+=Math.tan(v.tang)/ty;cam.projectionMatrix.elements[8]+=dx*2/R.larg;cam.projectionMatrix.elements[9]+=dy*2/R.haut;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld();
  for(const m of G.personnes.children){const d=cam.position.clone().sub(m.position);m.visible=Math.hypot(d.x,d.z)>2.6}
 }
 function lampe(l,d,portee){const c=R.centre;l.target.position.set(c[0],R.niveau||0,-c[1]);l.position.copy(l.target.position).addScaledVector(d,Math.max(260,portee+60));l.target.updateMatrixWorld();const o=l.shadow.camera;if(o.right!==portee){Object.assign(o,{left:-portee,right:portee,top:portee,bottom:-portee,near:20,far:Math.max(520,portee*2+120)});o.updateProjectionMatrix()}}
 const autour=(d,a,u,v)=>{const x=Math.abs(d.y)<.9?new T.Vector3(0,1,0):new T.Vector3(1,0,0),e=x.cross(d).normalize(),f=d.clone().cross(e),r=a*Math.sqrt(u),w=6.2832*v;return d.clone().addScaledVector(e,r*Math.cos(w)).addScaledVector(f,r*Math.sin(w)).normalize()};
 function preparer(v){ // une fois par vue : le ciel, puis ce qui se reflète
  voute.material.uniforms.uDirect.value=1;voute.material.uniforms.uFond.value=null;viserVue(v);const vis=sc.children.filter(o=>o!==voute&&o.visible);
  if(R.neuf||!R.oeil||lg(sub(R.oeil,v.p))>(v.vite?9:1.5)){
   R.oeil=v.p.slice();const pv=G.personnes.visible;G.projet.visible=G.herbe.visible=G.personnes.visible=false;const a=[soleil.castShadow,jour.castShadow];soleil.castShadow=jour.castShadow=false;jour.visible=rebond.visible=false;rebond.castShadow=false;const h=hemi.intensity;doux(1);sonde.position.copy(V(v.p[0],v.p[1],3+sousLesPieds(v.p)));sonde.update(rendu,sc);[soleil.castShadow,jour.castShadow]=a;hemi.intensity=h;G.projet.visible=G.herbe.visible=true;G.personnes.visible=pv;
  }
  if(R.neuf){for(const o of vis)o.visible=false;R.ambianceRT?.dispose();R.ambianceRT=pmrem.fromScene(sc,0,.1,900);R.ambiance=R.ambianceRT.texture;for(const o of vis)o.visible=true;for(const q of [G.projet,G.voitures])q.traverse(m=>{if(m.material&&(m.material.userData.reflet||m.lot==='verre')){m.material.envMap=R.ambiance;m.material.needsUpdate=true}})}
  R.neuf=false;for(const o of vis)o.visible=false;rendu.setRenderTarget(rt.f);viserVue(v);rendu.render(sc,cam);for(const o of vis)o.visible=true;
  voute.material.uniforms.uDirect.value=0;voute.material.uniforms.uFond.value=rt.f.texture;voute.material.uniforms.uTaille.value.set(R.larg,R.haut);
 }
 /* Lumière du ciel sans relief : pendant la marche. */
 function doux(k){const h=cielVers(new T.Vector3(.4,.75,.5).normalize());hemi.color.setRGB(...h);const s=soleil.intensity*Math.max(.05,SOLEIL.dir.y)+.55;hemi.groundColor.setRGB(.26*s,.25*s,.20*s);hemi.intensity=k;jour.visible=rebond.visible=false;jour.castShadow=rebond.castShadow=false}
 /* Un passage. i : son rang ; rapide : une seule image, pendant la marche. */
 function passage(v,i,rapide){
  const f=(a,b)=>(a+i*b)%1,u1=f(.5,.7548776662),u2=f(.5,.5698402910),u3=f(.31,.8191725134),u4=f(.77,.6710436067);
  soleil.castShadow=soleil.intensity>.02;soleil.visible=soleil.intensity>.02;R.portee=Math.max(62,R.etendue*.62+34);
  if(rapide){doux(.95);lampe(soleil,SOLEIL.dir,R.portee);viserVue(v);soleil.shadow.autoUpdate=false;if(!R.ombre){soleil.shadow.needsUpdate=true;R.ombre=true}}
  else{
   R.ombre=false;soleil.shadow.autoUpdate=true;lampe(soleil,autour(SOLEIL.dir,.022,u1,u2),R.portee);const y=.06+.94*u3,r=Math.sqrt(1-y*y),d=new T.Vector3(r*Math.cos(6.2832*u4),y,r*Math.sin(6.2832*u4)),c=cielVers(d);
jour.visible=jour.castShadow=true;jour.color.setRGB(...c);jour.intensity=1.78;lampe(jour,d,R.portee);
   // le sol éclairé renvoie une lumière chaude vers le haut : sous les balcons, dans les loggias
   const s=couleurs.sol.map(v=>v*Math.max(.05,SOLEIL.dir.y)*.6+.5),yb=.08+.92*f(.13,.3819660),rb=Math.sqrt(1-yb*yb),wb=6.2832*f(.62,.5545497);rebond.visible=rebond.castShadow=true;rebond.color.setRGB(.30*s[0],.27*s[1],.21*s[2]);rebond.intensity=2;lampe(rebond,new T.Vector3(rb*Math.cos(wb),-yb,rb*Math.sin(wb)),R.portee);
   hemi.color.setRGB(.10,.10,.11);hemi.groundColor.setRGB(.10,.09,.075);hemi.intensity=.8;viserVue(v,u1-.5+(u4-.5)*.4,u2-.5+(u3-.5)*.4);
  }
  solV.value.copy(SOLEIL.dir).transformDirection(cam.matrixWorldInverse);{const h=cielVers(new T.Vector3(Math.cos(v.cap),.16,-Math.sin(v.cap)).normalize());sc.fog.color.setRGB(...h)}
  rendu.setRenderTarget(rt.s);rendu.render(sc,cam);
  R.moyenne.uniforms.a.value=rt.a.texture;R.moyenne.uniforms.b.value=rt.s.texture;R.moyenne.uniforms.k.value=rapide?1:1/(i+1);passe(R.moyenne,rt.b);[rt.a,rt.b]=[rt.b,rt.a];
 }
 const montrer=()=>{const u=R.flou.uniforms,k=R.haut/900;u.a.value=rt.a.texture;u.s.value=.85;u.d.value.set(5*k/R.larg,0);passe(R.flou,rt.h1);u.s.value=0;u.a.value=rt.h1.texture;u.d.value.set(0,5*k/R.haut);passe(R.flou,rt.h2);R.final.uniforms.b.value=rt.h2.texture;R.final.uniforms.a.value=rt.a.texture;R.final.uniforms.e.value=R.pose;passe(R.final,null)};

 /* Refaire la scène à partir du projet tel qu'il est. */
 const charger=()=>Z.figer(refaire);
 function refaire(){
  ici=lireTerrain(M.projet,Z.actif()?RS.horizon:undefined);ici.vues=ici.lieux();R.centre=ici.centre;R.niveau=ici.hauteur(ici.centre);R.etendue=ici.etendue;batir();poserSol();
  verdir();haies();entourer();garer();peupler();eclairage();herbeIci=null;R.neuf=true;R.ombre=false;
 }
 /* Une première image minuscule : la carte graphique prépare ses calculs pendant le message d'attente, pas au premier pas. */
 function essayer(v){R.neuf=true;tailler(64,36);brins(v.p);preparer(v);passage(v,0,true);passage(v,0,false);montrer();rendu.getContext().finish();R.neuf=true;R.ombre=false}
 window.RenduReel={R,pret:()=>Promise.all(attentes),G,demarrer,charger,eclairer,tailler,preparer,passage,montrer,brins,essayer,terrain:()=>ici,V,cam,rendu:()=>rendu,neuf(){R.neuf=true;R.ombre=false}};
})();
