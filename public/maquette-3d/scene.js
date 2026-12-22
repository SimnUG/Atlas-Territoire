/* La scène 3D : caméra, lumière, volumes et cadrage. */
(function(){
 'use strict';
 const M=window.Maquette3D;
 const {$,scene,A,oeil}=M,T=window.THREE;
 const {add,sub,lg,uni,tour}=window.MaquetteGeometrie;
 const {hautMur,attique,faite,places,regard:degager}=window.MaquetteCalculs;
 const {etat:E,site,voisins,terrains,bats,axe}=M.projet;

 let rendu,cam,camO,soleil,cv;
 const V=(x,y,z=0)=>new T.Vector3(x,z,-y);
 function demarrer3D(){
  try{rendu=new T.WebGLRenderer({antialias:true})}catch{$('aide').textContent="Ce navigateur n'affiche pas la 3D. Essayer avec Chrome, Edge, Firefox ou Safari à jour.";return false}
  cv=rendu.domElement;scene.prepend(cv);rendu.setPixelRatio(Math.min(2,devicePixelRatio||1));rendu.shadowMap.enabled=true;rendu.shadowMap.type=T.PCFSoftShadowMap;
  A.monde=new T.Scene();A.groupe=new T.Group();A.monde.add(A.groupe);cam=new T.PerspectiveCamera(38,1,1,1500);camO=new T.OrthographicCamera(-1,1,1,-1,1,1500);
  A.monde.add(new T.HemisphereLight(0xffffff,0xb9b4a8,.6));soleil=new T.DirectionalLight(0xffffff,.5);soleil.castShadow=true;soleil.shadow.mapSize.set(2048,2048);
  Object.assign(soleil.shadow.camera,{left:-95,right:95,top:95,bottom:-95,near:1,far:400});soleil.shadow.bias=-.0006;soleil.shadow.normalBias=.05;A.monde.add(soleil,soleil.target);
  const ro=new ResizeObserver(()=>{A.larg=scene.clientWidth||1;A.haut=scene.clientHeight||1;rendu.setSize(A.larg,A.haut,false);A.sale=true});ro.observe(scene);
  const th=new MutationObserver(()=>M.maj());th.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>M.maj());
  A.larg=scene.clientWidth||1;A.haut=scene.clientHeight||1;rendu.setSize(A.larg,A.haut,false);
  const boucle=()=>{if(A.sale){A.sale=false;placer();rendu.render(A.monde,vue());M.dessiner()}requestAnimationFrame(boucle)};requestAnimationFrame(boucle);return true;
 }
 const vue=()=>oeil.ortho?camO:cam;
 function placer(){
  const {c,d,az,pol}=oeil,t=V(c[0],c[1],oeil.mode==='face'?6:0),dir=new T.Vector3(Math.sin(pol)*Math.sin(az),Math.cos(pol),Math.sin(pol)*Math.cos(az));
  const k=vue();k.position.copy(t).addScaledVector(dir,oeil.ortho?400:d);k.up.set(0,1,0);if(pol<.01)k.up.set(-Math.sin(az),0,-Math.cos(az));k.lookAt(t);
  if(oeil.ortho){const h=d*.344,w=h*A.larg/A.haut;Object.assign(camO,{left:-w,right:w,top:h,bottom:-h})}else{cam.aspect=A.larg/A.haut;cam.far=Math.max(1500,d*2.5)}
  // Un vrai terrain peut dépasser la taille de l'exemple : les ombres couvrent toujours tout le terrain.
  const o=soleil.shadow.camera,demi=Math.max(95,A.etendue*.75);if(o.right!==demi){Object.assign(o,{left:-demi,right:demi,top:demi,bottom:-demi});o.updateProjectionMatrix()}
  k.updateProjectionMatrix();k.updateMatrixWorld();soleil.position.set(c[0]-55,95,-c[1]+48);soleil.target.position.set(c[0],0,-c[1]);
 }
 const sombre=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme:dark)').matches};
 const forme=(p,trous=[])=>{const s=new T.Shape();p.forEach((a,i)=>i?s.lineTo(a[0],a[1]):s.moveTo(a[0],a[1]));s.holes=trous.map(t=>new T.Path(t.map(a=>new T.Vector2(a[0],a[1]))));return s};
 function plat(p,z,c,id,trous){const g=new T.ShapeGeometry(forme(p,trous));g.rotateX(-Math.PI/2);const m=new T.Mesh(g,new T.MeshLambertMaterial({color:c}));m.position.y=z;m.receiveShadow=true;m.userData=id;A.groupe.add(m);return m}
 function bloc(p,z,h,c,id,trous){const g=new T.ExtrudeGeometry(forme(p,trous),{depth:h,bevelEnabled:false});g.rotateX(-Math.PI/2);const m=new T.Mesh(g,new T.MeshLambertMaterial({color:c}));m.position.y=z;m.castShadow=m.receiveShadow=true;m.userData=id;A.groupe.add(m);return m}
 function traits(seg,c){const g=new T.BufferGeometry().setFromPoints(seg);const l=new T.LineSegments(g,new T.LineBasicMaterial({color:c}));A.groupe.add(l);return l}
 const boucle2=(p,z)=>p.flatMap((a,i)=>[V(a[0],a[1],z),V(...p[(i+1)%p.length],z)]);
 function fenetres(p,z,n,h1,h,c){
  const mats=[],q=new T.Quaternion(),un=new T.Vector3(1,1,1);
  p.forEach((a,i)=>{const b=p[(i+1)%p.length],d=sub(b,a),L=lg(d),k=Math.floor((L-1)/3);if(k<1)return;const u=uni(d),pas=L/k;q.setFromAxisAngle(new T.Vector3(0,1,0),Math.atan2(u[1],u[0]));
   for(let e=0;e<n;e++){const y=z+(e?h1+(e-1)*h:0);for(let j=0;j<k;j++){const m=add(a,u,pas*(j+.5));mats.push(new T.Matrix4().compose(V(m[0],m[1],y+1.65),q,un))}}});
  if(!mats.length)return;const im=new T.InstancedMesh(new T.BoxGeometry(1.3,1.45,.14),new T.MeshLambertMaterial({color:c}),mats.length);mats.forEach((m,i)=>im.setMatrixAt(i,m));A.groupe.add(im);
 }
 /* Lignes des places : un trait toujours visible de loin, et la peinture, 6 cm de chaque côté dans les places. */
 function marquage({cases,lignes},c,id){
  if(!cases.length)return;
  traits(lignes.flatMap(l=>l.map(q=>V(q[0],q[1],.24))),c);
  const bande=(a,b,d)=>{const e=uni(sub(b,a)),[p,q,r,s]=[a,add(a,e,.06),add(d,e,.06),d].map(x=>V(x[0],x[1],.235));return[p,q,r,p,r,s]};
  const g=new T.BufferGeometry().setFromPoints(cases.flatMap(([a,b,h,d])=>[...bande(a,b,d),...bande(b,a,h)]));
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));m.userData=id;A.groupe.add(m);
 }
 /* Le décor (parcelles et bâti voisin) ne change pas pendant un geste : on ne le refait que si besoin,
  * sinon des centaines de vraies parcelles seraient redessinées à chaque mouvement. */
 let decor={cle:null,objets:[]};
 const jeter=m=>{m.geometry?.dispose();m.material?.dispose()};
 function decorer(C,nuit){
  const s=site(),choix=E.outil==='parcelles',face=oeil.mode==='face';
  const cle=JSON.stringify([s.id,s.voisins.length,nuit,choix,face,E.S.parc,terrains().map(t=>t.pts)]);
  if(cle===decor.cle){for(const m of decor.objets)A.groupe.add(m);return}
  decor.objets.forEach(jeter);
  s.parcelles.forEach((p,i)=>{const pris=choix&&E.S.parc.includes(i);for(const [c,...trous] of p.ps){plat(c,pris?.06:0,pris?0xf4a9cd:C.sol,{parc:i},trous);traits(boucle2(c,.08),C.lim)}});
  // Sans hauteur connue, le bâtiment reste à plat au sol : seul son contour est sûr.
  if(!face)for(const v of voisins().dessines)for(const [c,...trous] of v.ps){
   if(v.h)bloc(c,0,v.h,C.vois,{},trous);else plat(c,.05,C.vois,{},trous);
   traits(boucle2(c,v.h||.09),C.lim);
  }
  decor={cle,objets:A.groupe.children.slice()};
 }
 function construire(){
  const garde=new Set(decor.objets);A.groupe.children.forEach(m=>{if(!garde.has(m))jeter(m)});A.groupe.clear();
  const nuit=sombre(),C=nuit?{fond:0x23252a,sol:0x2e3138,ter:0x4b4f57,lim:0x767b85,vois:0x5b5f68,bat:0xe9e7e2,arete:0x44474e,vert:0x55794a,voi:0x3b3e45,park:0x494d55,vit:0x7e8a99}:{fond:0xd9d8d3,sol:0xe6e5e0,ter:0xfaf9f6,lim:0x9a9a94,vois:0xcfcdc6,bat:0xffffff,arete:0x4c4f56,vert:0xa6c98c,voi:0xb4b3ae,park:0xc6c5c0,vit:0x9fb0bf};
  A.monde.background=new T.Color(C.fond);
  decorer(C,nuit);
  const rang={terrain:.04,voirie:.1,vert:.14,parking:.18};
  for(const o of E.S.objs){const s=o.id===E.sel,id={id:o.id};
   if(o.kind==='arbre'){const p=o.pts[0],r=o.h*.32,t=new T.Mesh(new T.CylinderGeometry(.16,.2,o.h*.5,8),new T.MeshLambertMaterial({color:0x7a6248}));t.position.copy(V(p[0],p[1],o.h*.25));const f=new T.Mesh(new T.IcosahedronGeometry(r,2),new T.MeshLambertMaterial({color:s?0xe0539a:nuit?0x4c7a45:0x7fae67}));f.position.copy(V(p[0],p[1],o.h-r));f.scale.y=1.1;for(const m of [t,f]){m.castShadow=true;m.userData=id;A.groupe.add(m)}continue}
   if(o.kind!=='bat'){
    if(o.kind==='terrain'&&E.outil==='parcelles')continue;
    plat(o.pts,rang[o.kind],{terrain:C.ter,vert:C.vert,voirie:C.voi,parking:C.park}[o.kind],id);
    traits(boucle2(o.pts,rang[o.kind]+.05),s?0xd50a71:o.kind==='terrain'?0xd50a71:C.lim);
    if(o.kind==='parking')marquage(places(o),nuit?0xc9ccd2:0xffffff,id);
    continue}
   const H=hautMur(o),z=o.z0,c=s?0xffe3f0:C.bat,l=s?0xd50a71:C.arete,g=[...boucle2(o.pts,z),...boucle2(o.pts,z+H)];
   bloc(o.pts,z,H,c,id);o.pts.forEach(a=>g.push(V(a[0],a[1],z),V(a[0],a[1],z+H)));
   for(let e=1;e<o.n;e++)g.push(...boucle2(o.pts.length?o.pts:[],z+o.h1+(e-1)*o.h));
   fenetres(o.pts,z,o.n,o.h1,o.h,C.vit);
   const at=attique(o);if(at){bloc(at,z+H,o.h,c,id);g.push(...boucle2(at,z+H+o.h));at.forEach(a=>g.push(V(a[0],a[1],z+H),V(a[0],a[1],z+H+o.h)));fenetres(at,z+H,1,o.h,o.h,C.vit)}
   if(o.toit==='pente'&&o.pts.length===4){const f=faite(o),q=f.p.map(a=>V(a[0],a[1],z+H)),r0=V(...f.r0,z+H+f.h),r1=V(...f.r1,z+H+f.h);
    const tri=(pts,col)=>{const b=new T.BufferGeometry().setFromPoints(pts);b.computeVertexNormals();const m=new T.Mesh(b,new T.MeshLambertMaterial({color:col,side:T.DoubleSide}));m.castShadow=true;m.userData=id;A.groupe.add(m)};
    tri([q[0],q[1],r1,q[0],r1,r0,q[2],q[3],r0,q[2],r0,r1],s?0xf3a5ca:nuit?0x9a8f86:0xb9aca0);tri([q[1],q[2],r1,q[3],q[0],r0],c);g.push(r0,r1,q[0],r0,q[3],r0,q[1],r1,q[2],r1)}
   traits(g,l)}
 }

 /* ---------- viser dans la scène ---------- */
 const lanceur=T?new T.Raycaster():null,souris=T?new T.Vector2():null;
 const viser=q=>{souris.set(q[0]/A.larg*2-1,1-q[1]/A.haut*2);lanceur.setFromCamera(souris,vue())};
 const auSol=(q,z=0)=>{viser(q);const v=new T.Vector3();return lanceur.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-z),v)?[v.x,-v.z]:null};
 const touche=q=>{viser(q);const t=lanceur.intersectObjects(A.groupe.children.filter(m=>m.isMesh&&!m.isInstancedMesh),false);return t.find(x=>x.object.userData.id!==undefined||x.object.userData.parc!==undefined)};
 /* Parcelle sous le curseur, même recouverte par un bâtiment. */
 const parcelleSous=q=>{viser(q);return lanceur.intersectObjects(A.groupe.children.filter(m=>m.userData.parc!==undefined))[0]?.object.userData.parc};

 /* ---------- cadrage ---------- */
 const zoomer=k=>{oeil.d=Math.max(12,Math.min(Math.max(420,A.etendue*4),oeil.d*k));A.sale=true};
 function decaler(d){const k=oeil.d*.688/A.haut,c=Math.cos(oeil.az),s=Math.sin(oeil.az),x=-d[0]*k,y=d[1]*k/Math.max(.35,Math.cos(oeil.pol));if(oeil.mode==='face')oeil.c=[oeil.c[0]+x*c,oeil.c[1]+x*s];else oeil.c=[oeil.c[0]+x*c-y*s,oeil.c[1]+x*s+y*c];A.sale=true}
 const RECUL=34; // un petit terrain réel s'affiche avec ses voisins immédiats, comme s'il faisait 34 m
 function cadrer(){const p=[...terrains(),...bats()].flatMap(o=>o.pts);if(p.length){const x=p.map(a=>a[0]),y=p.map(a=>a[1]);oeil.c=[(Math.min(...x)+Math.max(...x))/2,(Math.min(...y)+Math.max(...y))/2];const r=Math.max(Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y));A.etendue=r;const as=A.larg/A.haut;if(oeil.mode==='3d')oeil.d=Math.max(r,site().id?RECUL:0)*1.75*Math.max(1,1.05/as);else{const q=p.map(a=>tour(a,-oeil.az)),e=i=>Math.max(...q.map(a=>a[i]))-Math.min(...q.map(a=>a[i]));oeil.d=1.32/.688*Math.max(oeil.mode==='face'?22:e(1),e(0)/as)}}A.sale=true}

 /* Vue 3D de départ. En ville, elle évite de placer l'œil dans un immeuble voisin. */
 const regard=()=>site().id?degager(terrains().map(t=>t.pts),voisins().dessines,axe()+.65):{az:axe()+.65,pol:.92};

 Object.assign(M,{regard,demarrer3D,vue,placer,construire,V,auSol,touche,parcelleSous,zoomer,decaler,cadrer});
})();
