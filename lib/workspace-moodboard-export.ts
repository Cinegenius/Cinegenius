import {boardMediaAssetIds,projectMoodboard} from './workspace-moodboard-workflow';
import {encodeWorkspaceMoodboard,workspaceMoodboardAssetIds,type WorkspaceMoodboard,type WorkspaceMoodboardCategory} from './browser-workspace-moodboard';
import {WorkspaceBrowserError} from './workspace-browser-client';
import type {WorkspaceBrowserProject} from './workspace-browser-types';
import type {WorkspaceBrowserLibraryClient,WorkspaceMoodboardOpen,WorkspaceLibraryFile} from './workspace-browser-library-types';
import {renderWorkspaceBoardSVG} from './workspace-moodboard-svg';
import {groupWorkspaceMoodboard} from './workspace-moodboard-view';

const EXPORT_IMAGE_LIMIT=40*1024*1024;
export type WorkspaceBoardExport={document:WorkspaceMoodboard;revision:number;images:Map<string,string>;media?:Map<string,string>;references?:Map<string,{title:string;href:string}>};

/** Export only a currently readable, exact saved revision and its referenced images.
 * No unreferenced files, signed URLs, receipt tokens or project metadata leave here. */
export async function loadWorkspaceBoardExport(library:WorkspaceBrowserLibraryClient,project:WorkspaceBrowserProject,opened:WorkspaceMoodboardOpen,assertCurrent:()=>void,ids?:string[]):Promise<WorkspaceBoardExport>{
  assertCurrent();await library.assertReceiptCurrent(opened.receipt);assertCurrent();
  const fresh=await library.openMoodboard(project,opened.file);assertCurrent();
  const expected=encodeWorkspaceMoodboard(opened.document),actual=encodeWorkspaceMoodboard(fresh.document);
  if(fresh.file.revision!==opened.file.revision||fresh.file.versionId!==opened.file.versionId||expected.length!==actual.length||expected.some((byte,index)=>byte!==actual[index]))throw new WorkspaceBrowserError('changed',409);
  const document=projectMoodboard(fresh.document,ids);
  const remaining=new Set([...workspaceMoodboardAssetIds(document),...boardMediaAssetIds(document)]),files=new Map<string,WorkspaceLibraryFile>(),seen=new Set<string>();
  let cursor:string|undefined;
  while(remaining.size){
    const page=await library.list(project,{cursor});assertCurrent();
    for(const file of page.files){const id=file.id.toLowerCase();if(remaining.has(id)&&(file.kind==='image'||['video/mp4','video/webm','audio/mpeg','audio/wav'].includes(file.mime))){remaining.delete(id);files.set(id,file);}}
    if(!remaining.size)break;
    if(!page.nextCursor)throw new WorkspaceBrowserError('notFound',404);
    if(seen.has(page.nextCursor))throw new WorkspaceBrowserError('invalid',400);
    seen.add(page.nextCursor);cursor=page.nextCursor;
  }
  if([...files.values()].reduce((total,file)=>total+file.size,0)>EXPORT_IMAGE_LIMIT)throw new WorkspaceBrowserError('tooLarge',413);
  let total=0;const images=new Map<string,string>(),media=new Map<string,string>();
  // Bounded sequential reads avoid allocating many large private originals at once.
  for(const file of files.values()){
    const image=await library.downloadFile(project,file);assertCurrent();total+=image.bytes.byteLength;
    if(!['image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/mpeg','audio/wav'].includes(image.mime))throw new WorkspaceBrowserError('invalid',400);
    if(total>EXPORT_IMAGE_LIMIT)throw new WorkspaceBrowserError('tooLarge',413);
    let binary='';for(let offset=0;offset<image.bytes.length;offset+=32768)binary+=String.fromCharCode(...image.bytes.subarray(offset,offset+32768));
    (image.mime.startsWith('image/')?images:media).set(file.id.toLowerCase(),`data:${image.mime};base64,${btoa(binary)}`);
  }
  await library.assertReceiptCurrent(opened.receipt);assertCurrent();
  return {document,revision:opened.file.revision,images,media};
}

const escape=(text:string)=>text.replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]!));
const safeLink=(value:string)=>{try{const parsed=new URL(value);return ['http:','https:'].includes(parsed.protocol)&&!parsed.username&&!parsed.password?parsed.href:null;}catch{return null;}};

/** A self-contained, printable HTML presentation. Text is escaped; the document
 * contains no script, tracking, remote image requests or account information. */
export function renderWorkspaceBoardExport(value:WorkspaceBoardExport,labels:{language:string;revision:string;privateCopy:string;ungrouped:string;categories:Record<WorkspaceMoodboardCategory,string>}):string{
  const board=value.document;
  encodeWorkspaceMoodboard(board);
  if(board.version>=3){
    const groups=groupWorkspaceMoodboard(board,labels.ungrouped).filter(g=>g.cards.some(c=>c.kind!=='connector')),pages=groups.length?groups:[{id:'ungrouped',title:board.title,cards:board.cards}];
    const embeddedAssets=new Set<string>();
    const content=pages.map(g=>{const ids=new Set(g.cards.filter(c=>c.kind!=='connector').map(c=>c.id.toLowerCase())),cards=board.cards.filter(c=>c.kind==='connector'?ids.has(c.from.toLowerCase())&&ids.has(c.to.toLowerCase()):ids.has(c.id.toLowerCase()));const section={...board,title:board.groups?.length?board.title+' · '+g.title:board.title,cards,groups:board.groups?.filter(f=>f.id===g.id)??[]};const intent=cards.filter(c=>c.purpose).map(c=>'<p><strong>'+escape(c.kind==='image'||c.kind==='video'||c.kind==='audio'?c.caption:c.kind==='note'?c.text.slice(0,80):String(board.cards.indexOf(c)+1))+'</strong> · '+escape(c.purpose!)+'</p>').join('');return '<section>'+renderWorkspaceBoardSVG({...value,document:section},embeddedAssets)+intent+'</section>';}).join('');
    const mediaCards=board.cards.filter(c=>c.kind==='video'||c.kind==='audio');
    const appendix=mediaCards.map(c=>{if(c.kind!=='video'&&c.kind!=='audio')return '';const data=value.media?.get(c.assetId.toLowerCase());if(!data||!/^data:(video\/(mp4|webm)|audio\/(mpeg|wav));base64,[A-Za-z0-9+/]+=*$/.test(data)||!data.startsWith('data:'+c.kind+'/'))throw new WorkspaceBrowserError('notFound',404);const clip='#t='+c.start+(c.end===null?'':','+c.end);return `<section class="media"><h2>${escape(c.caption||board.title)}</h2><${c.kind} controls preload="metadata" src="${data}${clip}"></${c.kind}><p>${c.start}${c.end===null?'':' – '+c.end}s</p>${c.purpose?'<p>'+escape(c.purpose)+'</p>':''}</section>`;}).join('');
    return `<!doctype html><html lang="${escape(labels.language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${escape(board.title)}</title><style>body{margin:0;background:#0e1319;color:#e6edf4;font:14px/1.5 system-ui}header{padding:20px 30px}header p{white-space:pre-wrap}section{padding:20px;break-after:page}section:last-child{break-after:auto}svg{display:block;width:100%;height:auto;max-height:90vh}small{color:#b9c4d0}.media{padding:30px}.media video{max-width:100%;max-height:75vh}.media audio{max-width:100%}@page{size:A3 landscape;margin:10mm}@media print{body{background:white;color:#18212b}header{padding:0 0 5mm}section{padding:0}svg{max-width:100%;max-height:240mm;print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style></head><body><header><small>CineGenius Work · ${escape(labels.revision)}</small><p>${escape(board.description)}</p><small>${escape(labels.privateCopy)}</small></header>${content}${appendix}</body></html>`;
  }
  const groups=groupWorkspaceMoodboard(board,labels.ungrouped);
  const cards=groups.map(group=>(board.groups?.length?`<h2>${escape(group.title)}</h2>`:'')+'<section class="board">'+group.cards.map(card=>{
    let body='';
    if(card.kind==='image'){
      const image=value.images.get(card.assetId.toLowerCase());
      if(!image||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(image))throw new WorkspaceBrowserError('notFound',404);
      body=`<img src="${image}" alt="${escape(card.alt)}"><p>${escape(card.caption)}</p>`;
    }else if(card.kind==='note')body=`<p>${escape(card.text)}</p>`;
    else if(card.kind==='color')body=`<div class="swatch" style="background-color:${card.value}"></div><h2>${escape(card.label||card.value)}</h2><p>${escape(card.description)}</p><code>${card.value}</code>`;
    else if(card.kind==='link'){
      const href=safeLink(card.url);if(!href)throw new WorkspaceBrowserError('invalid',400);
      body=`<h2>${escape(card.title)}</h2><p>${escape(card.description)}</p><a href="${escape(href)}" rel="noopener noreferrer" referrerpolicy="no-referrer">${escape(card.url)}</a>`;
    }
    if(card.kind==='reference'){const source=value.references?.get(card.referenceId.toLowerCase());body=`<h2>${escape(source?.title??'—')}</h2><p>${escape(card.note)}</p>`;}
    if(card.kind==='shape')body=`<div style="background:${card.color};border-radius:${card.shape==='ellipse'?'50%':'4px'};padding:30px;color:#142014">${escape(card.text)}</div>`;
    if(card.kind==='connector')body=`<p>${escape(card.label)}</p>`;
    if(card.film)body+='<dl>'+Object.entries(card.film).filter(([,v])=>v).map(([,v])=>`<dd>${escape(v)}</dd>`).join('')+'</dl>';
    if(card.category)body+=`<small>${escape(labels.categories[card.category])}</small>`;
    if(card.source){const href=card.source.url?safeLink(card.source.url):null;body+=href?`<p><a href="${escape(href)}" rel="noopener noreferrer" referrerpolicy="no-referrer">${escape(card.source.label||card.source.url)}</a></p>`:`<p>${escape(card.source.label)}</p>`;}
    return `<article class="card${card.span===2?' wide':''}${card.kind==='note'&&card.tone==='accent'?' accent':''}">${body}</article>`;
  }).join('')+'</section>').join('');
  return `<!doctype html><html lang="${escape(labels.language)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${escape(board.title)}</title><style>body{margin:0;background:#10151d;color:#eef1f5;font:16px/1.6 system-ui,sans-serif}main{max-width:1120px;margin:auto;padding:40px 24px}header{border-bottom:1px solid #354151;margin-bottom:24px;padding-bottom:20px}small{color:#b9c4d0}h1{font-size:32px;line-height:1.2}p{white-space:pre-wrap;overflow-wrap:anywhere}a{color:#c8f42a;overflow-wrap:anywhere}.board{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-bottom:28px}.card{min-width:0;border:1px solid #354151;border-radius:12px;padding:20px;break-inside:avoid;background:#19232e}.wide{grid-column:1/-1}.accent{background:#263025}.swatch{height:140px;border-radius:8px;border:1px solid #888;print-color-adjust:exact;-webkit-print-color-adjust:exact}img{width:100%;height:auto;max-height:640px;object-fit:contain}h2{font-size:21px}@media(max-width:640px){main{padding:20px 14px}.board{grid-template-columns:1fr}.wide{grid-column:auto}}@media print{body{background:white;color:#18212b}main{padding:0}a,small{color:#293d18}.card{background:#f4f6f8;border-color:#c4cbd3}.accent{background:#edf3df}img{max-height:100mm}header{break-after:avoid}}</style></head><body><main><header><small>CineGenius Work · ${escape(labels.revision)}</small><h1>${escape(board.title)}</h1><p>${escape(board.description)}</p><small>${escape(labels.privateCopy)}</small></header>${cards}</main></body></html>`;
}
