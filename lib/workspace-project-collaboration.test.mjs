import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createWorkspaceBrowserFixture} from './test-support/workspace-browser-fixture.mjs';
let f,h,serial=0;const owner='user_Alpha',peer='user_Beta',other='user_Gamma',session='a'.repeat(64),key=()=>`synthetic-project-${++serial}`;
const rpc=(actor,action,p={})=>h.value('SELECT workspace_team_file_browser_collaboration_v1($1,$2,$3,$4::jsonb) v',[actor,session,action,JSON.stringify(p)]);
const legacy=(actor,action,p={})=>h.value('SELECT workspace_team_file_browser_v1($1,$2,$3,$4::jsonb) v',[actor,session,action,JSON.stringify(p)]);
const refs=(actor,pid,action,p={})=>h.value('SELECT workspace_team_file_browser_collaboration_references($1,$2,$3,$4,$5::jsonb) v',[actor,session,pid,action,JSON.stringify(p)]);
const library=(actor,pid,action,p={})=>h.value('SELECT workspace_team_file_browser_collaboration_library($1,$2,$3,$4,$5::jsonb) v',[actor,session,pid,action,JSON.stringify(p)]);
const create=async()=> (await rpc(owner,'create_project',{scope:'project',title:'SYNTHETIC collaboration',key:key()})).project;
const get=async(pid,actor=owner)=>(await rpc(actor,'project',{projectId:pid})).project;
async function membership(p,action,extra={},actor=owner){return rpc(actor,action,{projectId:p.id,revision:p.revision,key:key(),...extra});}
async function invite(p,role='viewer',target=peer){return (await membership(p,'invite',{userId:target,role,targetAllowed:true})).project;}
async function accept(p,actor=peer){return (await membership(p,'accept',{},actor)).project;}
const tx=fn=>async()=>{await h.pg.exec('BEGIN');try{await fn();}finally{await h.pg.exec('ROLLBACK');}};
async function denied(fn,code='PT404'){await h.pg.exec('SAVEPOINT denied');try{await assert.rejects(fn,e=>{assert.equal(e.code,code,e.message);return true;});}finally{await h.pg.exec('ROLLBACK TO SAVEPOINT denied');await h.pg.exec('RELEASE SAVEPOINT denied');}}
before(async()=>{f=await createWorkspaceBrowserFixture({library:true});h=f.h;await h.pg.query("INSERT INTO profiles(user_id,display_name) VALUES($1,'SYNTHETIC owner'),($2,'SYNTHETIC peer'),($3,'SYNTHETIC other')",[owner,peer,other]);});
after(async()=>f?.close());

test('new project has one manager and no visible Team; creation retries preserve identity',tx(async()=>{
 const input={scope:'project',title:'SYNTHETIC direct start',key:key()},a=await rpc(owner,'create_project',input),b=await rpc(owner,'create_project',input);
 assert.deepEqual(a,b);assert.equal(a.project.scope,'project');assert.equal(a.project.teamId,null);assert.equal(a.project.role,'manager');assert.equal(a.project.isShared,false);
 assert.deepEqual((await h.teams(owner,'list')).teams,[]);assert.deepEqual((await legacy(owner,'list_projects',{scope:'team'})).projects,[]);
 assert.equal((await rpc(owner,'list_projects',{scope:'project'})).projects.length,1);assert.deepEqual((await rpc(peer,'list_projects',{scope:'project'})).projects,[]);
 await denied(()=>rpc(owner,'create_project',{...input,title:'Changed'}),'PT409');
 assert.equal(await h.value("SELECT nullif(current_setting('cg.workspace_project',true),'') v"),null);
}));
test('invitation reveals no content; acceptance and revocation change actual access',tx(async()=>{
 let p=await create();p=await invite(p);assert.equal(p.isShared,false);assert.equal((await rpc(peer,'invitations')).invitations.length,1);
 await denied(()=>get(p.id,peer));await denied(()=>library(peer,p.id,'list'));
 const accepted=await accept(p);assert.equal(accepted.role,'viewer');assert.equal(accepted.canEdit,false);assert.equal(accepted.isShared,true);assert.equal((await library(peer,p.id,'list')).project.scope,'project');
 p=await get(p.id);await membership(p,'remove',{userId:peer});await denied(()=>get(p.id,peer));await denied(()=>library(peer,p.id,'list'));
 assert.equal((await get(p.id)).isShared,false);
}));
test('direct legacy Team, file, Working, browser and purge paths cannot bypass the new gate',tx(async()=>{
 const p=await create(),team=await h.value('SELECT team_id v FROM workspace_team_browser_collaboration_projects WHERE project_id=$1',[p.id]);
 for(const action of ['team','invite','rename_team','create_channel','leave_team'])await denied(()=>h.teams(owner,action,{teamId:team,name:'SYNTHETIC',userId:peer,revision:1}));
 await denied(()=>h.files(owner,'list',{teamId:team},session));await denied(()=>legacy(owner,'project',{projectId:p.id}));
 await denied(()=>h.value('SELECT workspace_team_file_working_v1($1,$2,$3,$4::jsonb) v',[owner,session,'list',JSON.stringify({teamId:team})]));
 await denied(()=>h.value('SELECT workspace_team_file_purges_v1($1,$2,$3,$4::jsonb) v',[owner,session,'preview',JSON.stringify({teamId:team,kind:'team',id:team})]));
 await denied(()=>legacy(owner,'create_project',{scope:'team',teamId:team,title:'SYNTHETIC escape',key:key()}));
 await denied(()=>h.pg.query("INSERT INTO workspace_team_members VALUES($1,$2,'admin','active',$3,clock_timestamp(),NULL)",[team,peer,owner]),'42501');
}));
test('incorrect context and revoked real membership both fail closed',tx(async()=>{
 let p=await invite(await create(),'editor');await accept(p);p=await get(p.id);const team=await h.value('SELECT team_id v FROM workspace_team_browser_collaboration_projects WHERE project_id=$1',[p.id]);
 await h.value("SELECT set_config('cg.workspace_project',$1,true) v",[JSON.stringify({actor:peer,session,project:randomUUID(),team})]);
 await denied(()=>h.files(peer,'list',{teamId:team},session));
 await membership(p,'remove',{userId:peer});
 await h.value("SELECT set_config('cg.workspace_project',$1,true) v",[JSON.stringify({actor:peer,session,project:p.id,team})]);
 await denied(()=>h.files(peer,'list',{teamId:team},session));
}));
test('viewer cannot reserve, make folders, rename or manage; last manager cannot leave',tx(async()=>{
 let p=await invite(await create());await accept(p);p=await get(p.id);const view=await get(p.id,peer);
 await denied(()=>library(peer,p.id,'create_folder',{name:'SYNTHETIC',parentId:null,key:key()}),'42501');
 await denied(()=>library(peer,p.id,'reserve',{}),'42501');
 await denied(()=>membership(view,'rename_project',{title:'SYNTHETIC wrong'},peer),'42501');
 await denied(()=>membership(view,'invite',{userId:other,role:'editor',targetAllowed:true},peer),'42501');
 await denied(()=>membership(p,'leave'),'PT409');await denied(()=>membership(p,'set_role',{userId:owner,role:'viewer'}),'PT409');
}));
test('role changes use current revision and immediately remove writer capabilities',tx(async()=>{
 let p=await invite(await create(),'editor');await accept(p);p=await get(p.id);
 const folder=await library(peer,p.id,'create_folder',{name:'SYNTHETIC shared material',parentId:null,key:key()});assert.ok(folder);
 await membership(p,'set_role',{userId:peer,role:'viewer'});
 assert.equal((await get(p.id,peer)).canEdit,false);await denied(()=>library(peer,p.id,'create_folder',{name:'Blocked',parentId:null,key:key()}),'42501');
 await denied(()=>membership(p,'rename_project',{title:'Stale'}),'PT409');
}));
test('decline and own exit have recoverable exact retries without material exposure',tx(async()=>{
 let p=await invite(await create());const args={projectId:p.id,revision:p.revision,key:key()};assert.equal((await rpc(peer,'decline',args)).project,null);assert.equal((await rpc(peer,'decline',args)).project,null);await denied(()=>get(p.id,peer));
 p=await get(p.id);p=await invite(p);await accept(p);const own=await get(p.id,peer),leave={projectId:p.id,revision:own.revision,key:key()};assert.equal((await rpc(peer,'leave',leave)).project,null);assert.equal((await rpc(peer,'leave',leave)).project,null);
}));
test('manager can explicitly appoint another manager before leaving',tx(async()=>{
 let p=await invite(await create(),'editor');await accept(p);p=await get(p.id);p=(await membership(p,'set_role',{userId:peer,role:'manager'})).project;
 await membership(p,'leave');await denied(()=>get(p.id));assert.equal((await get(p.id,peer)).capabilities.canManage,true);
}));
test('same Crew source can be reused in projects without copying or granting membership',tx(async()=>{
 const a=await create(),b=await create(),payload={kind:'crew',sourceId:peer,role:'Camera',note:'SYNTHETIC private project note',sourceAllowed:true,key:key()};
 const first=await refs(owner,a.id,'add',payload),again=await refs(owner,a.id,'add',payload);assert.equal(first.reference.id,again.reference.id);
 await refs(owner,b.id,'add',{...payload,key:key()});assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_browser_collaboration_references'),2);
 assert.equal((await rpc(peer,'invitations')).invitations.length,0);await denied(()=>refs(peer,a.id,'list'));
 const v=first.reference;await refs(owner,a.id,'remove',{id:v.id,revision:v.revision,key:key()});assert.equal(await h.value('SELECT count(*)::int v FROM profiles WHERE user_id=$1',[peer]),1);
}));
test('reference edits require current revision and a project editor',tx(async()=>{
 let p=await invite(await create());await accept(p);const v=(await refs(owner,p.id,'add',{kind:'crew',sourceId:other,role:'',note:'SYNTHETIC',sourceAllowed:true,key:key()})).reference;
 await denied(()=>refs(peer,p.id,'update',{id:v.id,revision:v.revision,role:'',note:'forged',key:key()}),'42501');
 const next=(await refs(owner,p.id,'update',{id:v.id,revision:v.revision,role:'Light',note:'SYNTHETIC changed',key:key()})).reference;assert.equal(next.revision,2);
 await denied(()=>refs(owner,p.id,'remove',{id:v.id,revision:v.revision,key:key()}),'PT409');
}));
test('existing private and real Team projects support sources; virtual Team root does not',tx(async()=>{
 const mine=(await legacy(owner,'create_project',{scope:'mine',title:'SYNTHETIC old private',key:key()})).project;
 await refs(owner,mine.id,'add',{kind:'crew',sourceId:peer,role:'',note:'SYNTHETIC',sourceAllowed:true,key:key()});
 const team=(await h.teams(owner,'create_team',{name:'SYNTHETIC actual Team'})).teamId;
 const shared=(await legacy(owner,'create_project',{scope:'team',teamId:team,title:'SYNTHETIC old Team project',key:key()})).project;
 await refs(owner,shared.id,'add',{kind:'crew',sourceId:peer,role:'',note:'SYNTHETIC',sourceAllowed:true,key:key()});await denied(()=>refs(owner,team,'list'));
 assert.equal((await legacy(owner,'project',{projectId:mine.id})).project.scope,'mine');assert.equal((await legacy(owner,'project',{projectId:shared.id})).project.teamId,team);
}));
test('service-only tables and RPCs deny both anonymous and authenticated direct database callers',tx(async()=>{
 const p=await create();for(const role of ['anon','authenticated']){
  await h.pg.exec('SET LOCAL ROLE '+role);await denied(()=>rpc(owner,'project',{projectId:p.id}),'42501');await denied(()=>h.rows('SELECT * FROM workspace_team_browser_collaboration_references'),'42501');await h.pg.exec('RESET ROLE');
 }
}));
test('secondary recovery, draft and hidden storage root paths never bypass project identity',tx(async()=>{
 const p=await create(),team=await h.value('SELECT team_id v FROM workspace_team_browser_collaboration_projects WHERE project_id=$1',[p.id]);
 await denied(()=>legacy(owner,'project',{projectId:team}));
 for(const fn of ['workspace_team_file_reconcile_v2','workspace_team_upload_disposition','workspace_team_file_working_disposition','workspace_team_file_restore_scope'])await denied(()=>h.value('SELECT '+fn+'($1,$2,$3::jsonb) v',[owner,session,JSON.stringify({teamId:team,kind:'team',id:team})]));
 await denied(()=>h.value('SELECT workspace_team_file_restore_ack($1,$2,$3::jsonb,$4) v',[owner,session,JSON.stringify({teamId:team,kind:'team',id:team}),'a'.repeat(64)]));
 const access=await h.value('SELECT workspace_team_draft_access($1,$2,$3) v',[owner,'draft',team]);assert.ok(!access||access.allowed===false,JSON.stringify(access));
}));
test('invalid actor/session cannot use legacy reference gateway',tx(async()=>{
 const p=(await legacy(owner,'create_project',{scope:'mine',title:'SYNTHETIC private',key:key()})).project;
 await denied(()=>h.value('SELECT workspace_team_file_browser_collaboration_references($1,$2,$3,$4,$5::jsonb) v',[owner,'',p.id,'list','{}']),'42501');
}));
test('draft recovery checks actual project writer, exact live parent and current membership',tx(async()=>{
 const p=await create(),b=await create(),draft=(actor,pid,folder=null)=>h.value('SELECT workspace_team_file_browser_collaboration_draft($1,$2,$3) v',[actor,pid,folder]);
 assert.equal(await draft(owner,p.id),true);assert.equal(await draft(peer,p.id),false);let shared=await invite(p,'editor');await accept(shared);assert.equal(await draft(peer,p.id),true);
 const made=await library(owner,b.id,'create_folder',{parentId:null,name:'SYNTHETIC other',key:key()});assert.equal(await draft(peer,p.id,made.createdFolderId),false);
 shared=await get(p.id);await membership(shared,'set_role',{userId:peer,role:'viewer'});assert.equal(await draft(peer,p.id),false);
 const team=await h.value('SELECT team_id v FROM workspace_team_browser_collaboration_projects WHERE project_id=$1',[p.id]);assert.equal(await draft(owner,team),false);
 const mine=(await legacy(owner,'create_project',{scope:'mine',title:'SYNTHETIC private',key:key()})).project;assert.equal(await draft(owner,mine.id),true);assert.equal(await draft(peer,mine.id),false);
}));
