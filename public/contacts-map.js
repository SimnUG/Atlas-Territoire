'use strict';
/* Atlas Contacts — carte communale officielle (44/85). Aucune adresse requise. */
(()=>{
 const svgNS='http://www.w3.org/2000/svg';
 const map=document.getElementById('contactsMap'),tip=document.getElementById('mapTip'),state=document.getElementById('mapState');
 if(!map)return;
 const normal=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[-’']/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
 let features=[],paths=[],selectedCode='',currentDept='44';
 const fromStorage=()=>{try{const val=JSON.parse(localStorage.getItem('atlas-contacts-local-v1')||'[]');return Array.isArray(val)?val:[]}catch{return[]}};
 const contactKeys=()=>{const keys=new Map();for(const c of fromStorage()){const key=String(c.departement||'')+'|'+normal(c.commune);keys.set(key,(keys.get(key)||0)+1)}return keys};
 const M={w:1050,h:700,p:28},project=coord=>[(coord[0]+2.75)*205,(48.05-coord[1])*290];
 function ringsOf(geometry){if(!geometry)return[];if(geometry.type==='Polygon')return geometry.coordinates;if(geometry.type==='MultiPolygon')return geometry.coordinates.flatMap(poly=>poly);return[]}
 function shapeOf(geometry){return ringsOf(geometry).map(ring=>ring.length?'M'+ring.map(([lon,lat])=>{const [x,y]=project([lon,lat]);return x.toFixed(1)+','+y.toFixed(1)}).join('L')+'Z':'').join('')}
 function node(tag,attrs){const n=document.createElementNS(svgNS,tag);for(const [k,v]of Object.entries(attrs||{}))n.setAttribute(k,String(v));return n}
 function showCity(f,count){selectedCode=f.properties.code||'';currentDept=selectedCode.slice(0,2);
  document.getElementById('city').value=f.properties.nom;document.getElementById('query').value='';
  const subtitle=document.getElementById('selectedCityTitle');subtitle.textContent=f.properties.nom+' — '+count+' contact'+(count>1?'s':'');
  if(typeof switchTab==='function')switchTab('contacts');
  if(typeof render==='function')render();
  window.scrollTo({top:0,behavior:'smooth'});
 }
 function refresh(){
  const keys=contactKeys();
  for(const item of paths){const f=item.f,p=item.p;
   const dep=(f.properties.code||'').slice(0,2);
   const count=keys.get(dep+'|'+normal(f.properties.nom))||0;
   p.classList.toggle('has-contacts',count>0);p.classList.toggle('no-contacts',count===0);
   p.dataset.count=String(count);
   p.setAttribute('aria-label',f.properties.nom+(count?' : '+count+' contacts':' : aucun contact'));
   p.setAttribute('tabindex',count?'0':'-1');p.setAttribute('role',count?'button':'img');
  }
  const total=fromStorage().length,active=paths.filter(o=>Number(o.p.dataset.count)>0).length;
  document.getElementById('mapCount').textContent=active+' commune'+(active>1?'s':'')+' avec contacts · '+total+' contact'+(total>1?'s':'');
 }
 function draw(){
  map.replaceChildren();
  const g=node('g');map.append(g);
  paths=[];
  for(const f of features){if(!f.geometry||!f.properties?.nom||!f.properties?.code)continue;
   const p=node('path',{d:shapeOf(f.geometry),class:'commune no-contacts','data-code':f.properties.code});
   const title=node('title');title.textContent=f.properties.nom;p.append(title);
   p.addEventListener('mouseenter',e=>{const c=Number(p.dataset.count)||0;tip.textContent=f.properties.nom+(c?' · '+c+' contact'+(c>1?'s':''):' · aucun contact');tip.hidden=false});
   p.addEventListener('mouseleave',()=>{tip.hidden=true});
   p.addEventListener('click',()=>{const c=Number(p.dataset.count)||0;if(c)showCity(f,c)});
   p.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&Number(p.dataset.count)>0){e.preventDefault();showCity(f,Number(p.dataset.count))}});
   g.append(p);paths.push({f,p});
  }
  refresh();
  state.textContent='Cliquez sur les communes foncées pour afficher leurs contacts.';
 }
 async function start(){
  state.textContent='Chargement des contours communaux officiels…';
  try{
   const data=await Promise.all(['44','85'].map(async dep=>{
    const url='https://geo.api.gouv.fr/departements/'+dep+'/communes?fields=nom,code&format=geojson&geometry=contour';
    const response=await fetch(url);if(!response.ok)throw Error('Erreur '+response.status);
    const json=await response.json();if(json.type!=='FeatureCollection'||!Array.isArray(json.features))throw Error('Format géographique invalide');
    return json.features.map(f=>({...f,properties:{...f.properties,code:String(f.properties?.code||'')}}));
   }));
   features=data.flat();if(!features.length)throw Error('Aucun contour communal');
   draw();
  }catch(error){state.textContent='La carte officielle est momentanément indisponible. Utilisez l’onglet « Mes contacts » pour accéder aux fiches.';map.replaceChildren();}
 }
 window.AtlasContactsMap={refresh};
 start();
})();