import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {currentFixture,bridgeSQL} from './test-support/account-shots-active-fixture.mjs';
let h,serial=0;const own='user_Alpha',peer='user_Beta',session='a'.repeat(64),sql=n=>readFileSync(new URL('../supabase/migrations/'+n,import.meta.url),'utf8');
const tx=fn=>async()=>{await h.pg.exec('BEGIN');try{await fn();}finally{await h.pg.exec('ROLLBACK');}};
const rpc=(actor,action,p={})=>h.value('SELECT workspace_team_file_browser_v1($1,$2,$3,$4::jsonb) v',[actor,session,action,JSON.stringify(p)]);
const transfer=(actor,project,action,p)=>h.value('SELECT workspace_team_file_browser_working($1,$2,$3,$4,$5::jsonb) v',[actor,session,project,action,JSON.stringify(p)]);
const key=()=> 'synthetic-browser-'+(++serial);
const create=(actor=own,extra={})=>rpc(actor,'create_project',{scope:'mine',title:'SYNTHETIC private project',key:key(),...extra});
async function denied(fn,code='PT404'){await h.pg.exec('SAVEPOINT denied');try{await assert.rejects(fn,e=>e.code===code);}finally{await h.pg.exec('ROLLBACK TO SAVEPOINT denied');}}
before(async()=>{
 h=await currentFixture();
 await h.pg.exec('CREATE TABLE IF NOT EXISTS projects(id uuid PRIMARY KEY,title text,created_by text);ALTER TABLE conversations ALTER COLUMN receiver_id DROP NOT NULL;');
 await h.pg.exec(bridgeSQL());
 for(const f of ['20261207170529_account_personal_cleanup.sql','20261207174500_account_unaccepted_team_invites.sql','20261209225331_browser_workspace_projects.sql'])await h.pg.exec(sql(f));
 await h.approve();
 await h.pg.exec(`UPDATE workspace_team_file_working_runtime SET enabled=true;
 UPDATE workspace_team_file_purge_private.runtime SET enabled=true,team_delete_enabled=true,chat_writer_since=clock_timestamp()-interval '1 day',writer_since=clock_timestamp()-interval '1 day',finish_grace_seconds=0,evidence='SYNTHETIC browser fixture only; never production approval',reviewed_fingerprint=workspace_team_file_purge_private.fingerprint();`);
});after(async()=>h?.close());
test('new private projects are real isolated storage, hidden from Team listing with stable idempotent create',tx(async()=>{
 const p={scope:'mine',title:'SYNTHETIC one',key:key()},a=await rpc(own,'create_project',p),again=await rpc(own,'create_project',p);
 assert.deepEqual(again.project,a.project);assert.notEqual(a.project.id,a.storageTeamId);assert.equal(a.project.teamId,null);
 const l=await h.teams(own,'list');assert.deepEqual(l.teams,[]);
 assert.equal((await rpc(own,'list_projects',{scope:'mine'})).projects.length,1);assert.equal((await rpc(peer,'list_projects',{scope:'mine'})).projects.length,0);
 await denied(()=>rpc(peer,'project',{projectId:a.project.id}));await denied(()=>h.teams(own,'team',{teamId:a.storageTeamId}));
 await denied(()=>rpc(own,'create_project',{...p,title:'Changed'}),'PT409');
}));
test('old invite, promote, leave, channel and rename routes cannot expose a private project',tx(async()=>{
 const a=await create();for(const action of ['invite','promote','leave_team','create_channel','rename_team','accept'])await denied(()=>h.teams(own,action,{teamId:a.storageTeamId,revision:1,userId:peer,name:'SYNTHETIC'}));
 await denied(()=>h.pg.query("INSERT INTO workspace_team_members VALUES($1,$2,'member','invited',$3,NULL,NULL)",[a.storageTeamId,peer,own]),'42501');
 await denied(()=>h.pg.query("UPDATE workspace_team_members SET role='member' WHERE team_id=$1",[a.storageTeamId]),'42501');
 await denied(()=>h.pg.query("INSERT INTO conversations(sender_id,kind,group_name,created_by,workspace_team_id) VALUES($1,'group','SYNTHETIC',$1,$2)",[own,a.storageTeamId]),'42501');
 await denied(()=>rpc(own,'create_project',{scope:'team',teamId:a.storageTeamId,title:'Escape',key:key()}));
}));
test('rename uses project CAS and preserves account isolation',tx(async()=>{
 const a=await create(),p={projectId:a.project.id,revision:a.project.revision,title:'SYNTHETIC new',key:key()};
 const r=await rpc(own,'rename_project',p);assert.equal(r.project.revision,2);assert.equal(r.project.title,p.title);assert.equal((await rpc(own,'rename_project',p)).project.revision,2);
 await denied(()=>rpc(own,'rename_project',{...p,title:'Stale',key:key()}),'PT409');await denied(()=>rpc(peer,'rename_project',{...p,key:key()}));
}));
async function shared(){const t=(await h.teams(own,'create_team',{name:'SYNTHETIC Team'})).teamId;await h.pg.query("INSERT INTO workspace_team_members VALUES($1,$2,'member','active',$3,clock_timestamp(),NULL)",[t,peer,own]);return t;}
test('shared projects require an actual existing active membership and never add members',tx(async()=>{
 const t=await shared(),a=await create(own,{scope:'team',teamId:t});assert.equal(a.project.teamId,t);assert.equal((await rpc(peer,'list_projects',{scope:'team',teamId:t})).projects.find(p=>p.id===a.project.id).id,a.project.id);
 const count=await h.value('SELECT count(*)::int v FROM workspace_team_members');await denied(()=>rpc('user_Other','list_projects',{scope:'team',teamId:t}));await denied(()=>create('user_Other',{scope:'team',teamId:t}));assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_members'),count);
 await h.pg.query("UPDATE workspace_team_members SET status='removed' WHERE team_id=$1 AND user_id=$2",[t,peer]);await denied(()=>rpc(peer,'project',{projectId:a.project.id}));
}));
test('new project file binding is transactional; wrong project and fresh lost-reply retries cannot cross-link',tx(async()=>{
 const a=await create(),b=await create(),l=(await rpc(own,'list',{projectId:a.project.id})).listing,f=l.folders.find(x=>x.tool==='plans');assert.ok(f);assert.ok(l.folders.some(x=>x.tool==='shotmaker'));
 const p={teamId:a.storageTeamId,teamRevision:l.teamRevision,folderId:f.id,folderRevision:f.revision,fileId:null,fileRevision:0,versionId:null,key:key(),name:'Synthetic.cgwork',tool:'plans',size:30,sha256:'b'.repeat(64),assets:[]};
 const begin=await transfer(own,a.project.id,'begin',p);assert.ok(begin.bundleId);assert.equal((await transfer(own,a.project.id,'begin',p)).bundleId,begin.bundleId);
 assert.equal(await h.value('SELECT project_id::text v FROM workspace_team_browser_links WHERE file_id=$1',[begin.fileId]),a.project.id);
 await denied(()=>transfer(own,b.project.id,'status',{teamId:a.storageTeamId,bundleId:begin.bundleId}));await denied(()=>transfer(peer,a.project.id,'status',{teamId:a.storageTeamId,bundleId:begin.bundleId}));
}));
test('public and authenticated database roles cannot call or read private browser data',tx(async()=>{
 for(const role of ['anon','authenticated']){await h.pg.exec('SET LOCAL ROLE '+role);await denied(()=>rpc(own,'list_projects',{scope:'mine'}),'42501');await denied(()=>h.pg.exec('SELECT * FROM workspace_team_browser_projects'),'42501');await h.pg.exec('RESET ROLE');}
 await h.pg.exec('SET LOCAL ROLE service_role');await denied(()=>h.pg.query('SELECT workspace_team_file_browser_account_cleanup($1)',[own]),'42501');await h.pg.exec('RESET ROLE');
}));
test('private metadata cleanup refuses pending bytes and preserves every shared project',tx(async()=>{
 const t=await shared(),s=await create(own,{scope:'team',teamId:t}),a=await create();
 await h.pg.query('SELECT workspace_team_file_browser_account_cleanup($1)',[own]);
 assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_browser_projects WHERE id=$1',[a.project.id]),0);assert.equal(await h.value('SELECT title v FROM workspace_team_browser_projects WHERE id=$1',[s.project.id]),s.project.title);
 assert.equal(await h.value('SELECT created_by v FROM workspace_teams WHERE id=$1',[a.storageTeamId]),'erased-team-actor');assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_members WHERE team_id=$1',[t]),2);
}));
test('account and Team deletion fingerprints bind browser guard changes',tx(async()=>{
 const a=await h.value('SELECT account_erasure_private.fingerprint() v'),b=await h.value('SELECT workspace_team_file_purge_private.fingerprint() v');
 await h.pg.exec('ALTER TABLE workspace_team_members DISABLE TRIGGER workspace_browser_member_guard');assert.notEqual(await h.value('SELECT account_erasure_private.fingerprint() v'),a);assert.notEqual(await h.value('SELECT workspace_team_file_purge_private.fingerprint() v'),b);
}));
async function finishAccount(w,r){const statuses=[];for(let i=0;i<12;i++){const v=await w.account.runAccountErasure(r.id);statuses.push(v.status);if(v.status!=='pending')return{result:v,statuses};}throw Error('SYNTHETIC unbounded worker');}
test('actual leased account worker removes private project metadata before identity, without loosening shared membership rules',tx(async()=>{
 const a=await create();await h.approve();const w=h.workers();w.addIdentity(own);const r=await h.request(own),done=await finishAccount(w,r);
 assert.equal(done.result.status,'waiting',JSON.stringify({done,calls:w.calls}));assert.deepEqual(w.identities,[own]);assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_browser_projects WHERE id=$1',[a.project.id]),0);assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_members WHERE team_id=$1',[a.storageTeamId]),0);
}));
test('pending private bytes prevent metadata cleanup instead of orphaning a source',tx(async()=>{
 const a=await create(),l=(await rpc(own,'list',{projectId:a.project.id})).listing,f=l.folders.find(v=>v.tool==='plans');
 await transfer(own,a.project.id,'begin',{teamId:a.storageTeamId,teamRevision:l.teamRevision,folderId:f.id,folderRevision:f.revision,fileId:null,fileRevision:0,versionId:null,key:key(),name:'Pending.cgwork',tool:'plans',size:30,sha256:'a'.repeat(64),assets:[]});
 await denied(()=>h.pg.query('SELECT workspace_team_file_browser_account_cleanup($1)',[own]),'PT409');assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_browser_projects WHERE id=$1',[a.project.id]),1);
}));
test('Team purge includes private project metadata and leaves other projects untouched; restored mapping stays quarantined',tx(async()=>{
 const a=await create(),b=await create(peer),call=(action,p)=>h.value('SELECT workspace_team_file_purges_v1($1,$2,$3,$4::jsonb) v',[own,session,action,JSON.stringify(p)]);
 await h.pg.exec('SAVEPOINT before_purge_snapshot');
 const preview=(await call('preview',{teamId:a.storageTeamId,kind:'team',id:a.storageTeamId})).preview;
 const p={teamId:a.storageTeamId,action:'purge_team',kind:'team',id:a.storageTeamId,key:key(),confirmed:true,...Object.fromEntries(['teamRevision','filesRevision','revision','digest'].map(k=>[k,preview[k]]))};
 const scope=await h.value('SELECT workspace_team_file_restore_scope($1,$2,$3::jsonb) v',[own,session,JSON.stringify(p)]);
 await h.value('SELECT workspace_team_file_restore_ack($1,$2,$3::jsonb,$4) v',[own,session,JSON.stringify(p),scope.scopeDigest]);
 const accepted=await call('purge_team',p),claim=await h.value("SELECT workspace_team_file_purge_worker('claim',$1) v",[accepted.purge.id]);assert.equal(claim.state,'claimed');
 assert.equal((await h.value("SELECT workspace_team_file_purge_worker('next',$1,$2) v",[claim.id,claim.token])).state,'ready');
 assert.equal((await h.value("SELECT workspace_team_file_purge_worker('finish',$1,$2) v",[claim.id,claim.token])).state,'completed');
 assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_browser_projects WHERE id=$1',[a.project.id]),0);assert.equal((await rpc(peer,'project',{projectId:b.project.id})).project.id,b.project.id);
 await h.pg.exec('ROLLBACK TO SAVEPOINT before_purge_snapshot');await h.pg.exec('RELEASE SAVEPOINT before_purge_snapshot');
 assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_browser_projects WHERE id=$1',[a.project.id]),1);
 const outsideScope={kind:'team',id:a.storageTeamId};assert.deepEqual(await h.value('SELECT workspace_team_file_restore_quarantine($1::jsonb,$2,$3) v',[JSON.stringify(outsideScope),randomUUID(),'f'.repeat(64)]),{quarantined:true});
 assert.deepEqual((await rpc(own,'list_projects',{scope:'mine'})).projects,[]);await denied(()=>rpc(own,'project',{projectId:a.project.id}));assert.equal((await rpc(peer,'project',{projectId:b.project.id})).project.id,b.project.id);
}));
test('restored erased-account mapping is blocked by the existing restore-account quarantine',tx(async()=>{
 const a=await create();await h.value('SELECT workspace_team_file_restore_quarantine($1::jsonb,$2,$3) v',[JSON.stringify({kind:'account',id:own}),randomUUID(),'e'.repeat(64)]);
 await denied(()=>rpc(own,'list_projects',{scope:'mine'}),'PT409');await denied(()=>rpc(own,'project',{projectId:a.project.id}),'PT409');
}));
test('project filtering precedes 50-file paging and native root still includes unlinked originals',tx(async()=>{
 const team=await shared(),a=await create(own,{scope:'team',teamId:team}),b=await create(own,{scope:'team',teamId:team}),l=(await rpc(own,'list',{projectId:a.project.id})).listing,folder=l.folders.find(v=>v.tool==='plans');
 const ids=[],call=(action,p)=>h.value('SELECT workspace_team_file_working_v1($1,$2,$3,$4::jsonb) v',[own,session,action,JSON.stringify(p)]);
 // SYNTHETIC metadata uses the actual reservation/receipt/commit path; no guards disabled.
 for(let i=0;i<113;i++){
  const current=await call('list',{teamId:team}),target=current.folders.find(v=>v.id===folder.id);
  const begin=await call('begin',{teamId:team,teamRevision:current.teamRevision,folderId:target.id,folderRevision:target.revision,fileId:null,fileRevision:0,versionId:null,key:key(),name:'Synthetic-'+i+'.cgwork',tool:'plans',size:50,sha256:'a'.repeat(64),assets:[]});
  const p={teamId:team,bundleId:begin.bundleId,assetId:null},part=await call('part',p);
  await h.pg.query('INSERT INTO storage.objects(bucket_id,name,metadata) VALUES($1,$2,$3::jsonb)',[part.bucket,part.path,JSON.stringify({size:part.size,mimetype:part.mime})]);
  await call('commit',{...p,verifiedSha256:part.sha256,verifiedSize:part.size,verifiedMime:part.mime,bucket:part.bucket,path:part.path,verifiedTitle:'SYNTHETIC '+i});ids.push(begin.fileId);
 }
 ids.sort();for(let i=0;i<112;i++)await h.pg.query('INSERT INTO workspace_team_browser_links VALUES($1,$2)',[ids[i],i<60?b.project.id:a.project.id]);
 const first=(await rpc(own,'list',{projectId:a.project.id})).listing;assert.equal(first.files.length,50);assert.equal(first.files[0].id,ids[60]);
 const last=(await rpc(own,'list',{projectId:a.project.id,cursor:first.nextCursor})).listing;assert.equal(last.files.length,2);assert.equal(last.nextCursor,null);assert.deepEqual([...first.files,...last.files].map(f=>f.id),ids.slice(60,112));
 const root=(await rpc(own,'list',{projectId:team,cursor:ids[111]})).listing;assert.deepEqual(root.files.map(v=>v.id),[ids[112]]);
 // Synthetic acceptance through the existing scope/ack/purge SQL contract. The
 // provider ledger itself is covered by the separate actual HTTP deletion tests.
 for(const id of [ids[0],ids[60]]){
  const invoke=(action,p)=>h.value('SELECT workspace_team_file_purges_v1($1,$2,$3,$4::jsonb) v',[own,session,action,JSON.stringify(p)]);
  const v=(await invoke('preview',{teamId:team,kind:'file',id})).preview;
  const p={accountId:own,teamId:team,action:'purge_file',id,teamRevision:v.teamRevision,filesRevision:v.filesRevision,revision:v.revision,digest:v.digest,key:key(),confirmed:true};
  const scope=await h.value('SELECT workspace_team_file_restore_scope($1,$2,$3::jsonb) v',[own,session,JSON.stringify(p)]);
  await h.value('SELECT workspace_team_file_restore_ack($1,$2,$3::jsonb,$4) v',[own,session,JSON.stringify(p),scope.scopeDigest]);
  assert.equal((await invoke('purge_file',p)).purge.state,'pending');
 }
 const native=await call('list',{teamId:team});assert.deepEqual(native.files.map(v=>v.id),ids.slice(1,51));assert.equal(native.nextCursor,ids[50]);
 const page=(await rpc(own,'list',{projectId:a.project.id})).listing;assert.deepEqual(page.files.map(v=>v.id),ids.slice(61,111));assert.equal(page.nextCursor,ids[110]);
 const tail=(await rpc(own,'list',{projectId:a.project.id,cursor:page.nextCursor})).listing;assert.deepEqual(tail.files.map(v=>v.id),[ids[111]]);assert.equal(tail.nextCursor,null);

}));

test('100 private projects preserve real Team create and invite quotas without lifting their limit',tx(async()=>{
 await h.pg.query("INSERT INTO profiles(user_id,display_name) VALUES($1,'SYNTHETIC owner'),($2,'SYNTHETIC peer')",[own,peer]);
 for(let i=0;i<100;i++)await create();await denied(()=>create(),'PT413');
 const first=await h.teams(own,'create_team',{name:'SYNTHETIC visible Team'});assert.ok(first.teamId);
 const inviteteam=(await h.teams(peer,'create_team',{name:'SYNTHETIC invite'})).teamId;
 const revision=(await h.teams(peer,'team',{teamId:inviteteam})).revision;
 await h.teams(peer,'invite',{teamId:inviteteam,revision,userId:own});
 for(let i=0;i<98;i++)await h.teams(own,'create_team',{name:'SYNTHETIC real '+i});
 await denied(()=>h.teams(own,'create_team',{name:'SYNTHETIC one too many'}),'PT409');
 const other=(await h.teams(peer,'create_team',{name:'SYNTHETIC invite over quota'})).teamId;
 await denied(()=>h.teams(peer,'invite',{teamId:other,revision:(1),userId:own}),'PT409');
}));
