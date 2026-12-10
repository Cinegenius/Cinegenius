/** SYNTHETIC SQL-backed HTTP/client flows. No external identities/content. */
import test,{before,after,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createWorkspaceBrowserFixture} from './test-support/workspace-browser-fixture.mjs';
let f;const owner='user_Alpha',peer='user_Beta',outsider='user_Nonpilot';
before(async()=>{f=await createWorkspaceBrowserFixture();await f.h.pg.exec(`ALTER TABLE profiles ADD COLUMN slug text;ALTER TABLE user_settings ADD COLUMN location_visibility text,ADD COLUMN map_visibility text,ADD COLUMN phone_visibility text,ADD COLUMN contact_email_visibility text,ADD COLUMN email_new_message boolean;`);for(const id of [owner,peer,outsider])await f.h.pg.query('INSERT INTO profiles(user_id,display_name,slug) VALUES($1,$2,$1)',[id,'SYNTHETIC '+id]);});after(async()=>f?.close());afterEach(t=>{if(!t.passed)t.diagnostic(JSON.stringify({sql:f?.sqlErrors.slice(-5),calls:f?.calls.slice(-8)}));f.state.failSourceTable=null;f.state.afterSourceRead=null;});
function client(actor=owner){f.state.actor=actor;const controller=new AbortController(),options={accountId:actor,assertCurrent(){assert.equal(f.state.actor,actor)},signal:controller.signal,origin:f.origin,fetch:f.fetch};return{controller,native:f.load('lib/workspace-browser-client.ts').createWorkspaceBrowserClient(options),sources:f.load('lib/workspace-project-client.ts').createWorkspaceProjectClient(options)};}
async function setup(scope='project'){const c=client();return{c,p:await c.native.createProject({scope,title:'SYNTHETIC source flow'})};}
async function listing({type='location',published=false,actor=owner,company=null,title='SYNTHETIC Source'}={}){const id=randomUUID();await f.h.pg.query('INSERT INTO listings(id,user_id,company_id,type,title,published,moderation_status) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,actor,company,type,title,false,'draft']);if(published){await f.h.pg.exec("SET cinegenius.offer_action='approve';SET cinegenius.offer_actor='user_Alpha'");try{await f.h.pg.query("UPDATE listings SET published=true,moderation_status='approved',reviewed_revision=content_revision WHERE id=$1",[id]);}finally{await f.h.pg.exec("RESET cinegenius.offer_action;RESET cinegenius.offer_actor");}}return id;}
async function join(c,p,role='editor'){const invited=(await c.sources.changeMembership(p,{action:'invite',userId:peer,role})).project;const pc=client(peer);await pc.sources.changeMembership(invited,{action:'accept'});pc.controller.abort();f.state.actor=owner;return(await c.sources.members(p)).project;}

test('actual source, invitation, acceptance and reference clients compose without a Team setup',async()=>{
 const{c,p}=await setup(),found=await c.sources.searchSources(p,{kind:'crew',search:peer});assert.equal(found.sources.length,1);assert.equal(found.sources[0].canInvite,true);
 const ref=await c.sources.addReference(p,found.sources[0],{role:'Camera',note:'SYNTHETIC private\nproject only'});assert.equal(ref.source.title,'SYNTHETIC '+peer);assert.equal((await c.sources.members(p)).members.length,1);
 const shared=await join(c,p),pc=client(peer);assert.equal((await pc.sources.references(shared)).references[0].note,'SYNTHETIC private\nproject only');assert.equal((await pc.sources.members(shared)).members.length,2);pc.controller.abort();c.controller.abort();
});
test('visible nonpilot can be linked but never invited through forged eligibility',async()=>{
 const{c,p}=await setup(),s=(await c.sources.searchSources(p,{kind:'crew',search:outsider})).sources[0];assert.equal(s.canInvite,false);await c.sources.addReference(p,s);await assert.rejects(()=>c.sources.changeMembership(p,{action:'invite',userId:outsider,role:'viewer'}),e=>e.status===403);
 const r=await f.fetch(f.origin+'/api/work/browser/collaboration',{method:'POST',headers:{'X-Team-Account':owner,'Content-Type':'application/json'},body:JSON.stringify({version:1,accountId:owner,action:'invite',p:{projectId:p.id,revision:p.revision,key:randomUUID(),userId:outsider,role:'viewer',targetAllowed:true}})});assert.equal(r.status,400);c.controller.abort();
});
test('new privacy/block decisions remove source identity, while project-specific notes stay private',async()=>{
 const{c,p}=await setup();const ref=await c.sources.addReference(p,{kind:'crew',sourceId:peer},{note:'SYNTHETIC note'});
 await f.h.pg.query("INSERT INTO user_settings(user_id,ghost_mode) VALUES($1,true) ON CONFLICT(user_id) DO UPDATE SET ghost_mode=true",[peer]);
 let r=(await c.sources.references(p)).references[0];assert.equal(r.state,'unavailable');assert.equal(r.source,null);assert.equal(r.sourceId,undefined);assert.equal(r.note,'SYNTHETIC note');assert.equal((await c.sources.searchSources(p,{kind:'crew',search:peer})).sources.length,0);
 await f.h.pg.query('UPDATE user_settings SET ghost_mode=false WHERE user_id=$1',[peer]);await f.h.pg.query('INSERT INTO blocks(blocker_id,blocked_id) VALUES($1,$2)',[peer,owner]);r=(await c.sources.references(p)).references[0];assert.equal(r.source,null);await f.h.pg.query('DELETE FROM blocks WHERE blocker_id=$1 AND blocked_id=$2',[peer,owner]);
 assert.equal((await c.sources.references(p)).references[0].id,ref.id);c.controller.abort();
});
test('own private offers accept canonical UUID case, have explicit preview/editor, and stay invisible to collaborator',async()=>{
 const{c,p}=await setup(),id=await listing(),shared=await join(c,p);const s=(await c.sources.searchSources(p,{kind:'location',search:'SYNTHETIC Source',own:true})).sources.find(s=>s.sourceId===id);assert.equal(s.publication,'private');assert.match(s.previewHref,/\?preview=true$/);assert.match(s.editHref,/editListing=/);
 const ref=await c.sources.addReference(p,{kind:'location',sourceId:id.toUpperCase()},{note:'SYNTHETIC'});assert.equal(ref.source.sourceId,id);
 const pc=client(peer);assert.equal((await pc.sources.references(shared)).references[0].source,null);pc.controller.abort();c.controller.abort();
});
test('publication and withdrawal freshly change reference visibility without copying the offer',async()=>{
 const{c,p}=await setup(),id=await listing({published:true,actor:peer,type:'prop'});const ref=await c.sources.addReference(p,{kind:'marketplace',sourceId:id});assert.equal(ref.source.publication,'public');assert.equal(ref.source.editHref,null);
 await f.h.pg.query('UPDATE listings SET published=false WHERE id=$1',[id]);assert.equal((await c.sources.references(p)).references[0].source,null);await c.sources.removeReference(p,ref);assert.equal(await f.h.value('SELECT count(*)::int v FROM listings WHERE id=$1',[id]),1);c.controller.abort();
});
test('company source editing uses actual accepted edit_offers role, never mere membership',async()=>{
 const{c,p}=await setup(),company=randomUUID();await f.h.pg.query("INSERT INTO companies(id,owner_user_id,published,name) VALUES($1,$2,true,'SYNTHETIC company')",[company,peer]);await f.h.pg.query("INSERT INTO company_members(company_id,user_id,role,status) VALUES($1,$2,'viewer','accepted')",[company,owner]);const id=await listing({company,actor:owner,type:'vehicle'});
 assert.equal((await c.sources.searchSources(p,{kind:'marketplace',search:'SYNTHETIC Source',own:true})).sources.some(s=>s.sourceId===id),false);
 await f.h.pg.query("UPDATE company_members SET role='editor' WHERE company_id=$1 AND user_id=$2",[company,owner]);assert.equal((await c.sources.searchSources(p,{kind:'marketplace',search:'SYNTHETIC Source',own:true})).sources.find(s=>s.sourceId===id)?.publication,'private');c.controller.abort();
});
test('source scanning continues after first 100 hidden rows and cursor has no omitted visible row',async()=>{
 const{c,p}=await setup();for(let i=0;i<165;i++){const id='user_Scan'+String(i).padStart(3,'0');await f.h.pg.query("INSERT INTO profiles(user_id,display_name) VALUES($1,'SYNTHETIC scan')",[id]);if(i<110)await f.h.pg.query('INSERT INTO user_settings(user_id,ghost_mode) VALUES($1,true)',[id]);}
 const first=await c.sources.searchSources(p,{kind:'crew',search:'SYNTHETIC scan'});assert.equal(first.sources.length,50);assert.equal(first.sources[0].sourceId,'user_Scan110');assert.equal(first.nextCursor,'user_Scan159');const next=await c.sources.searchSources(p,{kind:'crew',search:'SYNTHETIC scan',cursor:first.nextCursor});assert.equal(next.sources.length,5);assert.equal(next.sources[0].sourceId,'user_Scan160');assert.equal(next.nextCursor,null);c.controller.abort();
});
test('invalid NUL notes fail as input errors before SQL; missing privacy data fails closed and retry works',async()=>{
 const{c,p}=await setup('mine');await assert.rejects(()=>c.sources.addReference(p,{kind:'crew',sourceId:peer},{note:'a\u0000b'}),e=>e.status===400);f.state.failSourceTable='user_settings';await assert.rejects(()=>c.sources.searchSources(p,{kind:'crew',search:peer}),e=>e.status===503);f.state.failSourceTable=null;assert.equal((await c.sources.searchSources(p,{kind:'crew',search:peer})).sources.length,1);c.controller.abort();
});
test('account switch and disposed client cannot return a delayed source response',async()=>{
 const{c,p}=await setup();f.state.afterSourceRead=async()=>{f.state.actor=peer;};await assert.rejects(()=>c.sources.searchSources(p,{kind:'crew',search:'SYNTHETIC'}));f.state.actor=owner;c.sources.dispose();await assert.rejects(()=>c.sources.references(p),e=>e.status===401);c.controller.abort();
});
