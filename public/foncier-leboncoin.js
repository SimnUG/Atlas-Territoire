'use strict';
(function(root){
 function idFiche(input){
  let u;
  try{u=new URL(input)}catch{return null}
  if(!['www.leboncoin.fr','leboncoin.fr','m.leboncoin.fr'].includes(u.hostname)||
     !['https:','http:'].includes(u.protocol)||u.username||u.password||u.port||u.href.length>4096)return null;
  return u.pathname.match(/^\/(?:ad\/)?ventes_immobilieres\/(\d{6,14})(?:\.html?)?\/?$/i)?.[1]||null;
 }
 const urlFiche=id=>'https://www.leboncoin.fr/ad/ventes_immobilieres/'+id;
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
   const type=({1:'maison',2:'appartement',3:'terrain'})[f.real_estate_type]||(/appartement|studio|duplex/i.test(titre)?'appartement':/terrain/i.test(titre)&&!/(maison|villa)/i.test(titre)?'terrain':'maison');
   const champs={type_bien:type,commune,code_postal:a.location?.zipcode,neuf:f.property_age==='new'||f.immo_sell_type==='new',surface_terrain:positive(f.land_plot_surface)|| (type==='terrain'?positive(f.square):null),
    surface_habitable:type==='terrain'?null:positive(f.square),pieces:positive(f.rooms),chambres:positive(f.bedrooms),classe_dpe:energy(f.energy_rate),classe_ges:energy(f.ges)};
   const url=urlFiche(id);
   if(!rows.some(x=>x.url===url))rows.push({url,titre,commune,prix:positive(a.price?.[0]),fiche:{titre,champs,source:'Caractéristiques publiées sur Leboncoin',statut:'lecture_partielle',photos:[],conflits:[]}});
   if(rows.length===35)break;
  }
  return rows;
 }
 const api={lire,idFiche,urlFiche};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.AtlasLeboncoin=api;
})(typeof window==='undefined'?globalThis:window);
