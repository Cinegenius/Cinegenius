import {createHash} from 'node:crypto';
import {inspectWorkingManifest,inspectWorkingSummary,type WorkingAsset,type WorkingManifest} from './work-team-working-content';
import {validateTeamDocumentContent} from './work-team-document-content';
import {teamFileUUID,teamFileHash} from './work-team-files';

type Row=Record<string,unknown>;
export type WorkingCaller={userId:string;sessionHash:string};
export class WorkingTransferError extends Error {readonly status:number;readonly code:string;constructor(status=503,code='unavailable'){super(code);this.status=status;this.code=code;}}
type ObjectRecord={versionId:string;bucket:string;path:string;mime:string;size:number;sha256:string};
export type WorkingTransferIO={
 rpc:(caller:WorkingCaller,action:string,p:Row)=>Promise<Row>;
 download:(bucket:string,path:string)=>Promise<Uint8Array>;
 sign:(bucket:string,path:string)=>Promise<{signedUrl:string;path:string;token:string}>;
 validateImage:(bytes:Buffer,mime:string)=>Promise<void>;
 storageOrigin:string;
 validateManifest?:(caller:WorkingCaller,team:string,bundle:string,manifest:WorkingManifest)=>Promise<void>;
};
const bad=(status=503,code='unavailable'):never=>{throw new WorkingTransferError(status,code);};
const sha=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex');
const need=(v:unknown,status=503,code='unavailable'):void=>{if(!v)bad(status,code);};
const sameAssets=(a:WorkingAsset[],b:WorkingAsset[])=>JSON.stringify([...a].sort((x,y)=>x.id.localeCompare(y.id)))===JSON.stringify([...b].sort((x,y)=>x.id.localeCompare(y.id)));
const own=(v:Row,c:WorkingCaller,team:string)=>need(v.version===1&&v.accountId===c.userId&&v.teamId===team);

/** Complete actual transfer orchestration. The injected IO makes lost replies,
 * revocation and provider mismatches executable without replacing this logic. */
export function createWorkingTransfer(io:WorkingTransferIO) {
 async function state(c:WorkingCaller,team:string,bundle:string) {
  need(teamFileUUID(team)&&teamFileUUID(bundle),400,'invalid');
  const v=await io.rpc(c,'status',{teamId:team,bundleId:bundle});own(v,c,team);
  need(v.bundleId===bundle&&teamFileUUID(v.fileId)&&teamFileUUID(v.folderId));return v;
 }
 function part(v:Row,c:WorkingCaller,team:string,bundle:string):ObjectRecord&{assetId:string|null} {
  own(v,c,team);need(v.bundleId===bundle&&v.state==='uploadRequired'&&teamFileUUID(v.uploadId)&&teamFileUUID(v.versionId)&&teamFileUUID(v.fileId)&&typeof v.ownerId==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v.ownerId)&&typeof v.mime==='string'&&teamFileHash(v.sha256)&&Number.isSafeInteger(v.size)&&Number(v.size)>0&&Number(v.size)<=25*1024*1024&&(v.assetId===null||teamFileUUID(v.assetId)));
  const image=String(v.mime).startsWith('image/'),ext=v.mime==='image/jpeg'?'jpg':String(v.mime).slice(6);
  const path=image?v.ownerId+'/'+String(v.versionId).replaceAll('-','')+'.'+ext:team+'/'+v.uploadId+'/original';
  need(v.bucket===(image?'protected-media':'workspace-team-files')&&v.path===path);
  return {versionId:String(v.versionId),bucket:String(v.bucket),path,mime:String(v.mime),size:Number(v.size),sha256:String(v.sha256),assetId:v.assetId as string|null};
 }
 async function checkedBytes(object:ObjectRecord) {
  const bytes=Buffer.from(await io.download(object.bucket,object.path));need(bytes.length===object.size&&sha(bytes)===object.sha256,409,'uploadNotConfirmed');return bytes;
 }
 return {
  async begin(c:WorkingCaller,p:Row) {
   const summary=inspectWorkingSummary({tool:p.tool,size:p.size,sha256:p.sha256,assets:p.assets});
   const v=await io.rpc(c,'begin',{...p,...summary});own(v,c,String(p.teamId));return v;
  },
  status:state,
  async ticket(c:WorkingCaller,team:string,bundle:string,asset:string|null) {
   need(asset===null||teamFileUUID(asset),400,'invalid');
   const before=await state(c,team,bundle);if(before.state==='committed')return before;
   const v=await io.rpc(c,'part',{teamId:team,bundleId:bundle,assetId:asset});own(v,c,team);
   if(v.state==='assetReady'||v.state==='committed')return v;
   const object=part(v,c,team,bundle);need(object.assetId===asset);
   const signed=await io.sign(object.bucket,object.path),url=new URL(signed.signedUrl),origin=new URL(io.storageOrigin);
   need(signed.path===object.path&&typeof signed.token==='string'&&signed.token.length>0&&url.protocol==='https:'&&url.origin===origin.origin&&!url.username&&!url.password&&!url.hash&&url.pathname==='/storage/v1/object/upload/sign/'+object.bucket+'/'+object.path&&url.searchParams.get('token')===signed.token&&Array.from(url.searchParams.keys()).every(k=>k==='token'));
   // Register AFTER provider signing, BEFORE exposing credentials. Recheck every
   // binding including CAS/membership; a revoked caller receives no ticket.
   const fresh=await io.rpc(c,'ticket',{teamId:team,bundleId:bundle,assetId:asset});
   const current=part(fresh,c,team,bundle);need(JSON.stringify(current)===JSON.stringify(object));
   const {ownerId:_owner,path:_path,bucket:_bucket,...safe}=fresh;
   return {...safe,upload:{signedUrl:signed.signedUrl,path:object.path,token:signed.token,bucket:object.bucket,upsert:false,providerTokenSeconds:7200}};
  },
  async commit(c:WorkingCaller,team:string,bundle:string,asset:string|null) {
   need(asset===null||teamFileUUID(asset),400,'invalid');
   const before=await state(c,team,bundle);if(before.state==='committed')return before;
   const v=await io.rpc(c,'part',{teamId:team,bundleId:bundle,assetId:asset});own(v,c,team);
   if(v.state==='assetReady'||v.state==='committed')return v;
   const object=part(v,c,team,bundle);need(object.assetId===asset);
   const bytes=await checkedBytes(object);let verifiedTitle:string|undefined;
   if(asset===null) {
    let manifest:WorkingManifest;try{manifest=inspectWorkingManifest(bytes);}catch{return bad(400,'invalid');}
    const reserved=inspectWorkingSummary({tool:before.tool,size:before.size,sha256:before.sha256,assets:before.assets});
    need(manifest.tool===reserved.tool&&manifest.bytes===reserved.size&&manifest.sha256===reserved.sha256&&sameAssets(manifest.assets,reserved.assets),400,'invalid');verifiedTitle=manifest.title;
    await io.validateManifest?.(c,team,bundle,manifest);
   }else if(object.mime.startsWith('image/'))await io.validateImage(bytes,object.mime);
   else if(object.mime.startsWith('application/vnd.cinegenius.')) {
    need(['application/vnd.cinegenius.floorplan+json','application/vnd.cinegenius.shotmaker+json'].includes(object.mime),400,'invalid');
    try{validateTeamDocumentContent(bytes,'original.'+(object.mime.includes('floorplan')?'cgplan':'cgshot'),object.mime);}catch{return bad(400,'invalid');}
   }else {
    need(['application/pdf','text/plain','text/csv'].includes(object.mime),400,'invalid');
    if(object.mime==='application/pdf')need(bytes.subarray(0,5).toString('ascii')==='%PDF-',400,'invalid');
    else{let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return bad(400,'invalid');}need(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text),400,'invalid');}
   }
   // No client-supplied path/hash assertion reaches this transaction. It rechecks
   // fresh access and exact current file/folder versions after all provider IO.
   return io.rpc(c,asset===null?'commit':'asset_commit',{teamId:team,bundleId:bundle,assetId:asset,verifiedSha256:sha(bytes),verifiedSize:bytes.length,verifiedMime:object.mime,bucket:object.bucket,path:object.path,...(verifiedTitle===undefined?{}:{verifiedTitle})});
  },
  async read(c:WorkingCaller,p:{teamId:string;fileId:string;versionId:string;revision:number;assetId:string|null}) {
   need(teamFileUUID(p.teamId)&&teamFileUUID(p.fileId)&&teamFileUUID(p.versionId)&&Number.isSafeInteger(p.revision)&&p.revision>0&&(p.assetId===null||teamFileUUID(p.assetId)),400,'invalid');
   const first=await io.rpc(c,'read',p);own(first,c,p.teamId);const o=first.object as ObjectRecord;
   need(o&&teamFileUUID(o.versionId)&&['workspace-team-files','protected-media'].includes(o.bucket)&&typeof o.path==='string'&&teamFileHash(o.sha256)&&Number.isSafeInteger(o.size)&&o.size>0&&o.size<=25*1024*1024);
   const bytes=await checkedBytes(o),fresh=await io.rpc(c,'read',p);own(fresh,c,p.teamId);
   need(JSON.stringify(fresh.object)===JSON.stringify(o)&&JSON.stringify(fresh.file)===JSON.stringify(first.file),409,'changed');
   return {bytes,file:fresh.file,object:o};
  },
 };
}
