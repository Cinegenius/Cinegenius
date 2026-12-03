import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {NextRequest,NextResponse} from 'next/server.js';
import {createTeamErasureDb} from './team-file-erasure-base-fixture.mjs';
const root=fileURLToPath(new URL('..',import.meta.url)),require=createRequire(import.meta.url);
const saved={flag:process.env.WORK_TEAM_FILES_ENABLED,url:process.env.NEXT_PUBLIC_SUPABASE_URL};let h;
before(async()=>{
 h=await createTeamErasureDb({baselineRoot:root,accountMigrationPath:root+'/supabase/migrations/20261125165142_account_erasure_requests.sql',teamFilesMigrationPath:root+'/supabase/migrations/20261126084543_workspace_team_files.sql',expectedTeamFilesSHA:'704f834558d8f6a303bce883f84539749af30705c6e49da7ace55a2177dc1411'});
 for(const name of ['20261126130731_workspace_team_file_erasure_addon.sql','20261127113835_workspace_team_file_permanent_delete.sql','20261130205757_workspace_team_file_reconcile_v2.sql'])await h.pg.exec(readFileSync(root+'/supabase/migrations/'+name,'utf8'));
});
after(async()=>{await h?.close();for(const [key,old] of [['WORK_TEAM_FILES_ENABLED',saved.flag],['NEXT_PUBLIC_SUPABASE_URL',saved.url]]){if(old===undefined)delete process.env[key];else process.env[key]=old;}});
async function tx(fn){process.env.WORK_TEAM_FILES_ENABLED='true';process.env.NEXT_PUBLIC_SUPABASE_URL='https://synthetic-storage.supabase.co';await h.pg.exec('BEGIN');try{await fn();}finally{await h.pg.exec('ROLLBACK');}}
async function change(actor,action,team,p={}){const t=(await h.teams(actor,'list')).teams.find(t=>t.id===team);return h.teams(actor,action,{teamId:team,revision:t.revision,...p});}
async function setup(accept=true){const team=(await h.teams('actor','create_team',{name:'SYNTHETIC config team'})).teamId;await change('actor','invite',team,{userId:'peer'});if(accept)await change('peer','accept',team);return team;}
function fixture(){
 let actor='peer',session='fresh-config-session',allowed=true,override;const calls=[],cache=new Map();
 const mocks={'server-only':{},'@clerk/nextjs/server':{auth:async()=>({userId:actor,sessionId:session})},'@/lib/auth':{requireAuth:async()=>actor?{userId:actor}:NextResponse.json({},{status:401})},'@/lib/rateLimit':{rateLimit:async()=>({allowed})},'next-intl/server':{getTranslations:async ns=>key=>ns+'.'+key},'@/lib/messaging-backend':{MESSAGING_HEADERS:{'Cache-Control':'private, no-store','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store'},messagingAccountId:v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v)},'@/lib/db':{db:{rpc:async(name,args)=>{
  assert.equal(name,'workspace_team_files_v1');assert.equal(args.p_action,'list');calls.push(args);await h.pg.exec('SAVEPOINT http_config');
  try{let data=await h.value('SELECT workspace_team_files_v1($1,$2,$3,$4::jsonb) v',[args.p_actor,args.p_session_hash,args.p_action,JSON.stringify(args.p)]);if(override)data=override(data);return {data,error:null};}catch(e){await h.pg.exec('ROLLBACK TO SAVEPOINT http_config');return {data:null,error:{code:e.code}};}finally{await h.pg.exec('RELEASE SAVEPOINT http_config');}
 },get storage(){throw new Error('Config must never access or sign Storage');},from(){throw new Error('Config must use the canonical rights dispatcher');}}}};
 function load(path){if(cache.has(path))return cache.get(path);const mod={exports:{}};const code=ts.transpileModule(readFileSync(root+'/'+path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;new Function('require','module','exports',code)(name=>name in mocks?mocks[name]:name.startsWith('@/lib/')?load('lib/'+name.slice(6)+'.ts'):name.startsWith('./')?load(path.slice(0,path.lastIndexOf('/')+1)+name.slice(2)+'.ts'):require(name),mod,mod.exports);cache.set(path,mod.exports);return mod.exports;}
 const route=load('app/api/work/team-files/config/route.ts');
 return {calls,set(v){if('actor'in v)actor=v.actor;if('session'in v)session=v.session;if('allowed'in v)allowed=v.allowed;if('override'in v)override=v.override;},get(team,headers={},extra=''){return route.GET(new NextRequest('https://app.invalid/api/work/team-files/config?team='+encodeURIComponent(team)+extra,{headers:{'X-Team-Account':actor??'',...headers}}));}};
}
test('actual GET matches all nine Native17 fields and fresh list revisions without writes or Storage calls',()=>tx(async()=>{
 const team=await setup(),f=fixture(),before=await h.rows('SELECT * FROM workspace_team_file_spaces');
 const response=await f.get(team,{},'&storageOrigin=https://attacker.invalid&maxFileBytes=1');assert.equal(response.status,200);const data=await response.json(),list=await h.files('peer','list',{teamId:team});
 assert.deepEqual(data,{version:1,accountId:'peer',teamId:team,teamRevision:list.teamRevision,filesRevision:list.filesRevision,storageOrigin:'https://synthetic-storage.supabase.co',bucket:'workspace-team-files',maxFileBytes:26214400,providerTokenSeconds:7200});
 assert.equal(Object.keys(data).length,9);for(const name of ['Cache-Control','CDN-Cache-Control','Vercel-CDN-Cache-Control'])assert.match(response.headers.get(name),/no-store/);
 assert.deepEqual(await h.rows('SELECT * FROM workspace_team_file_spaces'),before);assert.equal(f.calls.length,1);
 assert.equal(await h.value('SELECT count(*)::int v FROM workspace_team_file_uploads'),0);
}));
test('flag, current auth/session, claimed account and rate limits fail before reading config',()=>tx(async()=>{
 const team=await setup(),f=fixture();process.env.WORK_TEAM_FILES_ENABLED='false';assert.equal((await f.get(team)).status,503);process.env.WORK_TEAM_FILES_ENABLED='true';
 f.set({actor:null});assert.equal((await f.get(team)).status,401);f.set({actor:'peer',session:null});assert.equal((await f.get(team)).status,401);f.set({session:'fresh'});
 assert.equal((await f.get(team,{'X-Team-Account':'other'})).status,403);f.set({allowed:false});assert.equal((await f.get(team)).status,429);assert.equal(f.calls.length,0);
}));
test('invitations, removed members, foreign or archived teams and account erasure retain canonical denial',()=>tx(async()=>{
 const team=await setup(false),f=fixture();assert.equal((await f.get(team)).status,404);await change('peer','accept',team);assert.equal((await f.get(team)).status,200);await change('actor','remove_member',team,{userId:'peer'});assert.equal((await f.get(team)).status,404);
 assert.equal((await f.get('00000000-0000-4000-8000-000000000001')).status,404);
 const second=await setup();await h.pg.query("INSERT INTO account_erasure_private.team_actor_blocks(actor_hash) VALUES(account_erasure_private.team_actor_hash('peer'))");assert.equal((await f.get(second)).status,409);await h.pg.exec('DELETE FROM account_erasure_private.team_actor_blocks');await h.pg.query('UPDATE workspace_teams SET archived_at=clock_timestamp() WHERE id=$1',[second]);assert.equal((await f.get(second)).status,404);
}));
test('missing, malformed or non-origin Storage configuration never falls back to request or signed URL',()=>tx(async()=>{
 const team=await setup(),f=fixture();
 for(const value of ['', 'not a URL','http://example.invalid','https://user:secret@example.invalid','https://example.invalid/storage','https://example.invalid?key=value','https://example.invalid#fragment',' https://example.invalid','https://example.invalid/path/..']){
  process.env.NEXT_PUBLIC_SUPABASE_URL=value;const response=await f.get(team);assert.equal(response.status,503,value);assert.equal((await response.json()).error,'WorkTeamFiles.unavailable');
 }
 delete process.env.NEXT_PUBLIC_SUPABASE_URL;assert.equal((await f.get(team)).status,503);assert.equal(f.calls.length,0);
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://synthetic-storage.supabase.co/';assert.equal((await (await f.get(team)).json()).storageOrigin,'https://synthetic-storage.supabase.co');
}));
test('bad team inputs and malformed/foreign RPC metadata do not produce successful config',()=>tx(async()=>{
 const team=await setup(),f=fixture();for(const invalid of ['', 'config','../'+team,team.toUpperCase()])assert.equal((await f.get(invalid)).status,400);assert.equal(f.calls.length,0);
 for(const corrupt of [v=>({...v,version:2}),v=>({...v,accountId:'actor'}),v=>({...v,teamId:'00000000-0000-4000-8000-000000000001'}),v=>({...v,teamRevision:0}),v=>({...v,filesRevision:0}),v=>({...v,filesRevision:'1'}),v=>({...v,teamRevision:1.5}),v=>({...v,filesRevision:Number.MAX_SAFE_INTEGER+1})]){f.set({override:corrupt});assert.equal((await f.get(team)).status,503);}
}));
test('config refreshes changed file revisions and cannot replace fresh mutation rights',()=>tx(async()=>{
 const team=await setup(),f=fixture(),before=await (await f.get(team)).json();
 await h.files('peer','create_folder',{teamId:team,teamRevision:before.teamRevision,parentId:null,name:'SYNTHETIC new folder'});
 const after=await (await f.get(team)).json();assert.ok(after.filesRevision>before.filesRevision);assert.equal(after.teamRevision,before.teamRevision);
 await change('actor','remove_member',team,{userId:'peer'});assert.equal((await f.get(team)).status,404);
}));
