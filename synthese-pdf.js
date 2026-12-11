'use strict';
/* Export PDF direct, pages A4 stabilisées — mêmes données officielles
 * que l'export DOCX. La mise en page ne dépend pas du moteur de Word.
 */
const PDFDocument=require('pdfkit');
const {validate,imageData}=require('./synthese-word');
const W=595.28,H=841.89,M=44,INNER=W-2*M;
const TEXT='#283247',PINK='#E84C66',MUTED='#6E7789';
const safe=(v,n=250)=>String(v??'').replace(/[\x00-\x1f]/g,'').trim().slice(0,n);
// Protection côté serveur : les parties « Familles et ménages »,
// « Emploi et activité », « Salaires nets » et « Revenus disponibles »
// du PDF ne doivent contenir que des tableaux et leurs sources,
// même lorsqu'un navigateur ancien envoie des images. Ni le Word,
// ni la note de synthèse ne passent par ce filtre.
function pdfContentForGroup(group,part){
 const title=String(group?.title||'').trim();
 if(!(/^(?:familles\s+et\s+m[ée]nages|emploi\s+et\s+activit[ée]|salaires?\s+nets?|revenus\s+disponibles)$/i.test(title)))return part;
 return {
  ...part,
  images:[],
  paragraphs:(part.paragraphs||[]).filter(p=>
   /^(sources?|références?)\s*:/i.test(String(p||'').trim()))
 };
}
function generate(input,omissions=[]){
 const data=validate(input);
 return new Promise((resolve,reject)=>{
  const doc=new PDFDocument({size:'A4',margin:M,compress:true,
   info:{Title:'ATLAS Territoires — Synthèse des données',
    Author:'ATLAS Territoires',Subject:'Rapport territorial'}});
  const chunks=[];doc.on('data',x=>chunks.push(x));
  doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
  let number=0;
  function pageFooter(){
   doc.save().font('Helvetica').fontSize(8).fillColor(MUTED)
    .text('ATLAS TERRITOIRES — Synthèse des données',M,H-M-18,{width:INNER,align:'left',lineBreak:false})
    .text('Page '+number,M,H-M-18,{width:INNER,align:'right',lineBreak:false}).restore();
  }
  doc.on('pageAdded',()=>{number++;});
  number=1;
  function nextPage(){pageFooter();doc.addPage();}
  const full=Symbol('page pleine');let limit=H-M-64,imageLimit=350;
  function room(h){
   if(doc.y+h>limit)throw full;
  }
  function body(text,size=9,color=TEXT){
   if(!text)return;
   doc.font('Helvetica').fontSize(size);
   const h=Math.max(14,doc.heightOfString(text,{width:INNER,align:'left',lineGap:2})+6);
   room(Math.min(h,H-2*M-40));
   doc.fillColor(color).text(text,M,doc.y,{width:INNER,height:Math.max(1,limit-doc.y),align:'left',lineGap:2});
   doc.moveDown(.45);
  }
  function heading(text,level){
   const h=level===1?32:25;
   room(h+18);
   doc.font(level===1?'Helvetica-Bold':'Helvetica-Bold')
    .fontSize(level===1?15:11).fillColor(level===1?PINK:TEXT)
    .text(text,M,doc.y,{width:INNER,continued:false});
   doc.moveDown(level===1?.7:.45);
  }
  function imagePair(images){
   if(!images.length)return;
   const wide=images.length===1&&images[0]?.fullWidth===true;
   const cols=wide?1:images.length===1?1:2,gap=12;
   const area=(INNER-gap*(cols-1))/cols;
   const sizes=images.map(im=>{
    const i=imageData(im);if(!i)return null;
    const maxHeight=wide&&Number.isFinite(Number(im.maxHeight))?Math.min(600,Math.max(120,Number(im.maxHeight))):(wide?330:196);
    const scale=Math.min(area/i.width,maxHeight/i.height,imageLimit/i.height,1.3);
    return {image:i,width:i.width*scale,height:i.height*scale};
   });
   const rowH=Math.max(0,...sizes.filter(Boolean).map(x=>x.height));
   if(rowH===0)return;
   room(rowH+17);
   const top=doc.y;
   for(let i=0;i<sizes.length;i++){
    const it=sizes[i];if(!it)continue;
    const x=M+i*(area+gap)+(area-it.width)/2;
    try{doc.image(it.image.data,x,top,{width:it.width,height:it.height})}
    catch(e){doc.font('Helvetica').fontSize(8).fillColor(MUTED).text('Graphique non rendu : '+e.message,x,top,{width:area})}
   }
   doc.y=top+rowH+14;
  }
  function table(rows){
   const items=rows.filter(r=>Array.isArray(r)&&r.length>0&&r.length<=12);
   if(!items.length)return;
   const cols=Math.max(...items.map(r=>r.length));
   const width=INNER/cols,pad=4,fontSize=cols>6?6.3:8;
   let head=items[0];
   function line(cells,index,isHeader=false){
    doc.font(isHeader?'Helvetica-Bold':'Helvetica').fontSize(fontSize);
    const normalized=Array.from({length:cols},(_,i)=>safe(cells[i]??'',260));
    const heights=normalized.map(t=>doc.heightOfString(t,{width:width-2*pad,lineGap:1}));
    const h=Math.max(19,...heights.map(x=>x+2*pad));
    room(h);
    const y=doc.y;
    if(isHeader){doc.rect(M,y,INNER,h).fill('#F0F2F6')}
    doc.font(isHeader?'Helvetica-Bold':'Helvetica').fontSize(fontSize).fillColor(TEXT);
    for(let i=0;i<cols;i++){
     if(i)doc.moveTo(M+i*width,y).lineTo(M+i*width,y+h).strokeColor('#E6E9EE').lineWidth(.5).stroke();
     doc.text(normalized[i],M+i*width+pad,y+pad,
      {width:width-2*pad,height:h-2*pad,lineGap:1,ellipsis:true});
    }
    doc.moveTo(M,y+h).lineTo(M+INNER,y+h).strokeColor('#E6E9EE').lineWidth(.5).stroke();
    doc.y=y+h;
   }
   items.forEach((row,i)=>line(row,i,i===0));
   doc.moveDown(.9);
  }
  for(const [gi,g] of data.groups.entries()){
   if(gi)nextPage();
   limit=H-M-66;
   doc.font('Helvetica-Bold').fontSize(9).fillColor(MUTED)
    .text('ATLAS TERRITOIRES  /  SYNTHÈSE DES DONNÉES',M,M);
   body(safe(data.address||data.commune,160)+' · INSEE '+data.code_insee,9);
   heading((gi+1)+'. '+safe(g.title,170),1);
   const omitted=[];
   const top=doc.y,available=limit-top;
   for(const [pi,originalPart] of g.parts.entries()){
    limit=top+(pi+1)*available/g.parts.length;
    const imageCount=originalPart.images?.length||0;
    imageLimit=Math.max(32,(limit-doc.y-60)/Math.max(1,imageCount)-15);
    try{
    const part=pdfContentForGroup(g,originalPart);
    heading((gi+1)+'.'+(pi+1)+' '+safe(part.title,240),2);
    // Les autres rubriques conservent leurs graphiques et leur mise en page.
    // Les quatre rubriques configurées conservent uniquement leurs tableaux chiffrés.
    for(let i=0;i<part.images.length;){
     if(part.images[i]?.fullWidth){
      imagePair([part.images[i]]);
      i++;
     }else{
      const second=part.images[i+1];
      imagePair(second?.fullWidth?[part.images[i]]:part.images.slice(i,i+2));
      i+=second?.fullWidth?1:2;
     }
    }
    for(const t of part.tables||[])table(t.rows);
    for(const paragraph of part.paragraphs){
     const value=safe(paragraph,36000);
     if(/^(sources?|références?)\s*:/i.test(value)){
      // Petite légende des sources : taille ajustée à la largeur A4.
      // Aucun texte de source n'est supprimé.
      let fontsize=7;
      doc.font('Helvetica-Oblique');
      while(fontsize>4.5&&doc.fontSize(fontsize).widthOfString(value)>INNER)fontsize-=0.5;
      room(15);
      doc.fillColor(MUTED).fontSize(fontsize).text(value,M,doc.y,{
       width:INNER,lineBreak:false,ellipsis:false
      });
      doc.moveDown(.4);
     }else body(value);
    }
    if(!part.images.length&&!(part.tables||[]).length&&!part.paragraphs.length)
     body('Données officielles non disponibles pour cette sous-partie.',8,MUTED);
    }catch(error){
     if(error!==full)throw error;
     omitted.push(originalPart.title);
    }
   }
   if(omitted.length){
    omissions.push(g.title);
    doc.font('Helvetica-Oblique').fontSize(8).fillColor(MUTED)
     .text('Présentation abrégée : '+omitted.join(', ')+'. Détail disponible dans le Word.',M,H-M-56,
       {width:INNER,height:28,ellipsis:true});
   }
  }
  pageFooter();
  doc.end();
 });
}
module.exports={generate,pdfContentForGroup};
