import {validMoodboardMedia} from './workspace-moodboard-media-content';
import sharp from 'sharp';
import {inflateRawSync} from 'node:zlib';
import {TEAM_FILE_MAX_BYTES,teamFileType} from './work-team-files';
import {teamDocumentFormat} from './work-team-document-types';
import {validateTeamDocumentContent} from './work-team-document-content';

type XMLRecord={tag:string;attributes:Record<string,string>};
/** Strict, flat OOXML metadata only. No DTD, entity resolver or generic XML execution. */
function metadataXML(bytes:Buffer,root:string,allowed:string[],namespace:string):XMLRecord[]|null {
 if(bytes.length>1024*1024)return null;
 let text:string;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return null;}
 text=text.replace(/^\uFEFF/,'').replace(/^\s*<\?xml\s+[^?]{0,200}\?>/,'');
 const pieces:string[]=[];let commentAt=0;
 for(;;){const start=text.indexOf('<!--',commentAt);if(start<0){pieces.push(text.slice(commentAt));break;}const end=text.indexOf('-->',start+4);if(end<0)return null;pieces.push(text.slice(commentAt,start));commentAt=end+3;}
 text=pieces.join('');
 if(/<!|<\?/.test(text))return null;
 const entity=(raw:string)=>{
  if(/&(?!(?:amp|lt|gt|quot|apos|#x[0-9a-fA-F]+|#[0-9]+);)/.test(raw))return null;
  try{return raw.replace(/&([^;]+);/g,(_all,name:string)=>{
   const known:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
   if(name in known)return known[name];
   const n=name.startsWith('#x')?parseInt(name.slice(2),16):parseInt(name.slice(1),10);
   if(!Number.isInteger(n)||n<32||n>0x10ffff||(n>=0xd800&&n<=0xdfff))throw new Error();return String.fromCodePoint(n);
  });}catch{return null;}
 };
 const tag=/<([^<>]+)>/g,stack:string[]=[],records:XMLRecord[]=[];let at=0,seen=false,closed=false,match:RegExpExecArray|null;
 while((match=tag.exec(text))) {
  if(text.slice(at,match.index).trim())return null;at=tag.lastIndex;
  const body=match[1];
  if(body.startsWith('/')){const close=/^\/([A-Za-z_][\w:.-]*)\s*$/.exec(body);if(!close||stack.pop()!==close[1])return null;if(!stack.length)closed=true;continue;}
  const trimmed=body.trimEnd(),selfClosing=trimmed.endsWith('/'),raw=selfClosing?trimmed.slice(0,-1).trimEnd():trimmed;
  const open=/^([A-Za-z_][\w:.-]*)(?=\s|$)/.exec(raw);if(!open||closed)return null;
  const name=open[1],local=name.split(':').at(-1)!,attrs:Record<string,string>={},attributes=raw.slice(name.length);
  const attr=/\s+([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/gy;let offset=0,value:RegExpExecArray|null;
  while((value=attr.exec(attributes))){if(value.index!==offset||value[1] in attrs)return null;offset=attr.lastIndex;const decoded=entity(value[2]??value[3]);if(decoded===null)return null;attrs[value[1]]=decoded;}
  if(attributes.slice(offset).trim())return null;
  if(!stack.length){const prefix=name.includes(':')?name.split(':')[0]:null;if(seen||local!==root||attrs[prefix?'xmlns:'+prefix:'xmlns']!==namespace)return null;seen=true;}
  else {if(stack.length!==1||!allowed.includes(local))return null;records.push({tag:local,attributes:attrs});}
  if(!selfClosing)stack.push(name);else if(!stack.length)closed=true;
 }
 return seen&&closed&&!stack.length&&!text.slice(at).trim()?records:null;
}
/** Inspect a bounded ZIP catalogue; decompress only small metadata, never a whole archive. */
function office(bytes:Buffer,required:string,mainType:string) {
 let end=-1;
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(bytes.readUInt32LE(i)===0x06054b50){end=i;break;}
 if(end<0||bytes.readUInt16LE(end+4)||bytes.readUInt16LE(end+6)||bytes.readUInt16LE(end+8)!==bytes.readUInt16LE(end+10)||end+22+bytes.readUInt16LE(end+20)!==bytes.length)return false;
 const count=bytes.readUInt16LE(end+10),length=bytes.readUInt32LE(end+12),start=bytes.readUInt32LE(end+16);
 if(count<2||count>2048||start+length!==end)return false;
 const entries=new Map<string,{offset:number;compressed:number;size:number;method:number}>();let offset=start,total=0;
 for(let i=0;i<count;i++) {
  if(offset+46>start+length||bytes.readUInt32LE(offset)!==0x02014b50||(bytes.readUInt16LE(offset+8)&1))return false;
  const flags=bytes.readUInt16LE(offset+8),method=bytes.readUInt16LE(offset+10),size=bytes.readUInt32LE(offset+24),compressed=bytes.readUInt32LE(offset+20),local=bytes.readUInt32LE(offset+42),n=bytes.readUInt16LE(offset+28),extra=bytes.readUInt16LE(offset+30),comment=bytes.readUInt16LE(offset+32);
  if(![0,8].includes(method)||offset+46+n+extra+comment>start+length||local+30>start||bytes.readUInt32LE(local)!==0x04034b50||bytes.readUInt16LE(local+6)!==flags||bytes.readUInt16LE(local+8)!==method)return false;
  const name=bytes.subarray(offset+46,offset+46+n).toString('utf8');total+=size;
  if(!name||entries.has(name)||name.includes('\\')||name.startsWith('/')||/(^|\/)\.\.(\/|$)|vbaproject|activex|externalLinks/i.test(name)||total>100*1024*1024||size>Math.max(1024*1024,compressed*200))return false;
  const localName=bytes.readUInt16LE(local+26),localExtra=bytes.readUInt16LE(local+28),data=local+30+localName+localExtra;
  if(data+compressed>start||bytes.subarray(local+30,local+30+localName).toString('utf8')!==name||method===0&&size!==compressed)return false;
  if(!(flags&8)&&(bytes.readUInt32LE(local+14)!==bytes.readUInt32LE(offset+16)||bytes.readUInt32LE(local+18)!==compressed||bytes.readUInt32LE(local+22)!==size))return false;
  entries.set(name,{offset:data,compressed,size,method});offset+=46+n+extra+comment;
 }
 if(offset!==start+length||!entries.has('[Content_Types].xml')||!entries.has(required))return false;
 function part(name:string){const e=entries.get(name);if(!e||e.size>1024*1024)return null;try{const compressed=bytes.subarray(e.offset,e.offset+e.compressed),raw=e.method===0?compressed:inflateRawSync(compressed,{maxOutputLength:1024*1024});return raw.length===e.size?raw:null;}catch{return null;}}
 const content=part('[Content_Types].xml');if(!content)return false;
 const types=metadataXML(content,'Types',['Default','Override'],'http://schemas.openxmlformats.org/package/2006/content-types');
 if(!types||!types.some(r=>r.tag==='Override'&&r.attributes.PartName==='/'+required&&r.attributes.ContentType===mainType))return false;
 if(types.some(r=>!r.attributes.ContentType||/macroenabled|vba|activex|oleobject|externallink/i.test(r.attributes.ContentType)))return false;
 for(const name of entries.keys())if(name.endsWith('.rels')) {
  const xml=part(name);if(!xml)return false;
  const relations=metadataXML(xml,'Relationships',['Relationship'],'http://schemas.openxmlformats.org/package/2006/relationships');
  if(!relations||relations.some(r=>!r.attributes.Type||!r.attributes.Target||/vba|activex|oleobject|attachedtemplate|externallink/i.test(r.attributes.Type)||r.attributes.TargetMode?.toLowerCase()==='external'&&(!/\/hyperlink$/.test(r.attributes.Type)||!/^(https?:|mailto:)/i.test(r.attributes.Target))))return false;
 }
 return true;
}
/** Exact originals are private downloads; no active HTML/SVG, macros or execution. */
export async function validateTeamFileContent(bytes:Buffer,name:string,mime:string) {
 if(teamDocumentFormat(name,mime)){validateTeamDocumentContent(bytes,name,mime);return;}
 if(!bytes.length||bytes.length>TEAM_FILE_MAX_BYTES||teamFileType(name)!==mime)throw new Error('invalid');
 if(mime.startsWith('image/')) {
  const wanted=mime==='image/jpeg'?'jpeg':mime.slice(6);
  const image=sharp(bytes,{limitInputPixels:40_000_000,failOn:'warning'}),metadata=await image.metadata();
  if(metadata.format!==wanted||(metadata.pages??1)!==1)throw new Error('invalid');
  await image.stats();return;
 }
 if(['video/mp4','video/webm','audio/mpeg','audio/wav'].includes(mime)&&validMoodboardMedia(bytes,mime))return;
 if(mime==='application/pdf'&&bytes.subarray(0,5).toString('ascii')==='%PDF-')return;
 if(mime==='application/vnd.openxmlformats-officedocument.wordprocessingml.document'&&office(bytes,'word/document.xml','application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'))return;
 if(mime==='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'&&office(bytes,'xl/workbook.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml'))return;
 if(mime==='text/plain'||mime==='text/csv') {
  const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  if(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text))return;
 }
 throw new Error('invalid');
}
