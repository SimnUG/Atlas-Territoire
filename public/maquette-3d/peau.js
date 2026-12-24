/* Les façades dans la scène : matières, dessin d'un bâtiment, et mémoire de ce qui est déjà dessiné. */
(function(){
 'use strict';
 const M=window.Maquette3D,{A}=M,T=window.THREE,S=window.MaquetteStyles,F=window.MaquetteFacades,L=window.PlanProjet,K=window.MaquetteCalculs,P=M.projet.plans,{add,tour}=window.MaquetteGeometrie;
 if(!T)return;
 const trianguler=p=>T.ShapeUtils.triangulateShape(p.map(a=>new T.Vector2(a[0],a[1])),[]);

 /* ---------- matières ---------- */
 /* Les motifs sont dessinés par le code, en gris : la couleur du style les teinte. Aucune image extérieure. */
 const COTE=256;let graine=7;const hasard=(a=0,b=1)=>a+(b-a)*((graine=graine*16807%2147483647)/2147483647);
 const gris=v=>`rgb(${Math.round(v)},${Math.round(v)},${Math.round(v)})`,pave=(x,c,a,b,l,h)=>{x.fillStyle=c;x.fillRect(a,b,l,h)};
 /* Des rangs de pierres de longueurs inégales, qui se raccordent d'un bord à l'autre du motif. */
 function rangs(x,n,mini,maxi,joint,teinte){
  const h=COTE/n;for(let j=0;j<n;j++){let a=0;const de=hasard(0,COTE);while(a<COTE){let l=hasard(mini,maxi);if(COTE-a-l<mini)l=COTE-a;for(const k of [0,COTE]){pave(x,teinte(),de+a-k+joint/2,j*h+joint/2,l-joint,h-joint)}a+=l}}
 }
 /* t : largeur et hauteur du motif, en mètres. */
 const MOTIFS={
  enduit:{t:[2,2],f:x=>{for(let i=0;i<9000;i++)pave(x,gris(hasard(232,255)),hasard(0,COTE),hasard(0,COTE),1.6,1.6)}},
  beton:{t:[3,2.8],f:x=>{for(let i=0;i<5000;i++)pave(x,gris(hasard(238,255)),hasard(0,COTE),hasard(0,COTE),2,2);pave(x,gris(205),0,0,COTE,1.5);pave(x,gris(205),0,0,1.5,COTE)}},
  bois:{t:[1.2,3],f:x=>{const l=COTE/8;for(let i=0;i<8;i++){pave(x,gris(hasard(208,255)),i*l,0,l,COTE);for(let k=0;k<7;k++)pave(x,`rgba(70,45,20,${hasard(.03,.1)})`,i*l+hasard(0,l-3),0,hasard(1,3),COTE);pave(x,'rgba(30,18,8,.6)',i*l,0,2.5,COTE)}}},
  metal:{t:[.9,1],f:x=>{pave(x,gris(238),0,0,COTE,COTE);for(let i=0;i<3;i++){pave(x,gris(150),i*COTE/3,0,7,COTE);pave(x,gris(255),i*COTE/3+7,0,8,COTE)}}},
  zinc:{t:[1,1],f:x=>{pave(x,gris(240),0,0,COTE,COTE);for(const i of [0,COTE/2]){pave(x,gris(160),i,0,5,COTE);pave(x,gris(255),i+5,0,4,COTE)}}},
  pierre:{t:[2.4,1.6],f:x=>{pave(x,gris(188),0,0,COTE,COTE);rangs(x,5,60,150,4,()=>gris(hasard(214,255)))}},
  schiste:{t:[2.2,1.4],f:x=>{pave(x,gris(120),0,0,COTE,COTE);rangs(x,13,22,82,2.5,()=>{const v=hasard(165,255);return`rgb(${v|0},${v*.98|0},${v*.94|0})`})}},
  brique:{t:[.88,.6],f:x=>{pave(x,gris(205),0,0,COTE,COTE);const h=COTE/8,l=COTE/4;for(let j=0;j<8;j++)for(let i=0;i<4;i++){const c=gris(hasard(222,255));for(const k of [0,COTE])pave(x,c,i*l+(j%2)*l/2-k+2,j*h+2,l-4,h-4)}}},
  ardoise:{t:[1.2,1],f:x=>{const h=COTE/5,l=COTE/5;for(let j=0;j<5;j++){for(let i=0;i<5;i++){const c=gris(hasard(195,255));for(const k of [0,COTE]){const a=i*l+(j%2)*l/2-k;pave(x,c,a,j*h,l,h);pave(x,'rgba(0,0,0,.45)',a,j*h,1.6,h)}}pave(x,'rgba(0,0,0,.45)',0,j*h+h-2.5,COTE,2.5)}}},
  tuile:{t:[1.2,1.4],f:x=>{const l=COTE/6,h=COTE/4;for(let j=0;j<4;j++)for(let i=0;i<6;i++){const v=hasard(205,255),g=x.createLinearGradient(i*l,0,i*l+l,0);g.addColorStop(0,gris(v*.55));g.addColorStop(.45,gris(v));g.addColorStop(1,gris(v*.55));pave(x,g,i*l,j*h,l,h);pave(x,'rgba(40,15,5,.42)',i*l,j*h+h-5,l,5)}}}
 };
 const motifs=new Map();
 function motif(k){
  if(!Object.hasOwn(MOTIFS,k))return null;if(motifs.has(k))return motifs.get(k);
  const {t,f}=MOTIFS[k],c=document.createElement('canvas');c.width=c.height=COTE;const x=c.getContext('2d');pave(x,'#fff',0,0,COTE,COTE);graine=7;f(x);
  const m=new T.CanvasTexture(c);m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(1/t[0],1/t[1]);m.anisotropy=8;motifs.set(k,m);return m;
 }
 /* Une matière par couleur et par motif, gardée d'une image à l'autre et partagée par les bâtiments. */
 const matieres=new Map();
 function matiere(c,k='lisse',plus={}){
  const cle=c+k+JSON.stringify(plus);if(matieres.has(cle))return matieres.get(cle);
  // Les faces reculent d'un rien : les arêtes, dessinées au même endroit, restent nettes.
  const m=new T.MeshLambertMaterial({color:c,map:motif(k),polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,...plus});matieres.set(cle,m);return m;
 }
 const melange=(a,b,t)=>'#'+new T.Color(a).lerp(new T.Color(b),t).getHexString(),voile=opacity=>({transparent:true,opacity,side:T.DoubleSide,depthWrite:false});
 const HABITS={
  mur:s=>matiere(s.murC,s.mur),rdc:s=>matiere(s.rdcC,s.rdc),haut:s=>matiere(s.hautC,s.haut),fond:s=>matiere(s.fondC,s.fond),socle:s=>matiere(s.socleC),
  appui:s=>matiere(melange(s.murC,'#9a9a98',.28)),dalle:s=>matiere(melange(s.murC,'#9a9a98',.28)),plafond:s=>matiere(melange(s.murC,'#ffffff',.3)),sol:()=>matiere('#c9c4ba'),
  cadre:s=>matiere(s.cadreC),vitre:s=>matiere(s.vitreC,'lisse',{emissive:'#1b242b'}),porte:s=>matiere(s.volets==='oui'?s.voletC:s.traits?s.cadreC:melange(s.cadreC,'#7a5a3c',.35)),volet:s=>matiere(s.voletC),encadre:s=>matiere(s.encadreC),
  garde:s=>matiere(s.gardeC),plein:s=>matiere(s.pleinC,s.plein),verre:()=>matiere('#a9c3cf','lisse',voile(.38)),tole:s=>matiere(s.gardeC,'lisse',voile(.72)),grille:s=>matiere(s.gardeC,'lisse',voile(.42)),
  deco:s=>matiere(s.decoC),colombage:s=>matiere(s.boisC),claustra:s=>matiere(s.boisC),sousToit:s=>matiere(s.boisC),rive:s=>matiere(s.colombages==='oui'?s.boisC:s.toitC),
  toit:s=>matiere(s.toitC,s.toit),terrasse:s=>matiere(s.traits?'#f6f5f2':'#c9c7c1'),couvertine:s=>matiere(s.traits?'#ffffff':s.corniche==='oui'||s.bandeaux!=='non'?s.decoC:s.haut!=='non'?s.hautC:s.cadreC),
  creux:()=>matiere('#23262b'),indicatif:s=>matiere(melange(s.murC,s.vitreC,.38))
 };
 const SANS_OMBRE=new Set(['indicatif','verre','tole','grille']);
 const LIGNES={choisi:new T.LineBasicMaterial({color:0xd50a71}),nette:new T.LineBasicMaterial({color:0x4c4f56}),douce:new T.LineBasicMaterial({color:0x4c4f56,transparent:true,opacity:.35})};
 const ligne=(s,choisi)=>choisi?LIGNES.choisi:s.traits?LIGNES.nette:LIGNES.douce;

 /* ---------- un bâtiment ---------- */
 /* Le bâtiment o en objets prêts à poser, une forme par matière. plan : null pour le volume seul. relief : le terrain à son pied, ou null. */
 function dresser(o,plan,s,relief=null){
  const r=F.construire(o,plan,P.lire,s,trianguler,relief),objets=[],forme=l=>{const g=new T.BufferGeometry();for(const [nom,v,k] of l)g.setAttribute(nom,new T.Float32BufferAttribute(v,k));return g};
  for(const [k,m] of Object.entries(r.lots)){
   const x=new T.Mesh(forme([['position',m.p,3],['normal',m.n,3],['uv',m.u,2]]),HABITS[k](s));x.castShadow=!SANS_OMBRE.has(k);x.receiveShadow=true;objets.push(x);
  }
  const traits=new T.LineSegments(forme([['position',r.traits.flat(),3]]),ligne(s));objets.push(traits);
  // Les lignes qu'une partie collée trace au même endroit : une seule des deux les montre.
  const communs=Object.entries(r.communs).map(([id,l])=>{const x=new T.LineSegments(forme([['position',l.flat(),3]]),ligne(s));x.avec=+id;objets.push(x);return x});
  for(const m of objets){m.isFacade=true;m.userData={id:o.id}}
  return{objets,traits,communs,compte:r.compte};
 }
 /* Les formes sont dans le repère du plan : les amener à la place du bâtiment. */
 const placer=(o,objets)=>{const r=L.repere(o);for(const m of objets){m.position.set(r.o[0],0,-r.o[1]);m.rotation.y=r.w}};
 /* Bâtiments déjà dessinés, par numéro. attente : le volume suit un geste, les façades du plan ne sont pas encore revenues. */
 const faits=new Map(),jeter=g=>{clearTimeout(g?.attente);g?.objets.forEach(m=>m.geometry.dispose())};
 const PAUSE=200; // millisecondes entre la fin d'un geste et le retour des façades du plan
 M.comptes={};
 /* Ce que les façades doivent savoir du relief : le terrain vu du rez-de-chaussée, et le rez-de-jardin ajouté dessous. null en terrain plat, ou pour un volume posé en hauteur. */
 M.auPied=auPied;
 function auPied(o){
  const Z=M.relief;if(!Z.actif()||o.z0>0)return null;const b=Z.batiment(o),r=L.repere(o);
  return{rdj:b.ajoute?b.hj:0,seuil:Z.regle().h,sol:q=>Z.alt(add(tour(q,r.w),r.o))-b.rdc,trace:[Z.regle().h,b.tour.map(c=>c.z.map(z=>Math.round((z-b.rdc)*50)))]};
 }
 /* Les objets d'un bâtiment. Ils ne sont refaits que si sa forme, son plan ou son style ont changé : le déplacer ou le tourner les garde.
 * essai : montrer un autre style le temps d'une image, sans toucher au bâtiment ni à ce qui est déjà dessiné. */
 M.habiller=(o,choisi,essai)=>{
  if(essai)return essayer(o,essai);
  const s=S.complet(o),brut=P.garde(o),relief=auPied(o),bas=relief?.rdj&&brut?.rdj,dessine=!!brut?.niv.some(L.dessine)||!!bas&&L.dessine(bas);
  const voisins=K.cleMitoyens(o),forme=JSON.stringify([L.local(o).map(q=>q.map(x=>Math.round(x*1e4))),o.n,K.cleToit(o),relief?.rdj]);let g=faits.get(o.id);
  if(g&&dessine&&g.forme!==forme){
   jeter(g);const n=g={forme,...dresser(o,null,s,relief)};
   // Une main qui ralentit n'a pas fini son geste : les façades ne reviennent qu'une fois la poignée lâchée.
   const revenir=()=>{if(M.enGeste?.()){n.attente=setTimeout(revenir,PAUSE);return}n.attente=0;M.construire();M.noterFacades();A.sale=true};
   n.attente=setTimeout(revenir,PAUSE);faits.set(o.id,n);
  }else if(!g?.attente){
   // La clé vient du plan tel qu'il est gardé : le recaler sur une nouvelle forme est long, et ne se fait que pour redessiner.
   const cle=JSON.stringify([forme,voisins,o.h1,o.h,o.z0,o.pente,s,dessine&&[brut.contours,Object.keys(brut.reserve),[...brut.niv,...(bas?[bas]:[])].map(n=>[n.murs,n.ouvertures,n.balcons,n.pieces])],relief?.trace]);
   // Déplacé dans la pente, un bâtiment dessiné garde ses façades jusqu'à la fin du geste : seul le terrain change à son pied.
   if(g?.cle!==cle&&!(g&&dessine&&relief&&M.enGeste?.())){jeter(g);const plan=dessine?P.vue(P.active,o).p:null;g={cle,forme,plan,...dresser(o,plan,s,relief)};faits.set(o.id,g);M.comptes[o.id]=g.compte}
  }
  placer(o,g.objets);const pale=!!choisi&&!!M.etageDe?.(o);for(const x of g.objets)if(x.isMesh){x.pleine??=x.material;x.material=pale?M.palir(x.pleine):x.pleine}
  g.traits.material=ligne(s,choisi&&!pale);for(const x of g.communs){x.material=g.traits.material;x.visible=!!choisi||M.projet.etat.sel!==x.avec&&o.id<x.avec}
  return g.objets;
 };
 const essais=[];
 function essayer(o,id){
  const g=faits.get(o.id),plan=g&&!g.attente?g.plan:P.garde(o)?P.vue(P.active,o).p:null;
  const e=dresser(o,plan,S.complet({style:{id,allege:o.style?.allege}}),auPied(o));essais.push(e);placer(o,e.objets);return e.objets;
 }
 M.jeterEssais=()=>{while(essais.length)jeter(essais.pop())};
 /* Oublier les bâtiments supprimés. vus : numéros encore présents. */
 M.garderFacades=vus=>{for(const [k,g] of faits)if(!vus.has(k)){jeter(g);faits.delete(k);delete M.comptes[k]}};

 /* ---------- images du menu ---------- */
 /* Un petit bâtiment type, toujours le même et sous le même angle : un volume à attique et une maison à toit en pente. */
 function modele(){
  const plan=(o,ouvertures,balcons)=>{const p=L.neuf(o);p.niv.forEach((n,i)=>{n.murs=[{id:'m',type:'cloison',a:[.2,3],b:[1,3]}];n.ouvertures=ouvertures[i].map(([mur,d,l,type='fenetre'],k)=>({id:'o'+k,type,mur,d,l,cote:1,charn:0}));n.balcons=(balcons[i]||[]).map(([mur,d,l,p],k)=>({id:'b'+k,mur,d,l,p,log:null}))});return[o,p]};
  const base={kind:'bat',h1:2.9,h:2.8,z0:0,pente:32};
  return[plan({...base,id:-1,pts:[[0,0],[10,0],[10,9],[0,9]],n:2,toit:'attique',ret:1.5},[[['f0',2.2,1.2],['f0',6.6,1.2,'porte'],['f3',2.4,1.2],['f3',6.2,1.2]],[['f0',2.2,1.2],['f0',6.6,2.4],['f3',2.4,1.2],['f3',6.2,1.2]],[['f0',1.6,1.2],['f0',4.8,2.4],['f3',3,1.2]]],[[],[['f0',6.6,3.8,1.5]]]),
   plan({...base,id:-2,pts:[[10,1.5],[18.5,1.5],[18.5,8.5],[10,8.5]],n:1,toit:'pente',ret:2},[[['f0',2,1.2],['f0',5.8,2.4],['f1',3.3,1.2]],[]],[])];
 }
 /* Dessine l'image de chaque style de la liste, une à la fois pour ne pas gêner la page, et la donne à recevoir(id, image). */
 M.imagesStyles=async(ids,recevoir)=>{
  const l=330,h=220,rendu=new T.WebGLRenderer({antialias:true}),maisons=modele(),pause=()=>new Promise(r=>window.requestIdleCallback?requestIdleCallback(r,{timeout:400}):setTimeout(r,30));
  try{
   rendu.setSize(l,h,false);rendu.shadowMap.enabled=true;rendu.shadowMap.type=T.PCFSoftShadowMap;
   const cam=new T.PerspectiveCamera(24,l/h,1,200);cam.position.set(-11,10.5,25);cam.lookAt(8.3,3.5,-3.5);
   const soleil=new T.DirectionalLight(0xffffff,.52);soleil.position.set(-16,19,20);soleil.target.position.set(9,0,-4);soleil.castShadow=true;soleil.shadow.mapSize.set(1024,1024);Object.assign(soleil.shadow.camera,{left:-20,right:20,top:20,bottom:-20});soleil.shadow.normalBias=.04;
   const sol=new T.Mesh(new T.PlaneGeometry(300,300),new T.MeshLambertMaterial());sol.rotation.x=-Math.PI/2;sol.receiveShadow=true;
   const scene=new T.Scene();scene.background=new T.Color('#d5dee4');scene.add(new T.HemisphereLight(0xffffff,0xd6d7d8,.74),soleil,soleil.target,sol);
   for(const id of ids){
    await pause();sol.material.color.set(id==='blanche'?0xeceae5:0xc3cfb0);
    const objets=maisons.flatMap(([o,p])=>{const l=dresser(o,p,S.complet({style:{id}})).objets;placer(o,l);return l});
    scene.add(...objets);rendu.render(scene,cam);recevoir(id,rendu.domElement.toDataURL('image/jpeg',.88));scene.remove(...objets);objets.forEach(m=>m.geometry.dispose());
   }
   sol.geometry.dispose();sol.material.dispose();
  }finally{rendu.dispose();rendu.forceContextLoss()}
 };
})();
