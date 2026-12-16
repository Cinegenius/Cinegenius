import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {createServiceOffersDb} from './service-offers-fixture.mjs';
const root=process.cwd(),sql=n=>readFileSync(resolve(root,'supabase/migrations',n),'utf8');
export const bridgeSQL=()=>sql('20261207165918_account_shots_active_bridge.sql');
export async function currentFixture(){
 const h=await createServiceOffersDb();
 try{
 await h.pg.exec(`ALTER TABLE friendships ADD COLUMN sender_favorite boolean DEFAULT false,ADD COLUMN receiver_favorite boolean DEFAULT false;
 CREATE TABLE reports(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),reporter_id text,target_type text CONSTRAINT reports_target_type_check CHECK(target_type IN('user','listing','review')),target_id text,reason text,status text DEFAULT 'pending',UNIQUE(reporter_id,target_type,target_id));
 CREATE TABLE setup_reminder_members(user_id text PRIMARY KEY,payload jsonb);
 CREATE TABLE newsletter_subscriptions(id text,email text);
 CREATE TABLE company_members(company_id uuid,user_id text,role text,status text);
 CREATE TABLE IF NOT EXISTS private_form_drafts(user_id text,form_key text,draft_data jsonb);
 CREATE TABLE IF NOT EXISTS project_drafts(id uuid,user_id text);
 CREATE TABLE IF NOT EXISTS community_posts(id uuid,author_id text);
 ALTER TABLE conversations ADD COLUMN IF NOT EXISTS support_user_id text;
 CREATE TABLE country_admin_work(kind text,source_id text,assigned_to text,state text,note text,updated_by text,revision int DEFAULT 1,updated_at timestamptz);
 CREATE TABLE country_admin_routing(kind text,source_id text,updated_by text,revision int DEFAULT 1,updated_at timestamptz);
 CREATE TABLE country_admin_events(kind text,source_id text,actor text,reason text);
 `);
 // Actual published country access prerequisite, isolated from unrelated queue views.
 const countrySQL=sql('20261203144831_country_admin_workspace.sql');
 await h.pg.exec(countrySQL.slice(countrySQL.indexOf('CREATE OR REPLACE FUNCTION public.service_review_access'),countrySQL.indexOf('CREATE OR REPLACE FUNCTION public.service_review_source')));
 for(const f of ['20261118231930_shots_ephemeral_v1.sql','20261130195935_shots_private_archive_v2.sql','20261204231021_apps_tools_catalog.sql','20261205082509_app_catalog_profile_links.sql'])await h.pg.exec(sql(f));
 // Account, Team, Shots and Service erasure bodies are actual source SQL.
 await h.pg.exec(readFileSync(resolve(root,'lib/test-support/account-shots-current-bodies-20261207.sql'),'utf8'));
 // Newly added synthetic personal tables need the same discovery as production.
 for(const [table,fields] of [['private_form_drafts',['user_id']],['project_drafts',['user_id']],['community_posts',['author_id']],['reports',['reporter_id']],['notifications',['user_id']]]){
  await h.pg.query("INSERT INTO account_erasure_private.guarded_tables VALUES('public',$1,$2) ON CONFLICT(schema_name,table_name) DO UPDATE SET fields=excluded.fields",[table,fields]);
  await h.pg.exec(`DROP TRIGGER IF EXISTS account_erasure_activity ON ${table};CREATE TRIGGER account_erasure_activity BEFORE INSERT OR UPDATE ON ${table} FOR EACH ROW EXECUTE FUNCTION account_erasure_private.write_guard(${fields.map(x=>"'"+x+"'").join(',')})`);
 }
 // Current export confirms these service-role grants; no client grants.
 await h.pg.exec(`GRANT USAGE ON SCHEMA storage TO service_role;GRANT SELECT ON storage.buckets,storage.objects TO service_role;
 GRANT SELECT,INSERT,UPDATE,DELETE ON setup_reminder_members,newsletter_subscriptions,country_admin_work,country_admin_routing,country_admin_events,project_drafts,community_posts,reports TO service_role;
 REVOKE ALL ON FUNCTION public.country_admin_erase_account(text) FROM PUBLIC,anon,authenticated;GRANT EXECUTE ON FUNCTION public.country_admin_erase_account(text) TO service_role;`);
 h.shots=(action,actor=null,p={})=>h.value('SELECT shots_v1($1,$2,$3::jsonb) v',[action,actor,JSON.stringify(p)]);
 h.approve=async()=>{
  await h.approveFixtureSchema('SYNTHETIC local integration only; never a hosted approval');
  await h.pg.exec(`DELETE FROM account_erasure_private.team_review;INSERT INTO account_erasure_private.team_review VALUES(account_erasure_private.team_fingerprint());
  UPDATE account_erasure_private.active_runtime SET enabled=true,valid_until=clock_timestamp()+interval '1 day',evidence='SYNTHETIC active cleanup fixture, closure remains disabled';
  UPDATE account_erasure_private.team_runtime SET writer_since=clock_timestamp()-interval '1 day',ticket_finish_grace_seconds=0,evidence='SYNTHETIC local fixture only';
  UPDATE shots_private.config SET enabled=true,cleanup_ready=true,worker_seen_at=clock_timestamp();`);
  if(await h.value("SELECT to_regclass('account_erasure_private.shot_review') IS NOT NULL v"))await h.pg.exec('DELETE FROM account_erasure_private.shot_review;INSERT INTO account_erasure_private.shot_review VALUES(account_erasure_private.shot_fingerprint())');
 };
 h.request=async(owner)=>{await h.value('SELECT workspace_team_file_restore_account_ack($1,$2) v',[owner,createHash('sha256').update('SYNTHETIC:'+owner).digest('hex')]);return h.account(owner,'request');};
 h.seedShot=async(owner,{upload=false}={})=>{
  const id=randomUUID(),scope=createHash('sha256').update(id).digest('hex');
  await h.pg.query(`INSERT INTO shots_private.shots(id,request_id,owner_id,request_scope,payload_hash,state,audience,format,look,grain,width,height,published_at,expires_at)
  VALUES($1,$2,$3,$4,$4,'published','community','portrait','original',0,100,100,statement_timestamp(),statement_timestamp()+interval '24 hours')`,[id,randomUUID(),owner,scope]);
  const paths=['full','thumbnail'].map(v=>id+'/'+v+'.webp');
  for(const [i,p]of paths.entries()){await h.pg.query('INSERT INTO shots_private.assets VALUES($1,$2,$3,32,$4,true)',[id,i?'thumbnail':'full',p,'a'.repeat(64)]);await h.pg.query("INSERT INTO storage.objects(bucket_id,name) VALUES('shots-ephemeral-v1',$1)",[p]);}
  if(upload)await h.pg.query("UPDATE shots_private.shots SET upload_token=gen_random_uuid(),upload_until=clock_timestamp()+interval '1 minute' WHERE id=$1",[id]);
  return {id,paths};
 };
 h.workers=()=>workers(h);return h;
 }catch(e){await h.close();throw e;}
}
function workers(h){
 const calls=[],removed=[],identities=[],notices=[],accounts=new Map(),fail={remove:false,identity:false,reminder:false,notice:false};let serial=0;
 const actualRpc=async(name,p)=>{
  calls.push({name,action:p.p_action});const save='rpc_'+(++serial);await h.pg.exec('SAVEPOINT '+save);
  try{
   await h.pg.exec('SET LOCAL ROLE service_role');
   const names={account_erasure:['p_actor','p_action','p_id','p_payload'],workspace_team_file_erasure:['p_request','p_token','p_action','p_payload'],account_erasure_service_inventory:['p_id','p_token'],country_admin_erase_account:['p_actor'],workspace_team_file_restore_account_ack:['p_actor','p_subject_hash'],shots_v1:['p_action','p_actor','p']};
   if(!names[name])throw Error('Unexpected RPC '+name);
   const args=names[name].map(k=>typeof p[k]==='object'&&p[k]!==null?JSON.stringify(p[k]):p[k]??null);
   const data=await h.value(`SELECT ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) v`,args);await h.pg.exec('RESET ROLE');await h.pg.exec('RELEASE SAVEPOINT '+save);return{data,error:null};
  }catch(e){await h.pg.exec('ROLLBACK TO SAVEPOINT '+save);await h.pg.exec('RELEASE SAVEPOINT '+save);calls.push({error:e.code,message:e.message,where:e.where});return{data:null,error:{code:e.code}};}
 };
 const db={rpc(name,p){const result=actualRpc(name,p);result.abortSignal=()=>result;return result;},storage:{getBucket:async()=>({data:{id:'shots-ephemeral-v1',public:false},error:null}),from:bucket=>({remove:async paths=>{removed.push({bucket,paths});if(fail.remove)return{error:{message:'SYNTHETIC removal unavailable'}};for(const path of paths)await h.pg.query('DELETE FROM storage.objects WHERE bucket_id=$1 AND name=$2',[bucket,path]);return{data:[],error:null};},info:async path=>await h.value('SELECT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id=$1 AND name=$2) v',[bucket,path])?{data:{name:path},error:null}:{data:null,error:{name:'StorageApiError',status:404,statusCode:'404',message:'Object not found'}}})},from:table=>{
  if(table==='setup_reminder_members')return{delete:()=>({eq:async(field,id)=>{if(field!=='user_id')throw Error('Unexpected field');if(fail.reminder)return{error:{}};await h.pg.query('DELETE FROM setup_reminder_members WHERE user_id=$1',[id]);return{error:null};}})};
  if(table!=='newsletter_subscriptions')throw Error('Unexpected table '+table);let emails;const q={select:()=>q,in:(_,x)=>{emails=x;return q;},limit:async()=>({data:await h.rows('SELECT id FROM newsletter_subscriptions WHERE lower(email)=ANY($1::text[]) LIMIT 1',[emails]),error:null})};return q;
 }};
 const require=createRequire(import.meta.url),mocks={'server-only':{},'@/lib/db':{db},'./app-restore-ledger':{appRestoreLedger:()=>{throw Error('Acceptance uses separately tested synthetic ledger ACK');}},'./work-team-restore-server':{revalidateRestoreSession:()=>{throw Error('Not a real session');}},'@clerk/nextjs/server':{clerkClient:async()=>({users:{getUser:async id=>{if(!accounts.has(id))throw{status:404,errors:[{code:'resource_not_found'}]};return accounts.get(id);},deleteUser:async id=>{if(fail.identity)throw Error('SYNTHETIC identity failure');identities.push(id);accounts.delete(id);return{id};}}})},'./account-erasure-email':{sendErasureNotice:async(...v)=>{if(fail.notice)throw Error('SYNTHETIC email failure');notices.push(v);},sendErasureAlert:async id=>notices.push({alert:id})}};
 const cache=new Map();function load(file){file=resolve(root,file);if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);const source=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;new Function('require','module','exports','process',source)(name=>{if(mocks[name])return mocks[name];if(name.startsWith('node:'))return require(name);if(name.startsWith('@/'))return load(name.slice(2)+'.ts');if(name.startsWith('.'))return load(resolve(dirname(file),name+'.ts'));throw Error('Unexpected import '+name);},m,m.exports,{env:{}});return m.exports;}
 return{account:load('lib/account-erasure-server.ts'),shots:load('lib/shots-cleanup.ts'),calls,removed,identities,notices,fail,addIdentity(id){accounts.set(id,{id,primaryEmailAddressId:'primary',emailAddresses:[{id:'primary',emailAddress:id+'@example.test',verification:{status:'verified'}}]});}};
}
