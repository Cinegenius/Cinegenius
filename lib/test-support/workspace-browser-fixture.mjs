/** SYNTHETIC ONLY. Real route/transfer/SQL code with local PGlite and in-memory
 * provider bytes. Never connects to Clerk, hosted Postgres or hosted Storage. */
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import ts from 'typescript';
import {projectSourceQuery} from './project-source-query.mjs';
import {NextRequest,NextResponse} from 'next/server.js';
import {currentFixture,bridgeSQL} from './account-shots-active-fixture.mjs';
export async function createWorkspaceBrowserFixture({origin='https://browser.example.test',storageOrigin='https://storage.example.test',library=false,collaboration=true,planning=process.env.CG_PLANNING_FIXTURES==='1',moodboardMedia=false,lockOrder=false,tools=process.env.CG_TOOL_FIXTURES==='1'}={}){
 const root=process.cwd(),sql=n=>readFileSync(resolve(root,'supabase/migrations',n),'utf8'),h=await currentFixture();
 try{
 await h.pg.exec('CREATE TABLE IF NOT EXISTS projects(id uuid PRIMARY KEY,title text,created_by text);ALTER TABLE conversations ALTER COLUMN receiver_id DROP NOT NULL;');
 await h.pg.exec(bridgeSQL());for(const f of ['20261207170529_account_personal_cleanup.sql','20261207174500_account_unaccepted_team_invites.sql','20261209225331_browser_workspace_projects.sql'])await h.pg.exec(sql(f));
 if(library||collaboration)await h.pg.exec(sql('20261210083010_browser_workspace_library.sql'));
 if(collaboration)await h.pg.exec(sql('20261210142248_workspace_project_collaboration_context.sql'));
 if(planning)await h.pg.exec(sql('20261210202251_workspace_project_planning.sql'));
 if(lockOrder)await h.pg.exec(sql('20261210220531_workspace_browser_project_lock_order.sql'));
 if(moodboardMedia)await h.pg.exec(sql('20261210221915_workspace_moodboard_media.sql'));
 if(tools){await h.pg.exec(sql('20261216083720_tool_document_collaboration.sql'));await h.pg.exec('ALTER TABLE profiles ADD COLUMN slug text;ALTER TABLE user_settings ADD COLUMN location_visibility text,ADD COLUMN map_visibility text,ADD COLUMN phone_visibility text,ADD COLUMN contact_email_visibility text,ADD COLUMN email_new_message boolean;');}
 await h.approve();await h.pg.exec(`UPDATE workspace_team_file_working_runtime SET enabled=true;UPDATE workspace_team_file_purge_private.runtime SET enabled=true,team_delete_enabled=true,chat_writer_since=clock_timestamp()-interval '1 day',writer_since=clock_timestamp()-interval '1 day',finish_grace_seconds=0,evidence='SYNTHETIC browser fixture only; never production approval',reviewed_fingerprint=workspace_team_file_purge_private.fingerprint();`);
 const state={registeredUsers:['user_Alpha','user_Beta','user_Gamma','user_Delta'],bannedUsers:[],actor:'user_Alpha',session:'synthetic-browser-session',sessionActor:null,loseProviderReply:false,loseCommitReply:false,loseBeginReply:false,losePurgeReply:false,failRestore:false,failBeforeCommitReply:false,failStorageRemove:false},objects=new Map(),tickets=new Map(),calls=[],sqlErrors=[],restoreIntents=[];
 let queue=Promise.resolve();const serialize=fn=>{const next=queue.then(fn);queue=next.catch(()=>{});return next;};
 const db={rpc(name,p){return serialize(async()=>{
  const names={workspace_team_file_browser_tools_v1:['p_actor','p_session_hash','p_action','p'],workspace_team_file_browser_tool_transfer:['p_actor','p_session_hash','p_document','p_kind','p_action','p'],workspace_team_file_browser_planning_v1:['p_actor','p_session_hash','p_project','p_action','p'],workspace_team_file_browser_collaboration_v1:['p_actor','p_session_hash','p_action','p'],workspace_team_file_browser_collaboration_library:['p_actor','p_session_hash','p_project','p_action','p'],workspace_team_file_browser_collaboration_working:['p_actor','p_session_hash','p_project','p_action','p'],workspace_team_file_browser_collaboration_purges:['p_actor','p_session_hash','p_action','p'],workspace_team_file_browser_collaboration_restore:['p_actor','p_session_hash','p','p_scope_digest'],workspace_team_file_browser_collaboration_references:['p_actor','p_session_hash','p_project','p_action','p'],workspace_team_files_v1:['p_actor','p_session_hash','p_action','p'],workspace_team_file_browser_library:['p_actor','p_session_hash','p_project','p_action','p'],workspace_team_file_media_write_begin:['p_path','p_sha256','p_mime'],workspace_team_file_media_write_end:['p_attempt','p_state'],readable_media_asset:['p_key','p_viewer'],workspace_teams_v1:['p_actor','p_action','p'],workspace_team_file_purges_v1:['p_actor','p_session_hash','p_action','p'],workspace_team_file_restore_scope:['p_actor','p_session_hash','p'],workspace_team_file_restore_ack:['p_actor','p_session_hash','p','p_scope_digest'],workspace_team_file_browser_v1:['p_actor','p_session_hash','p_action','p'],workspace_team_file_browser_working:['p_actor','p_session_hash','p_project','p_action','p']};if(!names[name])throw Error('Unexpected fixture RPC '+name);
  calls.push({rpc:name,action:p.p_action,actor:p.p_actor,project:p.p_project});
  try{return await h.pg.transaction(async pg=>{await pg.exec('SET LOCAL ROLE service_role');const args=names[name].map(k=>typeof p[k]==='object'?JSON.stringify(p[k]):p[k]);const result=await pg.query(`SELECT ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) v`,args);return{data:name==='readable_media_asset'?result.rows.map(r=>r.v).filter(Boolean):result.rows[0].v,error:null};});}
  catch(e){sqlErrors.push({name,action:p.p_action,code:e.code,message:e.message});return{data:null,error:{code:e.code}};}
 });},from(table){
  if(table!=='media_assets')return projectSourceQuery(h.pg,table,serialize,state);
  const filters=[],values=[];let insert=null,remove=false,single=false;
  const q={select(){return q},eq(k,v){if(!/^[a-z_][a-z0-9_]*$/.test(k))throw Error('fixture field');values.push(v);filters.push(k+'=$'+values.length);return q;},is(k,v){if(!/^[a-z_][a-z0-9_]*$/.test(k)||v!==null)throw Error('fixture field');filters.push(k+' IS NULL');return q;},insert(v){insert=v;return q;},delete(){remove=true;return q;},maybeSingle(){single=true;return q;},then(resolve,reject){return serialize(async()=>{try{
   if(insert){const ks=Object.keys(insert);if(ks.some(k=>!/^[a-z_][a-z0-9_]*$/.test(k)))throw Error('fixture field');await h.pg.query('INSERT INTO media_assets('+ks.join(',')+') VALUES('+ks.map((_,i)=>'$'+(i+1)).join(',')+')',Object.values(insert));return{data:null,error:null};}
   const result=await h.pg.query((remove?'DELETE FROM':'SELECT * FROM')+' media_assets'+(filters.length?' WHERE '+filters.join(' AND '):'')+(remove?' RETURNING *':''),values);return{data:single?result.rows[0]??null:result.rows,error:null};
  }catch(e){sqlErrors.push({table,code:e.code,message:e.message});return{data:null,error:{code:e.code}};}}).then(resolve,reject);}};return q;
 },storage:{from:bucket=>({
  async upload(path,data,options){const bytes=new Uint8Array(data),k=bucket+'/'+path;if(objects.has(k))return{data:null,error:{code:'exists'}};objects.set(k,bytes);await serialize(()=>h.pg.query('INSERT INTO storage.objects(bucket_id,name,metadata) VALUES($1,$2,$3::jsonb)',[bucket,path,JSON.stringify({size:bytes.length,mimetype:options.contentType})]));return{data:{path},error:null};},
  async remove(paths){for(const path of paths){objects.delete(bucket+'/'+path);await serialize(()=>h.pg.query('DELETE FROM storage.objects WHERE bucket_id=$1 AND name=$2',[bucket,path]));}return{data:[],error:null};},
  async download(path){const bytes=objects.get(bucket+'/'+path);if(state.afterDownload){const hook=state.afterDownload;state.afterDownload=null;await hook();}return bytes?{data:new Blob([bytes]),error:null}:{data:null,error:{status:404}};},
  async createSignedUploadUrl(path){const token=randomUUID();tickets.set(token,{bucket,path});return{data:{path,token,signedUrl:storageOrigin+'/storage/v1/object/upload/sign/'+bucket+'/'+path+'?token='+token},error:null};},
 })}};
 const require=createRequire(import.meta.url),cache=new Map(),env={WORK_TEAM_FILES_ENABLED:'true',WORK_TEAM_DELETE_ENABLED:'true',WORK_TEAM_CHAT_WRITES_TRACKED:'true',WORK_TEAM_DOCUMENTS_ENABLED:'true',WORK_TEAM_WORKING_ENABLED:'true',WORKSPACE_BROWSER_USER_IDS:'user_Alpha,user_Beta,user_Gamma',NEXT_PUBLIC_SUPABASE_URL:storageOrigin};
 const mocks={'./app-restore-ledger':{recordAppRestoreIntents:async scopes=>{if(state.failRestore)throw Error('SYNTHETIC restore ledger unavailable');restoreIntents.push(...structuredClone(scopes));}},'server-only':{},'@/lib/db':{db},'@clerk/nextjs/server':{auth:async()=>({userId:state.sessionActor??state.actor,sessionId:state.session}),clerkClient:async()=>({users:{getUser:async id=>{if(!state.registeredUsers.includes(id))throw Object.assign(Error('SYNTHETIC absent account'),{status:404});return{id,banned:state.bannedUsers.includes(id),locked:false};}},sessions:{getSession:async id=>({id,userId:state.actor,status:'active',expireAt:Date.now()+60000})}})},'@/lib/auth':{requireAuth:async()=>state.actor?{userId:state.actor}:NextResponse.json({error:'SYNTHETIC unauthorized'},{status:401})},'next/server':{NextResponse,NextRequest},'next-intl/server':{getTranslations:async()=>x=>x},'@/lib/rateLimit':{rateLimit:async()=>({allowed:true})}};
 function load(file){file=resolve(root,file);if(cache.has(file))return cache.get(file);if(file.endsWith('.json'))return JSON.parse(readFileSync(file,'utf8'));const m={exports:{}};cache.set(file,m.exports);const compiled=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
  new Function('require','module','exports','process',compiled)(id=>{if(mocks[id])return mocks[id];if(id.startsWith('node:')||id==='sharp')return require(id);if(id.startsWith('@/')){let next=id.slice(2);if(!next.endsWith('.json'))next+='.ts';return load(next);}if(id.startsWith('.'))return load(resolve(dirname(file),id+(id.endsWith('.json')?'':'.ts')));throw Error('Unexpected fixture import '+id);},m,m.exports,{env});return m.exports;
 }
 function response(r,url){Object.defineProperty(r,'url',{value:url,configurable:true});return r;}
 async function fetch(input,init={}){
  const url=new URL(input instanceof Request?input.url:String(input)),headers=new Headers(init.headers??(input instanceof Request?input.headers:undefined)),method=init.method??(input instanceof Request?input.method:'GET');calls.push({http:method,path:url.pathname,actor:state.actor});
  if(url.origin===storageOrigin){
   if(method!=='PUT')throw Error('Unexpected synthetic provider operation');const t=tickets.get(url.searchParams.get('token'));if(!t||url.pathname!=='/storage/v1/object/upload/sign/'+t.bucket+'/'+t.path||headers.get('x-upsert')!=='false')return response(new Response('{}',{status:400}),url.href);
   const req=new Request(url,{...init,headers}),bytes=new Uint8Array(await req.arrayBuffer()),k=t.bucket+'/'+t.path;if(objects.has(k))return response(new Response('{}',{status:409}),url.href);
   objects.set(k,bytes);await serialize(()=>h.pg.query('INSERT INTO storage.objects(bucket_id,name,metadata) VALUES($1,$2,$3::jsonb)',[t.bucket,t.path,JSON.stringify({size:bytes.length,mimetype:headers.get('content-type')})]));
   if(state.loseProviderReply){state.loseProviderReply=false;throw Error('SYNTHETIC lost provider reply');}return response(Response.json({Key:k}),url.href);
  }
  if(url.origin!==origin)throw Error('Fixture cannot contact real provider');
  if(method!=='GET'){headers.set('Origin',origin);headers.set('Sec-Fetch-Site','same-origin');}
  const req=input instanceof NextRequest&&!init.body?input:new NextRequest(url,{...init,method,headers});let file,params={};
  if(url.pathname.startsWith('/api/work/tools/')){const a=url.pathname.slice('/api/work/tools/'.length).split('/');if(a[0]==='accounts'&&a.length===1)file='app/api/work/tools/accounts/route.ts';else if(a[0]==='documents'&&a.length===1)file='app/api/work/tools/documents/route.ts';else if(a[0]==='documents'&&a.length>=2){params={id:a[1]};if(a.length===2)file='app/api/work/tools/documents/[id]/route.ts';else if(['members','validate','library'].includes(a[2])&&a.length===3)file='app/api/work/tools/documents/[id]/'+a[2]+'/route.ts';else if(['files','library'].includes(a[2])&&a.length===4){params.fileId=a[3];file='app/api/work/tools/documents/[id]/'+a[2]+'/[fileId]/route.ts';}else if(a[2]==='working'){params.parts=a.slice(3);file='app/api/work/tools/documents/[id]/working/[[...parts]]/route.ts';}}}
  else if(url.pathname==='/api/work/browser-access')file='app/api/work/browser-access/route.ts';
  else if(url.pathname==='/api/work/teams')file='app/api/work/teams/route.ts';
  else if(url.pathname==='/api/work/team-files/purges')file='app/api/work/team-files/purges/route.ts';
  else if(url.pathname==='/api/work/browser/collaboration')file='app/api/work/browser/collaboration/route.ts';
  else if(/^\/api\/work\/browser\/projects\/[^/]+\/(references|sources|planning)$/.test(url.pathname)){const parts=url.pathname.split('/');params={id:parts[5]};file='app/api/work/browser/projects/[id]/'+parts[6]+'/route.ts';}
  else if(url.pathname==='/api/work/browser/projects')file='app/api/work/browser/projects/route.ts';
  else if(url.pathname==='/api/work/browser/validate')file='app/api/work/browser/validate/route.ts';
  else {let m=url.pathname.match(/^\/api\/work\/browser\/projects\/([^/]+)\/library(?:\/([^/]+))?$/);if(m){file=m[2]?'app/api/work/browser/projects/[id]/library/[fileId]/route.ts':'app/api/work/browser/projects/[id]/library/route.ts';params={id:m[1],...(m[2]?{fileId:m[2]}:{})};}else {m=url.pathname.match(/^\/api\/work\/browser\/projects\/([^/]+)\/working$/);if(m){file='app/api/work/browser/projects/[id]/working/route.ts';params={id:m[1]};}else{m=url.pathname.match(/^\/api\/work\/browser\/projects\/([^/]+)\/files\/([^/]+)$/);if(m){file='app/api/work/browser/projects/[id]/files/[fileId]/route.ts';params={id:m[1],fileId:m[2]};}}}
  }
  if(!file)throw Error('Unexpected fixture endpoint '+url.pathname);
  const copy=req.clone();let action=null;if(method==='POST'&&(url.pathname.endsWith('/working')||url.pathname.endsWith('/library'))){try{action=(await copy.json()).action;}catch{}}
  if(action==='commit'&&state.failBeforeCommitReply){state.failBeforeCommitReply=false;throw Error('SYNTHETIC request disconnected before server');}
  const result=await load(file)[method](req,{params:Promise.resolve(params)});
  if(action==='create_folder'&&state.loseFolderReply&&result.status===200){state.loseFolderReply=false;throw Error('SYNTHETIC folder reply lost');}
  if(['begin','reserve'].includes(action)&&state.loseBeginReply&&result.status===200){state.loseBeginReply=false;throw Error('SYNTHETIC begin reply lost');}
  if(action==='commit'&&state.loseCommitReply&&result.status===200){const v=await result.clone().json();if(v.state==='committed'){state.loseCommitReply=false;throw Error('SYNTHETIC committed reply lost');}}
  if(url.pathname==='/api/work/team-files/purges'&&state.losePurgeReply&&result.status===202){state.losePurgeReply=false;throw Error('SYNTHETIC accepted deletion reply lost');}
  return response(result,url.href);
 }
 return{h,state,objects,tickets,calls,sqlErrors,restoreIntents,db,fetch:async(...args)=>{try{return await fetch(...args);}catch(e){calls.push({fixtureFailure:e.message});throw e;}},origin,storageOrigin,load,env,async close(){await queue;await h.close();},async reset(){objects.clear();tickets.clear();calls.length=0;sqlErrors.length=0;}};
 }catch(e){await h.close();throw e;}
}
