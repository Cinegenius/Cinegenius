import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createTeamErasureDb} from './team-file-erasure-base-fixture.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
let h,originalDefinition;let sequence=0;
const session='a'.repeat(64),planMime='application/vnd.cinegenius.floorplan+json',shotMime='application/vnd.cinegenius.shotmaker+json';
const migration='20261202160054_workspace_team_editable_documents.sql';
before(async()=>{
 h=await createTeamErasureDb({baselineRoot:root,accountMigrationPath:root+'/supabase/migrations/20261125165142_account_erasure_requests.sql',teamFilesMigrationPath:root+'/supabase/migrations/20261126084543_workspace_team_files.sql',expectedTeamFilesSHA:'704f834558d8f6a303bce883f84539749af30705c6e49da7ace55a2177dc1411'});
 for(const file of ['20261126130731_workspace_team_file_erasure_addon.sql','20261127113835_workspace_team_file_permanent_delete.sql','20261130205757_workspace_team_file_reconcile_v2.sql'])await h.pg.exec(readFileSync(root+'/supabase/migrations/'+file,'utf8'));
 originalDefinition=await h.value("SELECT pg_get_functiondef('workspace_team_files_v1(text,text,text,jsonb)'::regprocedure) v");
 await h.pg.exec(readFileSync(root+'/supabase/migrations/'+migration,'utf8'));
});
after(async()=>h?.close());
async function tx(fn){await h.pg.exec('BEGIN');try{await fn();}finally{await h.pg.exec('ROLLBACK');}}
async function denied(fn,code){await h.pg.exec('SAVEPOINT denied');try{await assert.rejects(fn,e=>e.code===code);}finally{await h.pg.exec('ROLLBACK TO SAVEPOINT denied;RELEASE SAVEPOINT denied');}}
async function teamChange(actor,action,team,p={}){const row=(await h.teams(actor,'list')).teams.find(t=>t.id===team);return h.teams(actor,action,{teamId:team,revision:row.revision,...p});}
async function setup(){const team=(await h.teams('actor','create_team',{name:'SYNTHETIC portable documents'})).teamId;await teamChange('actor','invite',team,{userId:'peer'});await teamChange('peer','accept',team);const listing=await h.files('peer','list',{teamId:team},session);return {team,folder:listing.folders.find(f=>f.systemKey==='plans')};}
async function reserve(s,{name='Synthetic '+(++sequence)+'.cgplan',mime=planMime,file=null,size=100,actor='peer'}={}){const listing=await h.files(actor,'list',{teamId:s.team},session);const key='reserve-document-'+(++sequence);const result=await h.files(actor,'reserve',{teamId:s.team,teamRevision:listing.teamRevision,folderId:s.folder.id,folderRevision:s.folder.revision,key,fileId:file?.id??null,fileRevision:file?.revision??0,name,mime,size,sha256:'c'.repeat(64)},session);const intent=await h.files(actor,'inspect_upload',{teamId:s.team,uploadId:result.uploadId},session);return {key,result,intent,actor};}
const commit=(s,u)=>h.files(u.actor,'commit_upload',{teamId:s.team,uploadId:u.result.uploadId,verifiedSha256:u.intent.sha256,verifiedSize:u.intent.size,verifiedMime:u.intent.mime,bucket:'workspace-team-files',path:u.intent.path},session);

test('migration keeps service-only rights, private bucket and the exact dispatcher except two additive clauses',()=>tx(async()=>{
 for(const role of ['anon','authenticated'])assert.equal(await h.value("SELECT has_function_privilege($1,'workspace_team_files_v1(text,text,text,jsonb)','EXECUTE') v",[role]),false);
 assert.equal(await h.value("SELECT has_function_privilege('service_role','workspace_team_files_v1(text,text,text,jsonb)','EXECUTE') v"),true);
 const bucket=(await h.rows("SELECT * FROM storage.buckets WHERE id='workspace-team-files'"))[0];assert.equal(bucket.public,false);assert.equal(bucket.file_size_limit,26214400);assert.equal(bucket.allowed_mime_types.length,10);assert.ok(bucket.allowed_mime_types.includes(planMime));assert.ok(bucket.allowed_mime_types.includes(shotMime));assert.ok(!bucket.allowed_mime_types.includes('application/json'));
 const sql=readFileSync(root+'/supabase/migrations/'+migration,'utf8');const old=[...sql.matchAll(/old_fragment := \$old\$([\s\S]*?)\$old\$;/g)].map(x=>x[1]);const next=[...sql.matchAll(/new_fragment := \$new\$([\s\S]*?)\$new\$;/g)].map(x=>x[1]);assert.equal(old.length,2);
 const expected=old.reduce((value,fragment,i)=>value.replace(fragment,next[i]),originalDefinition);
 assert.equal(await h.value("SELECT pg_get_functiondef('workspace_team_files_v1(text,text,text,jsonb)'::regprocedure) v"),expected);
}));

test('only the two exact extension/MIME pairs reserve; generic archives and mismatched formats remain rejected',()=>tx(async()=>{
 const s=await setup();for(const [name,mime] of [['Plan.cgplan',planMime],['Shots.cgshot',shotMime]])assert.equal((await reserve(s,{name,mime})).intent.mime,mime);
 for(const [name,mime] of [['Plan.cgplan',shotMime],['Plan.json','application/json'],['Plan.zip','application/zip'],['Plan.cgshot','application/json'],['Plan.svg','image/svg+xml']])await denied(()=>reserve(s,{name,mime}),'22023');
 await denied(()=>reserve(s,{size:26214401}),'22023');
}));

test('legacy pagination filters originals before limiting; opt-in listing shares the same folders and current files',()=>tx(async()=>{
 const s=await setup();
 for(let i=0;i<103;i++)await commit(s,await reserve(s,{name:'Plan '+i+'.cgplan'}));
 for(let i=0;i<102;i++)await commit(s,await reserve(s,{name:'Export '+i+'.pdf',mime:'application/pdf'}));
 const old=await h.files('peer','list',{teamId:s.team,folderId:s.folder.id},session);assert.equal(old.files.length,100);assert.ok(old.files.every(f=>f.mime==='application/pdf'));assert.ok(old.nextCursor);
 const rest=await h.files('peer','list',{teamId:s.team,folderId:s.folder.id,cursor:old.nextCursor},session);assert.equal(rest.files.length,2);assert.equal(rest.nextCursor,null);
 const all=[];let cursor=null;do{const page=await h.files('peer','list',{teamId:s.team,folderId:s.folder.id,cursor,includeDocuments:true},session);all.push(...page.files);cursor=page.nextCursor;assert.deepEqual(page.folders,old.folders);}while(cursor);
 assert.equal(all.length,205);assert.equal(new Set(all.map(f=>f.id)).size,205);assert.equal(all.filter(f=>f.mime===planMime).length,103);
 const selected=all.at(-1);const single=await h.files('peer','list',{teamId:s.team,includeDocuments:true,documentFileId:selected.id},session);assert.deepEqual(single.files,[selected]);assert.equal(single.nextCursor,null);assert.deepEqual(single.folders,old.folders);
}));

test('typed replacement is immutable CAS; stale writers, new sessions and revoked members retain denial',()=>tx(async()=>{
 const s=await setup(),first=await reserve(s,{name:'Stable.cgshot',mime:shotMime}),saved=await commit(s,first);
 const next=await reserve(s,{name:'Stable.cgshot',mime:shotMime,file:saved.file}),conflicting=await reserve(s,{name:'Stable.cgshot',mime:shotMime,file:saved.file});
 const updated=await commit(s,next);assert.equal(updated.file.id,saved.file.id);assert.notEqual(updated.file.versionId,saved.file.versionId);assert.equal(updated.file.revision,saved.file.revision+1);await denied(()=>commit(s,conflicting),'PT409');
 const readback=await h.value('SELECT workspace_team_file_reconcile_v2($1,$2,$3::jsonb) v',['peer','b'.repeat(64),JSON.stringify({teamId:s.team,requestKey:first.key,uploadId:first.result.uploadId})]);assert.equal(readback.state,'committed');assert.equal(readback.proof.versionId,saved.file.versionId);
 await denied(()=>h.files('peer','upload_ticket',{teamId:s.team,uploadId:next.result.uploadId},'b'.repeat(64)),'PT404');
 await teamChange('actor','remove_member',s.team,{userId:'peer'});await denied(()=>h.files('peer','list',{teamId:s.team,includeDocuments:true},session),'PT404');await denied(()=>h.files('peer','read_file',{teamId:s.team,fileId:saved.file.id},session),'PT404');
 assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_file_versions'),2);
}));

test('account block rejects typed reserve and list using the existing dispatcher',()=>tx(async()=>{
 const s=await setup();await h.pg.query("INSERT INTO account_erasure_private.team_actor_blocks(actor_hash) VALUES(account_erasure_private.team_actor_hash('peer'))");
 await denied(()=>reserve(s),'PT409');await denied(()=>h.files('peer','list',{teamId:s.team,includeDocuments:true},session),'PT409');
 assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_file_uploads'),0);
}));
test('literal filename search runs before pagination and does not treat percent or underscore as wildcards',()=>tx(async()=>{
 const s=await setup();for(let i=0;i<103;i++)await commit(s,await reserve(s,{name:'Unrelated '+i+'.cgplan'}));
 const target=await commit(s,await reserve(s,{name:'Light 100%_A.cgplan'}));
 for(const term of ['100%_','LIGHT']){const list=await h.files('peer','list',{teamId:s.team,includeDocuments:true,documentSearch:term},session);assert.deepEqual(list.files.map(f=>f.id),[target.file.id]);assert.equal(list.nextCursor,null);}
 const no=await h.files('peer','list',{teamId:s.team,includeDocuments:true,documentSearch:'no such file'},session);assert.equal(no.files.length,0);
}));
