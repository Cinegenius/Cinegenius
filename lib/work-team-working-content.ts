import {createHash} from 'node:crypto';
import {parseTeamDocumentJSON} from './work-team-document-json';

export const WORKING_MAX_MANIFEST_BYTES=16*1024*1024;
export const WORKING_MAX_ASSET_BYTES=25*1024*1024;
export const WORKING_MAX_TOTAL_BYTES=1024*1024*1024;
export const WORKING_TOOLS=['plans','shotmaker','continuity','dispos','screenplays','schedules','productionTemplates','analysis'] as const;
export type WorkingTool=typeof WORKING_TOOLS[number];
export type WorkingAsset={id:string;role:'original'|'thumbnail'|'source';mime:string;size:number;sha256:string};
export type WorkingManifest={tool:WorkingTool;sourceId:string;title:string;assets:WorkingAsset[];sha256:string;bytes:number;document:Record<string,unknown>};
type Row=Record<string,unknown>;
const fail=():never=>{throw new Error('working_document_invalid');};
const need=(condition:unknown):void=>{if(!condition)fail();};
const row=(value:unknown):Row=>{if(!value||typeof value!=='object'||Array.isArray(value))return fail();return value as Row;};
const shape=(value:unknown,required:string[],optional:string[]=[]):Row=>{const v=row(value);need(required.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>required.includes(k)||optional.includes(k)));return v;};
const uuid=(value:unknown,lower=false):string=>{need(typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value as string));const id=(value as string).toLowerCase();need(!lower||value===id);return id;};
const hash=(value:unknown):string=>{need(typeof value==='string'&&/^[a-f0-9]{64}$/.test(value as string));return value as string;};
const integer=(value:unknown,min:number,max:number):number=>{need(Number.isSafeInteger(value)&&Number(value)>=min&&Number(value)<=max);return Number(value);};
const finite=(value:unknown)=>need(typeof value==='number'&&Number.isFinite(value));
const text=(value:unknown,max:number,empty=true,multiline=false):string=>{
 need(typeof value==='string'&&(value as string).length<=max&&(empty||(value as string).trim().length>0));
 const s=value as string;need(![...s].some(c=>/[\p{Cc}\p{Cf}]/u.test(c)&&!(multiline&&['\t','\r','\n'].includes(c))));return s;
};
const mimeTypes=new Set(['image/jpeg','image/png','image/heic','application/pdf','text/plain','text/csv','application/vnd.cinegenius.floorplan+json','application/vnd.cinegenius.shotmaker+json']);
const departments=new Set(['produktion','regie','kamera','licht','grip','ton','art','kostuem','maske','post','musik','set-logistik','cast','sfx','broadcast','virtual','redaktion','social','foto','ki','drehbuch','public-relations','sicherheit-sanitaetsdienst','catering-setverpflegung','filmtiere-tiertraining','view.aufnahmeleitung','view.vfx','view.script-conti']);

function inspectAssets(value:unknown):WorkingAsset[] {
 need(Array.isArray(value)&&(value as unknown[]).length<=1000);
 const ids=new Set<string>();let total=0;
 return (value as unknown[]).map(item=>{
  const a=shape(item,['id','role','mime','size','sha256']),id=uuid(a.id),size=integer(a.size,1,WORKING_MAX_ASSET_BYTES);
  need(!ids.has(id)&&['original','thumbnail','source'].includes(String(a.role))&&mimeTypes.has(String(a.mime)));
  need(a.role!=='thumbnail'||a.mime==='image/jpeg');ids.add(id);total+=size;need(total<=WORKING_MAX_TOTAL_BYTES);
  return {id,role:a.role as WorkingAsset['role'],mime:String(a.mime),size,sha256:hash(a.sha256)};
 });
}

/** Reservation only. The complete byte-bound native manifest is inspected again
 * before publication; a summary is never treated as a complete working file. */
export function inspectWorkingSummary(value:unknown) {
 const v=shape(value,['tool','size','sha256','assets']);need(WORKING_TOOLS.includes(v.tool as WorkingTool));
 return {tool:v.tool as WorkingTool,size:integer(v.size,1,WORKING_MAX_MANIFEST_BYTES),sha256:hash(v.sha256),assets:inspectAssets(v.assets)};
}

export function continuityWorkingAssetID(photo:string,role:string,digest:string):string {
 const bytes=createHash('sha256').update('cg-continuity-asset-v1:'+uuid(photo)+':'+role+':'+hash(digest)).digest().subarray(0,16);
 bytes[6]=(bytes[6]&15)|128;bytes[8]=(bytes[8]&63)|128;
 const hex=bytes.toString('hex');return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}

function continuity(document:Row,sourceId:string,title:string,assets:WorkingAsset[]) {
 const data=shape(document,['series','photos']),series=shape(data.series,['id','title','departmentID','scene','subject','notes','createdAt','updatedAt'],['episode','sceneReference']);
 need(uuid(series.id)===sourceId&&series.title===title&&departments.has(String(series.departmentID)));
 text(series.title,160,false);text(series.scene,300);text(series.subject,200);text(series.notes,8000,true,true);
 finite(series.createdAt);finite(series.updatedAt);need(Number(series.updatedAt)>=Number(series.createdAt));
 if(series.episode!==undefined)text(series.episode,80);
 if(series.sceneReference!==undefined){const ref=shape(series.sceneReference,['documentID','sourceSHA256','sceneID','label']);uuid(ref.documentID);hash(ref.sourceSHA256);text(ref.sceneID,200,false);text(ref.label,300);}
 need(Array.isArray(data.photos)&&(data.photos as unknown[]).length<=500);
 const used=new Set<string>(),photoIds=new Set<string>(),ordinals=new Set<number>(),byID=new Map(assets.map(a=>[a.id,a]));
 for(const item of data.photos as unknown[]) {
  const value=shape(item,['record','originalAssetID','thumbnailAssetID']);
  const p=shape(value.record,['id','seriesID','ordinal','captureSource','importedAt','originalFilename','utType','mime','sha256','byteCount','pixelWidth','pixelHeight','orientation','thumbnailSHA256','thumbnailByteCount','caption'],['capturedAt','captureLocalDateTime','captureUTCOffsetMinutes']);
  const id=uuid(p.id),ordinal=integer(p.ordinal,1,Number.MAX_SAFE_INTEGER);
  need(uuid(p.seriesID)===sourceId&&!photoIds.has(id)&&!ordinals.has(ordinal));photoIds.add(id);ordinals.add(ordinal);
  const filename=text(p.originalFilename,255,false);need(!filename.includes('/')&&!filename.includes('\\')&&!['.','..'].includes(filename));
  const types:Record<string,string>={'public.jpeg':'image/jpeg','public.png':'image/png','public.heic':'image/heic','public.heif':'image/heic'};
  need(types[String(p.utType)]===p.mime);
  const width=integer(p.pixelWidth,1,32768),height=integer(p.pixelHeight,1,32768);need(width<=120_000_000/height);
  integer(p.orientation,1,8);text(p.caption,240);finite(p.importedAt);
  need(['camera','exif','unknown'].includes(String(p.captureSource)));
  if(p.capturedAt!==undefined)finite(p.capturedAt);
  if(p.captureLocalDateTime!==undefined)text(p.captureLocalDateTime,120,false);
  if(p.captureUTCOffsetMinutes!==undefined)integer(p.captureUTCOffsetMinutes,-840,840);
  need(p.captureSource!=='unknown'||p.capturedAt===undefined);need(p.captureSource!=='camera'||p.capturedAt!==undefined);
  const original=uuid(value.originalAssetID,true),thumbnail=uuid(value.thumbnailAssetID,true);
  need(!used.has(original)&&!used.has(thumbnail)&&original!==thumbnail);used.add(original);used.add(thumbnail);
  need(original===continuityWorkingAssetID(id,'original',String(p.sha256))&&thumbnail===continuityWorkingAssetID(id,'thumbnail',String(p.thumbnailSHA256)));
  const a=byID.get(original),b=byID.get(thumbnail);need(a&&b);
  need(a!.role==='original'&&a!.mime===p.mime&&a!.sha256===hash(p.sha256)&&a!.size===integer(p.byteCount,1,WORKING_MAX_ASSET_BYTES));
  need(b!.role==='thumbnail'&&b!.mime==='image/jpeg'&&b!.sha256===hash(p.thumbnailSHA256)&&b!.size===integer(p.thumbnailByteCount,1,320*1024));
 }
 need(used.size===assets.length);
}

/** Server-side framing and binding checks. The real native model/source reader
 * remains mandatory before opening/editing; this JSON never supplies authority. */
function draft(document:Row,tool:WorkingTool,sourceId:string,title:string,assets:WorkingAsset[]) {
 const data=shape(document,['draft','sourceAssetID']);need(assets.length===1);
 const d=shape(data.draft,['document','semanticAnalysis','revision','updatedAt','originalFilename','versionLabel'],['analysis','workspace','documentType']);
 const source=shape(d.document,['id','title','sha256','pages']);need(uuid(source.id)===sourceId);
 need(typeof d.semanticAnalysis==='boolean'&&d.revision===0);finite(d.updatedAt);text(d.versionLabel,60);
 const filename=text(d.originalFilename,255,false);need(!filename.includes('/')&&!filename.includes('\\'));
 const ext=filename.split('.').at(-1)?.toLowerCase(),mime=ext==='pdf'?'application/pdf':ext==='txt'?'text/plain':ext==='csv'?'text/csv':null;
 need(mime&&uuid(data.sourceAssetID,true)===assets[0].id&&assets[0].role==='source'&&assets[0].mime===mime&&assets[0].size<=20*1024*1024&&assets[0].sha256===hash(source.sha256));
 need(assets[0].id===continuityWorkingAssetID(sourceId,'source',String(source.sha256)));
 text(source.title,200,false);need(Array.isArray(source.pages)&&(source.pages as unknown[]).length>0&&(source.pages as unknown[]).length<=500);
 let length=0;
 for(const [index,item] of (source.pages as unknown[]).entries()) {const page=shape(item,['number','text']);need(page.number===index+1&&typeof page.text==='string');need((page.text as string).length<=1_600_000);length+=(page.text as string).length;}
 need(length<=24_000_000);
 if(d.analysis!==undefined){const analysis=shape(d.analysis,['schemaVersion','sourceSHA256','scenes']);need(analysis.schemaVersion===1&&analysis.sourceSHA256===source.sha256&&Array.isArray(analysis.scenes)&&(analysis.scenes as unknown[]).length<=1000);}
 need(d.semanticAnalysis!==true||d.analysis!==undefined);
 const types=['screenplay','callSheet','shootingSchedule','locationList','castList','crewList','availability','equipment','transport','other'];
 const type=d.documentType??'screenplay';need(types.includes(String(type)));
 let expected:WorkingTool=type==='callSheet'?'dispos':type==='shootingSchedule'?'schedules':type==='screenplay'?'screenplays':'analysis';
 let displayTitle=source.title;
 if(d.workspace!==undefined) {
  const workspace=shape(d.workspace,['departments','sceneEdits','entryEdits','manualEntries','days'],['title','versionLabel','callSheets','productionTemplate','comments','entryOrder']);
  if(workspace.title!==undefined){text(workspace.title,200,false);displayTitle=workspace.title;}
  if(workspace.productionTemplate!==undefined){shape(workspace.productionTemplate,['kind','formValues','tables']);expected='productionTemplates';}
 }
 need(tool===expected&&title===displayTitle);
}

export function inspectWorkingManifest(bytes:Buffer):WorkingManifest {
 need(bytes.length>0&&bytes.length<=WORKING_MAX_MANIFEST_BYTES);
 const raw=parseTeamDocumentJSON(bytes,{maxBytes:WORKING_MAX_MANIFEST_BYTES,maxDepth:64,maxKeys:100_000});
 const value=shape(raw,['format','version','tool','sourceID','title','assets','document']);
 need(value.format==='cinegenius.team-working-document'&&value.version===1&&WORKING_TOOLS.includes(value.tool as WorkingTool));
 const sourceId=uuid(value.sourceID,true),title=text(value.title,200,false),document=row(value.document),tool=value.tool as WorkingTool;
 const assets=inspectAssets(value.assets);
 if(tool==='continuity')continuity(document,sourceId,title,assets);
 else if(tool==='plans'||tool==='shotmaker'){
  const d=shape(document,['sourceAssetID']);need(assets.length===1&&uuid(d.sourceAssetID,true)===assets[0].id&&assets[0].role==='source'&&assets[0].mime===`application/vnd.cinegenius.${tool==='plans'?'floorplan':'shotmaker'}+json`);
 }else draft(document,tool,sourceId,title,assets);
 return {tool,sourceId,title,assets,document,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
}
