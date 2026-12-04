import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,symlinkSync,chmodSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {spawnSync} from 'node:child_process';
import {createRestoreOperatorIO} from './app-restore-operator.ts';
import {replayRestoreQuarantine} from './app-restore-replay.ts';
const fingerprints={database:'a'.repeat(32),team:'b'.repeat(64),restore:'c'.repeat(64)};
const config=()=>({projectRef:'a'.repeat(20),supabaseURL:'https://'+'a'.repeat(20)+'.supabase.co',managementToken:'synthetic-management',serviceKey:'synthetic-service',ledgerID:'11111111-1111-4111-8111-111111111111',expectedFingerprints:{...fingerprints}});
const json=(value,status=200,headers={})=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json',...headers}});
function fixture(change=()=>null){const calls=[];const fetcher=async(url,init)=>{calls.push({url,init});const altered=change(url,init);if(altered)return altered;
 if(url.startsWith('https://www.cinegenius.co/')||url.startsWith('https://cinegenius.co/'))return json({code:'restore_maintenance'},503,{'x-cinegenius-restore-maintenance':'v1','cache-control':'no-store'});
 if(url.endsWith('/postgrest'))return json({db_schema:'cg_restore_closed'});
 if(url.includes('/rest/v1/'))return json({code:'PGRST106'},406);
 const body=JSON.parse(init.body);if(body.query.includes("jsonb_build_object('database'"))return json([{v:{...fingerprints,closed:true}}],201);
 if(body.query.includes('restore_page'))return json([{v:{version:1,kind:'restore_scope_page',scopes:[],nextCursor:null}}],201);
 if(body.query.includes('restore_quarantine'))return json([{v:{quarantined:true}}],201);
 throw Error('unrecognized fixed operation');};return {calls,fetcher};}
test('restore operator proves both web domains AND actual provider API closed, pins live schema, uses fixed management queries only',async()=>{const f=fixture(),cfg=config(),io=createRestoreOperatorIO(cfg,f.fetcher);cfg.expectedFingerprints.database='d'.repeat(32);cfg.managementToken='changed';await io.assertMaintenance();assert.equal(f.calls.length,5);assert.equal(f.calls[2].url,'https://api.supabase.com/v1/projects/'+'a'.repeat(20)+'/postgrest');assert.equal(f.calls[2].init.headers.Authorization,'Bearer synthetic-management');assert.equal(f.calls[3].init.headers['Accept-Profile'],'public');assert.equal(f.calls[3].init.headers.apikey,'synthetic-service');for(const c of f.calls){assert.equal(c.init.cache,'no-store');assert.equal(c.init.redirect,'error');assert.ok(c.init.signal);}assert.equal((await io.page('team',null)).scopes.length,0);assert.equal((await io.quarantine({kind:'team',id:'22222222-2222-4222-8222-222222222222'},'e'.repeat(64))).quarantined,true);assert.ok(f.calls.every(c=>['GET','POST',undefined].includes(c.init.method)));assert.ok(f.calls.filter(c=>c.init.method==='POST').every(c=>c.url.endsWith('/database/query')));});
test('web503 alone never authorizes replay: public API, wrong domain gate, schema mismatch, redirect, stale fingerprints fail before any quarantine',async()=>{const cases=[
 (url)=>url==='https://cinegenius.co/api/account'?json({code:'restore_maintenance'},200):null,
 (url)=>url==='https://www.cinegenius.co/api/account'?json({code:'restore_maintenance'},503,{'cache-control':'no-store'}):null,
 (url)=>url.endsWith('/postgrest')?json({db_schema:'public,cg_restore_closed'}):null,
 (url)=>url.includes('/rest/v1/')?json([],200):null,
 (url)=>url.endsWith('/database/query')?json([{v:{...fingerprints,closed:true,restore:'f'.repeat(64)}}],201):null,
 (url)=>url.endsWith('/database/query')?json([{v:{...fingerprints,closed:true}}],202):null,
 (url)=>url.endsWith('/database/query')?json([{v:fingerprints,unexpected:true}],201):null,
 (url)=>url.endsWith('/postgrest')?new Response('x'.repeat(65537)):null,
 (url)=>url.endsWith('/postgrest')?new Response('not json'):null,
 (url)=>url.endsWith('/database/query')?json([{v:{...fingerprints,closed:false}}],201):null,
 ];for(const change of cases){const f=fixture(change);await assert.rejects(createRestoreOperatorIO(config(),f.fetcher).assertMaintenance(),/restore_operator_unverified/);assert.ok(!f.calls.some(c=>String(c.init.body).includes('restore_quarantine')));}});
test('actual replay stays in maintenance on lost provider gate between passes; no traffic-release or deletion request is issued',async()=>{let probeCount=0;const f=fixture(url=>url.endsWith('/postgrest')&&++probeCount>3?json({db_schema:'public'}):null),io=createRestoreOperatorIO(config(),f.fetcher);await assert.rejects(replayRestoreQuarantine({...io,probeLedger:async()=>{},inspect:async()=>({state:'none',subjectHash:'a'.repeat(64)})}),/restore_operator_unverified/);assert.ok(f.calls.every(c=>!['PATCH','DELETE','PUT'].includes(c.init.method)));});
test('malformed local config/input cannot choose arbitrary host, SQL kind or oversized subject',async()=>{const f=fixture();for(const cfg of [{...config(),projectRef:'not-a-project'},{...config(),supabaseURL:'https://attacker.invalid'},{...config(),expectedFingerprints:{...fingerprints,restore:''}}])assert.throws(()=>createRestoreOperatorIO(cfg,f.fetcher),/restore_operator_unverified/);const io=createRestoreOperatorIO(config(),f.fetcher);await assert.rejects(io.page('team\');drop table public.workspace_teams;--',null));await assert.rejects(io.quarantine({kind:'team',id:'x'.repeat(129)},'a'.repeat(64)));assert.equal(f.calls.length,0);});
test('operator CLI refuses readable-by-others and symlinked config before any provider IO, without printing credential bytes',()=>{const dir=mkdtempSync(join(tmpdir(),'cg-restore-cli-'));try{const configPath=join(dir,'private.json'),link=join(dir,'link.json'),receipt=join(dir,'receipt.json'),secret='SYNTHETIC_PRIVATE_NEVER_PRINT';writeFileSync(configPath,JSON.stringify({managementToken:secret}),{mode:0o644});symlinkSync(configPath,link);for(const path of [configPath,link]){const r=spawnSync(process.execPath,['--experimental-strip-types','--import','./scripts/register-test-aliases.mjs','scripts/replay-app-restore.mjs','--config',path,'--receipt',receipt],{encoding:'utf8',timeout:15000});assert.equal(r.status,1);assert.match(r.stderr,/private_restore_configuration_required/);assert.ok(!r.stderr.includes(secret));}chmodSync(configPath,0o600);}finally{rmSync(dir,{recursive:true,force:true});}});
