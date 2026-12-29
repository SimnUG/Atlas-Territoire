'use strict';
(function(global){
 const types=['T1','T2','T3','T4','T5+'];
 const segments=['Libre','BRS','LLI','Social'],statuts=['Affiché','Signé'],taxes=['TTC','HT'];
 const parkings=['Hors parking','Inclus ventilé','Inclus non ventilé'];
 const headers=['programme','lot','adresse','type','surface','prix','taxe','parking','montantParking','segment','statut','date','source','promoteur','phase','livraison','latitude','longitude'];
 const defaults={years:25,rate:3.72,insurance:0.3,debt:35,deposit:0,charges:0,parking:0,size:60,price:'',income:'',level:'Central',type:'T3',segment:'Libre',statut:'Affiché'};
 const projectKey=(s,kind)=>'atlas-marche-v1/'+kind+'/'+s.loc.code_insee+'/'+encodeURIComponent(s.loc.ban_id||s.loc.adresse);
 const refPrefix=s=>'atlas-marche-v1/ref/'+s.loc.code_insee+'/';
 const norm=x=>String(x??'').trim().normalize('NFC').replace(/\s+/g,' ').toLocaleLowerCase('fr');
 function read(key){try{return JSON.parse(localStorage.getItem(key))}catch(_){return null}}
 function readPlan(s){const v=global.AtlasVariantes?.selected(s);if(v)return global.AtlasVariantesCalcul.resume(v);return s?.loc?.code_insee?read(projectKey(s,'plan')):null}
 const SOURCE_TAUX='Observatoire Crédit Logement/CSA, novembre 2026';
 // Une hypothèse enregistrée avant le champ « assurance » garde ses chiffres : son taux la comprenait.
 function finance(s){
  const garde=s?.loc?.code_insee?read(projectKey(s,'finance')):null;
  return {...defaults,...garde,...(garde&&garde.insurance==null?{insurance:0,comprise:true}:{})};
 }
 const taux=x=>Number(x).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})+' %';
 function conditions(f){
  return f.years+' ans · taux '+taux(f.rate)+(f.comprise?' assurance comprise':' hors assurance · assurance '+taux(f.insurance)+' par an')+
   ' · endettement '+f.debt+' %'+(f.comprise?'':' assurance comprise')+' · apport '+fmt(f.deposit)+' € · autres mensualités '+fmt(f.charges)+' €';
 }
 const origineTaux=f=>!f.comprise&&f.rate===defaults.rate?'Taux moyen : '+SOURCE_TAUX+'. Assurance : hypothèse à ajuster.':'Taux et assurance saisis pour cette adresse.';
 // Part du capital remboursée chaque mois, assurance calculée sur le capital de départ.
 function annuite(f){
  const r=f.rate/1200,n=f.years*12;
  return (r?r/(1-Math.pow(1+r,-n)):1/n)+(f.insurance||0)/1200;
 }
 function references(s){
  const prefix=refPrefix(s),rows=[];
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(prefix)){const r=read(k);if(r)rows.push(r)}}
  return rows.sort((a,b)=>b.date.localeCompare(a.date)||a.programme.localeCompare(b.programme));
 }
 function number(x){return x==null||String(x).trim()===''?NaN:Number(String(x).trim().replace(/\s/g,'').replace(',','.'))}
 function normalizeRef(raw){
  const r={};
  for(const name of headers)r[name]=String(raw[name]??'').trim();
  for(const key of ['programme','lot','adresse','source'])if(!r[key]||r[key].length>350)throw Error('Champ obligatoire ou trop long : '+key);
  for(const [key,allowed] of Object.entries({type:types,segment:segments,statut:statuts,taxe:taxes,parking:parkings})){
   const value=allowed.find(x=>norm(x)===norm(r[key]));
   if(!value)throw Error('Valeur inconnue pour '+key);
   r[key]=value;
  }
  if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isFinite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date)throw Error('Date de relevé invalide');
  for(const key of ['surface','prix']){r[key]=number(r[key]);if(!Number.isFinite(r[key])||r[key]<=0)throw Error('Valeur positive requise : '+key)}
  r.montantParking=r.parking==='Inclus ventilé'?number(r.montantParking):null;
  if(r.parking==='Inclus ventilé'&&(!Number.isFinite(r.montantParking)||r.montantParking<0||r.montantParking>=r.prix))throw Error('Montant du parking à vérifier');
  if(r.latitude||r.longitude){
   r.latitude=number(r.latitude);r.longitude=number(r.longitude);
   if(!Number.isFinite(r.latitude)||Math.abs(r.latitude)>90||!Number.isFinite(r.longitude)||Math.abs(r.longitude)>180)throw Error('Coordonnées incomplètes ou invalides');
  }else{r.latitude=null;r.longitude=null}
  return r;
 }
 const identity=r=>[r.adresse,r.programme,r.lot].map(norm);
 const refKey=(s,r)=>refPrefix(s)+encodeURIComponent(JSON.stringify([...identity(r),r.date,r.statut,r.segment,r.taxe]));
 const net=r=>r.parking==='Inclus non ventilé'?null:(r.prix-(r.montantParking||0))/r.surface;
 function sample(rows,f){
  const latest=new Map();
  for(const r of rows.filter(r=>r.type===f.type&&r.segment===f.segment&&r.statut===f.statut&&r.taxe==='TTC').sort((a,b)=>a.date.localeCompare(b.date)))
   latest.set(JSON.stringify(identity(r)),r);
  return [...latest.values()].map(net).filter(Number.isFinite).sort((a,b)=>a-b);
 }
 function quantile(arr,p){if(!arr.length)return null;const idx=(arr.length-1)*p,i=Math.floor(idx);return arr[i]+(arr[Math.ceil(idx)]-arr[i])*(idx-i)}
 function borrowing(income,f){
  if(!Number.isFinite(income)||income<0)return null;
  const monthly=Math.max(0,income*f.debt/100-f.charges);
  return {monthly:Math.round(monthly),capital:Math.round(monthly/annuite(f))};
 }
 function calculate(f){
  const price=number(f.price),income=number(f.income),ticket=price*number(f.size)+number(f.parking);
  return {ticket,monthly:Math.max(0,ticket-f.deposit)*annuite(f),budget:income*f.debt/100-f.charges};
 }
 function csvParse(text){
  text=text.replace(/^\uFEFF/,'').trim();const first=text.split(/\r?\n/,1)[0],sep=first.includes(';')?';':',';
  let row=[],cell='',quoted=false,rows=[];
  for(let i=0;i<text.length;i++){
   const ch=text[i];
   if(ch==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++}
   else if(ch==='"')quoted=!quoted;
   else if(ch===sep&&!quoted){row.push(cell);cell=''}
   else if(ch==='\n'&&!quoted){row.push(cell.replace(/\r$/,''));rows.push(row);row=[];cell=''}
   else cell+=ch;
  }
  if(quoted)throw Error('Guillemet CSV non fermé');
  row.push(cell.replace(/\r$/,''));rows.push(row);
  const keys=rows.shift().map(x=>x.trim());
  if(!headers.slice(0,13).every(x=>keys.includes(x))||new Set(keys).size!==keys.length)throw Error('Colonnes invalides. Utilisez le modèle CSV.');
  return rows.filter(x=>x.some(Boolean)).map((r,i)=>{
   try{if(r.length!==keys.length)throw Error('Nombre de colonnes invalide');return normalizeRef(Object.fromEntries(keys.map((k,j)=>[k,r[j]])))}
   catch(e){throw Error('Ligne '+(i+2)+' : '+e.message)}
  });
 }
 const fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('fr-FR',{maximumFractionDigits:d}):'—';
 const el=(tag,txt)=>{const a=document.createElement(tag);if(txt!=null)a.textContent=txt;return a};
 function table(lines){
  const wrap=el('div');wrap.className='mp-scroll';const t=el('table');wrap.append(t);
  lines.forEach((cells,i)=>{const row=t.insertRow();for(const c of cells){const cell=el(i?'td':'th',c);row.append(cell)}});return wrap;
 }
 function btn(name,fn){const b=el('button',name);b.type='button';b.onclick=fn;return b}
 function field(form,key,label,mode,value,opts={}){
  const box=el('label',label),input=el(Array.isArray(mode)?'select':'input');input.name=key;
  if(Array.isArray(mode)){for(const opt of mode)input.append(new Option(opt,opt))}else input.type=mode;
  Object.assign(input,opts);input.value=value??'';box.append(input);form.append(box);return input;
 }
 function save(key,value){localStorage.setItem(key,JSON.stringify(value))}
 function saveReferences(s,rows){
  const updates=new Map(rows.map(r=>[refKey(s,r),JSON.stringify(r)]));
  const previous=new Map();
  try{
   for(const [key,value] of updates){
    previous.set(key,localStorage.getItem(key));localStorage.setItem(key,value);
   }
  }catch(error){
   for(const [key,old] of previous){
    if(localStorage.getItem(key)!==updates.get(key))continue;
    if(old===null)localStorage.removeItem(key);else localStorage.setItem(key,old);
   }
   throw error;
  }
 }
 function csvDownload(rows){
  const quote=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
  const lines=[headers,...rows.map(r=>headers.map(k=>r[k]))].map(row=>row.map(quote).join(';'));
  const u=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=el('a');a.href=u;a.download='Atlas-programmes-neufs.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),3000);
 }
 function distance(s,r){
  if(![s.loc.latitude,s.loc.longitude,r.latitude,r.longitude].every(Number.isFinite))return '—';
  const d=Math.PI/180,lat=s.loc.latitude*d,to=r.latitude*d;
  const h=Math.sin((to-lat)/2)**2+Math.cos(lat)*Math.cos(to)*Math.sin((r.longitude-s.loc.longitude)*d/2)**2;
  return fmt(12742*Math.asin(Math.min(1,Math.sqrt(h))),1)+' km';
 }
 function refTable(s,refs){return table([['Programme / lot','Adresse','Type / segment','Date / statut','Prix relevé','Parking','Hors parking','Distance','Source'],...refs.map(r=>[
  [r.programme,r.lot,r.promoteur,r.phase,r.livraison].filter(Boolean).join(' · '),r.adresse,r.type+' · '+r.segment,r.date+' · '+r.statut,fmt(r.prix)+' € '+r.taxe+' · '+fmt(r.surface,2)+' m²',r.parking+(r.montantParking!=null?' · '+fmt(r.montantParking)+' €':''),net(r)==null?'Non ventilé':fmt(net(r))+' €/m² '+r.taxe,distance(s,r),r.source])]);}
 function register(host,s,changed){
  host.append(el('h2','Programmes neufs comparables'),el('p','Références de '+s.loc.commune+' enregistrées dans ce navigateur. Le CSV permet de les sauvegarder et de les transférer.'));
  const filters=el('div'),selection={};filters.className='mp-grid';
  for(const [k,l,options] of [['type','Typologie',types],['segment','Segment',segments],['statut','Statut du prix',statuts],['taxe','Base',taxes]]){
   const f=field(filters,k,l,['Tous',...options],'Tous');f.onchange=()=>{selection[k]=f.value;refresh()};
  }
  const listing=el('div'),actions=el('div'),msg=el('p');msg.setAttribute('role','status');
  host.append(filters,listing,actions,msg);
  function refresh(){const rows=references(s).filter(r=>Object.entries(selection).every(([k,v])=>v==='Tous'||r[k]===v));listing.replaceChildren(el('p',rows.length+' relevé(s) correspondant aux filtres.'));if(rows.length)listing.append(refTable(s,rows))}
  refresh();
  const details=el('details');details.append(el('summary','Ajouter ou actualiser un lot'));const form=el('form');form.className='mp-grid';
  const modes={type:types,taxe:taxes,parking:parkings,segment:segments,statut:statuts,date:'date',surface:'number',prix:'number',montantParking:'number',latitude:'number',longitude:'number'};
  const labels=['Programme','Identifiant du lot','Adresse du programme','Typologie','Surface habitable (m²)','Prix du lot (€)','Base du prix','Stationnement','Prix du parking (€)','Segment','Statut du prix','Date du relevé','Source du prix','Promoteur','Phase','Livraison prévue','Latitude','Longitude'];
  headers.forEach((k,i)=>field(form,k,labels[i],modes[k]||'text',Array.isArray(modes[k])?modes[k][0]:k==='date'?new Date().toISOString().slice(0,10):'',{required:i<13&&k!=='montantParking',...(modes[k]==='number'?{step:'any'}:{})}));
  const submit=el('button','Enregistrer le lot');form.append(submit);details.append(form);host.append(details);
  function add(rows){saveReferences(s,rows);refresh();changed();msg.textContent=rows.length+' relevé(s) traité(s). Un même lot à la même date actualise la référence.'}
  form.onsubmit=e=>{e.preventDefault();try{add([normalizeRef(Object.fromEntries(new FormData(form)))]);details.open=false}catch(err){msg.textContent=err.message}};
  actions.append(btn('Modèle CSV',()=>csvDownload([])),btn('Exporter les références',()=>csvDownload(references(s))));
  const up=el('input');up.type='file';up.accept='.csv,text/csv';up.hidden=true;actions.append(btn('Importer un CSV',()=>up.click()),up);
  up.onchange=async()=>{try{if(up.files[0].size>2e6)throw Error('Le fichier dépasse 2 Mo');add(csvParse(await up.files[0].text()))}catch(err){msg.textContent=err.message}finally{up.value=''}};
 }
 function planForm(host,s){
  host.append(el('h2','Scénario de programmation'));
  const plan=readPlan(s)||{target:'',counts:[],sizes:[],reason:'',demand:''},form=el('form'),grid=el('div');grid.className='mp-grid';form.append(grid);
  const count=field(grid,'target','Objectif de logements','number',plan.target,{min:'1',step:'1',required:true});
  const lines=[['Typologie','Logements prévus','Surface moyenne (m²)']],wrap=table(lines),t=wrap.querySelector('table'),counts=[],sizes=[];
  types.forEach((type,i)=>{const row=t.insertRow();row.insertCell().textContent=type;
   for(const [arr,vals,key,step] of [[counts,plan.counts,'logements','1'],[sizes,plan.sizes,'m²','0.01']]){
    const input=el('input');input.type='number';input.min='0';input.step=step;input.setAttribute('aria-label',type+' '+key);input.value=vals[i]??'';row.insertCell().append(input);arr.push(input)}
  });
  form.append(wrap);const notes=el('div');notes.className='mp-grid';form.append(notes);
  const demand=field(notes,'demand','Demande observée et source','text',plan.demand);
  const reason=field(notes,'reason','Justification de la répartition','text',plan.reason,{required:true});
  const feedback=el('p');feedback.setAttribute('role','status');
  function values(){return {target:Number(count.value),counts:counts.map(x=>Number(x.value)),sizes:sizes.map(x=>Number(x.value)),reason:reason.value.trim(),demand:demand.value.trim()}}
  function totals(){const p=values(),n=p.counts.reduce((a,b)=>a+b,0),area=p.counts.reduce((a,x,i)=>a+x*p.sizes[i],0);
   const valid=n===p.target&&p.target>0&&p.counts.every((v,i)=>!v||p.sizes[i]>0);
   feedback.textContent=n+' / '+(p.target||'—')+' logements · '+fmt(p.target?100*n/p.target:NaN,1)+' % · '+fmt(area,2)+' m² habitables'+(valid?'':' · Vérifier le total et les surfaces.');
   return valid}
  form.oninput=totals;totals();form.append(feedback,el('button','Enregistrer le scénario'));
  form.onsubmit=e=>{e.preventDefault();if(!totals())return;try{save(projectKey(s,'plan'),values());feedback.textContent+=' · Enregistré.';global.dispatchEvent(new Event('atlas-market-saved'))}catch(err){feedback.textContent=err.message}};
  host.append(form);
 }
 // `lots` : avec les lots de l'ancien onglet Commercialisation. Sans eux, ses réglages restent enregistrés mais cachés.
 function financing(host,s,lots){
  const current=finance(s),form=el('form'),grid=el('div'),out=el('p'),sampleInfo=el('p'),controls={};grid.className='mp-grid';
  host.append(el('h2','Prix de sortie et solvabilité'),el('p','Scénario de l’étude, prix TTC hors parking.'+(lots?' Les références retenues doivent appartenir au même segment et au même statut.':'')),form);
  form.append(grid);
  for(const [key,label,options] of [['level','Hypothèse',['Prudent','Central','Haut']],['type','Typologie',types],['segment','Segment',segments],['statut','Prix de référence',statuts]])
   controls[key]=field(lots?grid:el('div'),key,label,options,current[key]);
  for(const [key,label,min,max] of [['price','Prix hors parking (€/m²)',1,1e6],['size','Surface (m²)',0.01,1e5],['parking','Stationnement (€)',0,1e8],['deposit','Apport (€)',0,1e9],['years','Durée (années)',1,50],['rate','Taux annuel '+(current.comprise?'assurance comprise':'hors assurance')+' (%)',0,30],['insurance','Assurance par an (%), hypothèse à ajuster',0,5],['debt','Endettement maximal, assurance comprise (%)',1,100],['income','Revenu mensuel du ménage (€)',0,1e8],['charges','Autres mensualités (€)',0,1e7]])
   controls[key]=field(grid,key,label,'number',current[key],{step:key==='years'?'1':'any',min:String(min),max:String(max),required:!['income','price'].includes(key)});
  const profile=field(grid,'profile','Profil INSEE',['Saisie manuelle','1 personne','2 personnes','3 personnes','4 personnes','5 personnes ou plus'],current.profile||'Saisie manuelle');
  let priceSource=current.priceSource||'Hypothèse saisie';
  controls.price.oninput=()=>{priceSource='Hypothèse saisie'};
  function values(){const f={profile:profile.value,priceSource};for(const [k,c] of Object.entries(controls))f[k]=c.type==='number'&&c.value!==''?Number(c.value):c.value;if(current.comprise&&!f.insurance)f.comprise=true;return f}
  const msg=el('p');msg.setAttribute('role','status');
  function render(){const f=values(),prices=sample(references(s),f),v=calculate(f);
   sampleInfo.textContent=prices.length+' lot(s) distinct(s) · derniers relevés TTC, hors parking. '+(prices.length<5?'Échantillon insuffisant pour proposer un prix.':'Quartiles et médiane calculés sur la sélection.');
   out.textContent='Ticket total '+fmt(v.ticket)+' € · mensualité '+fmt(v.monthly)+' € · budget mensuel '+fmt(v.budget)+' €'+(Number.isFinite(v.monthly)&&Number.isFinite(v.budget)?(v.monthly<=v.budget?' · Dans le budget':' · Au-dessus du budget'):'');
  }
  function apply(){const f=values(),prices=sample(references(s),f);if(prices.length<5){msg.textContent='Saisissez et validez votre hypothèse de prix manuellement.';return}
   priceSource='Derniers relevés de la sélection';controls.price.value=Math.round(quantile(prices,{Prudent:.25,Central:.5,Haut:.75}[f.level]));render();msg.textContent='Prix proposé à partir des références retenues.'}
  profile.onchange=()=>{const i=profile.selectedIndex;const m=s.revenusData?.profiles?.['p'+i]?.deciles?.['Médiane']?.monthly;
   controls.income.value=Number.isFinite(m)?m:'';msg.textContent=i&&!Number.isFinite(m)?'Revenu INSEE indisponible pour ce profil.':'';render()};
  for(const key of ['level','type','segment','statut'])controls[key].onchange=()=>{
   if(priceSource==='Derniers relevés de la sélection'){controls.price.value='';apply()}
  };
  controls.income.oninput=()=>{profile.selectedIndex=0};
  form.oninput=render;form.onchange=render;
  if(lots)form.append(sampleInfo,btn('Reprendre le prix des comparables',apply));
  form.append(el('p',origineTaux(current)),out,el('button','Enregistrer les hypothèses'),msg);
  form.onsubmit=e=>{e.preventDefault();try{save(projectKey(s,'finance'),values());msg.textContent='Hypothèses enregistrées pour cette adresse.';global.dispatchEvent(new Event('atlas-market-saved'))}catch(err){msg.textContent=err.message}};
  render();return render;
 }
 function prixComparable(s,type){
  const f={...finance(s),type},prices=sample(references(s),f);
  return prices.length>=5?Math.round(quantile(prices,{Prudent:.25,Central:.5,Haut:.75}[f.level])):null;
 }
 function projectText(s,sub){
  if(sub==='scenario'){const p=readPlan(s);if(!p)return ['Aucun scénario enregistré pour cette adresse.'];return ['Scénario validé : '+p.target+' logements.',...types.map((t,i)=>t+' : '+p.counts[i]+' logements · '+fmt(p.sizes[i],2)+' m² en moyenne.'),'Surface totale : '+fmt(p.counts.reduce((a,x,i)=>a+x*p.sizes[i],0),2)+' m².','Justification : '+p.reason,'Demande observée : '+(p.demand||'Non renseignée')]}
  const f=finance(s),v=calculate(f);
  return ['Hypothèse '+f.level+' · '+f.type+' · '+f.segment+' · '+f.statut+' · '+sample(references(s),f).length+' comparables TTC ventilés.',
   (f.priceSource||'Hypothèse saisie')+' · prix hors parking : '+fmt(number(f.price))+' €/m² · '+fmt(f.size,2)+' m² · parking '+fmt(f.parking)+' € · ticket '+fmt(v.ticket)+' €.',
   'Durée '+f.years+' ans · taux '+taux(f.rate)+(f.comprise?' assurance comprise':' hors assurance · assurance '+taux(f.insurance))+' · apport '+fmt(f.deposit)+' € · mensualité '+fmt(v.monthly)+' €.',
   'Revenu mensuel '+fmt(number(f.income))+' € · '+(f.profile||'Saisie manuelle')+' · endettement '+f.debt+' % · autres mensualités '+fmt(f.charges)+' € · budget '+fmt(v.budget)+' €.'];
 }
 function report(s,sub){if(['scenario','financement'].includes(sub)){const variant=global.AtlasVariantes?.report(s,sub);if(variant)return variant}const box=el('div');if(sub==='comparables'){const rows=references(s);box.append(el('p',rows.length+' relevé(s) dans la commune.'));if(rows.length)box.append(refTable(s,rows))}
  else for(const line of projectText(s,sub))box.append(el('p',line));return box}
 let active='',refresh;
 function show(host,id,s){
  if(!host)return;host.hidden=!s.loc?.code_insee||!['commercialisation','programmation','revenus'].includes(id);
  if(host.hidden){active='';return}
  const key=projectKey(s,id);if(key===active)return;active=key;host.replaceChildren();
  try{
   if(id==='programmation'){
    if(global.AtlasVariantes)global.AtlasVariantes.mount(host,s,id);else planForm(host,s);
    const refs=references(s),lots=new Map();
    for(const r of refs)if(!lots.has(JSON.stringify(identity(r))))lots.set(JSON.stringify(identity(r)),r);
    host.append(el('h3','Lots concurrents relevés dans la commune'),table([['Typologie','Lots distincts'],...types.map(t=>[t,refs.length?[...lots.values()].filter(r=>r.type===t).length:'—'])]));
   }
   else{const panel=el('section');if(id==='commercialisation'){global.AtlasVariantes?.mount(host,s,id);register(host,s,()=>refresh?.())}host.append(panel);refresh=financing(panel,s,id==='commercialisation')}
  }catch(e){host.append(el('p','Stockage local inaccessible : '+e.message))}
 }
 global.AtlasProjet={show,readPlan,prixComparable,finance,defaults,conditions,taux,origineTaux,report,borrowing,normalizeRef,net,sample,quantile,calculate,csvParse};
})(typeof window==='undefined'?globalThis:window);
