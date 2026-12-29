'use strict';
(function(global){
 const n=(tag,text)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;return a};
 const fmt=(v,d=0)=>Number.isFinite(v)?v.toLocaleString('fr-FR',{maximumFractionDigits:d}):'—';
 const link=(name,url)=>{const a=n('a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a};
 function table(rows){
  const div=n('div');div.className='mp-scroll';const t=n('table');div.append(t);
  rows.forEach((r,i)=>{const tr=t.insertRow();r.forEach(v=>tr.append(n(i?'td':'th',v)))});return div;
 }
 const cache=new Map();
 function request(url){
  if(cache.has(url))return cache.get(url);
  const p=fetch(url).then(async r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{cache.delete(url);throw e});
  cache.set(url,p);if(cache.size>40)cache.delete(cache.keys().next().value);return p;
 }
 function fetchPanel(host,url,draw){
  function load(){host.replaceChildren(global.AtlasOssature?.('Chargement des données…')||n('p','Chargement des données…'));request(url).then(d=>{
   if(!host.isConnected)return;host.replaceChildren();draw(d);
  }).catch(()=>{if(!host.isConnected)return;const b=n('button','Réessayer');b.type='button';b.onclick=load;host.replaceChildren(n('p','Source temporairement indisponible.'),b)})}
  load();
 }
 const localisee=s=>Number.isFinite(s.loc?.longitude)&&Number.isFinite(s.loc?.latitude)&&!['municipality','commune'].includes(s.loc.type);
 const adresseEnaf=s=>'/api/consommation-enaf?code_insee='+encodeURIComponent(s.loc.code_insee);
 const adresseQuartier=s=>'/api/quartier-marche?'+new URLSearchParams({code_insee:s.loc.code_insee,lon:s.loc.longitude,lat:s.loc.latitude});
 // Ce que Quartier et Artificialisation demanderont, pour le préparer pendant la lecture.
 const adresses=s=>[...(localisee(s)?[adresseQuartier(s)]:[]),adresseEnaf(s)];
 // Géorisques numérote les familles sur deux chiffres (11 Inondation) et leurs
 // précisions sur trois (112 Par une crue à débordement lent).
 function grouper(lignes){
  const familles=[],parCode=new Map();
  for(const l of lignes)if(!l.code||l.code.length===2){const f={...l,precisions:[]};familles.push(f);if(l.code)parCode.set(l.code,f)}
  for(const l of lignes)if(l.code?.length>2){
   const f=parCode.get(l.code.slice(0,2));
   if(f)f.precisions.push(l.libelle);else familles.push({...l,precisions:[]});
  }
  return familles;
 }
 // Les mêmes tableaux servent à l'onglet, à l'aperçu de la synthèse et à ses exports.
 const ha=(v,k)=>fmt(v[k],2);
 const ENAF={
  periodes:v=>[n('p','Consommation communale du 1er janvier 2011 au 1er janvier 2025 : '+ha(v,'naf11art25')+' ha.'),
   table([['Période','Surface (ha)','Rythme (ha/an)'],...[[11,21],[21,25]].map(([a,b])=>{const x=v['naf'+a+'art'+b];return ['20'+a+'–20'+b,fmt(x,2),fmt(Number.isFinite(x)?x/(b-a):null,2)]})])],
  usages:v=>[table([['Usage','Surface 2011–2025 (ha)'],...Object.entries({hab:'Habitat',act:'Activité',mix:'Mixte',rou:'Routes',fer:'Ferroviaire',inc:'Inconnue'}).map(([k,l])=>[l,ha(v,'art11'+k+'25')])])],
  annees:v=>[table([['Année de départ','Surface consommée (ha)'],...Array.from({length:14},(_,i)=>[2011+i,ha(v,'naf'+(11+i)+'art'+(12+i))])])]
 };
 function risques(lignes){
  const familles=grouper(lignes),precisions=lignes.length-familles.length;
  return [n('p',lignes.length+(lignes.length>1?' risques recensés':' risque recensé')+' par Géorisques à l’échelle de la commune'
    +(precisions?', dont '+precisions+(precisions>1?' précisions rangées':' précision rangée')+' sous leur famille':'')+'.'),
   table([['Famille de risque','Précisions pour la commune'],...familles.map(f=>[f.libelle,f.precisions.join(' · ')||'—'])])];
 }
 const lignesRisques=s=>s.risk?.details||(s.risk?.risques||[]).map(libelle=>({code:null,libelle}));
 const epciPret=(d,s)=>s.prixEpci?.periodes?.[d.annee]==='disponible';
 function quartier(d,s){
  const row=(label,stats)=>[label,...['maisons','appartements'].flatMap(k=>[fmt(stats?.[k]?.count),fmt(stats?.[k]?.median)])];
  const epci={};
  if(epciPret(d,s))for(const k of ['maisons','appartements']){const a=s.prixEpci[k]?.annees?.[d.annee];if(a)epci[k]={count:a.count,median:a.count>=5?a.prix_median:null}}
  return [...(d.iris?.code.endsWith('0000')?[n('p','Cette commune constitue un seul IRIS.')]:[]),
   n('p','Ventes individuelles hors VEFA en '+d.annee+'. Au quartier, seules les ventes géolocalisées peuvent être affectées. Ventes communales sans point : '+fmt(d.sansPoint)+'. Prix médian affiché à partir de cinq prix exploitables.'),
   table([['Périmètre','Maisons vendues','Médiane (€/m²)','Appartements vendus','Médiane (€/m²)'],row('Quartier',d.quartier),row('Commune',d.commune),row('Intercommunalité',epci)])];
 }
 const nomQuartier=d=>d.iris?d.iris.nom+' · IRIS '+d.iris.code:'Quartier IRIS indisponible';
 function contenu(id,sub,s){
  if(id==='artificialisation')return ENAF[sub](s.enaf.valeurs);
  if(id==='risques'){const l=lignesRisques(s);return l.length?risques(l):[n('p','Géorisques a répondu : aucun risque n’est recensé dans cette commune.')]}
  return [n('h4',nomQuartier(s.quartier)),...quartier(s.quartier,s),
   ...(epciPret(s.quartier,s)?[]:[n('p','Comparaison intercommunale indisponible.')])];
 }
 function render(root,id,s){
  if(!['focus','artificialisation','risques'].includes(id))return false;
  const code=s.loc?.code_insee;
  if(!code){root.append(n('p','Sélectionnez une adresse pour ouvrir cette rubrique.'));return true}
  const section=n('section');section.className='card';root.append(section);
  if(id==='artificialisation'){
   section.append(n('h2','Consommation d’espaces naturels, agricoles et forestiers'));
   const box=n('div');section.append(box);
   fetchPanel(box,adresseEnaf(s),d=>{
    const v=d.valeurs;if(!v){box.append(n('p','Commune absente du millésime Cerema 2011–2025.'));return}
    box.append(...ENAF.periodes(v),n('h3','Destinations sur la période 2011–2025'),...ENAF.usages(v),
     n('h3','Évolution annuelle'),...ENAF.annees(v),
     link('Cerema · données communales 2011–2025',d.source));
   });return true;
  }
  if(id==='risques'){
   section.append(n('h2','Risques recensés à '+s.loc.commune));
   const lignes=lignesRisques(s);
   if(lignes.length){
    section.append(...risques(lignes));
   }else if(s.risk)section.append(n('p','Géorisques a répondu : aucun risque n’est recensé dans cette commune.'));
   else if(s.contextRequest||!s.riskRead)section.append(n('p','Lecture de Géorisques…'));
   else{
    const b=n('button','Réessayer');b.type='button';b.onclick=()=>global.atlasReloadRisques();
    section.append(n('p','Géorisques n’a pas répondu. Aucun risque n’est affiché pour le moment.'),b);
   }
   section.append(n('p','Pour vérifier l’exposition du terrain et les prescriptions applicables, consultez le rapport à l’adresse et les plans de prévention.'),
    link('Consulter Géorisques','https://www.georisques.gouv.fr/mes-risques/connaitre-les-risques-pres-de-chez-moi'));return true;
  }
  section.append(n('h2','Adresse et périmètre de comparaison'),n('p',[s.loc.adresse,s.admin?.epci?.nom].filter(Boolean).join(' · ')));
  if(!localisee(s)){section.append(n('p','Une adresse localisée est nécessaire pour identifier le quartier.'));return true}
  const box=n('div');section.append(box);
  const url=adresseQuartier(s);
  fetchPanel(box,url,d=>{
   box.append(n('h3',nomQuartier(d)));
   if(!d.iris){cache.delete(url);const b=n('button','Réessayer la localisation');b.onclick=()=>global.dispatchEvent(new Event('atlas-market-saved'));box.append(b)}
   box.append(...quartier(d,s));
   if(!epciPret(d,s)){const b=n('button','Charger la comparaison intercommunale');b.type='button';b.onclick=async()=>{b.disabled=true;await global.atlasMarcheEpci();if(b.isConnected)b.disabled=false};box.append(b)}
   box.append(n('p','Sources : IGN, contours IRIS au jour de la consultation et DGFiP, DVF 2025.'),link('Consulter la source des contours IRIS',d.sources.iris));
  });return true;
 }
 global.AtlasContexteMarche={render,contenu,grouper,request,adresses};
})(window);
