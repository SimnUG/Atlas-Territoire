/* « Rendre réaliste » : la vue part chez Gemini par le serveur d'Atlas et revient en photographie, rangée à côté de l'original.
 * Un clic fait une seule demande : après un échec, rien ne repart tout seul, car la première a peut-être été facturée. */
(function(){
 'use strict';
 const M=window.Maquette3D,X=window.Perspective,Images=window.MaquetteImages;if(!X?.vues)return;
 const V=X.vues,{geste,partie}=V,{FORMATS}=X,ADRESSE='/api/maquette-3d/rendu-realiste';
 const ATTENTE='Gemini ne répond pas. Réessaie dans quelques minutes.',VIDE='Gemini n’a pas rendu d’image. Réessaie, ou change légèrement de vue.';
 const enCours=new Set(),messages=new Map(); // par numéro de vue : demande partie, et dernier message
 const LIMITE=200000; // un peu plus que les trois minutes du serveur, qui répond donc toujours le premier

 /* La fenêtre d'une vue : le bouton et le message de cette vue. */
 X.peindreRealiste=o=>{
  const b=geste('realiste'),va=enCours.has(o.id);b.hidden=!!o.ia;b.disabled=va;b.textContent=va?'Image en préparation…':'Rendre réaliste';geste('jeter').disabled=va;
  partie('dire').textContent=messages.get(o.id)||'';partie('dire').hidden=!messages.has(o.id);
 };
 const repeindre=o=>{if(V.ouverte()?.id===o.id)X.peindreRealiste(o)};

 /* Une demande, une seule. Rend l'image reçue, ou le message à montrer. */
 async function demander(o,blob){
  try{
   const r=await fetch(`${ADRESSE}?format=${encodeURIComponent(o.format)}&taille=${o.taille>1920?'4K':'2K'}`,{method:'POST',headers:{'Content-Type':blob.type},body:blob,signal:AbortSignal.timeout(LIMITE)});
   if(r.ok)return{blob:await r.blob()};
   if(r.status===401)return{message:'Atlas demande de nouveau le mot de passe. Recharger la page, puis réessayer.'};
   return{message:(await r.json().catch(()=>null))?.erreur||ATTENTE};
  }catch{return{message:ATTENTE}}
 }
 const toile=(l,h)=>Object.assign(document.createElement('canvas'),{width:l,height:h});
 /* L'image au format exact de la vue, en JPEG, et sa petite version. Gemini peut rendre quelques pixels de trop : ils sont coupés, rien n'est étiré. */
 async function preparer(blob,format){
  const b=await createImageBitmap(blob),z=Images.recouper(b.width,b.height,format)||{x:0,y:0,l:b.width,h:b.height};
  try{
   let image=blob;
   if(blob.type!=='image/jpeg'||z.l!==b.width||z.h!==b.height){const c=toile(z.l,z.h);c.getContext('2d').drawImage(b,-z.x,-z.y);image=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.95));if(!image)throw Error('toile')}
   const k=320/Math.max(z.l,z.h),p=toile(Math.round(z.l*k),Math.round(z.h*k)),c=p.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(b,z.x,z.y,z.l,z.h,0,0,p.width,p.height);
   return{blob:image,petite:p.toDataURL('image/jpeg',.82),taille:`${z.l} × ${z.h}`};
  }finally{b.close()}
 }

 X.realiste=async o=>{
  if(o.ia||enCours.has(o.id))return;
  enCours.add(o.id);messages.delete(o.id);repeindre(o);
  const maquette=M.projet.etat.fiche?.id;let faite=null,dire='';
  try{
   let g=await V.lireGrande(o);
   if(!g){g=await V.agrandir(o);if(!g)return;V.voir(o)} // annulée, ou point de vue devenu impossible : c'est déjà dit
   const r=await demander(o,g.blob);if(r.message){dire=r.message;return}
   const i=await preparer(r.blob,FORMATS[o.format]).catch(()=>null);if(!i){dire=VIDE;return}
   const {image,...vue}=o;faite={...vue,id:Date.now().toString(36)+Math.random().toString(36).slice(2,8).padEnd(6,'0'),date:new Date().toISOString(),image:i.petite,ia:o.id};
   i.url=URL.createObjectURL(i.blob);V.grandes.set(faite.id,i);V.enregistrer(faite,i.url); // d'abord le fichier : c'est la copie la plus sûre
   if(!M.projet.vues.ajouterRealiste(faite,maquette)){V.provisoire(faite);messages.set(faite.id,'Ce navigateur n’a pas pu enregistrer cette image. Garder le fichier téléchargé.')}
   else if(!(await Promise.all([Images.ecrire(faite.id,i),Images.ecrire(o.id,g)]))[0])messages.set(faite.id,'La grande image n’a pas pu être gardée dans ce navigateur. Garder le fichier téléchargé.');
  }finally{
   enCours.delete(o.id);X.galerie();
   if(dire)messages.set(o.id,dire);
   if(V.ouverte()?.id===o.id){if(faite)V.voir(faite);else X.peindreRealiste(o)}
   else if(faite||dire)V.avis(faite?`L’image réaliste de « ${o.nom} » est prête.`:`« ${o.nom} » : ${dire}`);
  }
 };
 /* Quitter la page pendant l'attente ferait perdre une image déjà payée : le navigateur demande confirmation. */
 addEventListener('beforeunload',e=>{if(enCours.size)e.preventDefault()});
})();
