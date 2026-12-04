import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {createTeamErasureDb} from './team-file-erasure-base-fixture.mjs';
const require=createRequire(import.meta.url),ts=require('typescript'),{NextRequest,NextResponse}=require('next/server.js');
const root=process.cwd(),oldEnv={};let h,seq=0;
const fixtureRoot=process.env.CG_WORKING_FIXTURES,hash=b=>createHash('sha256').update(b).digest('hex');
async function initialize(){

 for(const [k,v] of Object.entries({WORK_TEAM_FILES_ENABLED:'true',WORK_TEAM_DOCUMENTS_ENABLED:'true',WORK_TEAM_WORKING_ENABLED:'true',NEXT_PUBLIC_SUPABASE_URL:'https://synthetic.supabase.co'})){oldEnv[k]=process.env[k];process.env[k]=v;}
 h=await createTeamErasureDb({baselineRoot:root,accountMigrationPath:resolve(root,'supabase/migrations/20261125165142_account_erasure_requests.sql'),teamFilesMigrationPath:resolve(root,'supabase/migrations/20261126084543_workspace_team_files.sql'),expectedTeamFilesSHA:'704f834558d8f6a303bce883f84539749af30705c6e49da7ace55a2177dc1411'});
 for(const f of ['20261126130731_workspace_team_file_erasure_addon.sql','20261127113835_workspace_team_file_permanent_delete.sql','20261130205757_workspace_team_file_reconcile_v2.sql','20261202160054_workspace_team_editable_documents.sql','20261203085421_workspace_team_permanent_delete.sql','20261203104132_workspace_team_layout.sql'])await h.pg.exec(readFileSync(resolve(root,'supabase/migrations',f),'utf8'));
 await h.pg.exec(readFileSync(process.env.CG_WORKING_SQL,'utf8'));await h.pg.exec('update workspace_team_file_working_runtime set enabled=true');
 await h.pg.exec("UPDATE workspace_team_file_purge_private.runtime SET enabled=true,team_delete_enabled=true,chat_writer_since=clock_timestamp()-interval '1 day',writer_since=clock_timestamp()-interval '1 day',finish_grace_seconds=0,evidence='SYNTHETIC fixture only; no production approval',reviewed_fingerprint=workspace_team_file_purge_private.fingerprint()");
}
function fixture(){
 let actor='user_WorkingSynthetic',session='session-user_WorkingSynthetic',limited=false,hook=null,lost=false;
 const objects=new Map(),calls=[],modules=new Map();
 const database={
  async rpc(name,a){calls.push({kind:'rpc',name,action:a.p_action});assert.ok(['workspace_team_file_working_v1','workspace_team_file_working_disposition'].includes(name));const save='http_'+(++seq);await h.pg.exec('BEGIN');let value;
   try{value=name==='workspace_team_file_working_v1'?await h.value('select workspace_team_file_working_v1($1,$2,$3,$4::jsonb) v',[a.p_actor,a.p_session_hash,a.p_action,JSON.stringify(a.p)]):await h.value('select workspace_team_file_working_disposition($1,$2,$3::jsonb) v',[a.p_actor,a.p_session_hash,JSON.stringify(a.p)]);await h.pg.exec('COMMIT');}
   catch(e){await h.pg.exec('ROLLBACK');return {data:null,error:{code:e.code}};}
   if(lost&&a.p_action==='commit'){lost=false;return {data:null,error:{code:'SYNTHETIC_LOST_RESPONSE'}};}return {data:value,error:null};
  },
  storage:{from(bucket){return {
   async createSignedUploadUrl(path,{upsert}){calls.push({kind:'sign',bucket,path,upsert});if(hook){const h=hook;hook=null;await h();}return {data:{path,token:'SYNTHETIC',signedUrl:'https://synthetic.supabase.co/storage/v1/object/upload/sign/'+bucket+'/'+path+'?token=SYNTHETIC'},error:null};},
   async download(path){calls.push({kind:'download',bucket,path});const b=objects.get(bucket+'|'+path);return b?{data:new Blob([b]),error:null}:{data:null,error:{code:'not_found'}};},
  };}},
 };
 const mocks={
  'server-only':{},'@clerk/nextjs/server':{auth:async()=>({userId:actor,sessionId:session})},
  '@/lib/auth':{requireAuth:async()=>actor?{userId:actor}:NextResponse.json({},{status:401})},'@/lib/db':{db:database},
  '@/lib/rateLimit':{rateLimit:async()=>({allowed:!limited})},'next-intl/server':{getTranslations:async ns=>key=>ns+'.'+key},
  '@/lib/messaging-backend':{MESSAGING_HEADERS:{'Cache-Control':'private, no-store, max-age=0','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store'},messagingAccountId:v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v)},
 };
 function load(file){
  if(modules.has(file))return modules.get(file);if(file.endsWith('.json'))return JSON.parse(readFileSync(resolve(root,file),'utf8'));
  const source=readFileSync(resolve(root,file),'utf8'),code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,m={exports:{}};
  const local=n=>{if(n in mocks)return mocks[n];if(n.startsWith('@/lib/'))return load('lib/'+n.slice(6)+'.ts');if(n.startsWith('./'))return load(resolve(dirname('/'+file),n).slice(1)+(n.endsWith('.json')?'':'.ts'));return require(n);};
  new Function('require','module','exports',code)(local,m,m.exports);modules.set(file,m.exports);return m.exports;
 }
 const route=n=>load('app/api/work/team-files/working/'+n+'route.ts');
 const get=(path,account=actor)=>new NextRequest('https://app.invalid'+path,{headers:{'X-Team-Account':account??''}});
 const post=(path,body,account=actor,origin='https://app.invalid')=>new NextRequest('https://app.invalid'+path,{method:'POST',body:typeof body==='string'?body:JSON.stringify(body),headers:{'X-Team-Account':account??'','Origin':origin,'Content-Type':'application/json'}});
 return {route,get,post,objects,calls,set(v){if('actor'in v){actor=v.actor;session='session-'+actor;}if('limited'in v)limited=v.limited;if('hook'in v)hook=v.hook;if('lost'in v)lost=v.lost;},
  async put(ticket,bytes){const u=ticket.upload;assert.ok(u);assert.equal(u.upsert,false);objects.set(u.bucket+'|'+u.path,bytes);await h.pg.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3::jsonb)',[u.bucket,u.path,JSON.stringify({size:bytes.length,mimetype:ticket.mime})]);},
 };
}

await initialize();
await h.pg.query('insert into profiles(user_id,display_name) values($1,$2)',['user_WorkingSynthetic','Synthetic colleague']);
const f=fixture(),account='user_WorkingSynthetic',base='/api/work/team-files/working';
const team=(await h.teams(account,'create_team',{name:'Synthetic native interop team'})).teamId;
const list=await (await f.route('').GET(f.get(base+'?team='+team))).json();
let requests=[],chain=Promise.resolve();
const server=createServer((request,response)=>{chain=chain.then(async()=>{
 try{
  const pieces=[];for await(const c of request)pieces.push(c);const bytes=Buffer.concat(pieces),url=new URL(request.url,'http://fixture.invalid');
  if(url.pathname==='/_fixture/bootstrap'){response.setHeader('Content-Type','application/json');response.end(JSON.stringify({account,team,list,origin:'https://synthetic.supabase.co'}));return;}
  if(url.pathname==='/_fixture/put'){
   const id=url.searchParams.get('upload'),ticket=JSON.parse(request.headers['x-synthetic-ticket']);assert.equal(ticket.uploadId,id);await f.put(ticket,bytes);response.end('{}');return;
  }
  const suffix=url.pathname.slice(base.length);let mod,context;
  if(suffix==='')mod=f.route('');
  else if(suffix==='/config')mod=f.route('config/');
  else if(suffix==='/uploads/resolve')mod=f.route('uploads/resolve/');
  else if(suffix==='/uploads/disposition')mod=f.route('uploads/disposition/');
  else {
   const match=/^\/(uploads|files)\/([0-9a-f-]{36})(?:\/(ticket|commit|resume|metadata))?$/.exec(suffix);assert.ok(match,'unknown synthetic route');mod=f.route(match[1]+'/[id]/'+(match[3]?match[3]+'/':''));context={params:Promise.resolve({id:match[2]})};
  }
  const method=request.method;assert.ok(['GET','POST'].includes(method));
  const path=url.pathname+url.search;const req=method==='GET'?f.get(path,request.headers['x-team-account']):f.post(path,bytes.toString(),request.headers['x-team-account']);
  const result=await mod[method](req,context);requests.push({method,path,status:result.status,bytes:bytes.length});
  if(process.env.CG_INTEROP_LOG)writeFileSync(process.env.CG_INTEROP_LOG,JSON.stringify(requests,null,2)+'\n');
  response.statusCode=result.status;for(const [k,v]of result.headers)response.setHeader(k,v);response.end(Buffer.from(await result.arrayBuffer()));
 }catch(e){response.statusCode=500;response.end(JSON.stringify({syntheticError:String(e)}));}
}).catch(e=>{response.statusCode=500;response.end(JSON.stringify({syntheticError:String(e)}));});});
server.listen(0,'127.0.0.1',()=>{const port=server.address().port;writeFileSync(process.env.CG_INTEROP_READY,JSON.stringify({port,account,team,controlledAuthentication:true,controlledProvider:true,actualRoutes:true,actualSQL:true})+'\n');console.log('Synthetic interop ready');});
process.on('SIGTERM',()=>server.close(()=>h.close().then(()=>process.exit(0))));
