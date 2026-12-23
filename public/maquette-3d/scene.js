/* La scène 3D : caméra, lumière, volumes et cadrage. */
(function(){
 'use strict';
 const M=window.Maquette3D;
 const {$,scene,A,oeil}=M,T=window.THREE;
 const {add,sub,lg,uni,tour}=window.MaquetteGeometrie;
 const {hautTout,regard:degager}=window.MaquetteCalculs,{percer,dehors,horsTrou}=window.MaquetteRampes;
 const {etat:E,site,voisins,terrains,bats,axe,places}=M.projet;

 let rendu,cam,camO,soleil,cv;
 const V=(x,y,z=0)=>new T.Vector3(x,z,-y);
 function demarrer3D(){
  try{rendu=new T.WebGLRenderer({antialias:true})}catch{$('aide').textContent="Ce navigateur n'affiche pas la 3D. Essayer avec Chrome, Edge, Firefox ou Safari à jour.";return false}
  cv=rendu.domElement;scene.prepend(cv);rendu.setPixelRatio(Math.min(2,devicePixelRatio||1));rendu.shadowMap.enabled=true;rendu.shadowMap.type=T.PCFSoftShadowMap;
  A.monde=new T.Scene();A.groupe=new T.Group();A.monde.add(A.groupe);cam=new T.PerspectiveCamera(38,1,1,1500);camO=new T.OrthographicCamera(-1,1,1,-1,1,1500);
  A.monde.add(new T.HemisphereLight(0xffffff,0xd6d7d8,.74));soleil=new T.DirectionalLight(0xfffaf2,.52);soleil.castShadow=true;
  // Des ombres assez fines pour un retrait de fenêtre ou un balcon creusé ; plus légères sur un téléphone.
  const fin=matchMedia('(pointer:coarse)').matches||rendu.capabilities.maxTextureSize<8192?2048:4096;soleil.shadow.mapSize.set(fin,fin);
  Object.assign(soleil.shadow.camera,{left:-95,right:95,top:95,bottom:-95,near:1,far:400});soleil.shadow.bias=-.0002;soleil.shadow.normalBias=.05;A.monde.add(soleil,soleil.target);
  const ro=new ResizeObserver(()=>{A.larg=scene.clientWidth||1;A.haut=scene.clientHeight||1;rendu.setSize(A.larg,A.haut,false);A.sale=true});ro.observe(scene);
  const th=new MutationObserver(()=>M.maj());th.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>M.maj());
  A.larg=scene.clientWidth||1;A.haut=scene.clientHeight||1;rendu.setSize(A.larg,A.haut,false);
  const boucle=()=>{if(A.sale){A.sale=false;placer();rendu.render(A.monde,vue());M.dessiner()}requestAnimationFrame(boucle)};requestAnimationFrame(boucle);return true;
 }
 const vue=()=>oeil.ortho?camO:cam;
 function placer(){
  const {c,d,az,pol}=oeil,t=V(c[0],c[1],oeil.mode==='face'?6-A.fond/2:0),dir=new T.Vector3(Math.sin(pol)*Math.sin(az),Math.cos(pol),Math.sin(pol)*Math.cos(az));
  const k=vue();k.position.copy(t).addScaledVector(dir,oeil.ortho?400:d);k.up.set(0,1,0);if(pol<.01)k.up.set(-Math.sin(az),0,-Math.cos(az));k.lookAt(t);
  if(oeil.ortho){const h=d*.344,w=h*A.larg/A.haut;Object.assign(camO,{left:-w,right:w,top:h,bottom:-h})}else{cam.aspect=A.larg/A.haut;cam.far=Math.max(1500,d*2.5)}
  // Un vrai terrain peut dépasser la taille de l'exemple : les ombres couvrent toujours tout le terrain.
  const o=soleil.shadow.camera,demi=Math.max(95,A.etendue*.75);if(o.right!==demi){Object.assign(o,{left:-demi,right:demi,top:demi,bottom:-demi});o.updateProjectionMatrix()}
  k.updateProjectionMatrix();k.updateMatrixWorld();soleil.position.set(c[0]-62,74,-c[1]+72);soleil.target.position.set(c[0],0,-c[1]);
 }
 const sombre=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme:dark)').matches};
 const forme=(p,trous=[])=>{const s=new T.Shape();p.forEach((a,i)=>i?s.lineTo(a[0],a[1]):s.moveTo(a[0],a[1]));s.holes=trous.map(t=>new T.Path(t.map(a=>new T.Vector2(a[0],a[1]))));return s};
 /* Le sol devient transparent quand les sous-sols sont montrés. */
 const verre=()=>A.fond?{transparent:true,opacity:.3,depthWrite:false}:{};
 function plat(p,z,c,id,trous){const g=new T.ShapeGeometry(forme(p,trous));g.rotateX(-Math.PI/2);const m=new T.Mesh(g,new T.MeshLambertMaterial({color:c,...verre()}));m.position.y=z;m.receiveShadow=true;m.userData=id;A.groupe.add(m);return m}
 function bloc(p,z,h,c,id,trous){const g=new T.ExtrudeGeometry(forme(p,trous),{depth:h,bevelEnabled:false});g.rotateX(-Math.PI/2);const m=new T.Mesh(g,new T.MeshLambertMaterial({color:c}));m.position.y=z;m.castShadow=m.receiveShadow=true;m.userData=id;A.groupe.add(m);return m}
 function traits(seg,c){const g=new T.BufferGeometry().setFromPoints(seg);const l=new T.LineSegments(g,new T.LineBasicMaterial({color:c}));A.groupe.add(l);return l}
 const boucle2=(p,z)=>p.flatMap((a,i)=>[V(a[0],a[1],z),V(...p[(i+1)%p.length],z)]);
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
 function decorer(C,nuit,trous){
  const s=site(),choix=E.outil==='parcelles',face=oeil.mode==='face';
  const cle=JSON.stringify([s.id,s.voisins.length,nuit,choix,face,A.fond>0,trous,E.S.parc,terrains().map(t=>t.pts)]);
  if(cle===decor.cle){for(const m of decor.objets)A.groupe.add(m);return}
  decor.objets.forEach(jeter);
  s.parcelles.forEach((p,i)=>{const pris=choix&&E.S.parc.includes(i);for(const q of p.ps){for(const [c,...t] of percer(q,trous))plat(c,pris?.06:0,pris?0xf4a9cd:C.sol,{parc:i},t);traits(boucle2(q[0],.08),C.lim)}});
  // Sans hauteur connue, le bâtiment reste à plat au sol : seul son contour est sûr.
  if(!face)for(const v of voisins().dessines)for(const [c,...trous] of v.ps){
   if(v.h)bloc(c,0,v.h,C.vois,{voisin:true},trous);else plat(c,.05,C.vois,{},trous);
   traits(boucle2(c,v.h||.09),C.lim);
  }
  decor={cle,objets:A.groupe.children.slice()};
 }
 /* essai : tous les bâtiments dans ce style, sans rien de choisi, le temps d'une image. */
 function construire(essai){
  const vus=new Set(),garde=new Set(decor.objets);A.groupe.children.forEach(m=>{if(!garde.has(m)&&!m.isFacade)jeter(m)}); // les façades se gèrent elles-mêmes
  A.groupe.clear();A.fond=essai?0:M.profondeur();
  const nuit=sombre(),C=nuit?{fond:0x23252a,sol:0x2e3138,ter:0x4b4f57,lim:0x767b85,vois:0x5b5f68,vert:0x55794a,voi:0x3b3e45,park:0x494d55}:{fond:0xd9d8d3,sol:0xe6e5e0,ter:0xfaf9f6,lim:0x9a9a94,vois:0xcfcdc6,vert:0xa6c98c,voi:0xb4b3ae,park:0xc6c5c0};
  A.monde.background=new T.Color(C.fond);
  const rampes=dehors(M.projet),trous=rampes.flatMap(r=>r.sol);decorer(C,nuit,trous);
  const rang={terrain:.04,voirie:.1,vert:.14,parking:.18};
  for(const o of E.S.objs){const s=!essai&&o.id===E.sel,id={id:o.id};
   if(o.kind==='arbre'){const p=o.pts[0],r=o.h*.32,t=new T.Mesh(new T.CylinderGeometry(.16,.2,o.h*.5,8),new T.MeshLambertMaterial({color:0x7a6248}));t.position.copy(V(p[0],p[1],o.h*.25));const f=new T.Mesh(new T.IcosahedronGeometry(r,2),new T.MeshLambertMaterial({color:s?0xe0539a:nuit?0x4c7a45:0x7fae67}));f.position.copy(V(p[0],p[1],o.h-r));f.scale.y=1.1;for(const m of [t,f]){m.castShadow=true;m.userData=id;A.groupe.add(m)}continue}
   if(o.kind!=='bat'){
    if(o.kind==='terrain'&&E.outil==='parcelles')continue;
    for(const [c,...t] of percer([o.pts],trous))plat(c,rang[o.kind],{terrain:C.ter,vert:C.vert,voirie:C.voi,parking:C.park}[o.kind],id,t);
    traits(boucle2(o.pts,rang[o.kind]+.05),s?0xd50a71:o.kind==='terrain'?0xd50a71:C.lim);
    if(o.kind==='parking')marquage(horsTrou(places(o),trous),nuit?0xc9ccd2:0xffffff,id);
    continue}
   // Vu de dessus, le bâtiment cacherait ses sous-sols : il n'en reste que le contour.
   vus.add(o.id);if(A.fond&&o.sous&&oeil.mode==='plan')traits(boucle2(o.pts,.3),s?0xd50a71:nuit?0xe6e9ef:0x16181d);else for(const m of M.habiller(o,s,essai))A.groupe.add(m);
   if(A.fond)for(const m of M.enterrer(o,s,nuit,M.enGeste?.()))A.groupe.add(m);
  }
  for(const r of rampes)for(const m of M.creuser(r,nuit))A.groupe.add(m);
  M.garderFacades(vus);
 }
 /* Une image l × h du projet dans un style, sous l'angle en cours, un peu plus près ou plus loin pour que tous les bâtiments y tiennent.
  * Elle se dessine à part : rien ne change dans la maquette ni à l'écran. */
 function photographier(style,l,h){
  const {larg,haut}=A,{d}=oeil,cible=new (rendu.capabilities.isWebGL2?T.WebGLMultisampleRenderTarget:T.WebGLRenderTarget)(l,h,{stencilBuffer:true}); // avec 24 bits de profondeur au lieu de 16
  const tient=k=>{oeil.d=d*k;placer();return bats().every(o=>o.pts.every(p=>[o.z0,o.z0+hautTout(o)].every(z=>{const v=V(p[0],p[1],z).project(vue());return Math.abs(v.x)<.97&&Math.abs(v.y)<.95&&v.z<1})))};
  try{
   A.larg=l;A.haut=h;construire(style);if(![.7,.8,.9,1,1.15,1.35,1.6,2].some(tient))tient(1);
   rendu.setRenderTarget(cible);rendu.render(A.monde,vue());
   const c=Object.assign(document.createElement('canvas'),{width:l,height:h}),x=c.getContext('2d'),image=x.createImageData(l,h),lu=new Uint8Array(4*l*h);rendu.readRenderTargetPixels(cible,0,0,l,h,lu);
   for(let i=0;i<h;i++)image.data.set(lu.subarray(4*l*(h-1-i),4*l*(h-i)),4*l*i); // les lignes arrivent de bas en haut
   x.putImageData(image,0,0);return c.toDataURL('image/jpeg',.88);
  }finally{rendu.setRenderTarget(null);cible.dispose();oeil.d=d;A.larg=larg;A.haut=haut;construire();M.jeterEssais();placer()}
 }

 /* ---------- viser dans la scène ---------- */
 const lanceur=T?new T.Raycaster():null,souris=T?new T.Vector2():null;
 const viser=q=>{souris.set(q[0]/A.larg*2-1,1-q[1]/A.haut*2);lanceur.setFromCamera(souris,vue())};
 const auSol=(q,z=0)=>{viser(q);const v=new T.Vector3();return lanceur.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-z),v)?[v.x,-v.z]:null};
 const touche=q=>{viser(q);const t=lanceur.intersectObjects(A.groupe.children.filter(m=>m.isMesh&&!m.isInstancedMesh),false);return t.find(x=>x.object.userData.id!==undefined||x.object.userData.parc!==undefined)};
 /* Ce qui est sous le curseur pour se placer au sol : { bati: vrai } sur un bâtiment, { p } au sol, null dans le ciel. Un arbre ne gêne pas. */
 const placeSous=q=>{
  viser(q);const vu=lanceur.intersectObjects(A.groupe.children.filter(m=>m.isMesh),false).find(x=>E.S.objs.find(o=>o.id===x.object.userData.id)?.kind!=='arbre')?.object.userData;
  if(vu?.voisin||vu&&bats().some(o=>o.id===vu.id))return{bati:true};
  const p=auSol(q);return p&&{p};
 };
 /* Parcelle sous le curseur, même recouverte par un bâtiment. */
 const parcelleSous=q=>{viser(q);return lanceur.intersectObjects(A.groupe.children.filter(m=>m.userData.parc!==undefined))[0]?.object.userData.parc};

 /* ---------- cadrage ---------- */
 const zoomer=k=>{oeil.d=Math.max(12,Math.min(Math.max(420,A.etendue*4),oeil.d*k));A.sale=true};
 function decaler(d){const k=oeil.d*.688/A.haut,c=Math.cos(oeil.az),s=Math.sin(oeil.az),x=-d[0]*k,y=d[1]*k/Math.max(.35,Math.cos(oeil.pol));if(oeil.mode==='face')oeil.c=[oeil.c[0]+x*c,oeil.c[1]+x*s];else oeil.c=[oeil.c[0]+x*c-y*s,oeil.c[1]+x*s+y*c];A.sale=true}
 const RECUL=34; // un petit terrain réel s'affiche avec ses voisins immédiats, comme s'il faisait 34 m
 function cadrer(){const p=[...terrains(),...bats()].flatMap(o=>o.pts);if(p.length){const x=p.map(a=>a[0]),y=p.map(a=>a[1]);oeil.c=[(Math.min(...x)+Math.max(...x))/2,(Math.min(...y)+Math.max(...y))/2];const r=Math.max(Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y));A.etendue=r;const as=A.larg/A.haut;if(oeil.mode==='3d')oeil.d=Math.max(r,site().id?RECUL:0)*1.75*Math.max(1,1.05/as);else{const q=p.map(a=>tour(a,-oeil.az)),e=i=>Math.max(...q.map(a=>a[i]))-Math.min(...q.map(a=>a[i]));oeil.d=1.32/.688*Math.max(oeil.mode==='face'?22+A.fond:e(1),e(0)/as)}}A.sale=true}

 /* Vue 3D de départ. En ville, elle évite de placer l'œil dans un immeuble voisin. */
 const regard=()=>site().id?degager(terrains().map(t=>t.pts),voisins().dessines,axe()+.65):{az:axe()+.65,pol:.92};

 Object.assign(M,{regard,demarrer3D,vue,placer,construire,photographier,V,auSol,touche,placeSous,parcelleSous,zoomer,decaler,cadrer});
})();
