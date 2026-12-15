'use strict';
// Réutiliser les critères de recherches individuelles sur cet appareil.
// Ni texte, photo, adresse précise ou contact, ni requête vers le portail.
(function(root){
 const portail=typeof module==='object'&&module.exports?require('./foncier-leboncoin'):root.AtlasLeboncoin;
 const jour=86400000,table='criteres';
 const normaliser=x=>String(x??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const positif=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
 const commune=x=>typeof x==='string'&&/^[\p{L}][\p{L} .’'-]{0,88}$/u.test(x.trim())?x.trim():'';
 const neuf=/\b(?:vefa|programme neuf|immobilier neuf|maison(?: individuelle)? neuve|villa neuve|construction neuve|maison a (?:construire|batir)|projet de construction|a construire|sur plan)\b|\b(?:maison\s*\+\s*terrain|terrain\s*\+\s*maison)\b/;
 const dpeInterdit=/\b(?:dpe|classe energie|classe energetique)\s*[:=-]?\s*[abc]\b/;
 function criteres(fiche){
  // false = exclusion établie, null = fiche incomplète ou incohérente.
  const c=fiche?.champs||{},l=fiche?.localite_lien||{},titre=normaliser(fiche?.titre);
  const type=c.type_bien,dpe=normaliser(c.classe_dpe).toUpperCase();
  if(fiche?.retiree===true||type==='appartement'||c.neuf===true||c.projet_construction===true||
    /\b(?:appartement|studio|duplex)\b/.test(titre)||
    neuf.test(titre)||dpeInterdit.test(titre)||/^[ABC]$/.test(dpe))return false;
  if(!['maison','terrain'].includes(type)||!positif(c.surface_terrain))return null;
  if(c.surface_terrain<400)return false;
  if(c.surface_terrain>2000000)return null;
  const cp=String(c.code_postal||l.code_postal||''),insee=String(c.code_insee||l.code_insee||'');
  if(!cp&&!insee||[cp,insee].some(v=>v&&!/^\d{5}$/.test(v)))return null;
  if(cp&&insee&&cp.slice(0,2)!==insee.slice(0,2))return null;
  if(!/^(44|85)/.test(cp||insee))return false;
  const ville=commune(c.commune)||commune(l.commune);
  if(!ville&&!insee)return null;
  const champs={type_bien:type,surface_terrain:c.surface_terrain};
  if(ville)champs.commune=ville;
  if(cp)champs.code_postal=cp;
  if(insee)champs.code_insee=insee;
  if(positif(c.prix_eur))champs.prix_eur=c.prix_eur;
  if(type==='maison'){
   if(/^[DEFG]$/.test(dpe))champs.classe_dpe=dpe;
   if(/^[A-G]$/.test(c.classe_ges))champs.classe_ges=c.classe_ges;
   for(const k of ['surface_habitable','pieces','chambres','annee','energie','ges','cout_min','cout_max'])
    if(positif(c[k]))champs[k]=c[k];
   for(const k of ['garage','sous_sol','plain_pied','piscine','mitoyenne','dependance'])
    if(typeof c[k]==='boolean')champs[k]=c[k];
   if(/^\d{4}-\d{2}-\d{2}$/.test(c.date_dpe))champs.date_dpe=c.date_dpe;
   if(/^\d{4}[A-Z]\w{7,9}$/.test(c.numero_dpe))champs.numero_dpe=c.numero_dpe;
  }
  return champs;
 }
 function eligible(fiche){return !!criteres(fiche)}
 function ficheLocale(ligne){
  const c=ligne.champs;
  return {statut:'lecture_partielle',source:ligne.source,locale_veille:true,
   apprentissage:!['Fluximmo','Flux autorisé'].includes(ligne.source),
   date_index:new Date(ligne.date).toISOString(),champs:c,conflits:[],photos:[],
   localite_lien:{commune:c.commune,code_postal:c.code_postal,code_insee:c.code_insee}};
 }
 function creer({indexedDB,maintenant=Date.now,delai=1200}={}){
  // Transaction courte par opération, sans connexion persistante entre les onglets.
  function operation(travail,repli){
   return new Promise(resolve=>{
    let base,tx,fini=false,resultat;
    const fin=(valeur,annuler=false)=>{
     if(fini)return;
     fini=true;clearTimeout(timer);
     if(annuler)try{tx?.abort()}catch{}
     base?.close();resolve(valeur);
    };
    const panne=()=>fin(repli,true);
    const timer=setTimeout(panne,delai);
    try{
     const ouverture=(indexedDB||root.indexedDB).open('atlas-radar-veille-44-85',1);
     ouverture.onerror=ouverture.onblocked=panne;
     ouverture.onupgradeneeded=()=>{
      if(fini){ouverture.transaction.abort();return}
      ouverture.result.createObjectStore(table,{keyPath:'id'});
     };
     ouverture.onsuccess=()=>{
      base=ouverture.result;
      if(fini){base.close();return}
      try{
       base.onversionchange=panne;
       tx=base.transaction(table,'readwrite');
       tx.onabort=tx.onerror=panne;
       tx.oncomplete=()=>fin(resultat);
       travail(tx.objectStore(table),v=>{resultat=v},maintenant());
      }catch{panne()}
     };
    }catch{panne()}
   });
  }
  async function lire(url){
   const id=portail?.idFiche(url);
   if(!id)return null;
   return operation((store,retour,instant)=>{
    const req=store.get(id);
    req.onsuccess=()=>{
     const r=req.result;
     if(!r||r.id!==id)return retour(null);
     if(!Number.isFinite(r.date)||instant-r.date>=7*jour){store.delete(id);return retour(null)}
     if(instant-r.date>=jour||r.date>instant||!r.champs)return retour(null);
     retour(ficheLocale(r));
    };
   },null);
  }
  async function noter(url,fiche){
   const id=portail?.idFiche(url);
   if(!id||!fiche||fiche.locale_veille||fiche.url&&portail.idFiche(fiche.url)!==id)return false;
   if(!fiche.retiree&&fiche.statut!=='lecture_partielle')return false;
   const champs=criteres(fiche);
   if(champs===null)return false;
   const valeur=fiche.date_index??fiche.date;
   const date=valeur==null?maintenant():Date.parse(valeur);
   if(!Number.isFinite(date)||date>maintenant()+60000||maintenant()-date>=jour)return false;
   const source=['Fluximmo','Flux autorisé','www.leboncoin.fr','leboncoin.fr','m.leboncoin.fr','Caractéristiques publiées sur Leboncoin'].includes(fiche.source)?fiche.source:'Leboncoin';
   return operation((store,retour,instant)=>{
    const req=store.get(id);
    req.onsuccess=()=>{
     const avant=req.result;
     if(avant&&(avant.date>date||avant.date===date&&!avant.champs))return retour(false);
     if(champs)store.put({id,date:Math.min(date,instant),source,champs});
     // Un retrait efface tous les critères. Seul l'horodatage protège
     // temporairement contre le retour d'une ancienne réponse du serveur.
     else if(avant||fiche.retiree===true)store.put({id,date:Math.min(date,instant)});
     retour(true);
    };
   },false);
  }
  async function bilan(){
   return operation((store,retour,instant)=>{
    const total={actives:0,a_verifier:0},req=store.openCursor();
    req.onsuccess=()=>{
     const curseur=req.result;
     if(!curseur)return retour(total);
     const ligne=curseur.value,age=instant-ligne.date;
     if(!Number.isFinite(ligne.date)||age>=7*jour)curseur.delete();
     else if(ligne.champs)total[age>=0&&age<jour?'actives':'a_verifier']++;
     curseur.continue();
    };
   },{actives:0,a_verifier:0,indisponible:true});
  }
  return {lire,noter,bilan};
 }
 const api={creer,eligible,criteres};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.AtlasVeille=api;
})(typeof window==='undefined'?globalThis:window);
