'use strict';
/* Cadastre communal : requêtes WMS uniquement pour les tuiles qui recoupent
 * le contour administratif choisi, et masque canvas des pixels extérieurs.
 * Source des contours : API Géo (GeoJSON officiel).
 * Source du fond parcellaire : IGN Parcellaire Express (PCI) WMS.
 */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.AtlasCadastreZone=api;
})(typeof window!=='undefined'?window:null,function(){
 const SIZE=256;
 const MAX_LAT=85.0511287798066;
 function project(coordinate,z){
  const lon=Number(coordinate[0]),lat=Math.min(MAX_LAT,Math.max(-MAX_LAT,Number(coordinate[1])));
  const f=(2**z)*SIZE;
  const r=lat*Math.PI/180;
  return {x:(lon+180)/360*f,y:(1-Math.log(Math.tan(Math.PI/4+r/2))/Math.PI)/2*f};
 }
 function boundsOf(points){
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  return {minX:Math.min(...xs),minY:Math.min(...ys),
   maxX:Math.max(...xs),maxY:Math.max(...ys)};
 }
 function prep(feature,z){
  const geometry=feature?.geometry;
  if(!['Polygon','MultiPolygon'].includes(geometry?.type))return [];
  const source=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
  return source.map(poly=>{
   const rings=poly.filter(r=>Array.isArray(r)&&r.length>=3)
    .map(r=>r.map(p=>project(p,z)));
   if(!rings.length)return null;
   // Calcul en une passe, évite Math.min(...points) sur les grandes villes.
   const bbox={minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity};
   for(const p of rings[0]){
    bbox.minX=Math.min(bbox.minX,p.x);bbox.maxX=Math.max(bbox.maxX,p.x);
    bbox.minY=Math.min(bbox.minY,p.y);bbox.maxY=Math.max(bbox.maxY,p.y);
   }
   return {rings,bbox};
  }).filter(Boolean);
 }
 function intersectsBox(a,b){
  return a.minX<=b.maxX&&a.maxX>=b.minX&&a.minY<=b.maxY&&a.maxY>=b.minY;
 }
 function onSegment(p,a,b){
  const cross=(p.y-a.y)*(b.x-a.x)-(p.x-a.x)*(b.y-a.y);
  if(Math.abs(cross)>1e-7)return false;
  return p.x>=Math.min(a.x,b.x)-1e-7&&p.x<=Math.max(a.x,b.x)+1e-7
   &&p.y>=Math.min(a.y,b.y)-1e-7&&p.y<=Math.max(a.y,b.y)+1e-7;
 }
 function inRing(point,ring){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const a=ring[i],b=ring[j];
   if(onSegment(point,a,b))return true;
   if((a.y>point.y)!==(b.y>point.y) &&
      point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
  }
  return inside;
 }
 function inPolygon(point,poly){
  return inRing(point,poly.rings[0])&&
   !poly.rings.slice(1).some(hole=>inRing(point,hole));
 }
 function orientation(a,b,c){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)}
 function crossSegments(a,b,c,d){
  const o1=orientation(a,b,c),o2=orientation(a,b,d);
  const o3=orientation(c,d,a),o4=orientation(c,d,b);
  return (o1*o2<=0)&&(o3*o4<=0) &&
   Math.max(Math.min(a.x,b.x),Math.min(c.x,d.x))<=Math.min(Math.max(a.x,b.x),Math.max(c.x,d.x)) &&
   Math.max(Math.min(a.y,b.y),Math.min(c.y,d.y))<=Math.min(Math.max(a.y,b.y),Math.max(c.y,d.y));
 }
 function tileBounds(coords){return {minX:coords.x*SIZE,minY:coords.y*SIZE,maxX:(coords.x+1)*SIZE,maxY:(coords.y+1)*SIZE}}
 function touchesTile(poly,rect){
  if(!intersectsBox(poly.bbox,rect))return false;
  const corners=[{x:rect.minX,y:rect.minY},{x:rect.maxX,y:rect.minY},
   {x:rect.maxX,y:rect.maxY},{x:rect.minX,y:rect.maxY}];
  if(corners.some(p=>inPolygon(p,poly)))return true;
  const outer=poly.rings[0];
  if(outer.some(p=>p.x>=rect.minX&&p.x<=rect.maxX&&p.y>=rect.minY&&p.y<=rect.maxY))return true;
  for(let i=0;i<outer.length;i++){
   const a=outer[i],b=outer[(i+1)%outer.length];
   for(let j=0;j<4;j++)if(crossSegments(a,b,corners[j],corners[(j+1)%4]))return true;
  }
  return false;
 }
 function tileIncluded(poly,coords){
  const rect=tileBounds(coords);
  return poly.some(p=>touchesTile(p,rect));
 }
 function clip(ctx,polys,coords){
  const tile=tileBounds(coords);
  ctx.beginPath();
  for(const p of polys){
   if(!intersectsBox(p.bbox,tile))continue;
   for(const ring of p.rings){
    ring.forEach((v,i)=>{
     const x=v.x-tile.minX,y=v.y-tile.minY;
     if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    });
    ctx.closePath();
   }
  }
  ctx.clip('evenodd');
 }
 function makeLayer(L,options){
  if(!L?.TileLayer?.WMS)throw Error('Leaflet WMS indisponible');
  const ZoneWMS=L.TileLayer.WMS.extend({
   initialize:function(url,opts){
    L.TileLayer.WMS.prototype.initialize.call(this,url,opts);
    this._commune=null;
    this._projected=new Map();
   },
   setCommune:function(feature){
    this._commune=feature||null;
    this._projected.clear();
    if(this._map)this.redraw();
    return this;
   },
   createTile:function(coords,done){
    const canvas=document.createElement('canvas');
    canvas.width=SIZE;canvas.height=SIZE;
    if(!this._commune){
     queueMicrotask(()=>done(null,canvas));return canvas;
    }
    let polygons=this._projected.get(coords.z);
    if(!polygons){
     polygons=prep(this._commune,coords.z);
     this._projected.set(coords.z,polygons);
    }
    if(!tileIncluded(polygons,coords)){
     queueMicrotask(()=>done(null,canvas));return canvas;
    }
    const img=new Image();
    const url=this.getTileUrl(coords);
    img.onload=()=>{
     try{
      const ctx=canvas.getContext('2d');
      ctx.save();clip(ctx,polygons,coords);
      ctx.drawImage(img,0,0,SIZE,SIZE);
      ctx.restore();
      done(null,canvas);
     }catch(error){done(error,canvas)}
    };
    img.onerror=()=>done(Error('Tuile cadastrale indisponible'),canvas);
    img.src=url;
    return canvas;
   }
  });
  return new ZoneWMS('https://data.geopf.fr/wms-r/wms',{
   layers:'CADASTRALPARCELS.PARCELLAIRE_EXPRESS',styles:'',
   format:'image/png',transparent:true,version:'1.3.0',
   attribution:'Parcellaire Express (PCI) © IGN / DGFiP',
   pane:'atlasCadastre',opacity:.85,maxZoom:21,
   updateWhenIdle:true,...options
  });
 }
 // Milieu d'une section intérieure. Le centre du rectangle englobant peut
 // tomber sur le voisin ou dans une enclave. Chaque trou inverse la parité.
 function interiorPoint(geometry){
  const polygons=geometry?.type==='Polygon'?[geometry.coordinates]:geometry?.type==='MultiPolygon'?geometry.coordinates:[];
  let best=null,width=0;
  for(const rings of polygons){
   if(!rings?.[0]?.length)continue;
   let min=Infinity,max=-Infinity;
   for(const [,y] of rings[0]){min=Math.min(min,y);max=Math.max(max,y)}
   for(const share of [.5,.25,.75,.125,.875]){
    const lat=min+(max-min)*share,cuts=[];
    for(const ring of rings){
     for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [x0,y0]=ring[j],[x1,y1]=ring[i];
      if((y0>lat)!==(y1>lat))cuts.push(x0+(x1-x0)*(lat-y0)/(y1-y0));
     }
    }
    cuts.sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i+=2){
     const w=cuts[i]-cuts[i-1];
     if(w>width){width=w;best={lat,lng:(cuts[i]+cuts[i-1])/2}}
    }
   }
  }
  return best;
 }
 return {project,prep,tileBounds,tileIncluded,touchesTile,makeLayer,interiorPoint};
});
