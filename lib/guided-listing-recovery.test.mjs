import test from 'node:test';
import assert from 'node:assert/strict';
import { createGuidedListingRecovery } from './guided-listing-recovery.ts';
import { PRODUCTION_FIELDS } from './listing-production-details.ts';

function fixture({data=null,revision=0,legacy={type:'location',title:'Own older draft'}}={}) {
  const calls=[]; let failure=null;
  const transport=async(url,init={})=>{
    const body=init.body ? JSON.parse(init.body):null;calls.push({url,...init,body});
    if(failure) return failure(url,init);
    if(url.startsWith('/api/form-drafts?')){assert.equal(init.headers['X-Draft-Account'],'owner');return Response.json({data,revision});}
    if(url==='/api/onboarding'){assert.equal(init.headers['X-Profile-Account'],'owner');return Response.json({draft:{listingDrafts:{location:legacy}}});}
    assert.equal(body.account,'owner');assert.equal(body.key,'guided:location');
    if(body.revision!==revision)return Response.json({code:'conflict'},{status:409});
    data=structuredClone(body.data);return Response.json({saved:true,revision:++revision});
  };
  return {calls,transport,controller:createGuidedListingRecovery('location','owner',transport),get data(){return data;},fail(fn){failure=fn;}};
}
test('reads legacy once, saves all bounded detail fields privately and never resurrects a completed draft',async()=>{
  const f=fixture(),c=f.controller;assert.equal((await c.load()).title,'Own older draft');
  const productionDetails=Object.fromEntries(PRODUCTION_FIELDS.filter(field=>field.contexts.includes('location')).map(field=>[field.id,field.options?.[0]??'界'.repeat(400)]));
  const draft={type:'location',productionDetails,title:'Own draft'};assert.ok(new TextEncoder().encode(JSON.stringify(draft)).length>7000);
  await c.save(draft);assert.deepEqual(f.data,draft);
  const next=createGuidedListingRecovery('location','owner',f.transport);assert.deepEqual(await next.load(),draft);
  assert.equal(f.calls.filter(call=>call.url==='/api/onboarding').length,1);
  await next.clear();const completed=createGuidedListingRecovery('location','owner',f.transport);assert.equal(await completed.load(),null);
  assert.equal(f.calls.filter(call=>call.url==='/api/onboarding').length,1);
});
test('unread, failed or malformed recovery cannot overwrite the last saved draft',async()=>{
  const f=fixture();await assert.rejects(f.controller.save({type:'location'}),/draft_invalid/);assert.equal(f.calls.length,0);
  f.fail(()=>Response.json({code:'unavailable'},{status:503}));await assert.rejects(f.controller.load(),/draft_unavailable/);
  await assert.rejects(f.controller.save({type:'location'}),/draft_invalid/);assert.equal(f.data,null);
  f.fail(()=>Response.json({data:null}));await assert.rejects(f.controller.load(),/draft_unavailable/);
});
test('simultaneous editors cannot overwrite a newer saved revision',async()=>{
  const f=fixture(),other=createGuidedListingRecovery('location','owner',f.transport);await f.controller.load();await other.load();
  await f.controller.save({type:'location',title:'Newer'});
  await assert.rejects(other.save({type:'location',title:'Stale'}),/draft_conflict/);
  assert.equal(f.data.title,'Newer');
});
test('stopped owners and stale lifecycle requests cannot acknowledge or start another save',async()=>{
  const f=fixture();await f.controller.load();f.controller.stop();await assert.rejects(f.controller.save({type:'location'}),/draft_account/);
  f.controller.start();await f.controller.load();await f.controller.save({type:'location',title:'After effect replay'});
  let finish;f.fail(()=>new Promise(resolve=>{finish=resolve;}));const pending=f.controller.load();
  f.controller.stop();f.controller.start();finish(Response.json({data:{type:'location',title:'Stale lifecycle'},revision:1}));
  await assert.rejects(pending,/draft_account/);await assert.rejects(f.controller.save({type:'location'}),/draft_invalid/);
});
test('oversized or unsafe snapshots fail without truncation and leave the saved value untouched',async()=>{
  const f=fixture();await f.controller.load();await f.controller.save({type:'location',title:'Safe'});const before=structuredClone(f.data),count=f.calls.length;
  await assert.rejects(f.controller.save({type:'location',title:'x'.repeat(250001)}),/draft_too_large/);
  await assert.rejects(f.controller.save({type:'location',sessionToken:'forbidden'}),/draft_invalid/);
  assert.deepEqual(f.data,before);assert.equal(f.calls.length,count);
});
