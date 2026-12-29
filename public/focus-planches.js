'use strict';
// Le navigateur et l'export PDF dessinent les mêmes planches à partir du même modèle.
(function(root) {
  const C={ink:'#412023',muted:'#6c5147',pink:'#a13617',blue:'#88590b',pale:'#dfc8b0',line:'#e6e1da',bg:'#f8f6f3',green:'#415426',red:'#8c402b'};
  const palette=['#714905','#e2cbb2','#be7485','#90485a'];
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const tag=(name,attrs,children='')=>'<'+name+' '+Object.entries(attrs).map(([k,v])=>k+'="'+esc(v)+'"').join(' ')+'>'+children+'</'+name+'>';
  const rounded=(x,y,w,h,fill,stroke='none',r=8)=>tag('rect',{x,y,width:Math.max(w,0),height:Math.max(h,0),rx:r,fill,stroke,'stroke-width':0.9});
  const label=(s,x,y,fs=12,bold=false,color=C.ink,anchor='start')=>tag('text',{x,y,'font-family':'Helvetica, Arial, sans-serif','font-size':fs,'font-weight':bold?'bold':'normal',fill:color,'text-anchor':anchor},esc(s));
  const pct=v=>Number.isFinite(v)?v.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1})+' %':'—';
  const numeric=v=>Number.isFinite(v)?v.toLocaleString('fr-FR',{maximumFractionDigits:0}):'—';
  // Largeurs Adobe Helvetica (millièmes de cadratin) pour les caractères imprimables.
  const widths=[[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584]];
  function width(s,fs,bold=false){
    return [...String(s)].reduce((total,c)=>{
      const normalized=({'œ':'w','Œ':'W','’':"'",' ':' ',' ':' ','–':'n','—':'M','€':'0','−':'+'})[c]||c.normalize('NFD')[0];
      const index=normalized.charCodeAt(0)-32;
      return total+((bold?widths[1]:widths[0])[index]||600);
    },0)*fs/1000;
  }
  function lines(s,w,fs,bold=false){
    const words=String(s).trim().split(/ +/),out=[];let line='';
    for(const word of words){
      const combined=line?line+' '+word:word;
      if(line&&width(combined,fs,bold)>w-2){out.push(line);line=word;}else line=combined;
    }
    if(line)out.push(line);
    return out;
  }
  function paragraph(s,x,y,w,fs=12,bold=false,color=C.muted){
    const rows=lines(s,w,fs,bold),step=fs*1.35;
    return {svg:rows.map((r,i)=>label(r,x,y+fs+i*step,fs,bold,color)).join(''),h:rows.length*step};
  }
  function renderBlock(b,w){
    let out='';
    if(b.type==='text')return paragraph(b.value,0,0,w);
    if(b.type==='note'){
      const [bg,ink]=b.tone==='pink'?['#f7f4ee',C.pink]:b.tone==='amber'?['#faf7f2','#825112']:['#f8f5f0','#6e4500'];
      const body=paragraph(b.value,12,25,w-24,12,false,C.ink),h=body.h+37;
      return {svg:rounded(0,0,w,h,bg,'none',12)+label(b.label.toLocaleUpperCase('fr-FR'),12,17,10,true,ink)+body.svg,h};
    }
    if(b.type==='metrics'){
      const count=Math.max(1,Math.min(b.columns,Math.floor(w/90)||1)),gap=5,cw=(w-(count-1)*gap)/count;
      let y=0;
      for(let pos=0;pos<b.items.length;pos+=count){
        const slice=b.items.slice(pos,pos+count);
        const cards=slice.map((m,i)=>{
          const x=i*(cw+gap),inner=cw-14;
          const fs=Math.min(23,Math.max(11,23*inner/Math.max(1,width(m.value,23,true))));
          let svg=label(m.value,x+7,y+25,fs,true,C.ink),dy=32;
          const title=paragraph(m.label,x+7,y+dy,inner,11,true,C.muted);dy+=title.h+3;svg+=title.svg;
          if(m.detail){const d=paragraph(m.detail,x+7,y+dy,inner,10,false,C.muted);dy+=d.h+3;svg+=d.svg;}
          if(m.change){const d=paragraph(m.change,x+7,y+dy,inner,10,true,m.change[0]==='-'?C.red:m.change[0]==='+'?C.green:C.ink);dy+=d.h;svg+=d.svg;}
          return {x,svg,h:dy+7};
        });
        const height=Math.max(...cards.map(c=>c.h));
        for(const c of cards)out+=rounded(c.x,y,cw,height,C.bg,C.line,6)+c.svg;
        y+=height+gap;
      }
      return {svg:out,h:y-gap};
    }
    if(b.type==='hist'){
      const top=25,graphH=61,base=top+graphH,max=Math.max(0,...b.values.filter(Number.isFinite));
      const slot=Math.min(74,w/b.values.length),start=(w-slot*b.values.length)/2;
      for(let i=0;i<b.values.length;i++){
        const val=b.values[i],x=start+slot*(i+.5),bw=slot*.62,bar=max&&Number.isFinite(val)?val/max*graphH:0;
        out+=rounded(x-bw/2,base-bar,bw,bar,i===b.values.length-1?C.blue:C.pale,'none',2);
        out+=label(numeric(val),x,base-bar-5,12,true,C.ink,'middle')+label(b.labels[i],x,base+15,11,false,C.muted,'middle');
      }
      if(b.label)out+=label(b.label,w/2,base+33,11,false,C.muted,'middle');
      return {svg:out,h:base+(b.label?38:20)};
    }
    if(b.type==='values'||b.type==='bars'){
      const changes=b.type==='bars'&&b.items.some(i=>i.change),right=changes?99:55;
      const labelW=b.type==='values'?w-88:Math.max(61,Math.min(w*.44,w-right-31));
      const barW=Math.max(1,w-labelW-right-8),max=Math.max(1,...b.items.map(i=>Number.isFinite(i.value)?i.value:0));
      let y=0;
      for(const i of b.items){
        const txt=paragraph(i.label,0,y+3,labelW-3,11,false,C.ink),h=Math.max(23,txt.h+8),mid=y+h/2;
        out+=txt.svg;
        if(b.type==='bars'){
          out+=rounded(labelW+3,mid-3,barW,6,'#f6f2ed','none',3);
          if(Number.isFinite(i.value))out+=rounded(labelW+3,mid-3,barW*i.value/max,6,C.ink,'none',3);
          out+=label(pct(i.value),changes?w-51:w,mid+4,11,true,C.ink,'end');
          if(changes)out+=label(i.change||'—',w,mid+4,10,true,String(i.change).startsWith('-')?C.red:String(i.change).startsWith('+')?C.green:C.ink,'end');
        }else out+=label(i.value,w,mid+4,12,true,C.ink,'end');
        y+=h;
      }
      return {svg:out,h:y};
    }
    if(b.type==='twobars'){
      if(w<365){
        let y=0;
        for(const g of b.groups){out+=label(g.label,0,y+12,12,true);const z=renderBlock({type:'bars',items:g.items},w);out+=group(0,y+18,z.svg);y+=z.h+24;}
        return {svg:out,h:y-6};
      }
      const cw=(w-14)/2,heights=[];
      b.groups.forEach((g,i)=>{const a=renderBlock({type:'bars',items:g.items},cw);out+=label(g.label,i*(cw+14),12,12,true)+group(i*(cw+14),18,a.svg);heights.push(a.h);});
      return {svg:out,h:18+Math.max(...heights)};
    }
    if(b.type==='ring'||b.type==='stack'){
      const stack=b.type==='stack',rad=Math.min(35,w*.11),cx=rad+3,cy=rad+5;
      const left=stack?0:rad*2+16,top=stack?24:0;
      let turn=0,y=top;
      if(stack)out+=rounded(0,1,w,13,'#f6f2ed','none',4);
      else out+=tag('circle',{cx,cy,r:rad*.73,fill:'none',stroke:'#f6f2ed','stroke-width':rad*.49});
      for(const [index,i] of b.items.entries()){
        const color=palette[index%palette.length],f=Number.isFinite(i.value)?i.value/100:0;
        if(stack&&f>0)out+=rounded(w*turn,1,w*f,13,color,'none',0);
        if(!stack&&f>0){
          const rr=rad*.73;
          if(f>=.999999)out+=tag('circle',{cx,cy,r:rr,fill:'none',stroke:color,'stroke-width':rad*.49});
          else {
            const point=t=>[cx+rr*Math.cos(t*2*Math.PI-Math.PI/2),cy+rr*Math.sin(t*2*Math.PI-Math.PI/2)].join(' ');
            out+=tag('path',{d:'M '+point(turn)+' A '+rr+' '+rr+' 0 '+(f>.5?1:0)+' 1 '+point(turn+f),stroke:color,'stroke-width':rad*.49,fill:'none'});
          }
        }
        const detail=[pct(i.value),i.count!=null?'('+numericIfNumber(i.count)+')':'',i.change||''].filter(Boolean).join(' · ');
        const d=paragraph(i.label+'  '+detail,left+11,y,w-left-12,11,false,C.ink);
        out+=rounded(left,y+4,7,7,color,'none',3)+d.svg;y+=d.h+6;turn+=f;
      }
      return {svg:out,h:Math.max(y,stack?0:cy+rad+2)};
    }
    throw Error('Bloc graphique inconnu');
  }
  const numericIfNumber=v=>typeof v==='number'?numeric(v):v;
  const group=(x,y,svg)=>tag('g',{transform:'translate('+x+' '+y+')'},svg);
  function drawPanel(p,w){
    const pad=12;let y=pad,out='';
    if(p.title){const h=paragraph(p.title,pad+8,y,w-pad*2-8,15,true,C.ink);out+=rounded(pad,y+4,3,12,C.pink,'none',1)+h.svg;y+=h.h+9;}
    for(const b of p.blocks){const r=renderBlock(b,w-2*pad);out+=group(pad,y,r.svg);y+=r.h+8;}
    const h=y+pad-8;
    return {svg:rounded(.5,.5,w-1,h-1,'#ffffff',C.line,12)+out,h};
  }
  function board(data,width=1100){
    const gap=10,mobile=width<690;let y=1,body='';
    for(const row of data.rows){
      // Les six cartes de synthèse passent à deux colonnes sur petit écran.
      const groups=mobile ? (row.length===6?Array.from({length:3},(_,i)=>row.slice(i*2,i*2+2)):row.map(c=>[c])) : [row];
      for(const cols of groups){
        const units=cols.reduce((a,b)=>a+b.width,0),available=width-2-gap*(cols.length-1);
        let x=1,bottom=y;
        for(const c of cols){
          const w=available*c.width/units;let dy=y;
          for(const p of c.panels){const d=drawPanel(p,w);body+=group(x,dy,d.svg);dy+=d.h+gap;}
          bottom=Math.max(bottom,dy-gap);x+=w+gap;
        }
        y=bottom+gap;
      }
    }
    const height=y-gap+1;
    return {width,height,svg:tag('svg',{xmlns:'http://www.w3.org/2000/svg',viewBox:'0 0 '+width+' '+height,width,height,role:'group','aria-label':data.title},tag('title',{},esc(data.title))+body)};
  }
  const api={board};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.AtlasFocusPlanches=api;
})(typeof window==='undefined'?null:window);
