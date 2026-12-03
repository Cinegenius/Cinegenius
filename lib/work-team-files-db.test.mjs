import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,resolve} from 'node:path';
const canonical=process.env.CG_TEAM_FILES_BASE??resolve(dirname(fileURLToPath(import.meta.url)),'..');
const {createMessagingDb}=await import(pathToFileURL(canonical+'/lib/messaging-db-fixture.mjs'));
let pg,n=0;const sessions={actor:'a'.repeat(64),peer:'b'.repeat(64),other:'c'.repeat(64)};
before(async()=>{
 pg=await createMessagingDb();
 await pg.exec('create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);create table media_assets(storage_path text primary key,reference_url text unique,owner_user_id text,mime_type text,source_type text,source_id text,content_sha256 text);');
 for(const name of ['20261113235706_private_message_attachments.sql','20261122161544_workspace_team_channels.sql'])await pg.exec(readFileSync(canonical+'/supabase/migrations/'+name,'utf8'));
 await pg.exec("insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('protected-media','protected-media',false,4194304,array['image/jpeg','image/png','image/webp'])");
 await pg.exec(readFileSync(new URL('../supabase/migrations/20261126084543_workspace_team_files.sql',import.meta.url),'utf8'));
});
after(async()=>pg?.close());
const rows=async(sql,args=[])=>(await pg.query(sql,args)).rows;
const value=async(sql,args=[])=>(await rows(sql,args))[0].v;
const teams=(actor,action,p={})=>value('select workspace_teams_v1($1,$2,$3::jsonb) v',[actor,action,JSON.stringify({key:'team-fixture-'+(++n),...p})]);
async function teamChange(actor,action,teamId,p={}){const revision=(await teams(actor,'list')).teams.find(t=>t.id===teamId)?.revision;return teams(actor,action,{teamId,revision,...p});}
const files=(actor,action,p={},session=sessions[actor])=>value('select workspace_team_files_v1($1,$2,$3,$4::jsonb) v',[actor,session,action,JSON.stringify({key:'file-fixture-'+(++n),...p})]);
const list=(actor,teamId,p={})=>files(actor,'list',{teamId,...p});
async function change(actor,action,teamId,p={}){const state=await list(actor,teamId);return files(actor,action,{teamId,teamRevision:state.teamRevision,...p});}
async function fixture(){const team=(await teams('actor','create_team',{name:'Team A'})).teamId;await teamChange('actor','invite',team,{userId:'peer'});await teamChange('peer','accept',team);return {team,folder:(await list('actor',team)).folders.find(f=>f.systemKey==='plans')};}
async function reserve(actor,team,folder,extra={}){return change(actor,'reserve',team,{folderId:folder.id,folderRevision:folder.revision,fileId:null,fileRevision:0,name:'Plan.pdf',mime:'application/pdf',size:32,sha256:'d'.repeat(64),...extra});}
async function commit(actor,team,id,key='commit-fixture-'+(++n)) {const upload=await files(actor,'inspect_upload',{teamId:team,uploadId:id});if(upload.state==='committed')return upload;return files(actor,'commit_upload',{teamId:team,uploadId:id,key,verifiedSha256:upload.sha256,verifiedSize:upload.size,verifiedMime:upload.mime,bucket:'workspace-team-files',path:upload.path});}
async function tx(fn){await pg.exec('begin');try{await fn();}finally{await pg.exec('rollback');}}
async function denied(fn,code){await pg.exec('savepoint expected_error');try{await assert.rejects(fn,e=>e.code===code);}finally{await pg.exec('rollback to savepoint expected_error');}}

test('all online Teams receive the same nine canonical system identities; outsider/local UUID is no membership',()=>tx(async()=>{
 const {team}=await fixture();const a=await list('actor',team),b=await list('peer',team);
 assert.equal(a.folders.length,9);assert.deepEqual(a.folders,b.folders);assert.equal(new Set(a.folders.map(f=>f.systemKey)).size,9);
 assert.equal(a.files.length,0);await denied(()=>list('other',team),'PT404');
 const own=(await teams('other','create_team',{name:'Other'})).teamId;
 assert.equal((await list('other',own)).folders.length,9);assert.equal((await list('other',own)).folders.some(f=>a.folders.some(x=>x.id===f.id)),false);
}));
test('members create shared folders, admins manage structure; cross-Team parent IDs cannot cross the boundary',()=>tx(async()=>{
 const {team,folder}=await fixture(),created=await change('peer','create_folder',team,{parentId:folder.id,name:'Lighting'});
 const shared=(await list('actor',team)).folders.find(f=>f.id===created.folderId);assert.equal(shared.name,'Lighting');
 await denied(()=>change('peer','rename_folder',team,{folderId:shared.id,revision:shared.revision,name:'No'}),'42501');
 await change('actor','rename_folder',team,{folderId:shared.id,revision:shared.revision,name:'Licht'});
 const other=(await teams('other','create_team',{name:'Other'})).teamId,foreign=(await list('other',other)).folders[0];
 await denied(()=>change('peer','create_folder',team,{parentId:foreign.id,name:'No'}),'PT404');
}));
test('rename conflicts, stale revisions and moving a folder inside its descendant fail without changing its tree',()=>tx(async()=>{
 const {team,folder}=await fixture(),first=await change('actor','create_folder',team,{parentId:folder.id,name:'A'}),second=await change('actor','create_folder',team,{parentId:folder.id,name:'B'});
 await denied(()=>change('actor','rename_folder',team,{folderId:first.folderId,revision:1,name:'B'}),'PT409');
 await change('actor','rename_folder',team,{folderId:first.folderId,revision:1,name:'Renamed'});
 await denied(()=>change('actor','rename_folder',team,{folderId:first.folderId,revision:1,name:'Lost'}),'PT409');
 const child=await change('actor','create_folder',team,{parentId:first.folderId,name:'Child'});
 await denied(()=>change('actor','move_folder',team,{folderId:first.folderId,revision:2,parentId:child.folderId}),'PT409');
 await change('actor','move_folder',team,{folderId:child.folderId,revision:1,parentId:second.folderId});
 assert.equal((await list('peer',team)).folders.find(f=>f.id===child.folderId).parentId,second.folderId);
}));
test('folder trash hides complete subtree and downloads; restore is non-destructive and cannot skip a trashed parent',()=>tx(async()=>{
 const {team,folder}=await fixture(),nested=await change('peer','create_folder',team,{parentId:folder.id,name:'Nested'}),sub=(await list('peer',team)).folders.find(f=>f.id===nested.folderId);
 const upload=await reserve('peer',team,sub),saved=await commit('peer',team,upload.uploadId),file=saved.file;
 assert.equal((await list('actor',team,{folderId:sub.id})).files.length,1);
 await change('actor','trash_folder',team,{folderId:sub.id,revision:1});
 await change('actor','trash_folder',team,{folderId:folder.id,revision:1});
 assert.equal((await list('peer',team)).files.length,0);await denied(()=>files('peer','read_file',{teamId:team,fileId:file.id}),'PT404');
 await denied(()=>change('actor','restore_folder',team,{folderId:sub.id,revision:2}),'PT409');
 assert.equal((await rows('select count(*)::int n from workspace_team_file_versions'))[0].n,1);
 await change('actor','restore_folder',team,{folderId:folder.id,revision:2});
 assert.equal((await list('peer',team)).files.length,0);
 await change('actor','restore_folder',team,{folderId:sub.id,revision:2});
 assert.equal((await list('peer',team)).files.length,1);assert.equal((await files('actor','read_file',{teamId:team,fileId:file.id})).file.sha256,'d'.repeat(64));
}));
test('unknown upload outcome commits the same reservation once; retries do not create another file/version',()=>tx(async()=>{
 const {team,folder}=await fixture(),p={folderId:folder.id,folderRevision:1,fileId:null,fileRevision:0,name:'Plan.pdf',mime:'application/pdf',size:32,sha256:'d'.repeat(64),key:'same-reservation-key'};
 const first=await change('peer','reserve',team,p),second=await change('peer','reserve',team,p);assert.equal(first.uploadId,second.uploadId);
 const a=await commit('peer',team,first.uploadId,'same-commit-key'),b=await commit('peer',team,first.uploadId,'same-commit-key');
 assert.equal(a.file.id,b.file.id);assert.equal(a.file.versionId,b.file.versionId);
 assert.equal((await rows('select count(*)::int n from workspace_team_files'))[0].n,1);assert.equal((await rows('select count(*)::int n from workspace_team_file_versions'))[0].n,1);
 await denied(()=>change('peer','reserve',team,{...p,name:'Different.pdf'}),'PT409');
}));
test('uploads are bound to account, Team and current session; no copied reservation can be inspected or committed',()=>tx(async()=>{
 const {team,folder}=await fixture(),upload=await reserve('peer',team,folder);
 await denied(()=>files('actor','inspect_upload',{teamId:team,uploadId:upload.uploadId}),'PT404');
 await denied(()=>files('peer','upload_ticket',{teamId:team,uploadId:upload.uploadId},'e'.repeat(64)),'PT404');
 const other=(await teams('peer','create_team',{name:'Other'})).teamId;
 await denied(()=>files('peer','inspect_upload',{teamId:other,uploadId:upload.uploadId}),'PT404');
 await teamChange('actor','remove_member',team,{userId:'peer'});
 await denied(()=>commit('peer',team,upload.uploadId),'PT404');await denied(()=>files('peer','upload_ticket',{teamId:team,uploadId:upload.uploadId}),'PT404');
 assert.equal((await rows('select count(*)::int n from workspace_team_files'))[0].n,0);
}));
test('withdrawal revokes committed reads and old success replay; owner may trash own file, another member cannot',()=>tx(async()=>{
 const {team,folder}=await fixture(),u=await reserve('actor',team,folder),file=(await commit('actor',team,u.uploadId)).file;
 await denied(()=>change('peer','trash_file',team,{fileId:file.id,revision:1}),'PT404');
 await change('actor','trash_file',team,{fileId:file.id,revision:1});await denied(()=>files('peer','read_file',{teamId:team,fileId:file.id}),'PT404');
 await change('actor','restore_file',team,{fileId:file.id,revision:2});assert.equal((await files('peer','read_file',{teamId:team,fileId:file.id})).file.id,file.id);
 await teamChange('actor','remove_member',team,{userId:'peer'});await denied(()=>files('peer','read_file',{teamId:team,fileId:file.id}),'PT404');
}));
test('folder changes, bad verification and expired reservations fail before publishing; old versions are retained',()=>tx(async()=>{
 const {team,folder}=await fixture(),u=await reserve('peer',team,folder),pending=await files('peer','inspect_upload',{teamId:team,uploadId:u.uploadId});
 await denied(()=>files('peer','commit_upload',{teamId:team,uploadId:u.uploadId,verifiedSha256:'e'.repeat(64),verifiedSize:32,verifiedMime:'application/pdf',bucket:'workspace-team-files',path:pending.path}),'22023');
 const initial=(await commit('peer',team,u.uploadId)).file;
 const next=await reserve('peer',team,folder,{fileId:initial.id,fileRevision:initial.revision,sha256:'f'.repeat(64)});
 await commit('peer',team,next.uploadId);assert.equal((await rows('select count(*)::int n from workspace_team_file_versions'))[0].n,2);
 await denied(()=>reserve('peer',team,folder,{fileId:initial.id,fileRevision:initial.revision}),'PT409');
 const exp=await reserve('peer',team,folder,{name:'Expired.pdf'});await pg.query("update workspace_team_file_uploads set commit_until=clock_timestamp()-interval '1 second' where id=$1",[exp.uploadId]);
 await denied(()=>files('peer','upload_ticket',{teamId:team,uploadId:exp.uploadId}),'PT410');
 const changed=await reserve('peer',team,folder,{name:'Folder changed.pdf'});await change('actor','rename_folder',team,{folderId:folder.id,revision:1,name:'Plans changed'});
 await denied(()=>commit('peer',team,changed.uploadId),'PT409');
 assert.equal((await list('actor',team)).files.length,1);
}));
test('private schema has no anonymous/authenticated table or RPC access and the bucket is never public',()=>tx(async()=>{
 for(const role of ['anon','authenticated']) {
  for(const table of ['workspace_team_file_spaces','workspace_team_folders','workspace_team_files','workspace_team_file_versions','workspace_team_file_uploads','workspace_team_file_operations'])assert.equal(await value('select has_table_privilege($1,$2,\'SELECT\') v',[role,table]),false);
  for(const fn of ['workspace_team_files_v1(text,text,text,jsonb)','workspace_team_folder_live(uuid,uuid)','workspace_team_file_json(uuid)'])assert.equal(await value('select has_function_privilege($1,$2,\'EXECUTE\') v',[role,fn]),false);
 }
 assert.equal(await value("select public v from storage.buckets where id='workspace-team-files'"),false);
}));

test('expired undersized reservations retain full object-cap charge until physical cleanup is confirmed',()=>tx(async()=>{
 const {team,folder}=await fixture();
 await pg.query(`insert into workspace_team_file_uploads(team_id,folder_id,file_id,owner_user_id,session_hash,request_key,fingerprint,name,mime_type,byte_size,content_sha256,folder_revision,file_revision,storage_path,commit_until,storage_until)
 select $1,$2,gen_random_uuid(),'other',repeat('c',64),'past-'||g,decode('00','hex'),'Tiny.pdf','application/pdf',1,repeat('d',64),1,0,'fixture/'||g,clock_timestamp()-interval '3 hours',clock_timestamp()-interval '1 hour' from generate_series(1,40) g`,[team,folder.id]);
 //40 immutable bucket slots occupy1000MiB even though their declared sizes sum40B.
 await denied(()=>reserve('peer',team,folder),'PT413');
 const old=(await rows('select id from workspace_team_file_uploads limit 1'))[0].id;
 const candidate=await value('select workspace_team_file_stage_cleanup($1,false) v',[old]);assert.equal(candidate.uploadId,old);
 await denied(()=>reserve('peer',team,folder),'PT413');
 await value('select workspace_team_file_stage_cleanup($1,true) v',[old]);assert.equal((await reserve('peer',team,folder)).state,'reserved');
}));
test('pending-slot limit remains account-wide across Teams; stale team revision and renamed download name cannot change file type',()=>tx(async()=>{
 const {team,folder}=await fixture();const own=(await teams('peer','create_team',{name:'Second'})).teamId,second=(await list('peer',own)).folders[0];
 for(let i=0;i<10;i++)await reserve('peer',i%2?own:team,i%2?second:folder,{name:'Pending '+i+'.pdf'});
 await denied(()=>reserve('peer',team,folder,{name:'Beyond.pdf'}),'PT413');
 const first=(await rows("select id from workspace_team_file_uploads where owner_user_id='peer' and team_id=$1 limit 1",[team]))[0].id;
 const file=(await commit('peer',team,first)).file;await denied(()=>change('peer','rename_file',team,{fileId:file.id,revision:1,name:'Trick.html'}),'22023');
 const state=await list('actor',team);await teamChange('actor','create_channel',team,{name:'Changed context'});
 await denied(()=>files('actor','create_folder',{teamId:team,teamRevision:state.teamRevision,parentId:null,name:'Stale'}),'PT409');
}));
test('shared list cursors return101 different file IDs in two bounded pages',()=>tx(async()=>{
 const {team,folder}=await fixture();
 for(let i=0;i<101;i++){const u=await reserve('peer',team,folder,{name:'File '+i+'.pdf'});await commit('peer',team,u.uploadId);}
 const first=await list('actor',team,{folderId:folder.id});assert.equal(first.files.length,100);assert.ok(first.nextCursor);
 const next=await list('actor',team,{folderId:folder.id,cursor:first.nextCursor});assert.equal(next.files.length,1);assert.equal(next.nextCursor,null);
 assert.equal(new Set([...first.files,...next.files].map(f=>f.id)).size,101);
}));

test('ticket registration extends cleanup beyond the full provider TTL; corrupted folder cycles remain unreadable',()=>tx(async()=>{
 const {team,folder}=await fixture(),u=await reserve('peer',team,folder);
 await pg.query("update workspace_team_file_uploads set storage_until=clock_timestamp()+interval '1 minute' where id=$1",[u.uploadId]);
 const registered=await files('peer','register_ticket',{teamId:team,uploadId:u.uploadId});assert.ok(new Date(registered.storageUntil).getTime()>Date.now()+2*60*60*1000);
 assert.equal(await value('select workspace_team_file_stage_cleanup($1,false) v',[u.uploadId]),null);
 const a=await change('actor','create_folder',team,{parentId:null,name:'A'}),b=await change('actor','create_folder',team,{parentId:a.folderId,name:'B'});
 await pg.query('update workspace_team_folders set parent_id=$1 where id=$2',[b.folderId,a.folderId]);
 assert.equal(await value('select workspace_team_folder_live($1,$2) v',[team,a.folderId]),false);
}));

test('explicitly renamed system labels remain literal even when equal to the original English key',()=>tx(async()=>{
 const {team,folder}=await fixture();assert.equal(folder.usesSystemLabel,true);
 await change('actor','rename_folder',team,{folderId:folder.id,revision:folder.revision,name:'plans'});
 const changed=(await list('peer',team)).folders.find(f=>f.id===folder.id);assert.equal(changed.systemKey,'plans');assert.equal(changed.name,'plans');assert.equal(changed.usesSystemLabel,false);
}));

test('image canonical-parent interleave cannot publish a Team version with another first parent',()=>tx(async()=>{
 const {team,folder}=await fixture(),u=await reserve('peer',team,folder,{name:'Image.png',mime:'image/png'}),upload=await files('peer','inspect_upload',{teamId:team,uploadId:u.uploadId}),path='peer/'+upload.versionId.replaceAll('-','')+'.png';
 await pg.query('insert into media_assets(storage_path,reference_url,owner_user_id,mime_type,content_sha256) values($1,$2,$3,$4,$5)',[path,'/api/media/'+path,'peer','image/png','d'.repeat(64)]);
 await pg.exec("create function fixture_parent_interleave() returns trigger language plpgsql as $$ begin update media_assets set source_type='listing',source_id='inert-other-parent' where storage_path=NEW.storage_path;return NEW;end $$;create trigger fixture_parent_interleave before insert on workspace_team_file_versions for each row execute function fixture_parent_interleave();");
 // One-connection synthetic interleave, not an actual concurrent-connection test.
 await denied(()=>files('peer','commit_upload',{teamId:team,uploadId:u.uploadId,verifiedSha256:'d'.repeat(64),verifiedSize:32,verifiedMime:'image/png',bucket:'protected-media',path}),'PT409');
 assert.equal((await rows('select count(*)::int n from workspace_team_file_versions'))[0].n,0);assert.equal((await rows('select count(*)::int n from workspace_team_files'))[0].n,0);
 assert.equal((await rows('select source_type from media_assets'))[0].source_type,null);
}));

test('migration raises only the existing private media cap, preserves MIME/higher caps, and rejects missing/public buckets',async()=>{
 const bucket=(await rows("select public,file_size_limit,allowed_mime_types from storage.buckets where id='protected-media'"))[0];assert.equal(bucket.public,false);assert.equal(bucket.file_size_limit,25*1024*1024);assert.deepEqual(bucket.allowed_mime_types,['image/jpeg','image/png','image/webp']);
 const {PGlite}=await import('@electric-sql/pglite'),migration=readFileSync(new URL('../supabase/migrations/20261126084543_workspace_team_files.sql',import.meta.url),'utf8');
 const guard=migration.slice(migration.indexOf('DO $$ BEGIN'),migration.indexOf('END $$;')+'END $$;'.length);
 await tx(async()=>{await pg.exec("update storage.buckets set file_size_limit=52428800 where id='protected-media'");await pg.exec(guard);assert.equal((await rows("select file_size_limit from storage.buckets where id='protected-media'"))[0].file_size_limit,52428800);await pg.exec("update storage.buckets set file_size_limit=NULL where id='protected-media'");await pg.exec(guard);assert.equal((await rows("select file_size_limit from storage.buckets where id='protected-media'"))[0].file_size_limit,null);});
 for(const mode of ['missing','public']){const isolated=new PGlite();try{await isolated.exec('create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);');if(mode==='public')await isolated.exec("insert into storage.buckets values('protected-media','protected-media',true,4194304,array['image/jpeg','image/png','image/webp'])");await assert.rejects(()=>isolated.exec(migration),e=>e.code==='P0001'&&e.message==='team_files_private_media_bucket_required');if(mode==='public')assert.equal((await isolated.query("select public,file_size_limit from storage.buckets where id='protected-media'")).rows[0].public,true);}finally{await isolated.close();}}
});
