import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import ts from 'typescript';
import {NextRequest,NextResponse} from 'next/server.js';
import {createTeamErasureDb} from './team-file-erasure-base-fixture.mjs';
const root=fileURLToPath(new URL('..',import.meta.url)),require=createRequire(import.meta.url);
const old='a'.repeat(64),fresh='e'.repeat(64);let h,seq=0;
before(async()=>{
 h=await createTeamErasureDb({baselineRoot:root,accountMigrationPath:root+'/supabase/migrations/20261125165142_account_erasure_requests.sql',teamFilesMigrationPath:root+'/supabase/migrations/20261126084543_workspace_team_files.sql',expectedTeamFilesSHA:'704f834558d8f6a303bce883f84539749af30705c6e49da7ace55a2177dc1411'});
 for(const file of ['20261126130731_workspace_team_file_erasure_addon.sql','20261127113835_workspace_team_file_permanent_delete.sql','20261130205757_workspace_team_file_reconcile_v2.sql'])await h.pg.exec(readFileSync(root+'/supabase/migrations/'+file,'utf8'));
});
after(async()=>h?.close());
async function tx(fn){await h.pg.exec('BEGIN');try{await fn();}finally{await h.pg.exec('ROLLBACK');}}
async function denied(fn,code){await h.pg.exec('SAVEPOINT negative');try{await assert.rejects(fn,e=>e.code===code);}finally{await h.pg.exec('ROLLBACK TO SAVEPOINT negative;RELEASE SAVEPOINT negative');}}
async function change(actor,action,team,p={}){const revision=(await h.teams(actor,'list')).teams.find(t=>t.id===team).revision;return h.teams(actor,action,{teamId:team,revision,...p});}
async function setup(){const team=(await h.teams('actor','create_team',{name:'SYNTHETIC reconcile'})).teamId;await change('actor','invite',team,{userId:'peer'});await change('peer','accept',team);return {team,folder:(await h.files('peer','list',{teamId:team},old)).folders.find(f=>f.systemKey==='plans')};}
async function reserve({team,folder},actor='peer',file=null){const listing=await h.files(actor,'list',{teamId:team},old),key='reconcile-reserve-'+(++seq);const result=await h.files(actor,'reserve',{teamId:team,teamRevision:listing.teamRevision,folderId:folder.id,folderRevision:folder.revision,key,fileId:file?.id??null,fileRevision:file?.revision??0,name:'SYNTHETIC.pdf',mime:'application/pdf',size:32,sha256:'c'.repeat(64)},old);return {result,key,state:await h.files(actor,'inspect_upload',{teamId:team,uploadId:result.uploadId},old)};}
const commit=(team,u,actor='peer',session=old)=>h.files(actor,'commit_upload',{teamId:team,uploadId:u.result.uploadId,verifiedSha256:u.state.sha256,verifiedSize:u.state.size,verifiedMime:u.state.mime,bucket:'workspace-team-files',path:u.state.path},session);
const reconcile=(team,u,actor='peer',id=u.result.uploadId,session=fresh)=>h.value('SELECT public.workspace_team_file_reconcile_v2($1,$2,$3::jsonb) v',[actor,session,JSON.stringify({teamId:team,requestKey:u.key,uploadId:id})]);
// Explicit synthetic clock travel only; restore the fence before any assertion.
async function expire(u){await h.pg.exec('ALTER TABLE public.workspace_team_file_uploads DISABLE TRIGGER workspace_team_file_reconcile_upload');try{await h.pg.query("UPDATE public.workspace_team_file_uploads SET commit_until=clock_timestamp()-interval '4 hours',storage_until=clock_timestamp()-interval '3 hours' WHERE id=$1",[u.result.uploadId]);}finally{await h.pg.exec('ALTER TABLE public.workspace_team_file_uploads ENABLE TRIGGER workspace_team_file_reconcile_upload');}}

test('v2 is service-only, adds no table or public grant, and leaves v1 dispatch unchanged',()=>tx(async()=>{
 for(const role of ['anon','authenticated'])assert.equal(await h.value('SELECT has_function_privilege($1,\'public.workspace_team_file_reconcile_v2(text,text,jsonb)\',\'EXECUTE\') v',[role]),false);
 assert.equal(await h.value("SELECT has_function_privilege('service_role','public.workspace_team_file_reconcile_v2(text,text,jsonb)','EXECUTE') v"),true);
 assert.equal(await h.value("SELECT enabled v FROM workspace_team_file_purge_private.runtime"),false);
}));
test('lost reserve ACK is read by original key after login, with no writes and no new v1 ticket/commit rights',()=>tx(async()=>{
 const s=await setup(),u=await reserve(s),before=await h.rows('SELECT * FROM workspace_team_file_uploads');
 const state=await reconcile(s.team,u,'peer',null);assert.equal(state.state,'pending');assert.equal(state.uploadId,u.result.uploadId);assert.equal(state.intent.sha256,u.state.sha256);
 for(const action of ['inspect_upload','upload_ticket','register_ticket','commit_upload'])await denied(()=>h.files('peer',action,{teamId:s.team,uploadId:u.result.uploadId},fresh),'PT404');
 assert.deepEqual(await h.rows('SELECT * FROM workspace_team_file_uploads'),before);
 assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_file_versions'),0);
}));
test('lost commit ACK followed by another owner new head returns immutable original version, even in fresh session',()=>tx(async()=>{
 const s=await setup(),u=await reserve(s),first=await commit(s.team,u),next=await reserve(s,'actor',first.file),second=await commit(s.team,next,'actor');
 const legacy=await h.files('peer','inspect_upload',{teamId:s.team,uploadId:u.result.uploadId},old);assert.equal(legacy.committedVersionId,first.committedVersionId);assert.equal(legacy.file.versionId,second.committedVersionId);
 const result=await reconcile(s.team,u);assert.equal(result.state,'committed');assert.equal(result.proof.versionId,first.committedVersionId);assert.equal(result.intent.versionId,first.committedVersionId);assert.notEqual(result.intent.versionId,second.committedVersionId);assert.equal('file'in result,false);
 await denied(()=>h.pg.query('UPDATE workspace_team_file_versions SET byte_size=31 WHERE id=$1',[first.committedVersionId]),'PT409');
 await denied(()=>h.pg.query("UPDATE workspace_team_file_uploads SET name='Other.pdf' WHERE id=$1",[u.result.uploadId]),'PT409');
}));
test('unknown key, wrong upload ID and another active owner reveal no intent and never imply no commit',()=>tx(async()=>{
 const s=await setup(),u=await reserve(s);await commit(s.team,u);
 for(const state of [await reconcile(s.team,{...u,key:'never-reached-server'}),await reconcile(s.team,u,'actor'),await reconcile(s.team,u,'peer','00000000-0000-4000-8000-000000000001')]){assert.equal(state.state,'unresolved');assert.equal(state.intent,null);assert.equal(state.proof,null);}
}));
test('fresh membership, archived team, account barrier and purge fence cannot be bypassed by a known key',()=>tx(async()=>{
 const s=await setup(),u=await reserve(s);await change('actor','remove_member',s.team,{userId:'peer'});await denied(()=>reconcile(s.team,u),'PT404');
 const s2=await setup(),u2=await reserve(s2);await h.pg.query("INSERT INTO account_erasure_private.team_actor_blocks(actor_hash) VALUES(account_erasure_private.team_actor_hash('peer'))");await denied(()=>reconcile(s2.team,u2),'PT409');await h.pg.exec('DELETE FROM account_erasure_private.team_actor_blocks');
 await h.pg.query('UPDATE workspace_teams SET archived_at=clock_timestamp() WHERE id=$1',[s2.team]);await denied(()=>reconcile(s2.team,u2),'PT404');
 const s3=await setup(),u3=await reserve(s3);await h.pg.exec("UPDATE workspace_team_file_purge_private.runtime SET enabled=true,writer_since=clock_timestamp()-interval '1 day',finish_grace_seconds=0,evidence='SYNTHETIC LOCAL only no provider claims',reviewed_fingerprint=workspace_team_file_purge_private.fingerprint()");
 const preview=await h.value("SELECT public.workspace_team_file_purges_v1('actor',$1,'preview',$2::jsonb) v",[old,JSON.stringify({teamId:s3.team,kind:'folder',id:s3.folder.id})]);
 await h.value("SELECT public.workspace_team_file_purges_v1('actor',$1,'purge_folder',$2::jsonb) v",[old,JSON.stringify({teamId:s3.team,id:s3.folder.id,teamRevision:preview.preview.teamRevision,filesRevision:preview.preview.filesRevision,revision:preview.preview.revision,digest:preview.preview.digest,key:'synthetic-purge-key',confirmed:true})]);
 await denied(()=>reconcile(s3.team,u3),'PT409');
}));
test('elapsed time and a missing object alone are pending; positive cleanup fences every future commit',()=>tx(async()=>{
 const s=await setup(),u=await reserve(s);await expire(u);assert.equal((await reconcile(s.team,u)).state,'pending');
 await h.value('SELECT public.workspace_team_file_stage_cleanup($1,true) v',[u.result.uploadId]);const r=await reconcile(s.team,u);assert.equal(r.state,'notCommitted');assert.ok(Date.parse(r.proof.closedAt)>Date.parse(r.proof.storageUntil));
 await denied(()=>commit(s.team,u),'PT410');
 await denied(()=>h.pg.query('UPDATE workspace_team_file_uploads SET committed_at=clock_timestamp() WHERE id=$1',[u.result.uploadId]),'PT409');
 await denied(()=>h.pg.query('UPDATE workspace_team_file_uploads SET storage_cleaned_at=NULL WHERE id=$1',[u.result.uploadId]),'PT409');
 await denied(()=>h.pg.query("INSERT INTO workspace_team_file_versions(id,team_id,file_id,uploaded_by,storage_bucket,storage_path,mime_type,byte_size,content_sha256) VALUES($1,$2,$3,'peer','workspace-team-files',$4,'application/pdf',32,$5)",[u.state.versionId,s.team,u.state.fileId,u.state.path,u.state.sha256]),'PT409');
}));
test('storage remnants and unknown writers prevent terminal no-commit even with a cleanup marker',()=>tx(async()=>{
 const s=await setup(),u=await reserve(s);await expire(u);await h.value('SELECT public.workspace_team_file_stage_cleanup($1,true) v',[u.result.uploadId]);
 await h.pg.query("INSERT INTO storage.objects(bucket_id,name) VALUES('workspace-team-files',$1)",[u.state.path]);assert.equal((await reconcile(s.team,u)).state,'pending');await h.pg.exec('DELETE FROM storage.objects');
 await h.pg.query("INSERT INTO account_erasure_private.team_copy_attempts(upload_id,owner_id,path,content_sha256,state) VALUES($1,'peer','synthetic-path',$2,'unknown')",[u.result.uploadId,u.state.sha256]);assert.equal((await reconcile(s.team,u)).state,'pending');
}));
test('disabled commit fence and missing original version never produce a terminal acknowledgement',()=>tx(async()=>{
 const s=await setup(),u=await reserve(s),saved=await commit(s.team,u);
 await h.pg.exec('ALTER TABLE workspace_team_file_uploads DISABLE TRIGGER workspace_team_file_reconcile_upload');await denied(()=>reconcile(s.team,u),'P0001');await h.pg.exec('ALTER TABLE workspace_team_file_uploads ENABLE TRIGGER workspace_team_file_reconcile_upload');
 await h.pg.query('UPDATE workspace_team_files SET head_version=NULL WHERE id=$1',[saved.file.id]);await h.pg.query('DELETE FROM workspace_team_file_versions WHERE id=$1',[saved.committedVersionId]);assert.equal((await reconcile(s.team,u)).state,'unresolved');
}));

function apiFixture(){
 let actor='peer',session='new-clerk-session',allowed=true,override;const calls=[],cache=new Map();
 const mocks={'server-only':{},'@clerk/nextjs/server':{auth:async()=>({userId:actor,sessionId:session})},'@/lib/auth':{requireAuth:async()=>actor?{userId:actor}:NextResponse.json({},{status:401})},'@/lib/rateLimit':{rateLimit:async()=>({allowed})},'next-intl/server':{getTranslations:async ns=>key=>ns+'.'+key},'@/lib/messaging-backend':{MESSAGING_HEADERS:{'Cache-Control':'private, no-store','Vercel-CDN-Cache-Control':'no-store'},messagingAccountId:v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v)},'@/lib/db':{db:{rpc:async(name,args)=>{calls.push({name,args});await h.pg.exec('SAVEPOINT http');try{let data=await h.value('SELECT public.workspace_team_file_reconcile_v2($1,$2,$3::jsonb) v',[args.p_actor,args.p_session_hash,JSON.stringify(args.p)]);if(override)data=override(data);return {data,error:null};}catch(e){await h.pg.exec('ROLLBACK TO SAVEPOINT http');return {data:null,error:{code:e.code}};}finally{await h.pg.exec('RELEASE SAVEPOINT http');}}}}};
 function load(path){if(cache.has(path))return cache.get(path);const mod={exports:{}};const code=ts.transpileModule(readFileSync(root+'/'+path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;new Function('require','module','exports',code)(name=>name in mocks?mocks[name]:name.startsWith('@/lib/')?load('lib/'+name.slice(6)+'.ts'):name.startsWith('./')?load(path.slice(0,path.lastIndexOf('/')+1)+name.slice(2)+'.ts'):require(name),mod,mod.exports);cache.set(path,mod.exports);return mod.exports;}
 const route=load('app/api/work/team-files/uploads/reconcile/route.ts');
 return {route,calls,set(v){if('actor'in v)actor=v.actor;if('allowed'in v)allowed=v.allowed;if('session'in v)session=v.session;if('override'in v)override=v.override;},post(body,headers={}){return route.POST(new NextRequest('https://app.invalid/api/work/team-files/uploads/reconcile',{method:'POST',headers:{'X-Team-Account':actor??'','Origin':'https://app.invalid','Content-Type':'application/json',...headers},body:JSON.stringify(body)}));}};
}
async function flags(fn){const keys=['WORK_TEAM_FILES_ENABLED','WORK_TEAM_FILES_RECONCILE_V2_ENABLED'],previous=keys.map(k=>process.env[k]);try{for(const k of keys)process.env[k]='true';await fn();}finally{keys.forEach((k,i)=>previous[i]===undefined?delete process.env[k]:process.env[k]=previous[i]);}}
test('actual HTTP route is opt-in, fresh-auth/account/origin/rate bound and private, without storage capability',()=>tx(()=>flags(async()=>{
 const s=await setup(),u=await reserve(s),f=apiFixture(),body={version:2,accountId:'peer',teamId:s.team,requestKey:u.key,uploadId:null};
 process.env.WORK_TEAM_FILES_RECONCILE_V2_ENABLED='false';assert.equal((await f.post(body)).status,503);process.env.WORK_TEAM_FILES_RECONCILE_V2_ENABLED='true';
 f.set({actor:null});assert.equal((await f.post(body)).status,401);f.set({actor:'peer',session:null});assert.equal((await f.post(body)).status,401);f.set({session:'new-clerk-session'});
 assert.equal((await f.post(body,{'X-Team-Account':'actor'})).status,403);assert.equal((await f.post({...body,accountId:'actor'})).status,403);assert.equal((await f.post(body,{Origin:'https://other.invalid'})).status,403);assert.equal((await f.post(body,{'Sec-Fetch-Site':'cross-site'})).status,403);
 f.set({allowed:false});assert.equal((await f.post(body)).status,429);f.set({allowed:true});assert.equal(f.calls.length,0);
 const response=await f.post(body);assert.equal(response.status,200);assert.match(response.headers.get('Cache-Control'),/no-store/);assert.match(response.headers.get('Vercel-CDN-Cache-Control'),/no-store/);const data=await response.json();assert.equal(data.state,'pending');assert.equal(data.readOnly,true);assert.equal(f.calls[0].args.p_session_hash,createHash('sha256').update('new-clerk-session').digest('hex'));assert.equal(f.calls[0].name,'workspace_team_file_reconcile_v2');assert.equal('path'in data,false);
})));
test('actual HTTP validation rejects loose/v1/foreign/extra proof replies and preserves unknown states',()=>tx(()=>flags(async()=>{
 const s=await setup(),u=await reserve(s),f=apiFixture(),body={version:2,accountId:'peer',teamId:s.team,requestKey:u.key,uploadId:u.result.uploadId};
 for(const patch of [{version:1},{requestKey:'bad'},{uploadId:'bad'},{extra:true}])assert.equal((await f.post({...body,...patch})).status,400);
 await commit(s.team,u);
 for(const corrupt of [v=>({...v,version:1}),v=>({...v,accountId:'other'}),v=>({...v,teamId:'00000000-0000-4000-8000-000000000001'}),v=>({...v,requestKey:'another-key'}),v=>({...v,privatePath:'leak'}),v=>({...v,proof:{...v.proof,versionId:'00000000-0000-4000-8000-000000000001'}}),v=>({...v,intent:{...v.intent,size:0}}),v=>({...v,intent:{...v.intent,name:'bad.unsupported',mime:null}}),v=>({...v,proof:{...v.proof,committedAt:'invalid'}})]){f.set({override:corrupt});assert.equal((await f.post(body)).status,503);}
 f.set({override:undefined});assert.equal((await (await f.post(body)).json()).state,'committed');assert.equal((await (await f.post({...body,requestKey:'never-received'})).json()).state,'unresolved');
})));
