'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const historical=require('../prix-dvf-archives');
const stock=require('../prix-dvf-2026');
const geography=require('../loyers-epci');
const prepare=require('../scripts/prepare-dvf');

const noArchives={par_commune:{},sources:[],erreurs:[]};
const group={code:'200000001',nom:'Intercommunalité de test'};
const communes=[{code:'44001'},{code:'49001'},{code:'85001'}];
function load(t,snapshots={}){
 delete require.cache[require.resolve('../prix-dvf')];
 const read=fs.readFileSync;
 t.mock.method(fs,'readFileSync',(file,...args)=>{
  if(String(file).endsWith('/cache-dvf/indicateurs.json'))return JSON.stringify(snapshots.indicateurs||null);
  if(String(file).endsWith('/cache-dvf/epci.json'))return JSON.stringify(snapshots.epci||null);
  if(String(file).endsWith('/cache-dvf/communes.json'))return JSON.stringify(snapshots.towns||null);
  return read(file,...args);
 });
 t.mock.method(geography,'membresPour',()=>null);
 return require('../prix-dvf');
}
function sample(year,code,count){
 return Array.from({length:count},(_,i)=>({
  code_commune:code,id_mutation:year+'-'+i,numero_disposition:1,type_local:'Appartement',
  date_mutation:year+(i<500?'-12-01':'-03-01'),nature_mutation:'Vente',
  valeur_fonciere:(i<500?3100:2900)*50,surface_reelle_bati:50,nombre_pieces_principales:2,
  latitude:i<500?47:46.5,longitude:-1.4
 }));
}
function csv(rows){
 const header=Object.keys(rows[0]);
 return [header,...rows.map(row=>Object.values(row))].map(a=>a.join(',')).join('\n');
}
function node(){
 const children=[];
 return {children,get lastChild(){return children.at(-1)},style:{},classList:{add(){}},setAttribute(){},append(...nodes){children.push(...nodes)},
  replaceChildren(){children.length=0},labels(){return [this.textContent,...children.flatMap(child=>child.labels())].filter(Boolean)}};
}
function browser(fetch){
 const scope={window:{},document:{createElement:node},AbortSignal,URLSearchParams,fetch,setTimeout:()=>{}};
 for(const file of ['public/note-synthese.js','public/prix-reference.js']){
  const js=fs.readFileSync(require.resolve('../'+file),'utf8');
  vm.runInNewContext(js,scope);
 }
 return scope.window;
}
test('DVF : la note compte les 4 004 ventes, la carte charge les années tronquées une seule fois',async t=>{
 const dvf=load(t);
 t.mock.method(stock,'load',async()=>({total_lignes:0,lignes:[]}));
 t.mock.method(historical,'many',async()=>noArchives);
 t.mock.method(global,'fetch',async input=>{
  const year=Number(new URL(input).pathname.match(/csv\/(\d{4})/)[1]);
  return new Response(csv(sample(year,'44001',year===2021?3:1001)));
 });
 const data=await dvf.commune('44001');
 assert.equal(data.total_ventes,4007);
 assert.equal(data.ventes.length,2003);
 assert.deepEqual(data.note_dvf.appartements,{count:4004,median:2900});
 const state={prixData:data,loc:{code_insee:'44001',latitude:46.5,longitude:-1.4}};
 let requests=0;
 const {AtlasNoteSynthese:note,AtlasPrixPage:page}=browser(async input=>{
  const params=new URL(input,'https://example.org/').searchParams;
  requests++;
  return {ok:true,json:()=>dvf.commune(params.get('code_insee'),params)};
 });
 const report=note.payload(state).metrics.dvf;
 assert.equal(report.apartments.count,4004);
 assert.equal(report.apartments.median,2900);
 assert.equal(report.houses.median,null);
 assert.equal(note.payload({...state,prixData:{...data,note_dvf:null}}).metrics.dvf.apartments.median,null);
 assert.equal(page.sales(state),null);
 const [rows,other]=await Promise.all([page.ensureSales(state),page.ensureSales(state)]);
 assert.equal(requests,4);
 assert.equal(rows,other);
 assert.equal(rows.length,4007);
 // Les 501 ventes les plus proches ne figurent pas dans l'aperçu cartographique.
 assert.equal(rows.filter(x=>x.annee===2025&&x.latitude===46.5).length,501);
 assert.equal(data.ventes.filter(x=>x.annee===2025&&x.latitude===46.5).length,0);
 const root=node();
 assert.ok(page.renderForSummary(root,state,'transactions'));
 const labels=root.labels();
 const nearby=labels.findIndex(l=>l.includes('rayon de 400 m'));
 assert.ok(nearby>0);
 assert.equal(labels[nearby+1],'501 transaction(s) analysée(s).');
 assert.match(labels[nearby+3],/2\s900 €.*m²/);
 const failure=browser(async()=>({ok:true,json:()=>({statut:'disponible',code_insee:'85001',ventes:[]})})).AtlasPrixPage;
 await assert.rejects(failure.ensureSales(state),/incomplètes/);
 assert.equal(failure.sales(state),null);
});
test('DVF : deux communes partagent un calcul EPCI en conservant leurs codes',async t=>{
 const dvf=load(t);
 t.mock.method(require('../administrative-profile'),'profile',async()=>({epci:group}));
 t.mock.method(stock,'load',async()=>({total_lignes:0,lignes:[]}));
 t.mock.method(historical,'many',async()=>noArchives);
 let lists=0,files=0;
 t.mock.method(global,'fetch',async input=>{
  const url=new URL(input);
  if(url.pathname.includes('epcis')){lists++;return Response.json(communes)}
  const [,year,code]=url.pathname.match(/csv\/(\d{4})\/communes\/\d+\/(\d+)\.csv/);
  files++;
  return new Response(csv(sample(Number(year),code,6)));
 });
 const [one,two]=await Promise.all([dvf.epci('44001'),dvf.epci('85001')]);
 assert.equal(lists,1);
 assert.equal(files,15);
 assert.equal(one.code_insee,'44001');
 assert.equal(two.code_insee,'85001');
 assert.equal(one.appartements,two.appartements);
 assert.equal(one.appartements.annees[2025].count,18);
});
test('DVF : préparation intercommunale et rendement exacts, sans adresse et sans réseau',async t=>{
 const input={byYear:new Map(),communes:{}};
 for(let year=2021;year<=2026;year++){
  const records=new Map(communes.map(({code})=>[code,sample(year,code,6)]));
  prepare.includeRows(input,records,year);
 }
 const result=prepare.aggregate([{epci:group,communes}],input,noArchives);
 const meta={generatedAt:new Date().toISOString(),version:1};
 const dvf=load(t,{epci:{...meta,...result.epci},towns:{...meta,communes:result.communes}});
 const network=t.mock.method(global,'fetch',async()=>{throw Error('Réseau coupé')});
 const report=await dvf.epci('44001');
 assert.equal(network.mock.callCount(),0);
 assert.equal(report.appartements.annees[2025].count,18);
 assert.equal(report.appartements.annees[2025].prix_median,3100);
 assert.equal(report.appartements.annees[2025].types.T2.count,18);
 const price=await dvf.getMutations('85001');
 assert.equal(price.data[2025].petits.prix_m2,3100);
 assert.equal(price.data[2025].maisons.prix_m2,null);
 assert.equal(network.mock.callCount(),0);
 assert.doesNotMatch(JSON.stringify(result),/latitude|longitude|id_mutation|adresse|parcelle/);
 input.byYear.delete('49001:2025');
 const partial=prepare.aggregate([{epci:group,communes}],input,noArchives);
 assert.equal(partial.epci.groups[group.code].periodes[2025],'incomplet');
});
test('DVF 2026 : pagination bornée et vérifiée même quand les réponses arrivent dans le désordre',async t=>{
 let active=0,peak=0,bad=false;
 t.mock.method(global,'fetch',async input=>{
  const url=new URL(input);
  if(url.hostname==='www.data.gouv.fr')return Response.json({resources:[]});
  const page=Number(url.searchParams.get('page'));
  active++;peak=Math.max(active,peak);
  await new Promise(resolve=>setTimeout(resolve,page===2?10:1));
  active--;
  const code_commune=url.searchParams.get('code_commune__exact');
  const data=Array.from({length:page===7?1:2},(_,i)=>({code_commune,id:2*(page-1)+i}));
  return Response.json({meta:{total:bad&&page===3?14:13},data});
 });
 const out=await stock.load('85098');
 assert.ok(peak>1&&peak<=4);
 assert.deepEqual(out.lignes.map(row=>row.id),Array.from({length:13},(_,i)=>i));
 bad=true;
 await assert.rejects(stock.load('85099'),/modifié/);
 bad=false;
 assert.equal((await stock.load('85099')).total_lignes,13);
});
test('Les synthèses communales hors ligne omettent les ventes individuelles et conservent les prix exacts',async t=>{
 const output={byYear:new Map(),communes:{}};
 for(const year of [2021,2022,2023,2024,2025,2026]){
  prepare.includeRows(output,new Map([['44001',sample(year,'44001',1001)]]),year);
 }
 const parCommune=prepare.indicators(['44001','44002'],output,noArchives);
 assert.deepEqual(Object.keys(parCommune),['44001']);
 const dvf=load(t,{indicateurs:{version:1,generatedAt:new Date().toISOString(),parCommune}});
 t.mock.method(global,'fetch',async()=>{throw Error('L’index suffit')});
 const summary=await dvf.commune('44001',new URLSearchParams({vue:'statistiques'}));
 assert.deepEqual(summary.ventes,[]);
 assert.equal(summary.limite_par_annee,0);
 assert.equal(summary.ventes_geolocalisees_partielles,true);
 assert.equal(summary.total_ventes,6006);
 assert.equal(summary.note_dvf.appartements.median,2900);
 assert.equal(summary.note_dvf.appartements.count,4004);
 assert.equal(global.fetch.mock.callCount(),0);
});
