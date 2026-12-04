import {readFileSync} from 'node:fs';
import {resolve,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const ACCOUNT_SHA='8ea59306c891779b4ea1572cf6d8442bff31c13db5e7109667f372e2859fa034';
const sha=value=>createHash('sha256').update(value).digest('hex');
const absolute=value=>{if(typeof value!=='string'||!isAbsolute(value))throw new Error('Fixture source paths must be explicit and absolute');return resolve(value);};

/** Review-owned, in-memory PGlite compatibility fixture. No hosted clients.
 * One connection can show statement interleavings, not independent-session races.
 * Source roots are explicit so a copied fixture cannot silently use this Mac.
 */
export async function createTeamErasureDb({baselineRoot,accountMigrationPath,teamFilesMigrationPath,expectedTeamFilesSHA,order='account-first'}={}) {
 baselineRoot=absolute(baselineRoot);accountMigrationPath=absolute(accountMigrationPath);teamFilesMigrationPath=absolute(teamFilesMigrationPath);
 if(!['account-first','team-first'].includes(order))throw new Error('Unknown fixture migration order');
 if(!/^[a-f0-9]{64}$/.test(expectedTeamFilesSHA??''))throw new Error('Pin the Team migration SHA explicitly');
 const accountSQL=readFileSync(accountMigrationPath,'utf8'),teamSQL=readFileSync(teamFilesMigrationPath,'utf8');
 if(sha(accountSQL)!==ACCOUNT_SHA||sha(teamSQL)!==expectedTeamFilesSHA)throw new Error('Fixture migration source pin mismatch');
 const {createMessagingDb}=await import(pathToFileURL(resolve(baselineRoot,'lib/messaging-db-fixture.mjs')));
 const pg=await createMessagingDb();
 const pins={accountMigration:ACCOUNT_SHA,teamFilesMigration:expectedTeamFilesSHA,baseline:{}};
 const rows=async(sql,args=[])=>(await pg.query(sql,args)).rows;
 const value=async(sql,args=[])=>(await rows(sql,args))[0]?.v;
 try {
  // These additions model only columns read by the pinned migrations. They are
  // not a declaration that the hosted catalog has this minimal fixture shape.
  await pg.exec(`alter table public.user_settings add column ghost_mode boolean default false,add column show_in_home_crew boolean default true;
   alter table public.profiles add column avatar_url text,add column cover_image_url text,add column portfolio_images jsonb,add column profile_images jsonb;
   create schema storage;
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
   create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text,owner text,owner_id text,metadata jsonb default '{}',created_at timestamptz default clock_timestamp(),updated_at timestamptz default clock_timestamp(),unique(bucket_id,name));
   create table public.media_assets(storage_path text primary key,reference_url text unique,owner_user_id text,mime_type text,source_type text,source_id text,content_sha256 text,legacy_reference text,legacy_bucket text);
   insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('protected-media','protected-media',false,4194304,array['image/jpeg','image/png','image/webp']);`);
  for(const file of ['20261113235706_private_message_attachments.sql','20261122161544_workspace_team_channels.sql']) {
   const sql=readFileSync(resolve(baselineRoot,'supabase/migrations',file),'utf8');pins.baseline[file]=sha(sql);await pg.exec(sql);
  }
  for(const sql of order==='account-first'?[accountSQL,teamSQL]:[teamSQL,accountSQL])await pg.exec(sql);
 }catch(error){await pg.close();throw error;}
 let counter=0;
 const approvals=[];
 const account=(actor,action,id=null,payload={})=>value('select public.account_erasure($1,$2,$3,$4::jsonb) v',[actor,action,id,JSON.stringify(payload)]);
 const teams=(actor,action,payload={})=>value('select public.workspace_teams_v1($1,$2,$3::jsonb) v',[actor,action,JSON.stringify({key:'review-team-'+(++counter),...payload})]);
 const files=(actor,action,payload={},session='a'.repeat(64))=>value('select public.workspace_team_files_v1($1,$2,$3,$4::jsonb) v',[actor,session,action,JSON.stringify({key:'review-file-'+(++counter),...payload})]);
 return {
  pg,rows,value,account,teams,files,pins,order,approvals,
  /** Explicit local-only setup approval. Never call after a drift-negative edit. */
  async approveFixtureSchema(reason){
   if(typeof reason!=='string'||reason.length<20)throw new Error('Explicit fixture-only approval reason required');
   const before=await rows('select fingerprint from account_erasure_private.schema_review');
   const fingerprint=await value('select account_erasure_private.fingerprint() v');
   await pg.query('delete from account_erasure_private.schema_review');
   await pg.query('insert into account_erasure_private.schema_review(fingerprint) values($1)',[fingerprint]);
   const approval={reason,before:before.map(x=>x.fingerprint),after:fingerprint};approvals.push(approval);return approval;
  },
  async enableFixturePolicy(){
   const policy=await account('review-fixture','policy_read');
   return account('review-fixture','policy_save',null,{revision:policy.revision,enabled:true,evidence:'SYNTHETIC LOCAL FIXTURE ONLY; no hosted retention or legal approval',validUntil:new Date(Date.now()+3600000).toISOString(),backupDays:0,providerDays:0,receiptDays:1});
  },
  async requestAndClaim(owner){
   const request=await account(owner,'request');
   const claim=await account('review-fixture','claim',request.id);
   if(!claim||claim.id!==request.id||claim.ownerId!==owner||!claim.token)throw new Error('Actual request/claim fixture did not bind');
   return {request,claim};
  },
  async close(){await pg.close();},
 };
}
