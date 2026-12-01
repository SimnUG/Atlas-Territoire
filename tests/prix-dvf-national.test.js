'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const tabular=require('../prix-dvf-2026');
const archive=require('../prix-dvf-archives');
const prix=require('../prix-dvf');
const COLUMNS={
 id_mutation:'2026-001',date_mutation:'2026-02-11',
 numero_disposition:'000001',nature_mutation:'Vente',valeur_fonciere:160000,
 code_commune:'85081',type_local:'Maison',code_type_local:1,
 surface_reelle_bati:80,nombre_pieces_principales:4,id_parcelle:'85081000AB0001',
 lot1_numero:null,longitude:-1.345,latitude:46.77
};
const archives=(codes)=>{
 const data=Object.fromEntries(codes.map(code=>[code,{
  2019:{annee:2019,mutations:30,maisons:20,appartements:10,
   prix_moyen_m2_tous_logements:2100},
  2020:{annee:2020,mutations:25,maisons:15,appartements:10,
   prix_moyen_m2_tous_logements:2200}
 }]));
 return {par_commune:data,sources:[],erreurs:[]};
};
test('DVF 2026 : extraction par code INSEE en paginant sans perte de mutation',async()=>{
 const original=global.fetch;
 const requests=[];
 global.fetch=async input=>{
  const u=new URL(String(input));requests.push(u);
  if(u.hostname==='www.data.gouv.fr')return {ok:true,json:async()=>({resources:[
   {id:tabular.FIXED,title:'DVF 2026 (1er semestre)',format:'csv.gz'}
  ]})};
  assert.equal(u.searchParams.get('code_commune__exact'),'85081');
  const page=Number(u.searchParams.get('page'));
  return {ok:true,json:async()=>({data:page===1?[COLUMNS]:[{
   ...COLUMNS,id_mutation:'2026-002',date_mutation:'2026-04-04'}],
   meta:{total:2,page_size:1,page},links:{}})};
 };
 try{
  const loaded=await tabular.load('85081');
  assert.equal(loaded.total_lignes,2);
  assert.equal(loaded.couverture,'semestre_1');
  assert.equal(requests.filter(x=>x.hostname==='tabular-api.data.gouv.fr').length,2);
  const transactions=await prix.yearFile(2026,'85081');
  assert.equal(transactions.ventes.length,2);
  assert.equal(transactions.ventes[0].annee,2026);
 }finally{global.fetch=original}
});
test('Prix DVF : archives annuelles intégrées sans inventer les prix appartements 2019–2020',async()=>{
 const formerFetch=global.fetch,formerMany=archive.many;
 archive.many=async codes=>archives(codes);
 global.fetch=async input=>{
  if(String(input).includes('/communes/'))return {status:404,ok:false};
  throw Error('Appel non attendu: '+input);
 };
 try{
  const result=await prix.commune('44109');
  assert.equal(result.statut,'disponible');
  assert.equal(result.periodes[2019],'agrégé');
  assert.equal(result.periodes[2020],'agrégé');
  assert.equal(result.appartements.annees[2019].count,10);
  assert.equal(result.maisons.annees[2020].count,15);
  assert.equal(result.appartements.annees[2019].prix_moyen,null);
  assert.equal(result.appartements.annees[2019].types.T3.count,null);
  assert.equal(result.ventes.length,0);
 }finally{global.fetch=formerFetch;archive.many=formerMany}
});
test('Archive : Paris et Lyon agrégés par arrondissement quand le code mairie est absent',()=>{
 const rows=new Map();
 for(const arr of ['75101','75102','75103','75104','75105','75106','75107','75108','75109','75110',
  '75111','75112','75113','75114','75115','75116','75117','75118','75119','75120']){
  rows.set(arr,{annee:2019,mutations:2,maisons:1,appartements:1,prix_moyen_m2_tous_logements:3000});
 }
 const answer=archive.lookup(rows,'75056',2019);
 assert.equal(answer.mutations,40);
 assert.equal(answer.maisons,20);
 assert.equal(answer.appartements,20);
 assert.equal(answer.prix_moyen_m2_tous_logements,3000);
 assert.equal(archive.lookup(rows,'44109',2019),null);
});
