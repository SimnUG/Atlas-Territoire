'use strict';
/* Export A4 fixe, tableaux Word éditables, graphiques en images conservées.
 * Aucun indicateur simulé ; mêmes valeurs pour DOCX et PDF.
 */
const {
 Document,Packer,Paragraph,TextRun,HeadingLevel,ImageRun,AlignmentType,
 Table,TableRow,TableCell,WidthType,TableLayoutType,BorderStyle,
 VerticalAlign,ShadingType
}=require('docx');
const MAX_PARTS=120,MAX_IMG=180,MAX_PARA=36000;
const PAGE_WIDTH=11906,PAGE_HEIGHT=16838;
const MARGIN=850,CONTENT_WIDTH=PAGE_WIDTH-2*MARGIN;
const TEXT_COLOR='273246',ACCENT='E84C66',PALE='F3F5F9';
const string=(v,n=250)=>String(v??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').trim().slice(0,n);
function validate(data){
 if(!data||typeof data!=='object'||!Array.isArray(data.groups)||!data.groups.length)throw Error('Aucune rubrique sélectionnée');
 let parts=0,images=0;
 for(const g of data.groups){
  if(!g||!Array.isArray(g.parts))throw Error('Structure des sous-parties invalide');
  parts+=g.parts.length;
  for(const p of g.parts){
   if(!Array.isArray(p.paragraphs)||!Array.isArray(p.images)||p.tables!=null&&!Array.isArray(p.tables))throw Error('Contenu Word invalide');
   if(p.paragraphs.length>1000||p.images.length>24||(p.tables||[]).length>20)throw Error('Une partie dépasse la limite de sécurité');
   images+=p.images.length;
   for(const table of p.tables||[]){
    if(!Array.isArray(table?.rows)||table.rows.length>1500)throw Error('Tableau de synthèse invalide');
   }
  }
 }
 if(parts>MAX_PARTS||images>MAX_IMG)throw Error('Document trop volumineux pour cet hébergement');
 return data;
}
function imageData(img){
 if(!img?.png||typeof img.png!=='string')return null;
 if(!/^[A-Za-z0-9+/=]+$/.test(img.png)||img.png.length>2400000)throw Error('Image de graphique invalide ou trop volumineuse');
 const data=Buffer.from(img.png,'base64');
 if(data.length<8||data.toString('hex',0,8)!=='89504e470d0a1a0a')throw Error('Le graphique doit être au format PNG');
 const width=Math.max(1,Number(img.width)||460),height=Math.max(1,Number(img.height)||180);
 return {data,width,height};
}
function wordImage(img,maxWidth){
 const source=imageData(img);if(!source)return null;
 const width=Math.min(maxWidth,source.width);
 return new ImageRun({
  type:'png',data:source.data,
  transformation:{width:Math.round(width),height:Math.max(1,Math.round(width*source.height/source.width))},
  altText:{title:'Graphique Atlas Territoires',
   description:'Graphique représentant les données officielles de la rubrique sélectionnée',
   name:'Graphique'}
 });
}
const borders={top:{style:BorderStyle.NONE},bottom:{style:BorderStyle.NONE},
 left:{style:BorderStyle.NONE},right:{style:BorderStyle.NONE},
 insideHorizontal:{style:BorderStyle.NONE},insideVertical:{style:BorderStyle.NONE}};
function chartRow(imgs){
 const cellWidth=Math.floor(CONTENT_WIDTH/2);
 const cells=imgs.map(img=>{
  const run=wordImage(img,218);
  return new TableCell({
   width:{size:cellWidth,type:WidthType.DXA},verticalAlign:VerticalAlign.CENTER,
   margins:{top:80,bottom:80,left:50,right:50},
   borders,
   children:[new Paragraph({alignment:AlignmentType.CENTER,
    spacing:{before:0,after:0},keepLines:true,
    children:run?[run]:[new TextRun('Graphique indisponible')]})]
  });
 });
 while(cells.length<2)cells.push(new TableCell({
  width:{size:cellWidth,type:WidthType.DXA},borders,
  children:[new Paragraph('')]
 }));
 return new Table({
  width:{size:CONTENT_WIDTH,type:WidthType.DXA},
  columnWidths:[cellWidth,CONTENT_WIDTH-cellWidth],
  layout:TableLayoutType.FIXED,borders,
  rows:[new TableRow({cantSplit:true,children:cells})]
 });
}
function dataTable(table){
 const source=table.rows.filter(row=>Array.isArray(row)&&row.length>0&&row.length<=12);
 if(!source.length)return null;
 const cols=Math.max(...source.map(row=>row.length));
 const base=Math.floor(CONTENT_WIDTH/cols);
 const columnWidths=Array.from({length:cols},(_,i)=>i===cols-1?CONTENT_WIDTH-base*(cols-1):base);
 const rows=source.map((cells,index)=>new TableRow({
  cantSplit:true,
  tableHeader:index===0,
  children:Array.from({length:cols},(_,c)=>new TableCell({
   width:{size:columnWidths[c],type:WidthType.DXA},
   verticalAlign:VerticalAlign.CENTER,
   shading:index===0?{fill:PALE,type:ShadingType.CLEAR}:undefined,
   margins:{top:65,bottom:65,left:90,right:80},
   children:[new Paragraph({spacing:{after:0},keepLines:true,children:[
    new TextRun({text:string(cells[c]??'',270),bold:index===0,size:cols>6?14:16,color:TEXT_COLOR})
   ]})]
  }))
 }));
 return new Table({
  width:{size:CONTENT_WIDTH,type:WidthType.DXA},
  columnWidths,layout:TableLayoutType.FIXED,rows
 });
}
function docChildren(data){
 const address=string(data.address,240),city=string(data.commune,110),code=string(data.code_insee,10);
 const content=[
  new Paragraph({text:'ATLAS TERRITOIRES',style:'Subtitle',alignment:AlignmentType.CENTER,
   spacing:{after:150}}),
  new Paragraph({text:'SYNTHÈSE DES DONNÉES',heading:HeadingLevel.TITLE,
   alignment:AlignmentType.CENTER,spacing:{after:210}}),
  new Paragraph({text:address||city||'Étude territoriale',
   alignment:AlignmentType.CENTER,spacing:{after:90}}),
  new Paragraph({text:code?'Commune INSEE : '+code:'',alignment:AlignmentType.CENTER,spacing:{after:280}})
 ];
 for(const [gi,g] of data.groups.entries()){
  content.push(new Paragraph({text:(gi+1)+'. '+string(g.title,170),
   heading:HeadingLevel.HEADING_1,spacing:{before:330,after:160},keepWithNext:true,keepLines:true}));
  for(const [pi,part] of g.parts.entries()){
   content.push(new Paragraph({text:(gi+1)+'.'+(pi+1)+' '+string(part.title,240),
    heading:HeadingLevel.HEADING_2,spacing:{before:220,after:130},
    keepWithNext:true,keepLines:true}));
   let hasContent=false;
   for(const paragraph of part.paragraphs){
    const value=string(paragraph,MAX_PARA);if(!value)continue;
    hasContent=true;
    const isSource=/^(sources?|références?)\s*:/i.test(value);
    // Sources en légende compacte (demi-points Word), conçues pour
    // tenir sur une seule ligne A4 pour les mentions usuelles.
    const sourceSize=value.length>170?10:value.length>115?11:13;
    content.push(new Paragraph({children:[new TextRun({
     text:value,size:isSource?sourceSize:18,
     color:isSource?'687386':TEXT_COLOR,italics:isSource
    })],keepLines:true,spacing:{after:isSource?55:100}}));
   }
   // Les graphiques sont insérés AVANT le tableau de valeurs. Deux courbes
   // apparentées restent côte à côte dans une ligne Word non fractionnable.
   for(let i=0;i<part.images.length;i+=2){
    content.push(chartRow(part.images.slice(i,i+2)));
    content.push(new Paragraph({text:'',spacing:{after:90}}));
    hasContent=true;
   }
   for(const source of part.tables||[]){
    const table=dataTable(source);
    if(!table)continue;
    content.push(table,new Paragraph({text:'',spacing:{after:135}}));
    hasContent=true;
   }
   if(!hasContent)content.push(new Paragraph({
    text:'Données officielles non disponibles pour cette sous-partie.',italics:true
   }));
  }
 }
 content.push(new Paragraph({
  children:[new TextRun({text:'Sources : ATLAS Territoires et référentiels publics indiqués dans chaque section.',
   size:12,color:'687386',italics:true})],
  spacing:{before:220,after:60},keepLines:true
 }));
 return content;
}
async function generate(input){
 const data=validate(input);
 const doc=new Document({
  creator:'ATLAS Territoires',
  title:'Synthèse des données — '+(string(data.commune,110)||string(data.code_insee,10)),
  description:'Synthèse A4 des données sélectionnées dans ATLAS Territoires',
  sections:[{
   properties:{page:{size:{width:PAGE_WIDTH,height:PAGE_HEIGHT},
    margin:{top:MARGIN,right:MARGIN,bottom:MARGIN,left:MARGIN}}},
   children:docChildren(data)
  }],
  styles:{default:{document:{run:{font:'Aptos',size:19,color:TEXT_COLOR},
   paragraph:{spacing:{after:85}}}}}
 });
 return Packer.toBuffer(doc);
}
module.exports={generate,validate,imageData,PAGE_WIDTH,PAGE_HEIGHT,CONTENT_WIDTH};
