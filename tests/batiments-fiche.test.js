'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fiche=require('../batiments-fiche');
const row={
 batiment_groupe_id:'bdnb-bg-EPJS-1QZ2-LAN9',code_commune_insee:'85081',
 libelle_adr_principale_ban:'1 rue test 85170 Dompierre-sur-Yon',
 l_libelle_adr:['1 rue test 85170 Dompierre-sur-Yon'],
 l_parcelle_id:['85081000AB1001','85081000AB1002'],s_geom_groupe:107,
 surface_emprise_sol:107,hauteur_mean:5,nb_niveau:2,annee_construction:1935,
 l_siren:['123456789','987654321'],
 l_denomination_proprietaire:['SCI A','SCI B'],
 classe_bilan_dpe:'D',alea_sismique:'Modérée',alea_argile:'Moyen'
};
test('Fiche BDNB : jointures vérifiées, unités et risques sans estimation',()=>{
 const f=fiche.simplify(row,[{parcelle_id:'85081000AB1001',parcelle_principale:true}]);
 assert.equal(f.parcelle_principale,'85081000AB1001');
 assert.equal(f.emprise,107);assert.equal(f.hauteur,5);assert.equal(f.niveaux,2);
 assert.equal(f.classe_dpe,'D');assert.equal(f.risques.argile,'Moyen');
 assert.equal(f.surface_utile_estimee,193);
 assert.match(f.methode_surface_utile,/emprise au sol/);
 assert.equal(f.personnes_morales.length,4);
 assert.ok(f.personnes_morales.every(p=>!(p.nom&&p.siren)),
  'ne pas apparier deux listes indépendantes par ordre');
});
test('Fiche BDNB : listes uniques mono-entité associables',()=>{
 const f=fiche.simplify({...row,l_siren:['123456789'],l_denomination_proprietaire:['SCI A']});
 assert.deepEqual(f.personnes_morales,[{nom:'SCI A',siren:'123456789'}]);
});
test('Fiche BDNB : ne jamais inventer une copropriété ou un DPE',()=>{
 const f=fiche.simplify({batiment_groupe_id:'bdnb-bg-TEST-1ABC-2DEF',code_commune_insee:'44109'});
 assert.deepEqual(f.coproprietes,[]);
 assert.equal(f.dpe.classe,null);assert.equal(f.risques.radon,null);
 assert.equal(f.surface_utile_estimee,null);
});
test('Identifiants BDNB et codes nationaux validés',()=>{
 assert.equal(fiche.validCode('2A004'),true);
 assert.equal(fiche.validCode('85081'),true);
 assert.equal(fiche.validId('bdnb-bg-EPJS-1QZ2-LAN9'),true);
 assert.equal(fiche.validId('../../etc/passwd'),false);
});
