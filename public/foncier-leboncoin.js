'use strict';
(function(root){
 function lire(html,expectedId){
  const script=html.match(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  let page;try{page=JSON.parse(script?.[1]||'{}').props?.pageProps}catch{}
  const ads=page?.ad?[page.ad]:page?.searchData?.ads;
  const rows=[];
  for(const a of Array.isArray(ads)?ads:[]){
   const id=String(a?.list_id);
   if(!/^\d{6,14}$/.test(id)||expectedId&&expectedId!==id||String(a.category_id)!=='9'||!a.subject)continue;
   const f=Object.fromEntries((Array.isArray(a.attributes)?a.attributes:[]).filter(Boolean).map(x=>[x.key,x.value]));
   const positive=x=>Number(x)>0&&Number.isFinite(Number(x))?Number(x):null;
   const energy=x=>/^[a-g]$/i.test(x||'')?x.toUpperCase():null;
   const titre=String(a.subject).slice(0,170),commune=String(a.location?.city||'').slice(0,80);
   const type=/appartement|studio|duplex/i.test(titre)?'appartement':/terrain/i.test(titre)&&!/(maison|villa)/i.test(titre)?'terrain':'maison';
   const champs={type_bien:type,commune,code_postal:a.location?.zipcode,surface_terrain:positive(f.land_plot_surface)|| (type==='terrain'?positive(f.square):null),
    surface_habitable:type==='terrain'?null:positive(f.square),pieces:positive(f.rooms),chambres:positive(f.bedrooms),classe_dpe:energy(f.energy_rate),classe_ges:energy(f.ges)};
   const url='https://www.leboncoin.fr/ad/ventes_immobilieres/'+id;
   if(!rows.some(x=>x.url===url))rows.push({url,titre,commune,prix:positive(a.price?.[0]),fiche:{titre,champs,source:'Caractéristiques publiées sur Leboncoin',statut:'lecture_partielle',photos:[],conflits:[]}});
   if(rows.length===35)break;
  }
  return rows;
 }
 if(typeof module==='object'&&module.exports)module.exports={lire};else root.AtlasLeboncoin={lire};
})(typeof window==='undefined'?globalThis:window);
