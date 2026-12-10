'use strict';
// Profils relus le 10/12/2026 sur les publications publiques. Pas de coordonnées
// d'annonceur, pas de réponse de référence et aucune importation par le serveur.
const {search}=require('../recherche-parcelles-online');
const {fromUrl}=require('../recherche-parcelles-annonce');
const cases=[
 ["https://www.ouestfrance-immo.com/immobilier/vente/maison/dompierre-sur-yon-85-85081/20735403.htm","85081","maison",105,null,232,7],
 ["https://www.ouestfrance-immo.com/immobilier/vente/maison/dompierre-sur-yon-85-85081/21208784.htm","85081","terrain",null,444],
 ["https://www.ouestfrance-immo.com/immobilier/vente/maison/dompierre-sur-yon-85-85081/20880083.htm","85081","terrain",null,493],
 ["https://www.ouestfrance-immo.com/immobilier/vente/maison/la-roche-sur-yon-85-85191/21250133.htm","85191","maison",167,null,128,5],
 ["https://www.ouestfrance-immo.com/immobilier/vente/maison/la-roche-sur-yon-85-85191/19450874.htm","85191","maison",312,465,262,57],
 ["https://www.ouestfrance-immo.com/immobilier/vente/maison/la-roche-sur-yon-85-85191/21133139.htm","85191","maison",214,3455],
 ["https://www.ouestfrance-immo.com/immobilier/vente/maison/la-roche-sur-yon-85-85191/20161913.htm","85191","maison",128,609,176,5],
 ["https://www.iadfrance.fr/annonce/maison-vente-7-pieces-dompierre-sur-yon-153m2/r1903735","85081","maison",153,2587,null,null,"C","B"],
 ["https://www.iadfrance.fr/annonce/maison-vente-4-pieces-dompierre-sur-yon-84m2/r2120675","85081","maison",84,347,null,null,"A","A"],
 ["https://www.iadfrance.fr/annonce/maison-vente-7-pieces-dompierre-sur-yon-194m2/r2148189","85081","maison",194,1254],
 ["https://www.iadfrance.fr/annonce/appartement-vente-2-pieces-nantes-59m2/r2143658","44109","appartement",59,null,null,null,"B","A",1],
 ["https://www.iadfrance.fr/annonce/appartement-vente-2-pieces-nantes-45m2/r2057361","44109","appartement",45,null,null,null,"C","A",1,76],
 ["https://www.iadfrance.fr/annonce/appartement-vente-2-pieces-nantes-41m2/r2156197","44109","appartement",41,null,null,null,"C","A",3,53],
 ["https://www.iadfrance.fr/annonce/appartement-vente-2-pieces-nantes-75m2/r2100452","44109","appartement",75,null,null,null,"C","C",3],
 ["https://www.iadfrance.fr/annonce/terrain-vente-saint-nazaire-513m2/r1892776","44184","terrain",null,513],
 ["https://www.iadfrance.fr/annonce/terrain-vente-saint-nazaire-677m2/r2123007","44184","terrain",null,677],
 ["https://www.ouestfrance-immo.com/immobilier/vente/maison/saint-nazaire-44-44184/20153967.htm","44184","maison",70,null,362,111],
 ["https://www.ouestfrance-immo.com/immobilier/vente/maison/saint-nazaire-44-44184/21130391.htm","44184","maison",102,null,149,21],
 ["https://www.ouestfrance-immo.com/immobilier/vente/maison/saint-nazaire-44-44184/20761175.htm","44184","maison",92,null,183,38],
 ["https://www.ouestfrance-immo.com/immobilier/vente/maison/saint-nazaire-44-44184/21026171.htm","44184","maison",91,1100,177,31]
];
(async()=>{
 let i=0;
 for(const [url,code_insee,type_bien,surface_habitable,surface_terrain,energie,ges,classe_dpe,classe_ges,etage,lots] of cases){
  i++;
  const p={code_insee,type_bien,surface_habitable,surface_terrain,energie,ges,classe_dpe,classe_ges,etage,lots};
  try{
   const [r,a]=await Promise.all([search(p),fromUrl(url)]);
   const champs=['surface_habitable','surface_terrain','energie','ges','classe_dpe','classe_ges'].filter(x=>p[x]!=null);
   console.log('ANNONCE',JSON.stringify({i,type_bien,code_insee,candidats:r.candidats.length,ms:r.duree_ms,lecture:a.statut,nb:champs.length,ok:champs.filter(x=>a.champs[x]===p[x]).length,lien:r.liaisons>0,auto:[a.champs.type_bien,a.champs.surface_habitable,a.champs.surface_terrain,a.champs.energie,a.champs.ges,a.champs.projet_construction]}));
  }catch(e){console.log('ANNONCE',JSON.stringify({i,error:e.message}))}
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
