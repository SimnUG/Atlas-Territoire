'use strict';
/* Export Excel .xlsx autonome (OOXML ZIP non compressé, aucune dépendance externe).
 * Chaque champ est exporté comme texte : téléphones et contenus ne deviennent pas formules.
 */
(()=>{
 const encoder=new TextEncoder();
 const text=s=>String(s==null?'':s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
 const xml=s=>text(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
 const letters=n=>{let s='';for(let v=n+1;v;v=Math.floor((v-1)/26))s=String.fromCharCode(65+(v-1)%26)+s;return s};
 const widths=[28,33,25,15,34,36,21,65,21];
 const columns=['Nom et prénom','Organisation','Commune','Département','Catégorie professionnelle','E-mail','Téléphone','Information','Photo disponible'];
 function sheet(rows){
  const maxRow=rows.length;
  const header='<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
  const cols='<cols>'+widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols>';
  const data=rows.map((row,i)=>{
   const cells=row.map((value,j)=>'<c r="'+letters(j)+(i+1)+'" s="'+(i===0?1:2)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>').join('');
   return '<row r="'+(i+1)+'"'+(i===0?' ht="26" customHeight="1"':'')+'>'+cells+'</row>';
  }).join('');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
   '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+
   '<dimension ref="A1:I'+maxRow+'"/>'+header+cols+'<sheetData>'+data+'</sheetData>'+
   '<autoFilter ref="A1:I'+maxRow+'"/></worksheet>';
 }
 function styles(){
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
   '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+
   '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>'+
   '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF283749"/><bgColor indexed="64"/></patternFill></fill></fills>'+
   '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'+
   '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
   '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+
   '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'+
   '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs>'+
   '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 }
 let crcTable=null;
 function crc(bytes){
  if(!crcTable){
   crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=(c&1)?0xEDB88320^(c>>>1):c>>>1;return c>>>0});
  }
  let x=0xFFFFFFFF;
  for(let i=0;i<bytes.length;i++)x=crcTable[(x^bytes[i])&255]^(x>>>8);
  return (x^0xFFFFFFFF)>>>0;
 }
 function pack(files){
  let offset=0;const segments=[],records=[];
  const append=part=>{segments.push(part);offset+=part.length};
  const u16=(view,pos,num)=>view.setUint16(pos,num,true);
  const u32=(view,pos,num)=>view.setUint32(pos,num>>>0,true);
  for(const [name,content] of files){
   const file=encoder.encode(content),filename=encoder.encode(name);
   const sum=crc(file),start=offset;
   const local=new Uint8Array(30+filename.length),h=new DataView(local.buffer);
   u32(h,0,0x04034b50);u16(h,4,20);u16(h,6,0x0800);u16(h,8,0);
   u16(h,10,0);u16(h,12,0);u32(h,14,sum);u32(h,18,file.length);u32(h,22,file.length);
   u16(h,26,filename.length);u16(h,28,0);local.set(filename,30);
   append(local);append(file);
   records.push({filename,sum,size:file.length,start});
  }
  const centralStart=offset;
  for(const item of records){
   const central=new Uint8Array(46+item.filename.length),h=new DataView(central.buffer);
   u32(h,0,0x02014b50);u16(h,4,20);u16(h,6,20);u16(h,8,0x0800);
   u16(h,10,0);u16(h,12,0);u16(h,14,0);u32(h,16,item.sum);
   u32(h,20,item.size);u32(h,24,item.size);u16(h,28,item.filename.length);
   u16(h,30,0);u16(h,32,0);u16(h,34,0);u16(h,36,0);u32(h,38,0);u32(h,42,item.start);
   central.set(item.filename,46);append(central);
  }
  const centralSize=offset-centralStart;
  const end=new Uint8Array(22),view=new DataView(end.buffer);
  u32(view,0,0x06054b50);u16(view,4,0);u16(view,6,0);
  u16(view,8,records.length);u16(view,10,records.length);
  u32(view,12,centralSize);u32(view,16,centralStart);u16(view,20,0);
  append(end);
  return new Blob(segments,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
 }
 function download(contacts){
  if(!Array.isArray(contacts))throw Error('Contacts non disponibles');
  if(contacts.length>50000)throw Error('Export limité à 50 000 contacts');
  const data=contacts.map(c=>[
   c.nom||'',c.organisation||'',c.commune||'',c.departement||'',
   c.categorie_label||c.categorie||'',c.email||'',c.telephone||'',c.information||'',
   c.photo?'Oui':'Non'
  ]);
  const files=[
   ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
   ['_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
   ['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Contacts" sheetId="1" r:id="rId1"/></sheets></workbook>'],
   ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
   ['xl/styles.xml',styles()],
   ['xl/worksheets/sheet1.xml',sheet([columns,...data])]
  ];
  const url=URL.createObjectURL(pack(files));
  const link=document.createElement('a');
  const date=new Date().toISOString().slice(0,10);
  link.href=url;link.download='Atlas-Contacts-'+date+'.xlsx';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 window.AtlasContactsExcel={download};
})();
