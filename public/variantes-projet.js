'use strict';
(function(global){
 const calc=global.AtlasVariantesCalcul,types=calc.types;
 const format=(x,d=0)=>Number.isFinite(x)?x.toLocaleString('fr-FR',{maximumFractionDigits:d}):'—';
 const range=p=>p?format(p[0])+' à '+format(p[1]):'—';
 const tariff={years:25,rate:3.5,debt:33,deposit:0,fees:2.5,charges:0,ptz:0,defer:0,ptzYears:15};
 const method='Atlas 1 · ménages mobiles RP 2023 et revenus FiLoSoFi 2021 par taille et commune d’origine. Revenus mensuels modélisés à partir des unités de consommation. Fourchettes fondées sur les déciles publiés. Les produits peuvent toucher les mêmes ménages. Le total les compte une seule fois.';
 const ptzNote='Le montant du PTZ est une hypothèse saisie pour les ménages supposés éligibles. Prêt bancaire à mensualité constante, sans lissage. Le calcul retient la mensualité maximale pendant les deux prêts.';
 const prefix=s=>'atlas-variantes-v1/'+s.loc.code_insee+'/'+encodeURIComponent(s.loc.ban_id||s.loc.adresse)+'/';
 const read=k=>{const value=localStorage.getItem(k);return value?JSON.parse(value):null};
 function versions(s){
  const start=prefix(s)+'v/';
  return Object.keys(localStorage).filter(k=>k.startsWith(start)).map(read).filter(Boolean).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
 }
 function selected(s){
  if(!s?.loc?.code_insee)return null;
  const id=localStorage.getItem(prefix(s)+'choix');
  return id?read(prefix(s)+'v/'+id):null;
 }
 function keep(s,v){
  const key=prefix(s)+'v/'+v.id,current=read(key);
  if(current&&current.rev!==v.rev)throw Error('Cette variante a changé dans un autre onglet. Rouvrez-la avant de la modifier.');
  const saved={...v,rev:crypto.randomUUID(),date:new Date().toISOString()};
  localStorage.setItem(key,JSON.stringify(saved));
  localStorage.setItem(prefix(s)+'choix',saved.id);
  return saved;
 }
 function legacy(s){
  return read('atlas-marche-v1/plan/'+s.loc.code_insee+'/'+encodeURIComponent(s.loc.ban_id||s.loc.adresse));
 }
 function blank(s){
  const plan=legacy(s),fin=global.AtlasProjet.finance(s);
  return {id:crypto.randomUUID(),name:plan?'Programme initial':'Variante A',target:plan?.target||0,
   products:types.map((type,i)=>({name:type,type,count:plan?.counts?.[i]||0,size:plan?.sizes?.[i]||0,price:0,parking:0})),
   reason:plan?.reason||'',demand:plan?.demand||'',finance:{...tariff,rate:fin.rate,years:fin.years,deposit:fin.deposit,debt:fin.debt,charges:fin.charges},market:[],result:null};
 }
 function node(tag,text){const n=document.createElement(tag);if(text!=null)n.textContent=text;return n}
 function button(label,fn){const b=node('button',label);b.type='button';b.onclick=fn;return b}
 function table(rows){
  const wrap=node('div');wrap.className='mp-scroll';const t=node('table');wrap.append(t);
  rows.forEach((row,i)=>{const tr=t.insertRow();row.forEach(value=>{const cell=node(i?'td':'th');if(value instanceof Node)cell.append(value);else cell.textContent=value;tr.append(cell)})});return wrap;
 }
 function input(label,type,value,opts={}){
  const box=node('label',label),c=node('input');c.type=type;if(type==='number')c.step='any';
  Object.assign(c,opts);c.value=value??'';box.append(c);return {box,c};
 }
 function numericInput(label,value,opts={}){
  const c=input(label,'number',value||'',{min:0,...opts}).c;c.setAttribute('aria-label',label);return c;
 }
 const opt=(value,name)=>new Option(name,value);
 const grid=()=>{const n=node('div');n.className='mp-grid';return n};
 function dataSections(v){
  const a=calc.resume(v),f=v.finance,r=v.result;
  const details=['Variante « '+v.name+' » · '+a.target+' logements · '+format(a.surface,1)+' m² habitables · recettes TTC '+format(a.recette)+' €.',
   'Justification : '+(v.reason||'Non renseignée')+'. Demande observée : '+(v.demand||'Non renseignée')+'.'];
  if(v.date)details.push('Version enregistrée le '+new Date(v.date).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})+' (Paris).');
  const op={title:'Programme et prix',paragraphs:details,tables:[{rows:[['Produit','Nombre','Surface (m²)','Prix hors parking (€/m²)','Parking (€)','Ticket (€)'],...v.products.filter(p=>p.count).map(p=>[p.name,''+p.count,format(p.size,2),format(p.price||null),format(p.parking),format(p.price?calc.seuils(p,f).ticket:null)])]}],images:[]};
  const fin={title:'Qui peut acheter quoi ?',paragraphs:[
   'Apport '+format(f.deposit)+' € · frais '+format(f.fees,2)+' % · durée '+f.years+' ans · taux '+format(f.rate,2)+' % · endettement '+format(f.debt,1)+' % · charges '+format(f.charges)+' €/mois.',
   'Hypothèse PTZ '+format(f.ptz)+' € · différé '+f.defer+' ans · remboursement '+f.ptzYears+' ans. '+ptzNote,method
  ],tables:[],images:[]};
  if(r){
   fin.paragraphs.push('Calcul '+r.version+' · revenus non publiés ou inexploitables pour '+format(r.inconnus)+' ménages compatibles · '+format(r.incompatibles)+' ménages de taille incompatible.');
   const rows=[['Ménages mobiles estimés','Sans PTZ','Avec PTZ simulé']];
   for(const [name,value] of [['Ensemble',r.total],['Commune du projet',r.local],['Autres provenances',r.exterieur]])rows.push([name,range(value.normal),range(value.aide)]);
   v.products.filter(p=>p.count).forEach((p,i)=>rows.push([p.name,range(r.produits[i].normal),range(r.produits[i].aide)]));
   if(r.connus===0&&r.inconnus>0)fin.paragraphs.push('Aucun profil compatible ne dispose de revenus publiés. Le bassin ne peut pas être chiffré.');
   else fin.tables.push({rows});
  }else fin.paragraphs.push('Bassin non calculé. Compléter les prix et lancer le calcul dans Programmation.');
  const sources={title:'Références de marché',paragraphs:v.market?.length?['Commune du projet. Proposition Atlas calculée par moyenne des répartitions disponibles, puis arrondie par la méthode des plus forts restes.']:['Aucune série de marché enregistrée pour cette variante.'],tables:[],images:[]};
  if(v.market?.length){
   sources.tables.push({rows:[['Source',...types],...v.market.map(x=>[x.label,...x.counts.map(n=>format(n))])]});
   sources.paragraphs.push(...v.market.map(x=>x.label+' · '+x.details));
  }
  const parts=[op,fin,sources];
  if(r?.origines.length)parts.push({title:'Principales communes de provenance',paragraphs:['Dix premières origines classées selon la borne basse sans PTZ, puis la borne haute.'],tables:[{rows:[['Commune','Sans PTZ','Avec PTZ simulé'],...r.origines.slice(0,10).map(x=>[x.nom,range(x.normal),range(x.aide)])]}],images:[]});
  return parts;
 }
 function sectionDom(part){
  const box=node('div');box.append(node('h3',part.title));
  for(const p of part.paragraphs)box.append(node('p',p));
  for(const t of part.tables)box.append(table(t.rows));
  return box;
 }
 function report(s,sub){
  const v=selected(s);if(!v)return null;
  const parts=dataSections(v),box=node('div');
  const indexes=sub==='scenario'?[0,2]:[1,3];
  for(const i of indexes)if(parts[i])box.append(sectionDom(parts[i]));
  return box;
 }
 async function download(s,v,format){
  const parts=dataSections(v);
  const groups=parts.map((p,i)=>({id:'variante-'+i,title:p.title,parts:[{...p,title:v.name}]}));
  const r=await fetch('/api/synthese-'+format,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({address:s.loc.adresse,commune:s.loc.commune,code_insee:s.loc.code_insee,groups})});
  if(!r.ok)throw Error('Export indisponible (HTTP '+r.status+').');
  const omissions=r.headers.get('X-Atlas-Sections-Abregees');
  if(omissions&&!confirm('Le PDF abrège les rubriques suivantes : '+decodeURIComponent(omissions)+'. Télécharger ce PDF ?'))return;
  const blob=await r.blob(),url=URL.createObjectURL(blob),a=node('a');
  a.href=url;a.download='Atlas-'+s.loc.code_insee+'-'+v.name.replace(/[^\p{L}\p{N}-]+/gu,'-')+(format==='word'?'.docx':'.pdf');
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 function mount(host,s,mode){
  const area=node('section');area.className='mp-variants';host.append(area);
  let current=selected(s)||blank(s),dirty=!current.rev,sequence=0;
  let index=null;
  function paint(){
   const token=++sequence,stored=versions(s),editor=mode==='programmation';
   area.replaceChildren(node('h2',editor?'Variantes du programme':'Variante de commercialisation'));
   if(editor)area.append(node('p','Les variantes sont enregistrées par adresse dans ce navigateur.'));
   const select=node('select');select.setAttribute('aria-label','Variante de l’étude');
   for(const v of stored)select.add(opt(v.id,v.name));
   if(!stored.some(v=>v.id===current.id))select.add(opt(current.id,current.name+' · brouillon'));
   select.value=current.id;
   const msg=node('p');msg.setAttribute('role','status');
   const toolbar=node('div');toolbar.className='mp-toolbar';toolbar.append(select);area.append(toolbar,msg);
   const exports=node('div'),form=node('form'),result=node('div'),compare=node('div');
   function notice(t){msg.textContent=t}
   const mark=()=>{dirty=true;current.result=null;result.replaceChildren();compare.hidden=true;exports.hidden=true;notice('Modifications à enregistrer.');};
   const discard=()=>!dirty||!current.rev&&!form.dataset.edited||confirm('Quitter la variante sans enregistrer les modifications ?');
   select.onchange=()=>{if(!discard()){select.value=current.id;return}const v=read(prefix(s)+'v/'+select.value);if(!v)return;
    localStorage.setItem(prefix(s)+'choix',v.id);current=v;dirty=false;paint();global.dispatchEvent(new Event('atlas-market-saved'))};
   if(editor){
    toolbar.append(button('Dupliquer la variante',()=>{
     const v=values();if(!v||!form.reportValidity())return;
     current={...v,id:crypto.randomUUID(),rev:null,date:null,name:v.name+' (copie)'};dirty=true;paint();
    }));
   }else{
    toolbar.append(button('Modifier dans Programmation',()=>document.querySelector('#nav [data-id="programmation"]')?.click()));
   }
   for(const [fmt,label] of [['word','Exporter en Word'],['pdf','Exporter en PDF']]){
    const b=button(label,async()=>{b.disabled=true;try{await download(s,current,fmt)}catch(e){notice(e.message)}finally{b.disabled=false}});exports.append(b);
   }
   exports.hidden=dirty;area.append(exports);
   if(!editor){
    if(current.rev){area.append(sectionDom(dataSections(current)[1]));comparison()}
    else notice('Enregistrez une variante dans Programmation pour afficher sa clientèle potentielle.');
    return;
   }
   const head=grid(),name=input('Nom de la variante','text',current.name,{required:true,maxLength:75,name:'variantName'}),target=input('Objectif de logements','number',current.target||'',{required:true,min:1,max:10000,step:1,name:'target'});
   head.append(name.box,target.box);form.append(head);
   const marketBox=node('div');form.append(marketBox);
   function marketView(){
    marketBox.replaceChildren(button('Charger le parc, les permis et les ventes',async()=>{
     notice('Chargement des trois séries communales…');
     try{const series=await global.atlasMarcheSeries();if(token!==sequence||!area.isConnected)return;
      if(!series.length){notice('Aucune série exploitable pour cette commune. Vous pouvez saisir la répartition.');return}
      current.market=series;form.dataset.edited='1';dirty=true;exports.hidden=true;marketView();notice(series.length+' série(s) disponible(s) sur trois.');
     }catch(e){notice('Chargement des références impossible. Réessayez.')}
    }));
    if(!current.market?.length)return;
    marketBox.append(table([['Effectifs communaux',...types],...current.market.map(x=>[x.label,...x.counts.map(v=>format(v))])]));
    current.market.forEach(x=>marketBox.append(node('small',x.label+' · '+x.details+' ')));
    marketBox.append(node('p','Proposition Atlas : moyenne des parts des sources disponibles, à poids égaux. Le total est réparti par les plus forts restes.'));
    marketBox.append(button('Appliquer la répartition proposée',()=>{
     if(!target.c.reportValidity())return;
     const counts=calc.repartition(target.c.valueAsNumber,calc.partsMarche(current.market));
     if(!counts)return;
     if(rows.some(row=>row.count.valueAsNumber>0)&&!confirm('Remplacer les effectifs saisis par la proposition ?'))return;
     for(let i=0;i<5;i++){
      const group=rows.filter(r=>r.type.value===types[i]);if(!group.length){if(counts[i])addRow({type:types[i],name:types[i],count:counts[i]});continue}
      group.forEach((r,j)=>{r.count.value=j===0?counts[i]:0});
     }
     form.dispatchEvent(new Event('input',{bubbles:true}));
    }));
   }
   const rows=[],productBox=node('div');form.append(productBox);
   const productTable=table([['Produit','Type','Logements','Surface (m²)','Prix TTC hors parking (€/m²)','Parking (€)','']]);productBox.append(productTable);
   function addRow(p){
    const type=node('select');type.setAttribute('aria-label','Famille du produit');types.forEach(t=>type.add(opt(t,t)));type.value=p.type||'T3';
    const name=input('Produit','text',p.name||'',{maxLength:40}).c;name.setAttribute('aria-label','Libellé du produit');
    const count=numericInput(type.value+' logements',p.count,{step:1,max:10000});
    const size=numericInput(type.value+' m²',p.size,{max:10000});
    const price=numericInput('Prix du '+(p.name||type.value),p.price,{max:1000000});
    const parking=numericInput('Parking du '+(p.name||type.value),p.parking,{max:1000000});
    const item={type,name,count,size,price,parking};rows.push(item);
    const tr=productTable.querySelector('table').insertRow();
    const remove=button('Retirer',()=>{rows.splice(rows.indexOf(item),1);tr.remove();form.dispatchEvent(new Event('input',{bubbles:true}))});
    for(const c of [name,type,count,size,price,parking,remove])tr.insertCell().append(c);
   }
   (current.products||[]).forEach(addRow);
   form.append(button('Ajouter un produit',()=>{addRow({type:'T3',name:'T3 '+(rows.length+1)});form.dispatchEvent(new Event('input',{bubbles:true}))}));
   form.append(button('Reprendre les prix des comparables',()=>{
    let n=0;rows.forEach(r=>{const prix=global.AtlasProjet.prixComparable(s,r.type.value);
     if(!r.price.value&&prix!=null){r.price.value=prix;n++}});
    if(n)form.dispatchEvent(new Event('input',{bubbles:true}));
    notice(n?n+' prix renseigné(s) selon le segment, le statut et le niveau enregistrés dans Commercialisation.':'Aucun prix à compléter avec cinq lots comparables. Les prix saisis sont conservés.');
   }));
   const reason=input('Justification de la répartition','text',current.reason,{name:'reason',maxLength:1500}),demand=input('Demande observée et source','text',current.demand,{name:'demand',maxLength:1500});
   const notes=grid();notes.append(reason.box,demand.box);form.append(notes);
   const conditions=node('details');conditions.append(node('summary','Hypothèses de financement et de PTZ'));
   const fs=grid(),fields={};conditions.append(fs,node('p',ptzNote));form.append(conditions);
   for(const [k,l,min,max,step] of [['years','Durée bancaire (années)',1,50,1],['rate','Taux annuel assurance comprise (%)',0,30,.01],['debt','Endettement maximal (%)',1,100,.1],['deposit','Apport (€)',0,1e8,1],['fees','Frais d’acquisition (%)',0,25,.1],['charges','Autres mensualités (€)',0,1e6,1],['ptz','PTZ envisagé (€)',0,1e7,1],['defer','Différé du PTZ (années)',0,25,1],['ptzYears','Remboursement du PTZ (années)',1,30,1]]){
    const x=input(l,'number',current.finance[k],{min,max,step,required:true});fields[k]=x.c;fs.append(x.box);
   }
   const check=node('p');form.append(check);
   function values(){
    const products=rows.map(r=>({name:r.name.value.trim()||r.type.value,type:r.type.value,count:Number(r.count.value),size:Number(r.size.value),price:Number(r.price.value),parking:Number(r.parking.value)}));
    return {...current,name:name.c.value.trim(),target:Number(target.c.value),products,reason:reason.c.value.trim(),demand:demand.c.value.trim(),finance:Object.fromEntries(Object.entries(fields).map(([k,c])=>[k,c.valueAsNumber]))};
   }
   function validate(v){
    if(!v.name)return 'Donnez un nom à la variante.';
    const live=v.products.filter(p=>p.count>0);
    if(!live.length||calc.resume(v).target!==v.target)return 'La somme des produits doit être égale à l’objectif de logements.';
    if(live.some(p=>!(p.size>0)))return 'Renseignez la surface de chaque produit retenu.';
    if(new Set(live.map(p=>p.name.toLocaleLowerCase('fr'))).size!==live.length)return 'Donnez un nom distinct à chaque produit retenu.';
    return '';
   }
   function totals(){const v=values(),a=calc.resume(v);check.textContent=a.target+' / '+v.target+' logements · '+format(a.surface,1)+' m² habitables.'}
   form.oninput=()=>{form.dataset.edited='1';mark();totals()};form.onchange=form.oninput;
   const simulate=button('Calculer le bassin d’acquéreurs',async()=>{
    if(!form.reportValidity())return;const v=values(),err=validate(v);if(err){notice(err);return}
    const products=v.products.filter(p=>p.count);
    if(products.some(p=>!(p.price>0))){notice('Renseignez le prix de chaque produit retenu avant la simulation.');return}
    const stamp=JSON.stringify([v.products,v.finance]);simulate.disabled=true;notice('Chargement du bassin de ménages mobiles…');
    try{
     if(!index){const r=await fetch('/api/bassin-acquereurs?code_insee='+encodeURIComponent(s.loc.code_insee));if(!r.ok)throw Error();index=await r.json();if(index.code_insee!==s.loc.code_insee||!Array.isArray(index.origines)){index=null;throw Error()}}
     const latest=values();if(token!==sequence||!area.isConnected)return;
     if(stamp!==JSON.stringify([latest.products,latest.finance])){notice('Les hypothèses ont changé. Relancez le calcul.');return}
     current.result=calc.bassin(products,v.finance,index);dirty=true;exports.hidden=true;
     result.replaceChildren(sectionDom(dataSections({...v,result:current.result})[1]));
     if(current.result.origines.length)result.append(sectionDom(dataSections({...v,result:current.result})[3]));
     notice('Bassin calculé. Enregistrez la variante pour le comparer et l’exporter.');
    }catch(e){notice('Bassin INSEE indisponible. Réessayez le calcul. La programmation reste utilisable.')}finally{simulate.disabled=false}
   });
   const save=node('button','Enregistrer le scénario');save.type='submit';form.append(simulate,save);
   form.onsubmit=e=>{e.preventDefault();const v=values(),err=validate(v);if(err){notice(err);return}
    try{current=keep(s,v);dirty=false;paint();global.dispatchEvent(new Event('atlas-market-saved'))}catch(error){notice(error.message)}
   };
   area.append(form,result);marketView();totals();
   if(current.result){result.append(sectionDom(dataSections(current)[1]));if(current.result.origines.length)result.append(sectionDom(dataSections(current)[3]))}
   if(current.rev)notice('Enregistré · '+new Date(current.date).toLocaleString('fr-FR'));
   function comparison(){
    const others=stored.filter(x=>x.id!==current.id);if(!others.length)return;
    const selectOther=node('select');selectOther.setAttribute('aria-label','Variante de comparaison');others.forEach(v=>selectOther.add(opt(v.id,v.name)));
    const block=node('div');compare.append(node('h3','Comparer avec une variante enregistrée'),selectOther,block);area.append(compare);
    function draw(){const other=others.find(x=>x.id===selectOther.value),a=calc.resume(current),b=calc.resume(other);
     const lines=[['Indicateur',current.name,other.name],...types.map((t,i)=>[t,a.counts[i],b.counts[i]]),['Surface habitable (m²)',format(a.surface,1),format(b.surface,1)],['Recettes TTC (€)',format(a.recette),format(b.recette)],['Bassin sans PTZ',range(current.result?.connus===0&&current.result?.inconnus?null:current.result?.total.normal),range(other.result?.connus===0&&other.result?.inconnus?null:other.result?.total.normal)],['Bassin avec PTZ simulé',range(current.result?.connus===0&&current.result?.inconnus?null:current.result?.total.aide),range(other.result?.connus===0&&other.result?.inconnus?null:other.result?.total.aide)]];
     block.replaceChildren(table(lines));
    }
    selectOther.onchange=draw;draw();
   }
   if(current.rev)comparison();
  }
  paint();
 }
 global.AtlasVariantes={mount,selected,report,dataSections};
})(window);
