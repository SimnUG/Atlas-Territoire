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
  function load(){host.replaceChildren(n('p','Chargement des données…'));request(url).then(d=>{
   if(!host.isConnected)return;host.replaceChildren();draw(d);
  }).catch(()=>{if(!host.isConnected)return;const b=n('button','Réessayer');b.type='button';b.onclick=load;host.replaceChildren(n('p','Source temporairement indisponible.'),b)})}
  load();
 }
 function render(root,id,s){
  if(!['focus','artificialisation','risques'].includes(id))return false;
  const code=s.loc?.code_insee;
  if(!code){root.append(n('p','Sélectionnez une adresse pour ouvrir cette rubrique.'));return true}
  const section=n('section');section.className='card';root.append(section);
  if(id==='artificialisation'){
   section.append(n('h2','Consommation d’espaces naturels, agricoles et forestiers'));
   const box=n('div');section.append(box);
   fetchPanel(box,'/api/consommation-enaf?code_insee='+encodeURIComponent(code),d=>{
    const v=d.valeurs;if(!v){box.append(n('p','Commune absente du millésime Cerema 2011–2025.'));return}
    const ha=k=>fmt(v[k],2);
    box.append(n('p','Consommation communale du 1ᵉʳ janvier 2011 au 1ᵉʳ janvier 2025 : '+ha('naf11art25')+' ha.'),
     table([['Période','Surface (ha)','Rythme (ha/an)'],...[[11,21],[21,25]].map(([a,b])=>{const x=v['naf'+a+'art'+b];return ['20'+a+'–20'+b,fmt(x,2),fmt(Number.isFinite(x)?x/(b-a):null,2)]})]),
     n('h3','Destinations sur la période 2011–2025'),table([['Usage','Surface (ha)'],...Object.entries({hab:'Habitat',act:'Activité',mix:'Mixte',rou:'Routes',fer:'Ferroviaire',inc:'Inconnue'}).map(([k,l])=>[l,ha('art11'+k+'25')])]),
     n('h3','Évolution annuelle'),table([['Année de départ','Surface consommée (ha)'],...Array.from({length:14},(_,i)=>[2011+i,ha('naf'+(11+i)+'art'+(12+i))])]),
     link('Cerema · données communales 2011–2025',d.source));
   });return true;
  }
  if(id==='risques'){
   section.append(n('h2','Risques recensés à '+s.loc.commune));
   const rows=s.risk?.risques;
   section.append(n('p',Array.isArray(rows)?rows.length+' aléa(s) renvoyé(s) par Géorisques à l’échelle de la commune.':'L’inventaire communal n’est pas encore disponible.'));
   if(rows?.length)section.append(table([['Aléa recensé dans la commune'],...rows.map(v=>[v])]));
   section.append(n('p','Pour vérifier l’exposition du terrain et les prescriptions applicables, consultez le rapport à l’adresse et les plans de prévention.'),
    link('Consulter Géorisques','https://www.georisques.gouv.fr/mes-risques/connaitre-les-risques-pres-de-chez-moi'));return true;
  }
  section.append(n('h2','Adresse et périmètre de comparaison'),n('p',[s.loc.adresse,s.admin?.epci?.nom].filter(Boolean).join(' · ')));
  if(!Number.isFinite(s.loc.longitude)||!Number.isFinite(s.loc.latitude)||['municipality','commune'].includes(s.loc.type)){section.append(n('p','Une adresse localisée est nécessaire pour identifier le quartier.'));return true}
  const box=n('div');section.append(box);
  const url='/api/quartier-marche?'+new URLSearchParams({code_insee:code,lon:s.loc.longitude,lat:s.loc.latitude});
  fetchPanel(box,url,d=>{
   box.append(n('h3',d.iris?d.iris.nom+' · IRIS '+d.iris.code:'Quartier IRIS indisponible'));
   if(!d.iris){cache.delete(url);const b=n('button','Réessayer la localisation');b.onclick=()=>global.dispatchEvent(new Event('atlas-market-saved'));box.append(b)}
   if(d.iris?.code.endsWith('0000'))box.append(n('p','Cette commune constitue un seul IRIS.'));
   box.append(n('p','Ventes individuelles hors VEFA en '+d.annee+'. Au quartier, seules les ventes géolocalisées peuvent être affectées. Ventes communales sans point : '+fmt(d.sansPoint)+'. Prix médian affiché à partir de cinq prix exploitables.'));
   function row(label,stats){return [label,...['maisons','appartements'].flatMap(k=>[fmt(stats?.[k]?.count),fmt(stats?.[k]?.median)])]}
   const inter=s.prixEpci,ok=inter?.periodes?.[d.annee]==='disponible',epci={};
   if(ok)for(const k of ['maisons','appartements']){const a=inter[k]?.annees?.[d.annee];if(a)epci[k]={count:a.count,median:a.count>=5?a.prix_median:null}}
   box.append(table([['Périmètre','Maisons vendues','Médiane (€/m²)','Appartements vendus','Médiane (€/m²)'],row('Quartier',d.quartier),row('Commune',d.commune),row('Intercommunalité',epci)]));
   if(!ok){const b=n('button','Charger la comparaison intercommunale');b.type='button';b.onclick=async()=>{b.disabled=true;await global.atlasMarcheEpci();if(b.isConnected)b.disabled=false};box.append(b)}
   box.append(n('p','Sources : IGN, contours IRIS au jour de la consultation et DGFiP, DVF 2025.'),link('Consulter la source des contours IRIS',d.sources.iris));
  });return true;
 }
 global.AtlasContexteMarche={render};
})(window);
