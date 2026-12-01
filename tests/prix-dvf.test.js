'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const prix=require('../prix-dvf');
const buildings=require('../prix-dvf-batiment');
const cells={
 id_mutation:'2025-85081-1',numero_disposition:'000001',
 date_mutation:'2025-08-03',nature_mutation:'Vente',valeur_fonciere:'140000',
 adresse_numero:'22',adresse_nom_voie:'RUE DU BOIS NOIR',code_postal:'85170',code_commune:'85081',
 nom_commune:'Dompierre-sur-Yon',id_parcelle:'85081000AB1001',
 longitude:'-1.355',latitude:'46.734',nombre_pieces_principales:'3',
 type_local:'Appartement',code_type_local:'2',surface_reelle_bati:'66',lot_1_numero:'12'
};
test('Prix DVF : une transaction identifiée de T3 à 2 121 €/m², hors VEFA',()=>{
 const rows=prix.extract([cells,{...cells,type_local:'Dépendance',code_type_local:'3',
   surface_reelle_bati:'',nombre_pieces_principales:'0',lot_1_numero:'99'}],2025,'85081');
 assert.equal(rows.length,1);
 assert.equal(rows[0].typologie,'T3');
 assert.equal(rows[0].type,'appartements');
 assert.equal(rows[0].valeur,140000);
 assert.equal(rows[0].prix_m2,140000/66);
 assert.equal(rows[0].dependances,1);
 assert.equal(rows[0].longitude,-1.355);
 assert.equal(rows[0].parcelle,'85081000AB1001');
});
test('Prix DVF : ventes VEFA ou opérations à plusieurs logements non attribuables exclues',()=>{
 const vefa={...cells,id_mutation:'vefa',nature_mutation:'Vente en l’état futur d’achèvement'};
 const mix={...cells,id_mutation:'mix'};
 const other={...cells,id_mutation:'mix',lot_1_numero:'100',surface_reelle_bati:'70'};
 const commercial={...cells,id_mutation:'local',type_local:'Local industriel. commercial ou assimilé',code_type_local:'4'};
 assert.equal(prix.extract([vefa,mix,other,commercial],2025,'85081').length,0);
});
test('Prix DVF : statistiques de 2019 à 2026 pour les cinq typologies',()=>{
 const items=[
  {type:'appartements',annee:2025,typologie:'T2',prix_m2:2000},
  {type:'appartements',annee:2025,typologie:'T2',prix_m2:2500},
  {type:'appartements',annee:2025,typologie:'T3',prix_m2:3000},
  {type:'maisons',annee:2025,typologie:'T4',prix_m2:2500}
 ];
 const s=prix.summariseType(items,'appartements');
 assert.equal(s.count,3);
 assert.equal(s.prix_median,2500);
 assert.equal(s.annees[2025].count,3);
 assert.equal(s.annees[2025].types.T2.prix_moyen,2250);
 assert.equal(s.annees[2019].count,0);
 assert.equal(s.types['T5+'].count,0);
});
test('BDNB : ne reprendre que les champs publiés du bâtiment',()=>{
 const s=buildings.selected({batiment_groupe_id:'bdnb-bg-TEST',nb_log:8,
  nb_lot_garpark_rnc:8,etiquette_dpe_representatif_logement:'D',annee_construction:2005});
 assert.equal(s.logements,8);assert.equal(s.stationnements,8);
 assert.equal(s.dpe,'D');assert.equal(s.annee_construction,2005);
 assert.equal(buildings.selected({}).dpe,null);
});
