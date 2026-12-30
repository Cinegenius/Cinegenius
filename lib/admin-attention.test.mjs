import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {createClient} from '@supabase/supabase-js';
import {NextResponse} from 'next/server.js';
import * as attention from './admin-attention.ts';
import * as review from './admin-review.ts';
import {intlClientFor} from './i18n-test-fixture.mjs';
const require=createRequire(import.meta.url);
function load(file,mocks){const m={exports:{}};new Function('require','module','exports',ts.transpileModule(readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText)(n=>Object.hasOwn(mocks,n)?mocks[n]:require(n),m,m.exports);return m.exports;}

test('all review destinations stay directly accessible with zero, mixed, loading or failed counts', () => {
 const {default:AdminAttention} = load('components/admin/AdminAttention.tsx',{
  'next-intl':intlClientFor(), '@/lib/admin-attention':attention,
 });
 const shortcuts = attention.ADMIN_ATTENTION_SHORTCUTS;
 assert.equal(shortcuts.length, 19);
 const zero = Object.fromEntries(shortcuts.map(item => [item.id, 0]));
 for (const state of [{counts:zero}, {counts:{...zero,pendingSpotlight:3}}, {loading:true}, {failed:true}]) {
  const selected = [];
  const tree = AdminAttention({loading:false, failed:false, ...state, onSelect:item => selected.push(item)});
  const html = renderToStaticMarkup(tree);
  assert.doesNotMatch(html, /<(details|summary)\b/);
  const targets = [...html.matchAll(/data-attention="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(targets.sort(), shortcuts.map(item => item.id).sort());
  function checkAction(element) {
   if (!React.isValidElement(element)) return;
   const id = element.props['data-attention'];
   if (!id) return React.Children.forEach(element.props.children, checkAction);
   const item = shortcuts.find(entry => entry.id === id);
   if (item.href) {
    assert.equal(element.props.href, item.href, id);
   } else {
    assert.equal(element.type, 'button', id);
    assert.equal(element.props.type, 'button', id);
    assert.ok(!element.props.disabled, id);
    element.props.onClick();
    assert.deepEqual(selected.pop(), item, id);
   }
  }
  checkAction(tree);
 }
});
function fixture({admin=true,fail=false,drafts=[]}={}){
 const calls=[];
 const db=createClient('https://fixture.invalid','fixture',{auth:{persistSession:false},global:{fetch:async(input,init)=>{
  const url=new URL(input);calls.push({url,method:init.method});
  if(fail&&url.pathname.endsWith('/project_drafts'))return Response.json({message:'unavailable'},{status:503});
  if(init.method==='HEAD')return new Response(null,{headers:{'Content-Range':'0-3/4'}});
  return Response.json(url.pathname.endsWith('/project_drafts')?drafts:[],{headers:{'Content-Range':'0-0/'+drafts.length}});
 }}});
 const auth={requireAdmin:async()=>admin?{userId:'admin'}:NextResponse.json({}, {status:403})};
 const mocks={'next-intl/server':{getTranslations:async()=>k=>k},'@/lib/db':{db},'@/lib/requireAdmin':auth,'@/lib/auth':auth,'@/lib/admin-attention':attention,'@/lib/admin-review':review,'@/lib/admin-review-server':{REVIEW_HEADERS:{'Cache-Control':'private, no-store'}}};
 return {calls,overview:load('app/api/admin/overview/route.ts',mocks),reviews:load('app/api/admin/reviews/route.ts',mocks)};
}
test('all attention cards have authorized exact counts and only submitted projects are pending',async()=>{
 const f=fixture(),res=await f.overview.GET(new Request('https://test/admin'));assert.equal(res.status,200);assert.match(res.headers.get('cache-control'),/private.*no-store/);
 const listings=f.calls.filter(c=>c.url.pathname.endsWith('/listings'));
 assert.ok(listings.length>0);
 for(const {url} of listings) assert.equal(url.searchParams.get('or'),'(metadata->>fundus_item.is.null,moderation_status.neq.draft,published.eq.true)');
 const {counts}=await res.json();for(const card of attention.ADMIN_ATTENTION_SHORTCUTS)assert.equal(counts[card.id],4,card.id);
 const focus=f.calls.find(c=>c.url.pathname.endsWith('/rpc/focus_queue'));
 assert.equal(focus.method,'HEAD');
 for(const [key,value] of Object.entries({p_actor:'admin',p_editor:'true',status:'eq.new'}))assert.equal(focus.url.searchParams.get(key),value);
 assert.ok(!f.calls.some(c=>c.url.pathname.includes('private_form_drafts')));
 assert.equal(attention.ADMIN_ATTENTION_SHORTCUTS.find(c=>c.id==='pendingSpotlight').href,'/admin/spotlight');
 const project=f.calls.find(c=>c.url.pathname.endsWith('/project_drafts'));assert.equal(project.method,'HEAD');for(const [k,v] of Object.entries({review_status:'eq.pending',source_project_id:'is.null',published_project_id:'is.null'}))assert.equal(project.url.searchParams.get(k),v);
 assert.ok(f.calls.every(c=>c.method==='HEAD'||c.url.searchParams.get('limit')==='6'));
 assert.equal(f.calls.filter(c=>c.url.searchParams.get('place_status')==='eq.pending').length,7);
});
test('non-admin cannot count or inspect; light tab summary stays three queries',async()=>{
 const f=fixture({admin:false});assert.equal((await f.overview.GET(new Request('https://test/admin'))).status,403);assert.equal((await f.reviews.GET({nextUrl:new URL('https://test/admin?kind=project_draft')})).status,403);assert.equal(f.calls.length,0);
 const light=fixture();assert.equal((await light.overview.GET(new Request('https://test/admin?summary=attention'))).status,200);assert.equal(light.calls.length,3);
});
test('a failed count is unavailable, never a successful zero',async()=>{
 const f=fixture({fail:true});const res=await f.overview.GET(new Request('https://test/admin'));assert.equal(res.status,503);assert.equal((await res.json()).counts,undefined);
});
test('draft history distinguishes completed, old editing, private drafts and submitted states without leaking content',async()=>{
 const drafts=[{published_project_id:'p',review_status:'approved'},{source_project_id:'p'},{review_status:'draft'},{review_status:'pending'},{review_status:'changes_requested'},{review_status:'deleted'}].map((v,i)=>({id:String(i),draft_data:{title:'Example',private_note:'SECRET'},...v}));
 const f=fixture({drafts}),res=await f.reviews.GET({nextUrl:new URL('https://test/admin?kind=project_draft')});assert.equal(res.status,200);const body=await res.json();assert.deepEqual(body.rows.map(r=>r.draftState),['completed','edit','new','pending','changes_requested','deleted']);assert.ok(body.rows.every(r=>r.published===null));assert.doesNotMatch(JSON.stringify(body),/SECRET/);
});

test('quick queues accept only review links and clear the old selection on each entry', () => {
 for (const kind of ['listing','company_equipment']) {
  const shortcut = attention.quickReview(kind);
  assert.equal(attention.readReviewQueue(new URLSearchParams({tab: shortcut.tab, ...shortcut.query})), kind);
  assert.deepEqual(shortcut.fields, {reviewKind: kind, reviewStatus:'pending', reviewPage:1, reviewSearch:'', reviewCompany:'', reviewFocus:''});
  assert.equal(attention.isQuickReview(shortcut),true);
 }
 assert.equal(attention.quickReview('company_equipment','firm').fields.reviewCompany,'firm');
 assert.equal(attention.quickReview('company_equipment').fields.reviewCompany,'');
 assert.equal(attention.quickReview('listing','firm').fields.reviewCompany,'');
 for(const query of ['queue=listing','tab=reports&queue=listing','tab=reviews&queue=unknown','tab=reviews&queue=listing&queue=company_equipment','tab=reviews&queue=listing&supportThread=x']) {
  assert.equal(attention.readReviewQueue(new URLSearchParams(query)),null);
 }
});
