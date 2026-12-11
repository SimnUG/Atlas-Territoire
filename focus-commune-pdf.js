'use strict';

const PDFDocument=require('pdfkit');
const svgToPDF=require('svg-to-pdfkit');
const {board}=require('./public/focus-planches');
const clean=s=>String(s??'').replace(/[\u202f\u00a0]/g,' ').replace(/[\x00-\x1f]/g,' ');

function generate(focus,address=''){
  return new Promise((resolve,reject)=>{
    const doc=new PDFDocument({size:'A4',layout:'landscape',autoFirstPage:false,margin:0,
      info:{Title:'Focus commune · '+focus.name,Author:'Atlas Territoires'}});
    const chunks=[];
    doc.on('data',v=>chunks.push(v));doc.once('error',reject);doc.once('end',()=>resolve(Buffer.concat(chunks)));
    const date=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Europe/Paris'}).format(new Date());
    const total=focus.boards.length+1;
    function write(value,x,y,w,fontSize,bold=false,color='#20274f',opts={}){
      doc.font(bold?'Helvetica-Bold':'Helvetica').fontSize(fontSize).fillColor(color)
        .text(clean(value),x,y,{width:w,...opts});
    }
    function page(n){
      doc.addPage();
      const {width:w,height:h}=doc.page;
      write('Focus commune  /  '+focus.name,23,13,w-230,8,false,'#5c6378');
      write(date,w-182,13,158,8,false,'#5c6378',{align:'right'});
      doc.moveTo(23,27).lineTo(w-23,27).strokeColor('#e1e5ee').lineWidth(.5).stroke();
      write('Atlas Territoires',23,h-20,160,8,true,'#5c6378');
      write(n+' / '+total,w-85,h-20,62,8,false,'#5c6378',{align:'right'});
    }
    for(const [index,b] of focus.boards.entries()){
      page(index+1);
      const w=doc.page.width,h=doc.page.height;
      write(String(index+1).padStart(2,'0')+'   '+b.title,23,38,w-46,22,true);
      write(b.intro,23,66,w-46,9,false,'#5c6378');
      let top=doc.y+8;
      if(index===0&&address){write(address,23,top,w-46,8,false,'#5c6378');top=doc.y+6;}
      const layout=board(b,1060);
      const scale=Math.min((w-46)/layout.width,(h-top-32)/layout.height);
      const bw=layout.width*scale;
      doc.save().translate((w-bw)/2,top).scale(scale);
      svgToPDF(doc,layout.svg.replace(/[\u202f\u00a0]/g,' '),0,0,{assumePt:true,width:layout.width,height:layout.height,
        fontCallback:(_family,bold)=>bold?'Helvetica-Bold':'Helvetica'});
      doc.restore();
    }
    page(total);write('Sources et millésimes',23,46,760,22,true);
    write('Focus commune · '+focus.name+' · Insee '+focus.code,23,82,760,12);
    let y=120;
    for(const [title,url] of focus.sourceLinks){
      write(title,23,y,790,12,true);y=doc.y+4;
      write(url,23,y,790,9,false,'#344e94',{link:url,underline:true});y=doc.y+19;
    }
    write('Licence Ouverte 2.0. Un tiret indique une valeur non diffusée ou un calcul sans dénominateur.',23,y+5,785,10,false,'#5c6378');
    doc.end();
  });
}
module.exports={generate};
