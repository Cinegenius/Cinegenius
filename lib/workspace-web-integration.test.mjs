/** Real private GET and draft permissions against SYNTHETIC local SQL only.
 * UI, Clerk authentication and hosted database parity are separate checks. */
import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createWebIntegrationFixture} from './test-support/workspace-web-integration-fixture.mjs';
let f,serial=0;const owner='user_Alpha',peer='user_Beta',other='user_Gamma',session='a'.repeat(64),key=()=>`synthetic-web-${++serial}`;
before(async()=>{f=await createWebIntegrationFixture();await f.h.pg.query("INSERT INTO profiles(user_id,display_name) VALUES($1,'SYNTHETIC owner'),($2,'SYNTHETIC peer'),($3,'SYNTHETIC other')",[owner,peer,other]);});
beforeEach(async()=>{f.review.actor=owner;f.review.reads.length=0;f.review.rpcs.length=0;f.review.clerkCalls.length=0;f.review.afterRead=null;f.review.rpcFailure=null;f.state.failSourceTable=null;Object.assign(f.reviewEnv,f.env);await f.h.pg.exec('BEGIN');});
afterEach(async()=>{await f.h.pg.exec('ROLLBACK');f.review.afterRead=null;f.state.failSourceTable=null;});
after(async()=>{if(f){try{f.assertSourcesUnchanged();console.log('WEB_REVIEW_SOURCE_MANIFEST '+JSON.stringify(f.sourceManifest()));}finally{await f.close();}}});
const rpc=(actor,action,p={})=>f.h.value('SELECT workspace_team_file_browser_collaboration_v1($1,$2,$3,$4::jsonb) v',[actor,session,action,JSON.stringify(p)]);
const create=async(scope='project',extra={})=>(await rpc(owner,'create_project',{scope,title:'SYNTHETIC test project',key:key(),...extra})).project;
const current=async p=>(await rpc(owner,'project',{projectId:p.id})).project;
async function member(p,action,extra={},actor=owner){return(await rpc(actor,action,{projectId:p.id,revision:p.revision,key:key(),...extra})).project;}
async function share(p,role){p=await member(p,'invite',{userId:peer,role,targetAllowed:true});await member(p,'accept',{},peer);return current(p);}
const draft=(actor,p,folder='root')=>f.drafts.canUseFormDraft(actor,`browser-folder-new:${p.id}:${folder}`);
async function folder(p){return(await f.h.value('SELECT workspace_team_file_browser_collaboration_library($1,$2,$3,$4,$5::jsonb) v',[owner,session,p.id,'create_folder',JSON.stringify({parentId:null,name:'SYNTHETIC folder',key:key()})])).createdFolderId;}
async function listing({actor=owner,company=null,responsible={userId:owner,firstName:'Synthetic',lastName:'Owner'},created='2000-01-01',type='location'}={}){
 const id=randomUUID();await f.h.pg.query(`INSERT INTO listings(id,user_id,company_id,type,title,description,responsible_person,metadata,blocked_dates,floor_plan_url,created_at,synthetic_unselected_secret)
 VALUES($1,$2,$3,$4,'SYNTHETIC private offer','SYNTHETIC editor description',$5::jsonb,$6::jsonb,ARRAY['2026-12-10'],'https://synthetic.example.test/plan',$7,'NEVER_SELECT_THIS')`,[id,actor,company,type,JSON.stringify(responsible),JSON.stringify({private_notes:'SYNTHETIC own private editing data'}),created]);return id;
}
async function company(role=null,status='accepted'){
 const id=randomUUID();await f.h.pg.query("INSERT INTO companies(id,owner_user_id,name) VALUES($1,$2,'SYNTHETIC company')",[id,other]);
 if(role)await f.h.pg.query('INSERT INTO company_members(company_id,user_id,role,status) VALUES($1,$2,$3,$4)',[id,owner,role,status]);return id;
}
function uncached(response){assert.match(response.headers.get('cache-control'),/private.*no-store/);for(const key of ['cdn-cache-control','vercel-cdn-cache-control'])assert.equal(response.headers.get(key),'no-store');assert.equal(response.headers.get('x-content-type-options'),'nosniff');}
async function unavailable(response,status){assert.equal(response.status,status);uncached(response);const body=await response.json();assert.equal(body.data,undefined);assert.equal(body.accountId,undefined);assert.doesNotMatch(JSON.stringify(body),/SYNTHETIC private offer|NEVER_SELECT_THIS|private editing data/);}

test('direct editor reads an owned draft older than 205 newer offers and only its explicit fields',async()=>{
 const id=await listing();await f.h.pg.query("INSERT INTO listings(id,user_id,type,title,created_at) SELECT gen_random_uuid(),$1,'location','SYNTHETIC newer '||n,'2026-01-01'::timestamptz FROM generate_series(1,205) n",[owner]);
 assert.equal(await f.h.value('SELECT count(*)::int v FROM listings WHERE user_id=$1 AND created_at>(SELECT created_at FROM listings WHERE id=$2)',[owner,id]),205);
 const response=await f.editor(id);assert.equal(response.status,200);uncached(response);const body=await response.json();assert.equal(body.accountId,owner);assert.equal(body.data.id,id);assert.equal(body.data.published,false);assert.deepEqual(body.data.blocked_dates,['2026-12-10']);assert.equal(body.data.metadata.private_notes,'SYNTHETIC own private editing data');assert.equal(body.data.synthetic_unselected_secret,undefined);
 assert.deepEqual(Object.keys(body.data).sort(),f.reviewLoad('lib/listing-editor-fields.ts').LISTING_EDITOR_COLUMNS.split(',').sort());assert.equal(f.review.reads.filter(r=>r.table==='listings').length,2);
});
test('canonical GET accepts uppercase UUID without changing account identity',async()=>{const id=await listing();assert.equal((await(await f.editor(id.toUpperCase())).json()).data.id,id);});
test('foreign personal offer and nonexistent offer are indistinguishable and never selected for editing',async()=>{
 const foreign=await listing({actor:peer});const a=await f.editor(foreign),b=await f.editor(randomUUID());assert.equal(a.status,404);assert.equal(b.status,404);assert.deepEqual(await a.clone().json(),await b.clone().json());await unavailable(a,404);await unavailable(b,404);assert.ok(f.review.reads.every(r=>r.columns==='id,user_id,company_id'));
});
for(const header of [null,peer,'user_alpha'])test('wrong or missing account header fails before source read: '+String(header),async()=>{await unavailable(await f.editor(randomUUID(),header),403);assert.equal(f.review.reads.length,0);});
test('signed out caller receives uncached 401 before any listing lookup',async()=>{f.review.actor=null;await unavailable(await f.editor(randomUUID(),owner),401);assert.equal(f.review.reads.length,0);});
test('malformed UUID receives uncached 404 without database access',async()=>{await unavailable(await f.editor('not-a-uuid'),404);assert.equal(f.review.reads.length,0);});
for(const role of ['admin','editor','manager'])test('currently accepted company '+role+' can edit a delegated draft',async()=>{const c=await company(role),id=await listing({actor:peer,company:c});const response=await f.editor(id);assert.equal(response.status,200);uncached(response);assert.equal((await response.json()).data.id,id);});
for(const [role,status]of [['member','accepted'],['viewer','accepted'],['owner','accepted'],['editor','invited'],['editor','removed']])test('company creator alone cannot bypass '+role+'/'+status+' permissions',async()=>{const c=await company(role,status),id=await listing({company:c});await unavailable(await f.editor(id),404);assert.ok(!f.review.reads.some(r=>r.columns?.includes('description')));});
test('actual company owner can edit without delegated membership',async()=>{const c=await company(),id=await listing({actor:peer,company:c});f.review.actor=other;assert.equal((await f.editor(id)).status,200);});
test('revocation after first authorization is rechecked after the editor read',async()=>{
 const c=await company('editor'),id=await listing({company:c});let revoked=false;
 f.review.afterRead=async r=>{if(r.table==='company_members'&&!revoked){revoked=true;await f.h.pg.query('DELETE FROM company_members WHERE company_id=$1',[c]);}};
 await unavailable(await f.editor(id),404);assert.equal(revoked,true);assert.equal(f.review.reads.filter(r=>r.table==='company_members').length,2);
});
test('company ownership transfer between authorization and editor lookup revokes former owner',async()=>{
 const c=await company(),id=await listing({company:c});f.review.actor=other;let changed=false;
 f.review.afterRead=async r=>{if(r.table==='companies'&&!changed){changed=true;await f.h.pg.query('UPDATE companies SET owner_user_id=$1 WHERE id=$2',[peer,c]);}};
 await unavailable(await f.editor(id),404);assert.equal(changed,true);
});
test('personal source transfer between lightweight and full read does not leak the draft',async()=>{
 const id=await listing();f.review.afterRead=async r=>{if(r.table==='listings'&&r.columns==='id,user_id,company_id'){f.review.afterRead=null;await f.h.pg.query('UPDATE listings SET user_id=$1 WHERE id=$2',[peer,id]);}};
 await unavailable(await f.editor(id),404);
});
test('offer deletion between reads produces 404 rather than a stale editable snapshot',async()=>{
 const id=await listing();f.review.afterRead=async r=>{if(r.table==='listings'){f.review.afterRead=null;await f.h.pg.query('DELETE FROM listings WHERE id=$1',[id]);}};await unavailable(await f.editor(id),404);
});
for(const table of ['listings','companies','company_members'])test('failed '+table+' read fails closed with uncached retryable 503',async()=>{const c=await company('editor'),id=await listing({company:c});f.state.failSourceTable=table;await unavailable(await f.editor(id),503);});
test('responsible-person recovery is bound only to the personal offer owner',async()=>{
 const id=await listing({responsible:null}),r=await f.editor(id);assert.equal(r.status,200);const body=await r.json();assert.equal(body.data.responsible_person.userId,owner);assert.deepEqual(f.review.clerkCalls,[owner]);
 f.review.clerkCalls.length=0;const c=await company('editor'),cid=await listing({company:c,responsible:null});assert.equal((await(await f.editor(cid)).json()).data.responsible_person,null);assert.deepEqual(f.review.clerkCalls,[]);
});

test('new draft key grammar rejects unknown scopes, missing parents and extra segments',()=>{
 const id=randomUUID();for(const k of ['browser-project-new:mine:personal','browser-project-new:project:personal',`browser-project-new:team:${id}`,`browser-folder-new:${id}:root`,`browser-folder-new:${id}:${randomUUID()}`])assert.equal(f.keys.validFormDraftKey(k),true,k);
 for(const k of ['browser-project-new:project:other','browser-project-new:all:personal','browser-project-new:team:personal',`browser-folder-new:${id}`,`browser-folder-new:${id}:root:extra`,'browser-folder-new:broken:root'])assert.equal(f.keys.validFormDraftKey(k),false,k);
});
test('personal and direct-project creation drafts require an enabled pilot account',async()=>{
 for(const scope of ['mine','project']){const k=`browser-project-new:${scope}:personal`;assert.equal(await f.drafts.canUseFormDraft(owner,k),true);assert.equal(await f.drafts.canUseFormDraft('user_Outside',k),false);}
});
for(const flag of ['WORK_TEAM_FILES_ENABLED','WORK_TEAM_WORKING_ENABLED','WORK_TEAM_DOCUMENTS_ENABLED'])test(flag+' off rejects creation and folder recovery before SQL',async()=>{
 f.reviewEnv[flag]='false';for(const k of ['browser-project-new:mine:personal','browser-project-new:project:personal',`browser-project-new:team:${randomUUID()}`,`browser-folder-new:${randomUUID()}:root`])assert.equal(await f.drafts.canUseFormDraft(owner,k),false);assert.equal(f.review.rpcs.length,0);
});
test('blocked account loses all new project and folder draft paths',async()=>{
 const p=await create();await f.h.pg.query('INSERT INTO account_erasure_private.team_actor_blocks(actor_hash) VALUES(account_erasure_private.team_actor_hash($1))',[owner]);
 for(const k of ['browser-project-new:mine:personal','browser-project-new:project:personal',`browser-project-new:team:${randomUUID()}`,`browser-folder-new:${p.id}:root`])assert.equal(await f.drafts.canUseFormDraft(owner,k),false);
});
test('database failure never becomes permission to recover a draft',async()=>{f.review.rpcFailure=true;await assert.rejects(()=>f.drafts.canUseFormDraft(owner,'browser-project-new:mine:personal'),/draft_access_unavailable/);});
test('manager and accepted editor recover exact project folders; invited, viewer and revoked members cannot',async()=>{
 let p=await create();const fid=await folder(p);assert.equal(await draft(owner,p,fid),true);p=await member(p,'invite',{userId:peer,role:'editor',targetAllowed:true});assert.equal(await draft(peer,p,fid),false);await member(p,'accept',{},peer);p=await current(p);assert.equal(await draft(peer,p,fid),true);p=await member(p,'set_role',{userId:peer,role:'viewer'});assert.equal(await draft(peer,p,fid),false);p=await member(p,'set_role',{userId:peer,role:'editor'});assert.equal(await draft(peer,p),true);await member(p,'remove',{userId:peer});assert.equal(await draft(peer,p),false);
});
test('folder from another editable project and hidden storage IDs cannot be recovered',async()=>{
 const a=await share(await create(),'editor'),b=await create(),fid=await folder(b);assert.equal(await draft(owner,a,fid),false);assert.equal(await draft(peer,a,fid),false);assert.equal(await draft(owner,a,randomUUID()),false);
 const team=await f.h.value('SELECT team_id v FROM workspace_team_browser_collaboration_projects WHERE project_id=$1',[a.id]);assert.equal(await draft(owner,{id:team}),false);
});
test('private project folder recovery remains owner only',async()=>{const p=await create('mine'),fid=await folder(p);assert.equal(await draft(owner,p,fid),true);assert.equal(await draft(peer,p,fid),false);});
test('genuine Team creation draft requires current admin and active Team',async()=>{
 const team=(await f.h.teams(owner,'create_team',{name:'SYNTHETIC real Team'})).teamId,k=`browser-project-new:team:${team}`;assert.equal(await f.drafts.canUseFormDraft(owner,k),true);assert.equal(await f.drafts.canUseFormDraft(peer,k),false);
 await f.h.pg.query("INSERT INTO workspace_team_members(team_id,user_id,role,status,invited_by,joined_at) VALUES($1,$2,'member','active',$3,clock_timestamp())",[team,peer,owner]);assert.equal(await f.drafts.canUseFormDraft(peer,k),false);await f.h.pg.query("UPDATE workspace_team_members SET role='admin' WHERE team_id=$1 AND user_id=$2",[team,peer]);assert.equal(await f.drafts.canUseFormDraft(peer,k),true);await f.h.pg.query('UPDATE workspace_teams SET archived_at=clock_timestamp() WHERE id=$1',[team]);assert.equal(await f.drafts.canUseFormDraft(owner,k),false);
});

test('private editor record rejects expanded fields, identity mismatch and malformed ownership before serialization',()=>{
 const {LISTING_EDITOR_COLUMNS,isListingEditorRow}=f.reviewLoad('lib/listing-editor-fields.ts'),id=randomUUID();
 const row={...Object.fromEntries(LISTING_EDITOR_COLUMNS.split(',').map(k=>[k,null])),id,user_id:owner};
 assert.equal(isListingEditorRow(row,id.toUpperCase()),true);
 for(const bad of [null,[],{...row,extra_secret:'private'},{...row,id:randomUUID()},{...row,user_id:{}},{...row,company_id:[]},{...row,id:undefined}])assert.equal(isListingEditorRow(bad,id),false);
});
