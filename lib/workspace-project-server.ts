import 'server-only';
import {db} from '@/lib/db';
import {TeamFileError,type TeamFileCaller} from './work-team-file-api';
import {canUseWorkspaceBrowser} from './workspace-browser-access';
import {profileAccessFor} from './profile-privacy-server';
import {blockedMediaOwnerIds} from './linked-profile-access';
import {editableCompanyIdsForUser} from './listing-access';
import {listingDetailPath} from './listing-routes';
import {teamFileUUID,teamFileKey} from './work-team-files';
import type {WorkspaceProjectSource,WorkspaceProjectSourceKey,WorkspaceProjectSourceKind} from './workspace-project-types';

type Row=Record<string,unknown>;
const kinds=['crew','location','marketplace'];
export const projectAccountId=(v:unknown):v is string=>typeof v==='string'&&/^user_[A-Za-z0-9]{1,128}$/.test(v);
export function projectSourceKey(v:Row):v is Row&WorkspaceProjectSourceKey {
 return kinds.includes(String(v.kind))&&(v.kind==='crew'?projectAccountId(v.sourceId):typeof v.sourceId==='string'&&teamFileUUID(v.sourceId.toLowerCase()));
}
export function projectKeys(p:Row,keys:string[]){if(Object.keys(p).some(k=>!keys.includes(k)))throw new TeamFileError('invalid',400);}
export function projectMutationFields(p:Row){if(!teamFileKey(p.key))throw new TeamFileError('invalid',400);}
export function projectRevision(v:unknown){if(!Number.isSafeInteger(v)||Number(v)<1)throw new TeamFileError('invalid',400);}
export async function projectRPC(c:TeamFileCaller,action:string,p:Row){return call('workspace_team_file_browser_collaboration_v1',c,{p_action:action,p});}
export async function projectReferencesRPC(c:TeamFileCaller,id:string,action:string,p:Row={}){return call('workspace_team_file_browser_collaboration_references',c,{p_project:id,p_action:action,p});}
async function call(name:string,c:TeamFileCaller,args:Row){
 const {data,error}=await db.rpc(name,{p_actor:c.userId,p_session_hash:c.sessionHash,...args});
 if(error){const code=error.code,status=code==='PT404'?404:code==='42501'?403:code==='PT413'?413:['PT409','55P03','23505'].includes(code??'')?409:['22023','22P02','23514','23502','23503'].includes(code??'')?400:503;throw new TeamFileError(status===409?'changed':status===403?'notAllowed':status===404?'notFound':status===413?'tooLarge':status===400?'invalid':'unavailable',status);}
 if(!data||typeof data!=='object'||Array.isArray(data)||data.version!==1||data.accountId!==c.userId)throw new TeamFileError();return data as Row;
}

/** Each request resolves the canonical sources for its actual viewer. No stored
 * photo/name/contact snapshot and no project-role-to-source permission shortcut. */
export async function resolveProjectSources(c:TeamFileCaller,keys:WorkspaceProjectSourceKey[]):Promise<Map<string,WorkspaceProjectSource>>{
 const map=new Map<string,WorkspaceProjectSource>();if(!keys.length)return map;
 if(keys.length>100||keys.some(k=>!projectSourceKey(k)))throw new TeamFileError('invalid',400);
 keys=keys.map(k=>k.kind==='crew'?k:{...k,sourceId:k.sourceId.toLowerCase()});
 const profileIds=[...new Set(keys.filter(k=>k.kind==='crew').map(k=>k.sourceId))];
 if(profileIds.length){
  const result=await db.from('profiles').select('user_id,slug,display_name,avatar_url').in('user_id',profileIds).abortSignal(AbortSignal.timeout(8000));
  if(result.error)throw new TeamFileError();
  const rights=await profileAccessFor(profileIds,c.userId,{throwOnError:true});
  for(const row of result.data??[])if(rights.get(row.user_id)?.profile&&row.display_name?.trim()){
   const href='/profile/'+encodeURIComponent(row.slug||row.user_id);
   map.set('crew:'+row.user_id,{kind:'crew',sourceId:row.user_id,title:row.display_name,href,image:row.avatar_url??null,editHref:null,previewHref:null,publication:null,canInvite:row.user_id!==c.userId&&canUseWorkspaceBrowser(row.user_id,process.env.WORKSPACE_BROWSER_USER_IDS)});
  }
 }
 const listingKeys=keys.filter(k=>k.kind!=='crew'),ids=[...new Set(listingKeys.map(k=>k.sourceId))];
 if(ids.length){
  const [raw,publicRows,companies,blocked]=await Promise.all([
   db.from('listings').select('id,type,user_id,company_id,title,image_url,moderation_status').in('id',ids).abortSignal(AbortSignal.timeout(8000)),
   db.from('privacy_visible_listings').select('id').in('id',ids).eq('published',true).abortSignal(AbortSignal.timeout(8000)),
   editableCompanyIdsForUser(c.userId),blockedMediaOwnerIds(c.userId),
  ]);
  if(raw.error||publicRows.error)throw new TeamFileError();
  const publicIds=new Set((publicRows.data??[]).map(row=>row.id)),companyIds=new Set(companies),blockedIds=new Set(blocked);
  for(const row of raw.data??[]){
   const kind:WorkspaceProjectSourceKind|null=row.type==='location'?'location':['prop','vehicle'].includes(row.type)?'marketplace':null;
   if(!kind||!listingKeys.some(k=>k.sourceId===row.id&&k.kind===kind))continue;
   const own=row.company_id?companyIds.has(row.company_id):row.user_id===c.userId;
   const published=publicIds.has(row.id)&&(!row.user_id||row.company_id||!blockedIds.has(row.user_id));
   if(!own&&!published)continue;
   const href=listingDetailPath(row.type,row.id);if(!href)continue;
   map.set(kind+':'+row.id,{kind,sourceId:row.id,title:row.title??'',href,image:row.image_url??null,
    editHref:own?'/dashboard?tab=listings&editListing='+encodeURIComponent(row.id):null,
    previewHref:own?href+'?preview=true':null,publication:published?'public':row.moderation_status==='pending'?'pending':'private',canInvite:false});
  }
 }
 return map;
}

/** Cursor scans continue across hidden sources; never truncate the candidate set
 * and then pretend the first visible subset is the complete matching result. */
export async function searchProjectSources(c:TeamFileCaller,input:{kind:WorkspaceProjectSourceKind;search:string;cursor?:string;own?:boolean}){
 const {kind,search,own=false}=input;
 if(!kinds.includes(kind)||search.length>120||/[\u0000-\u001f\u007f]/.test(search)||input.cursor&&(kind==='crew'?!projectAccountId(input.cursor):!teamFileUUID(input.cursor)))throw new TeamFileError('invalid',400);
 const matches:WorkspaceProjectSource[]=[],pattern='%'+search.replace(/[\\%_]/g,'\\$&')+'%';let cursor=input.cursor??null;
 const companyIds=own&&kind!=='crew'?await editableCompanyIdsForUser(c.userId):[];
 if(companyIds.some(id=>!teamFileUUID(id)))throw new TeamFileError();
 for(let page=0;page<10;page++){
  const field=kind==='crew'?'user_id':'id';
  let query=kind==='crew'?db.from('profiles').select('user_id').ilike('display_name',pattern):db.from(own?'listings':'privacy_visible_listings').select('id').in('type',kind==='location'?['location']:['prop','vehicle']).ilike('title',pattern);
  if(own){
   if(kind==='crew')query=query.eq('user_id',c.userId);
   else query=query.or('and(company_id.is.null,user_id.eq.'+c.userId+')'+(companyIds.length?',company_id.in.('+companyIds.join(',')+')':''));
  }else if(kind!=='crew')query=query.eq('published',true);
  if(cursor)query=query.gt(field,cursor);
  const result=await query.order(field).limit(100).abortSignal(AbortSignal.timeout(8000));if(result.error)throw new TeamFileError();
  const rows=result.data as unknown as Array<Record<string,string>>??[];
  const keys=rows.map(row=>({kind,sourceId:row[field]})),resolved=await resolveProjectSources(c,keys);
  for(const row of keys){const source=resolved.get(kind+':'+row.sourceId);if(source)matches.push(source);if(matches.length>50)return{sources:matches.slice(0,50),nextCursor:matches[49].sourceId};}
  cursor=rows.at(-1)?.[field]??cursor;
  if(rows.length<100)return{sources:matches,nextCursor:null};
 }
 return{sources:matches,nextCursor:cursor};
}

export async function projectReferenceProjection(c:TeamFileCaller,rows:unknown){
 if(!Array.isArray(rows)||rows.length>50)throw new TeamFileError();
 const keys=rows.map(row=>({kind:row.kind,sourceId:row.sourceId})) as WorkspaceProjectSourceKey[];
 const sources=await resolveProjectSources(c,keys);
 return rows.map(row=>{const source=sources.get(row.kind+':'+row.sourceId)??null;return{id:row.id,kind:row.kind,revision:row.revision,role:row.role,note:row.note,source,state:source?'available':'unavailable'};});
}
