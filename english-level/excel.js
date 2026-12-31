// Minimal uncompressed OOXML workbook. All user-provided text is stored as inline strings.
const utf=new TextEncoder();
const xml=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function zip(files){
 const sections=[],directory=[];let offset=0,size=0;
 const record=(...fields)=>new Uint8Array(fields.flatMap(([v,n])=>Array.from({length:n},(_,i)=>(v>>>(8*i))&255)));
 for(const [key,value] of Object.entries(files)){
  const name=utf.encode(key),data=utf.encode(value);let crc=-1;
  for(const v of data){crc^=v;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const fields=[[20,2],[0,2],[0,2],[0,2],[33,2],[~crc,4],[data.length,4],[data.length,4],[name.length,2],[0,2]];
  const local=record([0x04034b50,4],...fields);
  const meta=record([0x02014b50,4],[20,2],...fields,[0,2],[0,2],[0,2],[0,4],[offset,4]);
  sections.push(local,name,data);directory.push(meta,name);offset+=local.length+name.length+data.length;size+=meta.length+name.length;
 }
 const n=directory.length/2;
 return new Blob([...sections,...directory,record([0x06054b50,4],[0,4],[n,2],[n,2],[size,4],[offset,4],[0,2])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
export function workbook(rows){
 const sheet='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const links=(type,target)=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>';
 return zip({
 '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':links('officeDocument','xl/workbook.xml'),
 'xl/workbook.xml':'<workbook xmlns="'+sheet+'" xmlns:r="'+rel+'"><sheets><sheet name="المحاولات" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':links('worksheet','worksheets/sheet1.xml'),
 'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+sheet+'"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="3" width="36" customWidth="1"/><col min="4" max="12" width="20" customWidth="1"/></cols><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" '+(typeof v==='number'?'><v>'+v+'</v>':'t="inlineStr"><is><t>'+xml(v)+'</t></is>')+'</c>').join('')+'</row>').join('')+'</sheetData><autoFilter ref="A1:'+String.fromCharCode(64+rows[0].length)+rows.length+'"/></worksheet>'
 });
}
export function download(rows){
 const a=document.createElement('a');a.href=URL.createObjectURL(workbook(rows));a.download='English-Results.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}

