'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const api=require('../permis-sitadel');

const sample=(code,id,kind='PC',etat='5')=>({
 COMM:code,Type_DAU:kind,Num_DAU:id,Etat_DAU:etat,
 DATE_REELLE_AUTORISATION:'2025-03-16',DATE_REELLE_DOC:'2025-10-20',
 NB_LGT_TOT_CREES:'12',NB_LGT_IND_CREES:'0',NB_LGT_COL_CREES:'12',
 NB_LGT_1P:'1',NB_LGT_2P:'2',NB_LGT_3P:'5',NB_LGT_4P:'4',
 DENOM_DEM:'PROMOTEUR EXEMPLE',ADR_LIBVOIE_TER:'RUE DE LA GARE'
});

test('DiDo JSON, si le CSV échoue : premier tour + deuxième tour, garder les PC et ignorer DP / annulés',async()=>{
 const original=global.fetch,urls=[];
 global.fetch=async input=>{
  const u=new URL(String(input));
  if(!/\/(rows|csv)$/.test(u.pathname))return {ok:true,json:async()=>({millesime:'2026-11'})};
  if(u.pathname.endsWith('/csv'))return {ok:false,status:503};
  urls.push(u);
  assert.equal(u.searchParams.get('COMM'),'eq:85081');
  assert.equal(u.searchParams.get('TYPE_DAU'),null);
  const rows=u.searchParams.get('page')==='1'
    ?[sample('85081','PC-2025-01'),sample('85081','DP-2025-02','DP'),sample('85081','PC-2025-03','PC','4')]
    :[];
  return {ok:true,json:async()=>({rows})};
 };
 try{
  const result=await api.permits('85081');
  assert.equal(result.statut,'disponible');
  assert.equal(result.dossiers.length,1);
  assert.equal(result.dossiers[0].nombre,12);
  assert.equal(result.dossiers[0].status,'Commencé');
  assert.equal(result.dossiers[0].typologie,'appartements');
  assert.deepEqual(result.dossiers[0].pieces,[1,2,5,4,null,null]);
  assert.equal(result.mode_acces,'API DiDo (JSON)');
  assert.equal(urls.length,2);
 }finally{global.fetch=original}
});
test('DiDo : l’export CSV officiel filtré est demandé en premier et suffit',async()=>{
 const original=global.fetch;
 global.fetch=async input=>{
  const u=new URL(String(input));
  if(!/\/(rows|csv)$/.test(u.pathname))return {ok:true,json:async()=>({millesime:'2026-11'})};
  assert.ok(u.pathname.endsWith('/csv'));
  assert.equal(u.searchParams.get('COMM'),'eq:44109');
  const csv=[
   'COMM;Type_DAU;Num_DAU;Etat_DAU;DATE_REELLE_AUTORISATION;NB_LGT_TOT_CREES;NB_LGT_IND_CREES;NB_LGT_COL_CREES',
   '44109;PC;PC-2025-04;2;2025-02-20;7;0;7'
  ].join('\n');
  return {ok:true,arrayBuffer:async()=>new TextEncoder().encode(csv).buffer};
 };
 try{
  const result=await api.permits('44109');
  assert.equal(result.mode_acces,'API DiDo (CSV filtré)');
  assert.equal(result.dossiers.length,1);
  assert.equal(result.dossiers[0].status,'Autorisé');
  assert.equal(result.dossiers[0].nombre,7);
 }finally{global.fetch=original}
});
test('DiDo : une réponse non filtrée sur la commune est rejetée',async()=>{
 const original=global.fetch;
 global.fetch=async input=>{
  const u=new URL(String(input));
  if(!/\/(rows|csv)$/.test(u.pathname))return {ok:true,json:async()=>({millesime:'2026-11'})};
  if(u.pathname.endsWith('/rows'))return {ok:true,json:async()=>({rows:[sample('75056','Faux-PC')]})};
  return {ok:false,status:503};
 };
 try{
  await assert.rejects(api.permits('35238'),/Sitadel inaccessible/);
 }finally{global.fetch=original}
});
test('DiDo : réponse avec colonnes plus lignes-tableaux convertie correctement',()=>{
 const rows=api.asRecords({columns:['COMM','Type_DAU','Num_DAU'],
   rows:[['85081','PC','X1'],['85081','DP','X2']]});
 assert.deepEqual(rows,[{COMM:'85081',Type_DAU:'PC',Num_DAU:'X1'},{COMM:'85081',Type_DAU:'DP',Num_DAU:'X2'}]);
 assert.equal(api.valid('85081'),true);
 assert.equal(api.valid('44109'),true);
 assert.equal(api.valid('35238'),true);
 assert.equal(api.valid('2A004'),true);
 assert.equal(api.valid('nantes'),false);
});
