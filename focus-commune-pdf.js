'use strict';
const PDFDocument = require('pdfkit');

const left = 43, width = 509;
const ink = '#252c39', muted = '#505c6e', accent = '#81354f', rule = '#dedee3';
const normalize = text => String(text ?? '').replace(/[\u202f\u00a0]/g, ' ').replace(/[\x00-\x1f]/g, ' ');

function generate(focus, address = '') {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({size:'A4', margin:0, autoFirstPage:false, info:{
      Title:'Focus commune - ' + focus.name, Author:'Atlas Territoires'}});
    const chunks = [];
    doc.on('data', x => chunks.push(x));
    doc.once('error', reject);
    doc.once('end', () => resolve(Buffer.concat(chunks)));
    function text(value,x,y,w,size=10,bold=false,color=ink,options={}) {
      doc.font(bold?'Helvetica-Bold':'Helvetica').fontSize(size).fillColor(color)
        .text(normalize(value),x,y,{width:w,lineGap:1,...options});
    }
    function line(y,color=rule) {
      doc.moveTo(left,y).lineTo(left+width,y).lineWidth(.65).strokeColor(color).stroke();
    }
    for (const [index, section] of focus.sections.entries()) {
      doc.addPage();
      text('ATLAS TERRITOIRES',left,34,270,11,true);
      text('ÉTUDE DE MARCHÉ  /  FOCUS COMMUNE',282,35,270,8,true,accent,{align:'right'});
      line(56,accent);
      text(focus.name+'  /  INSEE '+focus.code,left,77,width,11,true,accent);
      text(section.title,left,99,width,28,true);
      let y=135;
      if(address) {text(address,left,y,width,10);y=doc.y+4;}
      text(focus.epci ? 'Intercommunalité de comparaison : '+focus.epci : 'Comparaison intercommunale indisponible',left,y,width,9,false,muted);
      y=doc.y+13;
      const cardWidth=width/section.cards.length;
      for(const [i,card] of section.cards.entries()){
        const x=left+i*cardWidth;
        doc.rect(x,y,cardWidth-3,64).fill('#f8f2f4');
        text(card.label,x+8,y+8,cardWidth-17,8,true,muted);
        text(card.value,x+8,y+26,cardWidth-14,section.cards.length>=4?19:22,true,accent);
        text(card.period,x+8,y+49,cardWidth-15,8,false,muted);
      }
      y+=78;
      if(section.chart){
        const chart=section.chart;
        text(chart.title,left,y,width,12,true);y+=20;
        const x=year=>left+37+(width-54)*(year-2012)/11;
        const point=value=>y+68-55*(value-chart.min)/(chart.max-chart.min);
        for(const tick of [chart.min,100,chart.max]){
          doc.moveTo(x(2012),point(tick)).lineTo(x(2023),point(tick)).strokeColor(rule).lineWidth(.5).stroke();
          text(String(tick),left,point(tick)-4,29,8,false,muted,{align:'right'});
        }
        chart.series.forEach((series,j)=>{
          const color=j?'#426a83':accent;
          doc.save().lineWidth(2).strokeColor(color);
          if(j)doc.dash(4,{space:3});
          series.values.forEach((v,i)=>doc[i?'lineTo':'moveTo'](x(chart.years[i]),point(v)));
          doc.stroke().restore();
          series.values.forEach((v,i)=>doc.circle(x(chart.years[i]),point(v),2.3).fill(color));
          text(series.name,left+37+j*86,y,75,8.5,true,color);
        });
        for(const year of chart.years)text(String(year),x(year)-18,y+75,36,8,false,muted,{align:'center'});
        y+=100;
      }
      const dense=section.tables.reduce((total,t)=>total+t.rows.length,0)>=12;
      for(const group of section.tables){
        text(group.title,left,y,width,14,true);
        y=doc.y+8;
        const cols=group.columns.length,first=cols===3?249:199,other=(width-first)/(cols-1);
        function row(cells,header){
          const sizes=cells.map((_,i)=>i?other:first),fs=header?8.3:9.25;
          doc.font(header?'Helvetica-Bold':'Helvetica').fontSize(fs);
          const height=Math.max(header?22:(dense?18:21),...cells.map((v,i)=>doc.heightOfString(normalize(v),{width:sizes[i]-14,lineGap:1})+(dense?8:11)));
          if(header)doc.rect(left,y,width,height).fill('#f1f3f5');
          let x=left;
          for(let i=0;i<cols;i++){
            text(cells[i],x+6,y+5.5,sizes[i]-14,fs,header||i===cols-2&&!header&&cols>2,header?muted:ink,{align:i?'right':'left'});
            x+=sizes[i];
          }
          y+=height;line(y);
        }
        row(group.columns,true);
        for(const cells of group.rows)row(cells,false);
        y+=dense?9:17;
      }
      text(section.note,left,y,width,8.5,false,muted);
      if(doc.y>761)throw new Error('La rubrique dépasse le format A4 : '+section.title);
      line(778);
      text(section.source,left,790,width-36,7.8,false,accent,{link:focus.sourceUrl});
      text((index+1)+' / '+focus.sections.length,left+width-35,790,35,8.5,true,muted,{align:'right'});
    }
    doc.end();
  });
}
module.exports = {generate};
