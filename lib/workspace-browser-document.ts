import {parseTeamDocumentJSON} from './work-team-document-json';
import type {WorkspaceBrowserTool} from './workspace-browser-types';
export const WORKSPACE_ORIGINAL_LIMIT=25*1024*1024;
export const WORKSPACE_MANIFEST_LIMIT=16*1024*1024;
export const WORKSPACE_WORKING_MIME='application/vnd.cinegenius.team-working+json';
export const workspaceSourceMime=(tool:WorkspaceBrowserTool)=>'application/vnd.cinegenius.'+(tool==='plans'?'floorplan':'shotmaker')+'+json';
type Row=Record<string,unknown>;
export type WorkspaceSourceInfo={tool:WorkspaceBrowserTool;sourceId:string;title:string;features:string[]};
export type WorkspaceSourceAsset={id:string;role:'source';mime:string;size:number;sha256:string};
export type WorkspaceSourceManifest={format:'cinegenius.team-working-document';version:1;tool:WorkspaceBrowserTool;sourceID:string;title:string;assets:[WorkspaceSourceAsset];document:{sourceAssetID:string}};
const need=(value:unknown):void=>{if(!value)throw new Error('invalid');};
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const row=(v:unknown):Row=>{need(v&&typeof v==='object'&&!Array.isArray(v));return v as Row;};
const keys=(v:Row,expected:string[])=>need(Object.keys(v).length===expected.length&&expected.every(k=>Object.hasOwn(v,k)));
/** Metadata extraction is deliberately NOT a substitute for the full server/native validator. */
export function workspaceSourceInfo(bytes:Uint8Array):WorkspaceSourceInfo {
 const root=row(parseTeamDocumentJSON(bytes,{maxBytes:WORKSPACE_ORIGINAL_LIMIT}));keys(root,['format','version','requiredFeatures','document']);
 need(root.version===1&&['cinegenius.floorplan','cinegenius.shotmaker'].includes(String(root.format)));
 const d=row(root.document),tool=root.format==='cinegenius.floorplan'?'plans':'shotmaker',title=tool==='plans'?d.name:d.title;
 need(uuid(d.id)&&typeof title==='string'&&title.trim()&&title.length<=200&&!/[\p{Cc}\p{Cf}]/u.test(title));
 need(Array.isArray(root.requiredFeatures)&&root.requiredFeatures.length<=32&&root.requiredFeatures.every(f=>typeof f==='string'&&f.length<=100));
 return{tool,sourceId:String(d.id).toLowerCase(),title:String(title),features:root.requiredFeatures as string[]};
}
export async function workspaceSHA256(bytes:Uint8Array):Promise<string> {
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(bytes)))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
export async function workspaceSourceAssetID(source:string,digest:string):Promise<string> {
 need(uuid(source)&&/^[a-f0-9]{64}$/.test(digest));
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('cg-continuity-asset-v1:'+source.toLowerCase()+':source:'+digest))).slice(0,16);
 bytes[6]=(bytes[6]&15)|128;bytes[8]=(bytes[8]&63)|128;
 const h=[...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');return[h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
}
export function workspaceReadManifest(bytes:Uint8Array):WorkspaceSourceManifest {
 const m=row(parseTeamDocumentJSON(bytes,{maxBytes:WORKSPACE_MANIFEST_LIMIT}));keys(m,['format','version','tool','sourceID','title','assets','document']);
 need(m.format==='cinegenius.team-working-document'&&m.version===1&&['plans','shotmaker'].includes(String(m.tool))&&uuid(m.sourceID)&&m.sourceID===String(m.sourceID).toLowerCase()&&typeof m.title==='string'&&m.title.trim()&&m.title.length<=200&&!/[\p{Cc}\p{Cf}]/u.test(m.title));
 need(Array.isArray(m.assets)&&m.assets.length===1);const a=row((m.assets as unknown[])[0]);keys(a,['id','role','mime','size','sha256']);
 need(uuid(a.id)&&a.role==='source'&&a.mime===workspaceSourceMime(m.tool as WorkspaceBrowserTool)&&Number.isSafeInteger(a.size)&&Number(a.size)>0&&Number(a.size)<=WORKSPACE_ORIGINAL_LIMIT&&typeof a.sha256==='string'&&/^[a-f0-9]{64}$/.test(a.sha256));
 const d=row(m.document);keys(d,['sourceAssetID']);need(d.sourceAssetID===String(a.id).toLowerCase());
 return m as unknown as WorkspaceSourceManifest;
}
export async function workspaceCheckSource(manifest:WorkspaceSourceManifest,bytes:Uint8Array):Promise<WorkspaceSourceInfo> {
 const info=workspaceSourceInfo(bytes),asset=manifest.assets[0],digest=await workspaceSHA256(bytes);
 need(asset.size===bytes.length&&asset.sha256===digest&&manifest.tool===info.tool&&manifest.sourceID===info.sourceId&&manifest.title===info.title&&asset.mime===workspaceSourceMime(info.tool)&&asset.id.toLowerCase()===await workspaceSourceAssetID(info.sourceId,digest));return info;
}
export async function workspaceMakeManifest(bytes:Uint8Array):Promise<{manifest:WorkspaceSourceManifest;bytes:Uint8Array;info:WorkspaceSourceInfo}> {
 const info=workspaceSourceInfo(bytes),digest=await workspaceSHA256(bytes),id=await workspaceSourceAssetID(info.sourceId,digest);
 const manifest:WorkspaceSourceManifest={format:'cinegenius.team-working-document',version:1,tool:info.tool,sourceID:info.sourceId,title:info.title,assets:[{id:id.toUpperCase(),role:'source',mime:workspaceSourceMime(info.tool),size:bytes.length,sha256:digest}],document:{sourceAssetID:id}};
 // Native assets encode UUID uppercase, top-level source/document UUIDs lowercase.
 return{manifest,bytes:new TextEncoder().encode(JSON.stringify(manifest)),info};
}
