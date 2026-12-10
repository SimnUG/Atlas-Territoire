'use strict';
// Vérifier schémas, limites et filtres sans publier d'adresses, de photos ni d'identifiants de logements.
const api='https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines?';
const bd='https://api.bdnb.io/v1/bdnb/donnees/batiment_groupe_complet/';
const get=async u=>{const r=await fetch(u,{signal:AbortSignal.timeout(16000)});if(!r.ok)throw Error(r.status+' '+(await r.text()).slice(0,150));return r.json()};
(async()=>{
 const common={code_insee_ban_eq:'44109',size:200};
 const cons='conso_5_usages_par_m2_ep',surf='surface_habitable_logement',ges='emission_ges_5_usages_par_m2';
 for(const [name,filters] of Object.entries({
 exact:{[cons+'_eq']:278,[ges+'_eq']:10},
 plage:{[cons+'_gte']:276,[cons+'_lte']:280,[ges+'_gte']:9,[ges+'_lte']:11,[surf+'_gte']:15,[surf+'_lte']:19},
 qs:{qs:cons+':[276 TO 280] AND '+ges+':[9 TO 11] AND '+surf+':[15 TO 19]'},
 exactSurface:{[cons+'_eq']:278,[ges+'_eq']:10,[surf+'_eq']:17}
 })){
 try{const r=await get(api+new URLSearchParams({...common,...filters}));
 const rows=r.results,near=rows.filter(x=>Math.abs(x[surf]-17)<=2&&x[cons]==278&&x[ges]==10);
 console.log('FILTRE',name,r.total,rows.length,'proches',near.length,JSON.stringify(near.map(x=>[x[surf],x.numero_etage_appartement,x.type_batiment,x.etiquette_dpe,x.cout_total_5_usages,!!x.identifiant_ban])));
 if(name==='exact')console.log('ADEME',Object.keys(rows[0]||{}).filter(k=>/^(?:coord|cout|adresse|numero|conso_5|type_|surface_|etiquette|annee_|code_|identifiant|emission_ges_5|date_)/.test(k)).join(','));
 }catch(e){console.log(name,e.message)}
 }
 try{const g=await get(bd+'parcelle?parcelle_id=eq.44109000TX0185');
 console.log('FORME',typeof g[0].geom_groupe,g[0].geom_groupe?.type,g[0].geom_groupe?.crs?.properties?.name,Math.abs(Number(g[0].geom_groupe?.coordinates?.flat(4)[0]))<180);
 console.log('BDNB',Object.keys(g[0]||{}).filter(k=>/lot|log|_adr|hauteur|geom|_dpe|parcelle|niveau|piscine|garage|surface/i.test(k)).join(','));
 for(const ban of g[0].l_cle_interop_adr){
 let d=await get(api+new URLSearchParams({identifiant_ban_eq:ban,size:100}));
 console.log('IMMEUBLE',g[0].nb_log,g[0].nb_log_rnc,g[0].nb_lot_rnc,JSON.stringify(d.results.filter(x=>x[surf]<20).map(x=>[x[surf],x[cons],x[ges],x.etiquette_dpe,x.numero_etage_appartement,x.type_batiment,x.cout_total_5_usages,x.code_insee_ban,!!x.identifiant_ban])));
 }
 const list=await get(bd+'adresse?cle_interop_adr=in.('+g[0].l_cle_interop_adr.join(',')+')&limit=100&select=batiment_groupe_id,cle_interop_adr,l_parcelle_id');
 console.log('BDNB_IN',list.length);
 }catch(e){console.log('BDNB',e.message)}
 try{const u='https://cadastre.data.gouv.fr/data/etalab-cadastre/latest/geojson/communes/85/85081/cadastre-85081-parcelles.json.gz';
 const r=await fetch(u);const b=require('node:zlib').gunzipSync(Buffer.from(await r.arrayBuffer())).toString('utf8');
 console.log('CADASTRE',r.status,b.split('\n').length,b.slice(0,110),r.headers.get('last-modified'));
 }catch(e){console.log(e.message)}
})().catch(e=>{console.error(e.message);process.exitCode=1});
