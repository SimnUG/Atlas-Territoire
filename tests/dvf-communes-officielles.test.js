'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const geo=require('../dvf-communes-officielles');
const header=[
 'id_mutation','date_mutation','numero_disposition','nature_mutation','valeur_fonciere',
 'code_commune','id_parcelle','type_local','code_type_local','surface_reelle_bati',
 'nombre_pieces_principales','lot_1_numero','lot_2_numero'
].join(',');
const line=(id,year,price,type='Maison',surface=100,code='85081',part='000001',lot='',action='Vente')=>[
 id,year+'-05-08',part,action,price,code,'85081000AB1001',
 type,type==='Maison'?1:type==='Appartement'?2:type==='Dépendance'?3:4,
 surface,4,lot,''
].join(',');
test('DVF : la source officielle est découpée par commune et année, y compris Corse et outre-mer',()=>{
 assert.equal(geo.paths(2025,'85081')[0],
  'https://files.data.gouv.fr/geo-dvf/latest/csv/2025/communes/85/85081.csv');
 assert.equal(geo.paths(2024,'2A004')[0],
  'https://files.data.gouv.fr/geo-dvf/latest/csv/2024/communes/2A/2A004.csv');
 assert.equal(geo.paths(2022,'97411')[0],
  'https://files.data.gouv.fr/geo-dvf/latest/csv/2022/communes/974/97411.csv');
});
test('DVF : traitement des ventes simples avec dépendances, doublons, lots et VEFA',()=>{
 const csv=[header,line('A',2025,200000),line('A',2025,200000,'Maison',100),
  line('A',2025,200000,'Dépendance',0),
  line('B',2025,120000,'Appartement',40,'85081','000001','12'),
  line('C',2025,280000,'Maison',90,'85081','000001','','Vente en l’état futur d’achèvement'),
  line('D',2025,400000,'Maison',100),
  line('D',2025,400000,'Appartement',50),
  line('E',2025,9000000,'Maison',100)
 ].join('\n');
 const all=geo.oneSale(geo.parseCSV(csv),2025,'85081');
 assert.equal(all.length,2);
 assert.equal(all.find(x=>x.type==='maisons').prix,2000);
 assert.equal(all.find(x=>x.type==='appartements').prix,3000);
});
test('DVF : guillemets, virgules et retours à la ligne dans les colonnes',()=>{
 const csv=header+'\n'+line('A',2025,200000).replace('85081000AB1001','"85081, lots\nB 1001"');
 const rows=geo.parseCSV(csv);
 assert.equal(rows.length,1);
 assert.ok(rows[0].id_parcelle.includes('\n'));
});
test('DVF : le code INSEE d’une autre commune invalide le traitement',()=>{
 const csv=header+'\n'+line('A',2025,200000,'Maison',100,'44020');
 assert.throws(()=>geo.oneSale(geo.parseCSV(csv),2025,'85081'),/autre commune/);
});
test('DVF : les 4 fichiers officiels donnent des médianes à partir de cinq ventes',async()=>{
 const original=global.fetch;
 const requests=[];
 global.fetch=async input=>{
  const u=new URL(String(input));requests.push(u);
  assert.equal(u.hostname,'files.data.gouv.fr');
  const year=Number(u.pathname.split('/')[4]);
  const payload=[header,...Array.from({length:6},(_,i)=>
   line(String(year)+'-'+i,year,200000+i*10000))].join('\n');
  return {ok:true,status:200,headers:{get:()=>String(payload.length)},text:async()=>payload};
 };
 try{
  const result=await geo.getMutations('85081');
  assert.equal(result.exhaustif,true);
  assert.equal(result.mutations_lues,24);
  assert.equal(result.data[2022].maisons.nombre_ventes,6);
  assert.equal(result.data[2025].maisons.prix_m2,2250);
  assert.equal(result.data[2025].appartements.prix_m2,null);
  assert.equal(requests.length,4);
 }finally{global.fetch=original}
});

test('DVF : loyers T1/T2 et T3+ associés aux prix de vente des appartements par nombre de pièces',async()=>{
 const original=global.fetch;
 global.fetch=async input=>{
  const url=new URL(String(input)),year=Number(url.pathname.split('/')[4]);
  const entries=year===2025?[
   ...Array.from({length:6},(_,i)=>
     ['petit-'+i,'2025-03-03','000001','Vente','120000','85081','Appartement','2','40','2'].join(',')),
   ...Array.from({length:7},(_,i)=>
     ['grand-'+i,'2025-04-04','000001','Vente','240000','85081','Appartement','2','80','4'].join(','))
  ]:[];
  const csv=['id_mutation,date_mutation,numero_disposition,nature_mutation,valeur_fonciere,code_commune,type_local,code_type_local,surface_reelle_bati,nombre_pieces_principales',...entries].join('\n');
  return {ok:true,status:200,headers:{get:()=>String(csv.length)},text:async()=>csv};
 };
 try{
  const result=await geo.getMutations('85081');
  assert.equal(result.data[2025].petits.nombre_ventes,6);
  assert.equal(result.data[2025].grands.nombre_ventes,7);
  assert.equal(result.data[2025].appartements.nombre_ventes,13);
  assert.equal(result.data[2025].petits.prix_m2,3000);
  assert.equal(result.data[2025].grands.prix_m2,3000);
 }finally{global.fetch=original}
});

test('DVF : Paris, Lyon et Marseille sont agrégées à partir des ventes des arrondissements',async()=>{
 const original=global.fetch;
 const requests=[];
 global.fetch=async input=>{
  const u=new URL(String(input)),year=Number(u.pathname.split('/')[4]);
  const district=u.pathname.split('/').pop().replace('.csv','');
  requests.push(district);
  const csv=['id_mutation,date_mutation,numero_disposition,nature_mutation,valeur_fonciere,code_commune,type_local,code_type_local,surface_reelle_bati,nombre_pieces_principales',
   [district+'-a',year+'-06-05','000001','Vente','200000',district,'Maison','1','100','4'].join(',')].join('\n');
  return {ok:true,status:200,headers:{get:()=>String(csv.length)},text:async()=>csv};
 };
 try{
  for(const [city,count] of [['75056',20],['69123',9],['13055',16]]){
   requests.length=0;
   const data=await geo.fetchYear(2025,city);
   assert.equal(data.ventes.length,count);
   assert.equal(data.agrégation_arrondissements,count);
   assert.equal(new Set(requests).size,count);
  }
 }finally{global.fetch=original}
});
