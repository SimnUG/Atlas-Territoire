/* Les grandes images qui ne se recalculent pas : une image réaliste, et l'original qui l'a donnée.
 * Trop lourdes pour l'enregistrement des maquettes, elles sont gardées à part, dans la base IndexedDB de ce navigateur,
 * sous le numéro de leur vue. La maquette n'en garde que la petite version. */
(function(root){
 'use strict';
 const BASE='atlas-maquette-3d-images',RANG='images';
 let base=null;
 const ouvrir=()=>base??=new Promise((ok,non)=>{
  const d=root.indexedDB.open(BASE,1);d.onupgradeneeded=()=>d.result.createObjectStore(RANG,{keyPath:'id'});
  d.onsuccess=()=>{const b=d.result;b.onversionchange=()=>{b.close();base=null};b.onclose=()=>{base=null};ok(b)};d.onerror=()=>non(d.error);d.onblocked=()=>non(Error('occupée'));
 }).catch(e=>{base=null;throw e});
 /* Une action sur la base. Rien n'est tenu pour enregistré avant la fin de l'écriture. */
 const agir=async(mode,f)=>{const b=await ouvrir();return new Promise((ok,non)=>{const t=b.transaction(RANG,mode),q=f(t.objectStore(RANG));t.oncomplete=()=>ok(q?.result);t.onabort=t.onerror=()=>non(t.error)})};

 /* L'image de la vue, ou null : elle est peut-être restée dans un autre navigateur. */
 const lire=id=>agir('readonly',s=>s.get(id)).then(r=>r?.blob?.size?{blob:r.blob,taille:r.taille}:null).catch(()=>null);
 /* false si ce navigateur n'a pas pu la garder. */
 const ecrire=(id,{blob,taille})=>agir('readwrite',s=>s.put({id,blob,taille,date:new Date().toISOString()})).then(()=>true,()=>false);
 const retirer=ids=>ids.length?agir('readwrite',s=>{for(const id of ids)s.delete(id)}).then(()=>true,()=>false):Promise.resolve(true);

 /* La plus grande partie centrée d'une image de l × h qui a exactement ce format. null si elle l'a déjà, au pixel près. L'image n'est jamais étirée. */
 function recouper(l,h,format){
  if(Math.abs(l-h*format)<=Math.max(2,l*.003))return null;
  const L=Math.min(l,Math.round(h*format)),H=Math.min(h,Math.round(l/format));return{x:Math.floor((l-L)/2),y:Math.floor((h-H)/2),l:L,h:H};
 }
 const api={lire,ecrire,retirer,recouper};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.MaquetteImages=api;
})(typeof window==='undefined'?globalThis:window);
