import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {createTeamErasureDb} from './team-file-erasure-base-fixture.mjs';
import {createWorkingTransfer} from './work-team-working-transfer.ts';
const root=process.cwd(),session='a'.repeat(64),mime='application/vnd.cinegenius.team-working+json';let h,seq=0;
const digest=b=>createHash('sha256').update(b).digest('hex');
const manifestBytes=readFileSync(resolve(process.env.CG_WORKING_FIXTURES,'draft-callSheet.json'));
const manifest=JSON.parse(manifestBytes),assets=manifest.assets.map(a=>({...a,id:a.id.toLowerCase()}));
before(async()=>{
 h=await createTeamErasureDb({baselineRoot:root,accountMigrationPath:resolve(root,'supabase/migrations/20261125165142_account_erasure_requests.sql'),teamFilesMigrationPath:resolve(root,'supabase/migrations/20261126084543_workspace_team_files.sql'),expectedTeamFilesSHA:'704f834558d8f6a303bce883f84539749af30705c6e49da7ace55a2177dc1411'});
 for(const f of ['20261126130731_workspace_team_file_erasure_addon.sql','20261127113835_workspace_team_file_permanent_delete.sql','20261130205757_workspace_team_file_reconcile_v2.sql','20261202160054_workspace_team_editable_documents.sql','20261203085421_workspace_team_permanent_delete.sql','20261203104132_workspace_team_layout.sql'])await h.pg.exec(readFileSync(resolve(root,'supabase/migrations',f),'utf8'));
 await h.pg.exec(readFileSync(process.env.CG_WORKING_SQL,'utf8'));
 await h.pg.exec(readFileSync(process.env.CG_ACTIVE_SQL,'utf8'));
 await h.pg.exec('UPDATE workspace_team_file_working_runtime SET enabled=true');
 await h.pg.exec("UPDATE workspace_team_file_purge_private.runtime SET enabled=true,team_delete_enabled=true,chat_writer_since=clock_timestamp()-interval '1 day',writer_since=clock_timestamp()-interval '1 day',finish_grace_seconds=0,evidence='SYNTHETIC fixture only; no production approval',reviewed_fingerprint=workspace_team_file_purge_private.fingerprint()");
});
after(async()=>h?.close());
const tx=fn=>async()=>{await h.pg.exec('BEGIN');try{await fn();}finally{await h.pg.exec('ROLLBACK');}};
async function denied(fn,code){await h.pg.exec('SAVEPOINT expected');try{await assert.rejects(fn,e=>e.code===code);}finally{await h.pg.exec('ROLLBACK TO SAVEPOINT expected');}}
const call=(actor,action,p,s=session)=>h.value('select workspace_team_file_working_v1($1,$2,$3,$4::jsonb) v',[actor,s,action,JSON.stringify(p)]);
async function setup(){const team=(await h.teams('actor','create_team',{name:'SYNTHETIC collaboration'})).teamId;let rev=(await h.teams('actor','team',{teamId:team})).revision;await h.teams('actor','invite',{teamId:team,revision:rev,userId:'peer'});rev=(await h.teams('actor','team',{teamId:team})).revision;await h.teams('peer','accept',{teamId:team,revision:rev});return team;}
async function request(team,actor='actor',file=null){const l=await call(actor,'list',{teamId:team}),folder=l.folders.find(f=>f.tool==='dispos');return {teamId:team,teamRevision:l.teamRevision,folderId:folder.id,folderRevision:folder.revision,fileId:file?.id??null,fileRevision:file?.revision??0,versionId:file?.versionId??null,key:'synthetic-working-'+(++seq),name:'Synthetic-'+seq+'.cgwork',tool:'dispos',sha256:digest(manifestBytes),size:manifestBytes.length,assets};}
async function begin(team,actor='actor',file=null){const p=await request(team,actor,file);return {p,b:await call(actor,'begin',p)};}
async function ready(actor,team,b,assetId){const p={teamId:team,bundleId:b.bundleId,assetId};const part=await call(actor,'part',p);if(part.state==='assetReady')return part;await h.pg.query("insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3::jsonb) on conflict(bucket_id,name) do nothing",[part.bucket,part.path,JSON.stringify({size:part.size,mimetype:part.mime})]);return call(actor,assetId?'asset_commit':'commit',{...p,verifiedSha256:part.sha256,verifiedSize:part.size,verifiedMime:part.mime,bucket:part.bucket,path:part.path,...(assetId?{}:{verifiedTitle:manifest.title})});}
async function commit(actor,team,b){for(const a of assets)await ready(actor,team,b,a.id);return ready(actor,team,b,null);}
test('all tool folders are actual stable IDs; old four-tool hint contract remains exact',tx(async()=>{
 const team=await setup(),l=await call('actor','list',{teamId:team}),old=await h.files('actor','list',{teamId:team,includeDocuments:true});
 assert.equal(l.folders.length,13);assert.deepEqual(l.folders.filter(f=>f.tool).map(f=>f.tool).sort(),['analysis','continuity','dispos','plans','productionTemplates','schedules','screenplays','shotmaker']);
 assert.ok(old.folders.every(f=>[null,'plans','dispos','continuity','shotmaker'].includes(f.toolKey)));
 assert.deepEqual((await call('peer','list',{teamId:team})).folders,l.folders);
}));
test('partial originals remain invisible; one atomic complete manifest makes the document visible',tx(async()=>{
 const team=await setup(),{b}=await begin(team);assert.equal((await call('peer','list',{teamId:team})).files.length,0);
 await call('actor','part',{teamId:team,bundleId:b.bundleId,assetId:null});
 await denied(()=>ready('actor',team,b,null),'PT409');
 await ready('actor',team,b,assets[0].id);assert.equal((await call('peer','list',{teamId:team})).files.length,0);
 const done=await ready('actor',team,b,null);assert.equal(done.state,'committed');assert.equal(done.file.createdBy,'actor');assert.equal(done.file.lastEditedBy,'actor');
 assert.equal((await call('peer','list',{teamId:team})).files[0].id,b.fileId);
 assert.equal((await h.files('actor','list',{teamId:team,includeDocuments:true})).files.length,0);
}));
test('a colleague edits the same root; creator/delete owner remains immutable and last editor changes',tx(async()=>{
 const team=await setup(),first=await begin(team),a=await commit('actor',team,first.b),next=await begin(team,'peer',a.file),b=await commit('peer',team,next.b);
 assert.equal(b.file.id,a.file.id);assert.equal(b.file.revision,2);assert.equal(b.file.createdBy,'actor');assert.equal(b.file.uploadedBy,'actor');assert.equal(b.file.lastEditedBy,'peer');
 assert.equal(await h.value('select count(*)::integer v from workspace_team_files where team_id=$1',[team]),1);
 assert.equal(await h.value("select count(*)::integer v from workspace_team_file_versions where file_id=$1 and uploaded_by<>'actor'",[a.file.id]),0);
 const purge=p=>h.value('select workspace_team_file_purges_v1($1,$2,$3,$4::jsonb) v',['peer',session,'preview',JSON.stringify(p)]);
 await denied(()=>purge({teamId:team,id:a.file.id,kind:'file'}),'42501');
}));
test('two colleagues starting from one version cannot overwrite one another',tx(async()=>{
 const team=await setup(),first=await begin(team),a=await commit('actor',team,first.b),x=await begin(team,'actor',a.file),y=await begin(team,'peer',a.file);
 const winner=await commit('peer',team,y.b);await denied(()=>commit('actor',team,x.b),'PT409');
 assert.equal((await call('actor','list',{teamId:team})).files[0].versionId,winner.file.versionId);
}));
test('lost begin and commit replies recover the same identity; altered retry and another session are rejected',tx(async()=>{
 const team=await setup(),{p,b}=await begin(team);assert.equal((await call('actor','begin',p)).bundleId,b.bundleId);
 await denied(()=>call('actor','begin',{...p,sha256:'e'.repeat(64)}),'PT409');
 assert.equal((await call('actor','status',{teamId:team,bundleId:b.bundleId},'b'.repeat(64))).state,'pending');
 await denied(()=>call('actor','ticket',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id},'b'.repeat(64)),'PT404');
 const done=await commit('actor',team,b),again=await call('actor','status',{teamId:team,bundleId:b.bundleId});assert.equal(again.committedVersionId,done.committedVersionId);
 assert.equal((await call('actor','begin',p)).committedVersionId,done.committedVersionId);
}));
test('a fresh login reads the original reservation but must explicitly resume before any new write',tx(async()=>{
 const team=await setup(),{p,b}=await begin(team),other='b'.repeat(64),old=await call('actor','part',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id});
 const scope={teamId:team,requestKey:p.key,sha256:p.sha256};
 assert.equal((await call('actor','resolve',scope,other)).bundleId,b.bundleId);
 await denied(()=>call('actor','ticket',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id},other),'PT404');
 await denied(()=>call('actor','resume',{...scope,bundleId:b.bundleId,sha256:'e'.repeat(64)},other),'PT409');
 const resumed=await call('actor','resume',{...scope,bundleId:b.bundleId},other);assert.equal(resumed.bundleId,b.bundleId);
 const next=await call('actor','part',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id},other);assert.notEqual(next.uploadId,old.uploadId);assert.notEqual(next.path,old.path);
 await denied(()=>call('actor','ticket',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id}), 'PT404');
 await denied(()=>h.pg.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3::jsonb)',[old.bucket,old.path,JSON.stringify({size:old.size,mimetype:old.mime})]),'42501');
 await h.pg.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3::jsonb)',[next.bucket,next.path,JSON.stringify({size:next.size,mimetype:next.mime})]);
}));
test('expired reservations keep a read-only identity; resume replaces only unfinished expired provider paths',tx(async()=>{
 const team=await setup(),{p,b}=await begin(team),old=await call('actor','part',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id});
 // Synthetic clock advance only: the production receipt deliberately forbids
 // editing its deadline. Disable only that guard while moving this fixture's
 // immutable timestamp, then restore it before exercising the real protocol.
 const triggers=(await h.pg.query("select t.tgname from pg_trigger t where t.tgrelid='workspace_team_file_uploads'::regclass and t.tgfoid='workspace_team_file_reconcile_guard()'::regprocedure")).rows;
 assert.equal(triggers.length,1);const trigger=triggers[0].tgname;assert.match(trigger,/^[a-z_]+$/);
 await h.pg.exec('alter table workspace_team_file_uploads disable trigger '+trigger);
 await h.pg.query("update workspace_team_file_uploads set commit_until=clock_timestamp()-interval '1 minute' where id=$1",[old.uploadId]);
 await h.pg.exec('alter table workspace_team_file_uploads enable trigger '+trigger);
 await h.pg.query("update workspace_team_file_working_uploads set commit_until=clock_timestamp()-interval '1 minute' where id=$1",[b.bundleId]);
 assert.equal((await call('actor','status',{teamId:team,bundleId:b.bundleId})).state,'pending');
 await denied(()=>call('actor','ticket',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id}),'PT410');
 await call('actor','resume',{teamId:team,bundleId:b.bundleId,requestKey:p.key,sha256:p.sha256});
 const fresh=await call('actor','part',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id});assert.notEqual(fresh.uploadId,old.uploadId);
 assert.equal(await h.value('select count(*)::integer v from workspace_team_file_uploads where id=$1',[old.uploadId]),1);
}));
test('read-only recovery survives rollback and later heads without changing immutable original proof',tx(async()=>{
 const team=await setup(),a=await begin(team),first=await commit('actor',team,a.b),edit=await begin(team,'peer',first.file),second=await commit('peer',team,edit.b);
 await h.pg.exec('update workspace_team_file_working_runtime set enabled=false');
 const proof=await call('actor','resolve',{teamId:team,requestKey:a.p.key,sha256:a.p.sha256},'c'.repeat(64));
 assert.equal(proof.committedVersionId,first.committedVersionId);assert.equal(proof.proof.revision,1);assert.equal(proof.file.versionId,second.file.versionId);assert.equal(proof.file.revision,2);
 assert.equal(proof.requestKey,a.p.key);assert.equal(proof.proof.sha256,a.p.sha256);assert.equal(proof.file.title,manifest.title);
 await denied(()=>call('actor','resume',{teamId:team,bundleId:a.b.bundleId,requestKey:a.p.key,sha256:a.p.sha256}),'P0001');
 await denied(()=>call('peer','resolve',{teamId:team,requestKey:a.p.key,sha256:a.p.sha256}),'PT404');
}));
test('exact root/version selection and asset membership protect reads',tx(async()=>{
 const team=await setup(),a=await begin(team),done=await commit('actor',team,a.b),p={teamId:team,fileId:done.file.id,versionId:done.file.versionId,revision:done.file.revision};
 assert.equal((await call('peer','read',p)).object.mime,mime);assert.equal((await call('peer','read',{...p,assetId:assets[0].id})).object.sha256,assets[0].sha256);
 await denied(()=>call('peer','read',{...p,assetId:randomUUID()}),'PT404');await denied(()=>call('peer','read',{...p,revision:2}),'PT409');await denied(()=>call('other','read',p),'PT404');
}));
test('legacy commit and download cannot bypass the new shared-document contract',tx(async()=>{
 const team=await setup(),a=await begin(team),part=await call('actor','part',{teamId:team,bundleId:a.b.bundleId,assetId:assets[0].id});
 await denied(()=>h.files('actor','inspect_upload',{teamId:team,uploadId:part.uploadId}),'PT404');await denied(()=>h.files('actor','read_file',{teamId:team,fileId:a.b.fileId}),'PT404');
}));
test('removed membership and account erasure fences invalidate outstanding writes before any replay',tx(async()=>{
 const team=await setup(),a=await begin(team,'peer');const rev=(await h.teams('actor','team',{teamId:team})).revision;await h.teams('actor','remove_member',{teamId:team,revision:rev,userId:'peer'});
 await denied(()=>call('peer','begin',a.p),'PT404');await denied(()=>call('peer','part',{teamId:team,bundleId:a.b.bundleId,assetId:assets[0].id}),'PT404');
}));
test('forged folder tool, duplicate asset IDs, altered source descriptor and provider path are rejected',tx(async()=>{
 const team=await setup(),p=await request(team);await denied(()=>call('actor','begin',{...p,tool:'continuity'}),'PT409');
 await denied(()=>call('actor','begin',{...p,assets:[...assets,assets[0]]}),'PT413');
 const b=await call('actor','begin',p),part=await call('actor','part',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id});
 await denied(()=>call('actor','asset_commit',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id,verifiedSha256:'e'.repeat(64),verifiedSize:part.size,verifiedMime:part.mime,bucket:'workspace-team-files',path:part.path}),'22023');
 await denied(()=>call('actor','asset_commit',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id,verifiedSha256:part.sha256,verifiedSize:part.size,verifiedMime:part.mime,bucket:'workspace-team-files',path:part.path+'-other'}),'PT409');
}));
test('all new state remains service-only and disabled by default',tx(async()=>{
 for(const role of ['anon','authenticated']){
  assert.equal(await h.value("select has_function_privilege($1,'workspace_team_file_working_v1(text,text,text,jsonb)','execute') v",[role]),false);
  for(const t of ['workspace_team_file_working_uploads','workspace_team_file_working_parts','workspace_team_file_working_links','workspace_team_file_working_runtime'])assert.equal(await h.value('select has_table_privilege($1,$2,\'select\') v',[role,t]),false);
 }
 await h.pg.exec('update workspace_team_file_working_runtime set enabled=false');await denied(()=>call('actor','list',{teamId:randomUUID()}),'P0001');
}));

function transport(){
 const objects=new Map(),signed=[];const hooks={beforeSign:null,beforeDownload:null,afterRPC:null};
 const io={storageOrigin:'https://synthetic-project.supabase.co',
  async rpc(c,a,p){
   // Each real RPC is its own transaction. Preserve earlier completed RPCs and
   // lifecycle injections when a later SQL call fails in this one-connection
   // compatibility fixture; never roll back a confirmed write for a lost ACK.
   const save='rpc_'+(++seq);await h.pg.exec('SAVEPOINT '+save);let v;
   try{v=await call(c.userId,a,p,c.sessionHash);await h.pg.exec('RELEASE SAVEPOINT '+save);}
   catch(e){await h.pg.exec('ROLLBACK TO SAVEPOINT '+save);await h.pg.exec('RELEASE SAVEPOINT '+save);throw e;}
   if(hooks.afterRPC)await hooks.afterRPC(a,v);return v;
  },
  async sign(bucket,path){if(hooks.beforeSign)await hooks.beforeSign();signed.push({bucket,path});return {signedUrl:'https://synthetic-project.supabase.co/storage/v1/object/upload/sign/'+bucket+'/'+path+'?token=SYNTHETIC',path,token:'SYNTHETIC'};},
  async download(bucket,path){if(hooks.beforeDownload)await hooks.beforeDownload();const b=objects.get(bucket+'/'+path);if(!b)throw new Error('SYNTHETIC absent');return b;},
  async validateImage(){throw new Error('Use the separate real image validator suite');},
 };
 return {client:createWorkingTransfer(io),objects,signed,hooks,io,
  async put(ticket,bytes){const t=ticket.upload;assert.ok(t);assert.equal(t.upsert,false);objects.set(t.bucket+'/'+t.path,bytes);await h.pg.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3::jsonb)',[t.bucket,t.path,JSON.stringify({size:bytes.length,mimetype:ticket.mime})]);},
 };
}
const c={userId:'actor',sessionHash:session};
async function uploadAll(x,team,b){
 for(const a of assets){const t=await x.client.ticket(c,team,b.bundleId,a.id);if(t.state==='assetReady')continue;await x.put(t,readFileSync(resolve(process.env.CG_WORKING_FIXTURES,a.id+'.bin')));await x.client.commit(c,team,b.bundleId,a.id);}
 const t=await x.client.ticket(c,team,b.bundleId,null);await x.put(t,manifestBytes);return x.client.commit(c,team,b.bundleId,null);
}
test('actual transfer orchestration signs only the canonical object, validates bytes and reads after fresh access',tx(async()=>{
 const team=await setup(),x=transport(),p=await request(team),b=await x.client.begin(c,p),done=await uploadAll(x,team,b);
 assert.equal(done.state,'committed');const r=await x.client.read(c,{teamId:team,fileId:done.file.id,versionId:done.file.versionId,revision:done.file.revision,assetId:null});assert.deepEqual(r.bytes,manifestBytes);
 assert.ok(x.signed.every(t=>t.bucket==='workspace-team-files'&&t.path.startsWith(team+'/')));
}));
test('the exact transfer recovers a lost commit ACK by status without creating another document',tx(async()=>{
 const team=await setup(),x=transport(),b=await x.client.begin(c,await request(team));let lost=false;
 x.hooks.afterRPC=(a)=>{if(a==='commit'&&!lost){lost=true;throw new Error('SYNTHETIC lost response after DB commit');}};
 await assert.rejects(()=>uploadAll(x,team,b),/lost response/);x.hooks.afterRPC=null;
 const r=await x.client.commit(c,team,b.bundleId,null);assert.equal(r.state,'committed');assert.equal(await h.value('select count(*)::integer v from workspace_team_files where team_id=$1',[team]),1);
}));
test('membership removed while signing never yields an upload ticket and actual storage writes are blocked',tx(async()=>{
 const team=await setup(),x=transport(),peer={userId:'peer',sessionHash:session},b=await x.client.begin(peer,await request(team,'peer'));
 x.hooks.beforeSign=async()=>{const revision=(await h.teams('actor','team',{teamId:team})).revision;await h.teams('actor','remove_member',{teamId:team,revision,userId:'peer'});};
 await assert.rejects(()=>x.client.ticket(peer,team,b.bundleId,assets[0].id),e=>e.code==='PT404');
 assert.equal(await h.value('select status v from workspace_team_members where team_id=$1 and user_id=$2',[team,'peer']),'removed');
 assert.equal(await h.value('select count(*)::integer v from workspace_team_file_uploads where file_id=$1 and working_direct',[b.fileId]),1);
 const path=x.signed[0];await denied(()=>h.pg.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3::jsonb)',[path.bucket,path.path,JSON.stringify({size:assets[0].size,mimetype:assets[0].mime})]),'42501');
}));
test('provider credentials for a foreign origin/path are never returned',tx(async()=>{
 const team=await setup(),x=transport(),b=await x.client.begin(c,await request(team));x.io.sign=async()=>({signedUrl:'https://foreign.invalid/upload?token=OTHER',path:'foreign',token:'OTHER'});
 const bad=createWorkingTransfer(x.io);await assert.rejects(()=>bad.ticket(c,team,b.bundleId,assets[0].id),e=>e.status===503);
}));
test('a byte hash mismatch prevents the actual commit even when provider metadata looks correct',tx(async()=>{
 const team=await setup(),x=transport(),b=await x.client.begin(c,await request(team)),t=await x.client.ticket(c,team,b.bundleId,assets[0].id);await x.put(t,readFileSync(resolve(process.env.CG_WORKING_FIXTURES,assets[0].id+'.bin')));
 x.objects.set(t.upload.bucket+'/'+t.upload.path,Buffer.from('wrong'));
 await assert.rejects(()=>x.client.commit(c,team,b.bundleId,assets[0].id),e=>e.status===409);assert.equal((await call('actor','list',{teamId:team})).files.length,0);
}));
test('download bytes are withheld if a colleague changes the head during provider IO',tx(async()=>{
 const team=await setup(),x=transport(),b=await x.client.begin(c,await request(team)),done=await uploadAll(x,team,b);let changed=false;
 x.hooks.beforeDownload=async()=>{if(changed)return;changed=true;const next=await begin(team,'peer',done.file);await commit('peer',team,next.b);};
 await denied(()=>x.client.read(c,{teamId:team,fileId:done.file.id,versionId:done.file.versionId,revision:1,assetId:null}),'PT409');
}));
test('creator reassignment is forbidden; changing the new guard invalidates the reviewed purge fingerprint',tx(async()=>{
 const team=await setup(),b=await begin(team);await denied(()=>h.pg.query('update workspace_team_files set uploaded_by=$1 where id=$2',['peer',b.b.fileId]),'PT409');
 const before=await h.value('select workspace_team_file_purge_private.fingerprint() v');await h.pg.exec('alter table workspace_team_file_working_links disable row level security');assert.notEqual(await h.value('select workspace_team_file_purge_private.fingerprint() v'),before);
}));

const purgeCall=(actor,action,p)=>h.value('select workspace_team_file_purges_v1($1,$2,$3,$4::jsonb) v',[actor,session,action,JSON.stringify(p)]);
const workingDisposition=(actor,p)=>h.value('select workspace_team_file_working_disposition($1,$2,$3::jsonb) v',[actor,session,JSON.stringify(p)]);
test('own lost reservation ACK obtains a minimal deletion proof only after the real purge worker completes',tx(async()=>{
 const team=await setup(),a=await begin(team,'peer'),scope={teamId:team,requestKey:a.p.key,sha256:a.p.sha256,bundleId:null};
 assert.equal((await workingDisposition('peer',scope)).state,'unresolved');
 const preview=(await purgeCall('actor','preview',{teamId:team,kind:'file',id:a.b.fileId})).preview;
 const accepted=await purgeCall('actor','purge_file',{teamId:team,id:a.b.fileId,confirmed:true,key:'synthetic-purge-working-'+(++seq),digest:preview.digest,teamRevision:preview.teamRevision,filesRevision:preview.filesRevision,revision:preview.revision});
 const pending=await workingDisposition('peer',scope);
 assert.deepEqual(Object.keys(pending).sort(),['version','kind','readOnly','accountId','teamId','requestKey','sha256','bundleId','state'].sort());
 assert.equal(pending.kind,'team_working_disposition');assert.equal(pending.state,'deleting');assert.equal(pending.bundleId,null);
 for(const [actor,change] of [['actor',{}],['peer',{sha256:'e'.repeat(64)}],['peer',{bundleId:randomUUID()}],['peer',{requestKey:'unrelated-working-key'}]])assert.equal((await workingDisposition(actor,{...scope,...change})).state,'unresolved');
 const worker=(action,token,p={})=>h.value('select workspace_team_file_purge_worker($1,$2,$3,$4::jsonb) v',[action,accepted.purge.id,token,JSON.stringify(p)]);
 const lease=await worker('claim',null);assert.equal(lease.state,'claimed');const next=await worker('next',lease.token);assert.equal(next.state,'ready');
 assert.equal((await workingDisposition('peer',scope)).state,'deleting');assert.equal((await worker('finish',lease.token)).state,'completed');
 assert.equal(await h.value('select count(*)::integer v from workspace_team_file_working_uploads where id=$1',[a.b.bundleId]),0);
 const done=await workingDisposition('peer',scope);assert.equal(done.state,'deleted');assert.equal(done.bundleId,null);
 assert.equal((await workingDisposition('peer',{...scope,bundleId:a.b.bundleId})).state,'deleted');
 assert.equal(await h.value("select has_table_privilege('authenticated','workspace_team_file_purge_private.working_dispositions','select') v"),false);
}));
test('deleting an actual working original includes canonical assets but not another team or private media',tx(async()=>{
 const team=await setup(),a=await begin(team),done=await commit('actor',team,a.b),other=await setup(),sibling=await begin(other),keep=await commit('actor',other,sibling.b);
 const preview=(await purgeCall('actor','preview',{teamId:team,kind:'file',id:done.file.id})).preview;
 const accepted=await purgeCall('actor','purge_file',{teamId:team,id:done.file.id,confirmed:true,key:'synthetic-purge-working-'+(++seq),digest:preview.digest,teamRevision:preview.teamRevision,filesRevision:preview.filesRevision,revision:preview.revision});
 const planned=(await h.pg.query('select * from workspace_team_file_purge_private.targets where request_id=$1',[accepted.purge.id])).rows;
 const versions=(await h.pg.query('select * from workspace_team_file_versions where file_id=$1',[done.file.id])).rows;
 assert.equal(planned.length,assets.length+1);for(const v of versions)assert.ok(planned.some(t=>t.bucket===v.storage_bucket&&t.path===v.storage_path));
 const otherPaths=(await h.pg.query('select storage_path from workspace_team_file_versions where file_id=$1',[keep.file.id])).rows.map(x=>x.storage_path);
 assert.ok(planned.every(t=>!otherPaths.includes(t.path)));assert.equal((await call('peer','list',{teamId:other})).files[0].id,keep.file.id);
 const d=await workingDisposition('actor',{teamId:team,requestKey:a.p.key,sha256:a.p.sha256,bundleId:a.b.bundleId});assert.equal(d.state,'deleting');
}));

test('all working search and cursor portions use real current rows; existing provider limit supports complete original photos',tx(async()=>{
 assert.equal(await h.value("select file_size_limit v from storage.buckets where id='protected-media'"),26214400);
 const team=await setup();let last;
 for(let i=0;i<51;i++){last=await begin(team);await commit('actor',team,last.b);}
 const first=await call('peer','list',{teamId:team});assert.equal(first.files.length,50);assert.ok(first.nextCursor);
 const second=await call('peer','list',{teamId:team,cursor:first.nextCursor});assert.equal(second.files.length,1);assert.equal(second.nextCursor,null);assert.ok(!first.files.some(f=>f.id===second.files[0].id));
 const found=await call('peer','list',{teamId:team,search:last.p.name});assert.equal(found.files.length,1);assert.equal(found.files[0].id,last.b.fileId);
 const folder=first.folders.find(f=>f.tool==='plans');assert.equal((await call('peer','list',{teamId:team,folderId:folder.id})).files.length,0);
 await denied(()=>call('peer','list',{teamId:team,folderId:randomUUID()}),'PT404');
}));

const gc=(action,id=null,token=null)=>h.value('select workspace_team_file_working_gc_worker($1,$2,$3) v',[action,id,token]);
async function expireWorkingPart(b,part){
 const q=await h.pg.query("select t.tgname from pg_trigger t where t.tgrelid='workspace_team_file_uploads'::regclass and t.tgfoid='workspace_team_file_reconcile_guard()'::regprocedure");assert.equal(q.rows.length,1);const trigger=q.rows[0].tgname;assert.match(trigger,/^[a-z_]+$/);
 await h.pg.exec('alter table workspace_team_file_uploads disable trigger '+trigger);
 await h.pg.query("update workspace_team_file_uploads set commit_until=clock_timestamp()-interval '4 hours',storage_until=clock_timestamp()-interval '1 hour' where id=$1",[part.uploadId]);
 await h.pg.exec('alter table workspace_team_file_uploads enable trigger '+trigger);
 await h.pg.query("update workspace_team_file_working_uploads set commit_until=clock_timestamp()-interval '4 hours' where id=$1",[b.bundleId]);
}
test('expired unfinished paths retire before cleanup; retry resumes only a fresh immutable path',tx(async()=>{
 const team=await setup(),{p,b}=await begin(team),part=await call('actor','ticket',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id});
 assert.equal((await gc('claim')).state,'idle');await expireWorkingPart(b,part);
 const claim=await gc('claim');assert.equal(claim.state,'claimed');assert.equal(claim.uploadId,part.uploadId);
 const next=await gc('next',claim.uploadId,claim.token);assert.equal(next.path,part.path);assert.equal(next.bucket,part.bucket);
 await denied(()=>h.pg.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3::jsonb)',[part.bucket,part.path,JSON.stringify({size:part.size,mimetype:part.mime})]),'42501');
 await call('actor','resume',{teamId:team,bundleId:b.bundleId,requestKey:p.key,sha256:p.sha256});
 const fresh=await call('actor','part',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id});assert.notEqual(fresh.path,part.path);assert.notEqual(fresh.uploadId,part.uploadId);
 assert.equal((await gc('confirm',claim.uploadId,claim.token)).state,'cleaned');assert.ok(await h.value('select storage_cleaned_at v from workspace_team_file_uploads where id=$1',[part.uploadId]));
 assert.equal((await call('actor','status',{teamId:team,bundleId:b.bundleId})).state,'pending');assert.equal(await h.value('select count(*)::integer v from workspace_team_file_uploads where id=$1 and storage_cleaned_at is null',[fresh.uploadId]),1);
}));
test('cleanup never confirms provider presence, stale lease, changed review policy or a published version',tx(async()=>{
 const team=await setup(),{b}=await begin(team),part=await call('actor','part',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id});
 await h.pg.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3::jsonb)',[part.bucket,part.path,JSON.stringify({size:part.size,mimetype:part.mime})]);await expireWorkingPart(b,part);
 const c=await gc('claim');await denied(()=>gc('confirm',c.uploadId,randomUUID()),'PT409');await denied(()=>gc('confirm',c.uploadId,c.token),'PT409');
 await h.pg.exec('update workspace_team_file_purge_private.runtime set finish_grace_seconds=1');assert.equal((await gc('next',c.uploadId,c.token)).state,'review');
 await h.pg.exec('update workspace_team_file_purge_private.runtime set finish_grace_seconds=0');
 await h.pg.query('delete from storage.objects where bucket_id=$1 and name=$2',[part.bucket,part.path]);assert.equal((await gc('confirm',c.uploadId,c.token)).state,'cleaned');
 const a=await begin(team),done=await commit('actor',team,a.b);assert.equal(done.state,'committed');assert.equal((await gc('claim')).state,'idle');
 assert.equal(await h.value('select count(*)::integer v from workspace_team_file_versions where file_id=$1',[done.file.id]),2);
}));
test('legacy staging cleanup cannot mark a direct working original as reclaimed; GC permissions stay private',tx(async()=>{
 const team=await setup(),{b}=await begin(team),part=await call('actor','part',{teamId:team,bundleId:b.bundleId,assetId:assets[0].id});await expireWorkingPart(b,part);
 assert.equal(await h.value('select workspace_team_file_stage_cleanup($1,true) v',[part.uploadId]),null);
 assert.equal(await h.value('select storage_cleaned_at v from workspace_team_file_uploads where id=$1',[part.uploadId]),null);
 for(const role of ['anon','authenticated']){assert.equal(await h.value("select has_table_privilege($1,'workspace_team_file_working_gc','select') v",[role]),false);assert.equal(await h.value("select has_function_privilege($1,'workspace_team_file_working_gc_worker(text,uuid,uuid,jsonb)','execute') v",[role]),false);}
}));

test('verified but never published originals are reclaimed after exact deadline; active and published references pin bytes',tx(async()=>{
 const team=await setup(),first=await begin(team),part=await call('actor','part',{teamId:team,bundleId:first.b.bundleId,assetId:assets[0].id});await ready('actor',team,first.b,assets[0].id);
 await expireWorkingPart(first.b,part);const retry=await begin(team,'actor',{id:first.b.fileId,revision:1,versionId:null});
 assert.equal((await gc('claim')).state,'idle');
 await h.pg.query("update workspace_team_file_working_uploads set commit_until=clock_timestamp()-interval '1 minute' where id=$1",[retry.b.bundleId]);
 const c=await gc('claim');assert.equal(c.state,'claimed');assert.equal(c.uploadId,part.uploadId);
 await denied(()=>begin(team,'actor',{id:first.b.fileId,revision:1,versionId:null}),'PT409');
 await denied(()=>gc('confirm',c.uploadId,c.token),'PT409');
 await h.pg.query('delete from storage.objects where bucket_id=$1 and name=$2',[part.bucket,part.path]);
 assert.equal((await gc('confirm',c.uploadId,c.token)).state,'cleaned');assert.equal(await h.value('select count(*)::integer v from workspace_team_file_versions where id=$1',[part.versionId]),0);
 // Same durable native intent can now explicitly resume and send originals to
 // a fresh canonical path; no positive commit proof was ever fabricated.
 await call('actor','resume',{teamId:team,bundleId:first.b.bundleId,requestKey:first.p.key,sha256:first.p.sha256});
 const fresh=await call('actor','part',{teamId:team,bundleId:first.b.bundleId,assetId:assets[0].id});assert.notEqual(fresh.uploadId,part.uploadId);
 const done=await commit('actor',team,first.b);await expireWorkingPart(first.b,fresh);assert.equal((await gc('claim')).state,'idle');
 assert.equal((await call('peer','read',{teamId:team,fileId:done.file.id,versionId:done.file.versionId,revision:done.file.revision,assetId:assets[0].id})).object.versionId,fresh.versionId);
}));

test('erasing a contributor removes attribution and pending write rights while preserving another creator and complete shared bytes',tx(async()=>{
 await h.enableFixturePolicy();await h.approveFixtureSchema('SYNTHETIC isolated full working schema only, not hosted operating approval');
 const team=await setup(),a=await begin(team),first=await commit('actor',team,a.b),edit=await begin(team,'peer',first.file),done=await commit('peer',team,edit.b),pending=await begin(team,'peer',done.file),part=await call('peer','part',{teamId:team,bundleId:pending.b.bundleId,assetId:null});
 const before=(await h.pg.query('select id,storage_path,content_sha256,byte_size,uploaded_by from workspace_team_file_versions where file_id=$1 order by id',[done.file.id])).rows;
 await h.pg.exec("insert into account_erasure_private.team_review values(account_erasure_private.team_fingerprint());update account_erasure_private.team_runtime set writer_since=clock_timestamp()-interval '1 day',ticket_finish_grace_seconds=0,evidence='SYNTHETIC complete working erasure protocol fixture only'");const {claim}=await h.requestAndClaim('peer');let state;
 for(let i=0;i<10;i++){state=await h.value("select workspace_team_file_erasure($1,$2,'prepare') v",[claim.id,claim.token]);if(state.state==='ready')break;}assert.equal(state.state,'ready');
 const after=(await h.pg.query('select id,storage_path,content_sha256,byte_size,uploaded_by from workspace_team_file_versions where file_id=$1 order by id',[done.file.id])).rows;assert.deepEqual(after,before);
 const current=await call('actor','select',{teamId:team,fileId:done.file.id});assert.equal(current.file.createdBy,'actor');assert.equal(current.file.lastEditedBy,null);assert.equal(current.file.lastEditedByName,null);assert.equal(current.file.versionId,done.file.versionId);
 assert.equal(await h.value("select count(*)::integer v from workspace_team_file_working_uploads where actor='peer'"),0);assert.equal(await h.value("select count(*)::integer v from workspace_team_file_versions where working_editor_id='peer'"),0);
 await denied(()=>h.pg.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3::jsonb)',[part.bucket,part.path,JSON.stringify({size:part.size,mimetype:part.mime})]),'42501');
}));
test('erasing the original creator removes its working root without reassigning another member or touching their own document',tx(async()=>{
 await h.enableFixturePolicy();await h.approveFixtureSchema('SYNTHETIC creator erasure fixture only; no provider approval');
 const team=await setup(),a=await begin(team),first=await commit('actor',team,a.b),edit=await begin(team,'peer',first.file);await commit('peer',team,edit.b);const separate=await begin(team,'peer'),kept=await commit('peer',team,separate.b);
 const keep=(await h.pg.query('select * from workspace_team_file_versions where file_id=$1 order by id',[kept.file.id])).rows;
 await h.pg.exec("insert into account_erasure_private.team_review values(account_erasure_private.team_fingerprint());update account_erasure_private.team_runtime set writer_since=clock_timestamp()-interval '1 day',ticket_finish_grace_seconds=0,evidence='SYNTHETIC complete working erasure protocol fixture only'");const {claim}=await h.requestAndClaim('actor');let state;
 for(let i=0;i<20;i++){state=await h.value("select workspace_team_file_erasure($1,$2,'prepare') v",[claim.id,claim.token]);if(state.state==='ready'||state.state==='review')break;}assert.equal(state.state,'ready');
 assert.equal(await h.value('select count(*)::integer v from workspace_team_files where id=$1',[first.file.id]),0);
 assert.deepEqual((await h.pg.query('select * from workspace_team_file_versions where file_id=$1 order by id',[kept.file.id])).rows,keep);
 assert.equal((await call('peer','select',{teamId:team,fileId:kept.file.id})).file.createdBy,'peer');
 assert.ok(await h.value('select count(*)::integer v from account_erasure_private.team_targets where request_id=$1',[claim.id]));
}));

async function activeOnlyFixture(){
 await h.pg.exec("update account_erasure_private.active_runtime set enabled=true,valid_until=clock_timestamp()+interval '1 hour',evidence='SYNTHETIC active cleanup evidence only; no provider end-date claim';insert into account_erasure_private.team_review values(account_erasure_private.team_fingerprint());update account_erasure_private.team_runtime set writer_since=clock_timestamp()-interval '1 day',ticket_finish_grace_seconds=0,evidence='SYNTHETIC current direct writer protocol only'");
 await h.approveFixtureSchema('SYNTHETIC isolated active-only runtime; no hosted approval');
 assert.equal(await h.value('select account_erasure_private.closure_ready() v'),false);assert.equal(await h.value('select account_erasure_private.active_ready() v'),true);assert.equal((await h.account('fixture_admin','policy_read')).active_cleanup_ready,true);
}
test('active-only account cleanup can actually claim and run the current Team phase without inventing backup/provider periods',tx(async()=>{
 assert.deepEqual(await h.account('fixture_worker','claim'),{disabled:true});await activeOnlyFixture();
 const team=await setup(),{b}=await begin(team,'peer'),part=await call('peer','part',{teamId:team,bundleId:b.bundleId,assetId:null});
 const {claim}=await h.requestAndClaim('peer');assert.equal(claim.state,'running');
 const periods=await h.value('select jsonb_build_array(backup_days,provider_days,receipt_days) v from account_erasure_private.requests where id=$1',[claim.id]);assert.deepEqual(periods,[null,null,null]);
 let phase;for(let i=0;i<10;i++){phase=await h.value("select workspace_team_file_erasure($1,$2,'prepare') v",[claim.id,claim.token]);if(phase.state==='ready')break;}assert.equal(phase.state,'ready');
 assert.equal(await h.value("select count(*)::integer v from workspace_team_file_working_uploads where actor='peer'"),0);
 await denied(()=>h.pg.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3::jsonb)',[part.bucket,part.path,JSON.stringify({size:part.size,mimetype:part.mime})]),'PT409');
 // Controlled state boundary for the independent final-notice guard. It is NOT
 // evidence that the full identity/provider deletion was executed in this test.
 await h.pg.query("update account_erasure_private.requests set state='waiting',active_removed_at=clock_timestamp(),notification_email='synthetic@example.invalid' where id=$1",[claim.id]);
 assert.deepEqual(await h.account('fixture_worker','notice',claim.id,{token:claim.token}),{review:'provider_review'});
 for(const kind of ['active','complete'])await denied(()=>h.account('fixture_worker','notice_sent',claim.id,{token:claim.token,kind}),'PT409');
 assert.equal(await h.value('select completed_at v from account_erasure_private.requests where id=$1',[claim.id]),null);
}));
test('expired active evidence and schema/guard drift stop existing leases as well as new claims',tx(async()=>{
 await activeOnlyFixture();const {claim}=await h.requestAndClaim('peer');
 await h.pg.exec("update account_erasure_private.active_runtime set valid_until=clock_timestamp()-interval '1 second'");
 assert.deepEqual(await h.account('fixture_worker','claim'),{disabled:true});await denied(()=>h.value("select workspace_team_file_erasure($1,$2,'prepare') v",[claim.id,claim.token]),'PT409');
 await h.pg.exec("update account_erasure_private.active_runtime set valid_until=clock_timestamp()+interval '1 hour';delete from account_erasure_private.schema_review");assert.equal(await h.value('select account_erasure_private.active_ready() v'),false);
 assert.deepEqual(await h.account('fixture_worker','claim'),{disabled:true});
}));

test('active-only operating approval pins helper bodies and ACLs, including existing leases',tx(async()=>{
 await activeOnlyFixture();const {claim}=await h.requestAndClaim('peer');
 const before=await h.value('select account_erasure_private.fingerprint() v');
 await h.pg.exec('SAVEPOINT helper_drift');
 await h.pg.exec("CREATE OR REPLACE FUNCTION account_erasure_private.closure_ready() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$ SELECT true $$");
 assert.notEqual(await h.value('select account_erasure_private.fingerprint() v'),before);
 assert.equal(await h.value('select account_erasure_private.active_ready() v'),false);
 // A different live helper cannot inherit the earlier schema approval.
 await denied(()=>h.value("select workspace_team_file_erasure($1,$2,'prepare') v",[claim.id,claim.token]),'PT409');
 await h.pg.exec('ROLLBACK TO SAVEPOINT helper_drift');
 await h.pg.exec('SAVEPOINT scope_rule_drift');
 await h.pg.exec("delete from account_erasure_private.guarded_tables where table_name='profiles'");
 assert.equal(await h.value('select account_erasure_private.active_ready() v'),false);
 await denied(()=>h.value("select workspace_team_file_erasure($1,$2,'prepare') v",[claim.id,claim.token]),'PT409');
 await h.pg.exec('ROLLBACK TO SAVEPOINT scope_rule_drift');
 await h.pg.exec('GRANT EXECUTE ON FUNCTION account_erasure_private.active_ready() TO authenticated');
 assert.notEqual(await h.value('select account_erasure_private.fingerprint() v'),before);
 assert.equal(await h.value('select account_erasure_private.active_ready() v'),false);
}));
