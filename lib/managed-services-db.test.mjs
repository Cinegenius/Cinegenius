import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {createMessagingDb} from './messaging-db-fixture.mjs';
const migration=n=>readFileSync(new URL('../supabase/migrations/'+n,import.meta.url),'utf8');

test('managed services: actual SQL transactions, country boundaries and preserved existing content',async t=>{
 const pg=await createMessagingDb();
 try{
 await pg.exec(`alter role service_role bypassrls;
 alter table listings add title text,add type text,add description text,add city text,add image_url text,add place_country_code text default 'MX',add created_at timestamptz default now();
 alter table profiles add verified boolean default false,add place_country_code text;
 alter table companies add place_country_code text,add created_at timestamptz default now(),add updated_at timestamptz;
 create table verification_requests(id uuid primary key default gen_random_uuid(),user_id text,display_name text,status text,notes text,submitted_at timestamptz default now(),reviewed_at timestamptz,reviewed_by text);
 create table message_attachments(id uuid primary key default gen_random_uuid(),storage_path text,mime_type text,filename text,message_id uuid references messages(id));
 create table company_equipment(id uuid primary key default gen_random_uuid(),company_id uuid,name text,category text,image_url text,published boolean default false);
 create table admin_audit_log(actor_user_id text,action text,entity_type text,entity_id text,reason text,outcome text,metadata jsonb);
 create table notifications(user_id text,type text,title text,body text,href text,localization jsonb);
 insert into listings(id,user_id,published,title,type,description,city,image_url) values
 ('10000000-0000-4000-8000-000000000010','legacy-support',true,'Synthetic seaside location','location','Original description','Test City','/own-original.png'),
 ('10000000-0000-4000-8000-000000000011','legacy-support',true,'Synthetic second location','location','Original second','Test City','/own-second.png'),
 ('10000000-0000-4000-8000-000000000012','legacy-support',false,'Synthetic draft','location','Draft','Test City',null),
 ('10000000-0000-4000-8000-000000000013','legacy-support',true,'Synthetic prop','prop','Prop','Test City',null);
 create view privacy_visible_listings as select * from listings where published;`);
 for(const f of ['20261028200000_offer_moderation.sql','20261028210000_marketplace_profile_publication.sql','20261029020000_admin_review_discretion.sql','20261031150000_admin_company_review_publication.sql','20261112191000_verification_review_atomic.sql'])await pg.exec(migration(f));
 const snapshot=async()=> (await pg.query("select jsonb_build_object('listings',(select jsonb_agg(to_jsonb(l) order by id) from listings l),'conversations',(select jsonb_agg(to_jsonb(c) order by id) from conversations c),'messages',(select jsonb_agg(to_jsonb(m) order by id) from messages m)) r")).rows[0].r;
 const before=await snapshot();
 await pg.exec(migration('20261203102753_managed_services.sql'));
 await pg.exec(migration('20261203104300_country_review_teams.sql'));
 await t.test('migration leaves existing offers and conversations byte-equivalent',async()=>assert.deepEqual(await snapshot(),before));
 await pg.exec('grant select,insert,update on all tables in schema public to service_role;set role service_role');
 const cmd=async(actor,admin,action,scope=null,payload={})=>(await pg.query('select service_command($1,$2,$3,$4,$5::jsonb) r',[actor,admin,action,scope,JSON.stringify(payload)])).rows[0].r;
 const reject=(fn,code='42501')=>assert.rejects(fn,e=>e.code===code);
 const de=(await cmd('root',true,'openScope',null,{country:'DE',service:'location'})).id;
 const mx=(await cmd('root',true,'openScope',null,{country:'MX',service:'location'})).id;
 const market=(await cmd('root',true,'openScope',null,{country:'MX',service:'market'})).id;
 const grant=(who,scope,active=true)=>cmd('root',true,'member',scope,{userId:who,active});
 await grant('mexico',mx);await grant('germany',de);await grant('market-person',market);
 const vendorPayload={id:randomUUID(),revision:0,name:'Private test provider',contacts:[{name:'Private Contact',email:'private@example.test',phone:'12345',role:'Owner',language:'es'}],notes:'PRIVATE PROVIDER NOTE',mandate:'Owner requested service listing, synthetic test'};
 const vMx=vendorPayload.id;const vDe=randomUUID();
 await cmd('mexico',false,'vendor',mx,vendorPayload);
 await cmd('germany',false,'vendor',de,{...vendorPayload,id:vDe});
 const listing='10000000-0000-4000-8000-000000000010', second='10000000-0000-4000-8000-000000000011',draft='10000000-0000-4000-8000-000000000012',prop='10000000-0000-4000-8000-000000000013';
 const assign=(id,scope,vendorId,expectedScope=null,expectedVendor=null)=>cmd('root',true,'assign',scope,{listingId:id,vendorId,expectedScope,expectedVendor,confirmed:true});
 await t.test('scope creation is idempotent and cannot be performed by ordinary staff',async()=>{assert.equal((await cmd('root',true,'openScope',null,{country:'MX',service:'location'})).id,mx);await reject(()=>cmd('mexico',false,'openScope',null,{country:'US',service:'location'}));});
 await t.test('overview only returns assigned country and service',async()=>{assert.deepEqual((await cmd('mexico',false,'overview')).scopes.map(s=>s.id),[mx]);assert.deepEqual((await cmd('outsider',false,'overview')).scopes,[]);assert.equal((await cmd('root',true,'overview')).scopes.length,3);});
 await t.test('private records cannot be read or changed across countries or services',async()=>{for(const scope of [de,market])for(const action of ['vendors','listings','cases','audit','members'])await reject(()=>cmd('mexico',false,action,scope));await reject(()=>cmd('mexico',false,'vendor',de,{...vendorPayload,id:vDe,revision:1}));assert.equal((await cmd('germany',false,'vendors',de))[0].notes,'PRIVATE PROVIDER NOTE');});
 await t.test('employees cannot grant access or assign someone else’s listing',async()=>{await reject(()=>cmd('mexico',false,'member',mx,{userId:'outsider',active:true}));await reject(()=>cmd('mexico',false,'assign',mx,{listingId:listing,vendorId:vMx,confirmed:true}));});
 await t.test('reused vendor assigns existing listings without changing any listing value',async()=>{await assign(listing,mx,vMx);await assign(second,mx,vMx);assert.deepEqual((await snapshot()).listings,before.listings);assert.equal((await cmd('mexico',false,'listings',mx)).length,2);});
 await t.test('assignment requires mandate, correct service and current revision of binding',async()=>{const v=randomUUID();await cmd('mexico',false,'vendor',mx,{...vendorPayload,id:v,mandate:''});await reject(()=>assign(draft,mx,v),'22023');await reject(()=>assign(prop,mx,vMx),'22023');await reject(()=>assign(listing,de,vDe),'PT409');await reject(()=>assign(second,de,vMx,mx,vMx),'22023');});
 await t.test('public service projection has only safe routing fields',async()=>{const r=(await pg.query('select service_public_routes($1::uuid[]) r',[[listing,second]])).rows[0].r;assert.equal(r.length,2);assert.deepEqual(Object.keys(r[0]).sort(),['country','listing_id','scope_id','service']);assert.ok(!JSON.stringify(r).includes('PRIVATE'));});
 await t.test('vendor edit has optimistic concurrency and retains failed drafts server-side',async()=>{await cmd('mexico',false,'vendor',mx,{...vendorPayload,revision:1,name:'Updated provider'});await reject(()=>cmd('mexico',false,'vendor',mx,{...vendorPayload,revision:1,name:'Overwrite'}),'PT409');assert.equal((await cmd('mexico',false,'vendors',mx)).find(v=>v.id===vMx).name,'Updated provider');});
 const inquiry=async(actor,id,scope,key= randomUUID(),content='Synthetic rental request')=>(await pg.query('select service_inquire($1,$2,$3,$4,$5) r',[actor,id,scope,content,key])).rows[0].r;
 const requestKey=randomUUID();let first;
 await t.test('rental enquiry creates only service/customer membership and has safe retries',async()=>{first=await inquiry('customer',listing,mx,requestKey);const again=await inquiry('customer',listing,mx,requestKey);assert.equal(again.conversationId,first.conversationId);assert.equal(again.messageId,first.messageId);assert.equal(again.created,false);assert.deepEqual((await pg.query('select user_id from conversation_members where conversation_id=$1 order by user_id',[first.conversationId])).rows.map(r=>r.user_id),['cinegenius-support','customer']);await reject(()=>inquiry('customer',listing,mx,requestKey,'Different request'),'PT409');assert.equal((await cmd('mexico',false,'cases',mx)).length,1);});
 await t.test('forged country and unpublished offers cannot receive new enquiries',async()=>{await reject(()=>inquiry('customer',listing,de),'PT409');await assign(draft,mx,vMx);await reject(()=>inquiry('customer',draft,mx));});
 await t.test('case messages and reply enforce country; official sender is service not staff profile',async()=>{await reject(()=>cmd('germany',false,'caseMessages',de,{id:first.conversationId}));await reject(()=>cmd('market-person',false,'reply',market,{id:first.conversationId,key:randomUUID(),content:'Wrong'}));const key=randomUUID();await cmd('mexico',false,'reply',mx,{id:first.conversationId,key,content:'Synthetic service reply'});await cmd('mexico',false,'reply',mx,{id:first.conversationId,key,content:'Synthetic service reply'});await reject(()=>cmd('mexico',false,'reply',mx,{id:first.conversationId,key,content:'Changed reply'}),'PT409');const rows=await cmd('mexico',false,'caseMessages',mx,{id:first.conversationId});assert.equal(rows.length,2);assert.equal(rows[1].sender_id,'cinegenius-support');assert.equal(rows[1].fromService,true);});
 await t.test('case ownership and internal notes remain scoped; incoming reply reopens case',async()=>{const row=(await cmd('mexico',false,'cases',mx))[0];await cmd('mexico',false,'case',mx,{id:row.id,revision:row.revision,status:'completed',notes:'PRIVATE CASE NOTE',take:true});await reject(()=>cmd('mexico',false,'case',mx,{id:row.id,revision:row.revision,status:'new',notes:'Stale',take:false}),'PT409');await inquiry('customer',listing,mx);const current=(await cmd('mexico',false,'cases',mx))[0];assert.equal(current.status,'new');assert.equal(current.notes,'PRIVATE CASE NOTE');assert.equal(current.assigned_to,'mexico');});
 await t.test('country transfer retains old conversations with original team',async()=>{await assign(listing,de,vDe,mx,vMx);const next=await inquiry('customer',listing,de);assert.notEqual(next.conversationId,first.conversationId);assert.equal((await cmd('mexico',false,'cases',mx)).length,1);await reject(()=>cmd('germany',false,'caseMessages',de,{id:first.conversationId}));await reject(()=>cmd('mexico',false,'caseMessages',mx,{id:next.conversationId}));assert.equal((await inquiry('customer',listing,mx,requestKey)).messageId,first.messageId,'acknowledgement retry does not reroute');assert.deepEqual((await snapshot()).conversations.find(c=>c.id===before.conversations[0].id),before.conversations[0]);});
 await t.test('global exchange allows staff; private team and admin channels stay restricted',async()=>{const send=(who,admin,channel,scope,content)=>cmd(who,admin,'postChat',scope,{key:randomUUID(),channel,content});await send('mexico',false,'international',null,'Shared exchange');await send('root',true,'admins',null,'Private root discussion');await send('germany',false,'team',de,'Private German discussion');assert.equal((await cmd('mexico',false,'chat',null,{channel:'international'})).length,1);await reject(()=>cmd('mexico',false,'chat',null,{channel:'admins'}));await reject(()=>cmd('mexico',false,'chat',de,{channel:'team'}));await reject(()=>send('outsider',false,'international',null,'Rejected'));});
 await t.test('internal profiles are paginated and own profile remains editable beyond first page',async()=>{await cmd('mexico',false,'profile',null,{name:'ZZ Mexico',role:'Location Service',languages:'Spanish',usePhoto:true});await cmd('root',true,'profile',null,{name:'Root',role:'Main admin',languages:'German'});await pg.exec("insert into service_profiles select 'staff-'||n,'A colleague '||n,'','',false from generate_series(1,55) n");await pg.query("insert into service_members(scope_id,user_id) select $1,'staff-'||n from generate_series(1,55) n",[mx]);assert.equal((await cmd('mexico',false,'directory',null,{mainAdmins:['root']})).length,50);assert.equal((await cmd('mexico',false,'directory',null,{own:true}))[0].display_name,'ZZ Mexico');assert.equal((await cmd('mexico',false,'directory',null,{page:1,mainAdmins:['root']})).length,7);await reject(()=>cmd('outsider',false,'directory'));});
 await t.test('revocation takes effect on the very next operation without global admin privileges',async()=>{await grant('mexico',mx,false);for(const action of ['vendors','listings','cases','audit'])await reject(()=>cmd('mexico',false,action,mx));await reject(()=>cmd('mexico',false,'postChat',null,{channel:'international',key:randomUUID(),content:'Rejected'}));assert.deepEqual((await cmd('mexico',false,'overview')).scopes,[]);await grant('mexico',mx);});
 await t.test('editing an assigned listing preserves content review and cannot publish',async()=>{const row=(await cmd('germany',false,'listings',de)).find(r=>r.id===listing);await cmd('germany',false,'editListing',de,{listingId:listing,revision:row.content_revision,title:'Updated synthetic title',description:'Updated description',published:true});const updated=(await pg.query('select * from listings where id=$1',[listing])).rows[0];assert.equal(updated.published,false);assert.equal(updated.moderation_status,'pending');assert.equal(updated.content_revision,2);assert.equal(updated.image_url,'/own-original.png');assert.equal(updated.user_id,'legacy-support');await reject(()=>cmd('germany',false,'editListing',de,{listingId:listing,revision:1,title:'Stale',description:'Stale'}),'PT409');});
 await t.test('old case keeps snapshot title after transfer and private edits',async()=>{
  assert.equal((await cmd('mexico',false,'listings',mx)).some(r=>r.id===listing),false,'old scope cannot read transferred listing');
  const current=(await pg.query('select title,published from listings where id=$1',[listing])).rows[0];assert.equal(current.published,false);
  const historic=(await cmd('mexico',false,'cases',mx)).find(c=>c.id===first.conversationId);
  assert.ok(historic);assert.notEqual(current.title,historic.listing_title);
  assert.equal(historic.title,historic.listing_title,'original team must not see new private title from the destination scope');
 });
 await t.test('anonymous/authenticated database clients cannot read contacts or forge administrator RPCs',async()=>{for(const role of ['anon','authenticated']){await pg.exec('reset role;set role '+role);for(const table of ['service_vendors','service_cases','service_chat','service_members','service_profiles','service_audit'])await reject(()=>pg.query('select * from '+table));await reject(()=>cmd('forged',true,'vendors',mx));await reject(()=>pg.query('select service_access($1,true,null)',['forged']));}await pg.exec('reset role;set role service_role');});
 const draftCall=async(who,admin,key,write=false,revision=0,data=null)=>(await pg.query('select service_draft($1,$2,$3,$4,$5,$6) r',[who,admin,key,write,revision,data])).rows[0].r;
 await t.test('recovery is account-private, country-scoped and revocable',async()=>{
  const key=`service:${mx}:vendor:${vMx}`;await draftCall('mexico',false,key,true,0,{notes:'UNSAVED PRIVATE CONTACT'});
  assert.equal((await draftCall('mexico',false,key)).data.notes,'UNSAVED PRIVATE CONTACT');
  assert.equal((await draftCall('root',true,key)).data,null);
  await reject(()=>draftCall('germany',false,key));await grant('mexico',mx,false);await reject(()=>draftCall('mexico',false,key));await grant('mexico',mx);
  await reject(()=>draftCall('mexico',false,key,true,0,{notes:'overwrite'}),'PT409');
  const read=await draftCall('mexico',false,key);await draftCall('mexico',false,key,true,read.revision,null);assert.equal((await draftCall('mexico',false,key)).data,null);
 });
 await t.test('renter recovery uses the service rather than a fictitious individual recipient',async()=>{
  const key=`service:${mx}:inquiry:${second}`;await draftCall('customer',false,key,true,0,{message:'Own renter draft'});assert.equal((await draftCall('another-customer',false,key)).data,null);
  await reject(()=>draftCall('customer',false,`service:${de}:inquiry:${second}`));await reject(()=>draftCall('customer',false,`service:${mx}:vendor:new`));
 });
 await t.test('service attachment access follows its original case scope',async()=>{
  const file=randomUUID();await pg.query("insert into message_attachments(id,storage_path,mime_type,filename,message_id) values($1,'private/fixture.pdf','application/pdf','Own file.pdf',$2)",[file,first.messageId]);
  const read=who=>pg.query('select service_attachment($1,false,$2) r',[who,file]);assert.equal((await read('mexico')).rows[0].r.filename,'Own file.pdf');await reject(()=>read('germany'));await reject(()=>read('customer'));
 });
 const reviewGrant=async(who,country,kind,canDecide=false,active=true)=>pg.query('select service_review_grant($1,true,$2,$3,$4,$5,$6)', ['root',who,country,kind,active,canDecide]);
 const queue=async(who,admin,country,kind)=>(await pg.query('select service_review_queue($1,$2,$3,$4,0) r',[who,admin,country,kind])).rows[0].r;
 const source=async(who,admin,kind,id,decide=false)=>(await pg.query('select service_review_source($1,$2,$3,$4,$5) r',[who,admin,kind,id,decide])).rows[0].r;
 const decision=async(who,admin,kind,id,src,action='approve',profile=null)=>(await pg.query('select service_review_decision($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) r',[who,admin,kind,id,src.record,null,profile,action,'Explicit synthetic review', {title:'Own test result',body:'Own test review'},src.request??null])).rows[0].r;
 await reviewGrant('reviewer','MX','location');await reviewGrant('reviewer','MX','company',true);await reviewGrant('reviewer','MX','profile',true);
 const company=randomUUID(),unknownCompany=randomUUID();await pg.query("insert into companies(id,owner_user_id,published,slug,name,place_country_code) values($1,'actor',false,'fixture-company','Synthetic MX company','MX'),($2,'actor',false,'unknown','Unassigned company',null)",[company,unknownCompany]);
 await t.test('country inbox uses current content country and retains unassigned work for main admins',async()=>{
  assert.equal((await queue('reviewer',false,'MX','company')).total,1);assert.equal((await queue('root',true,null,'company')).total,2);
  await reject(()=>queue('reviewer',false,null,'company'));await reject(()=>queue('reviewer',false,'DE','company'));await reject(()=>queue('reviewer',false,'MX','market'));
  const overview=await cmd('reviewer',false,'overview');assert.equal(overview.scopes.length,0);assert.equal(overview.reviewCountries[0].country,'MX');assert.equal((await cmd('reviewer',false,'chat',null,{channel:'international'})).length,1);
 });
 await t.test('view-only review does not grant decision or service-provider access',async()=>{
  const viewed=await source('reviewer',false,'listing',second);assert.equal(viewed.canDecide,false);await reject(()=>decision('reviewer',false,'listing',second,viewed));await reject(()=>cmd('reviewer',false,'vendors',mx));
 });
 await t.test('company approval reuses exact provider version checks; grants are independent by kind',async()=>{
  const viewed=await source('reviewer',false,'company',company),profile=(await pg.query("select to_jsonb(p) r from profiles p where user_id='actor'")).rows[0].r;
  assert.equal(await decision('reviewer',false,'company',company,viewed,'approve',profile),'saved');assert.equal((await queue('reviewer',false,'MX','company')).total,0);
  await reject(()=>source('reviewer',false,'company',unknownCompany));assert.ok((await source('root',true,'company',unknownCompany)).canDecide);
 });
 await t.test('country changes and permission revocation invalidate a previously opened decision',async()=>{
  await reviewGrant('reviewer','MX','location',true);const viewed=await source('reviewer',false,'listing',second);
  await pg.query("update listings set place_country_code='DE' where id=$1",[second]);await reject(()=>decision('reviewer',false,'listing',second,viewed));
  await pg.query("update listings set place_country_code='MX' where id=$1",[second]);const updated=await source('reviewer',false,'listing',second);
  await reviewGrant('reviewer','MX','location',false,false);await reject(()=>decision('reviewer',false,'listing',second,updated));await reviewGrant('reviewer','MX','location',true);
  assert.equal(await decision('reviewer',false,'listing',second,viewed),'stale');
 });
 await t.test('profile verification requires the granted country and exact request/profile version',async()=>{
  await pg.exec("insert into profiles(user_id,display_name,place_country_code) values('mx-profile','Own MX profile','MX'),('de-profile','Own DE profile','DE')");
  const request=(await pg.query("select verification_submit('mx-profile','Own verification notes') r")).rows[0].r.id;
  const foreign=(await pg.query("select verification_submit('de-profile',null) r")).rows[0].r.id;
  assert.equal((await queue('reviewer',false,'MX','profile')).total,1);await reject(()=>source('reviewer',false,'profile',foreign));
  const viewed=await source('reviewer',false,'profile',request);assert.equal(await decision('reviewer',false,'profile',request,viewed),'saved');assert.equal((await pg.query("select verified from profiles where user_id='mx-profile'")).rows[0].verified,true);assert.equal((await queue('reviewer',false,'MX','profile')).total,0);
 });
 await t.test('review grants and new draft/attachment RPCs remain inaccessible to ordinary DB clients',async()=>{
  for(const role of ['anon','authenticated']){await pg.exec('reset role;set role '+role);await reject(()=>pg.query('select * from service_review_grants'));await reject(()=>queue('forged',true,null,'company'));await reject(()=>draftCall('forged',true,'service:global:profile:own'));}
  await pg.exec('reset role;set role service_role');
 });
 await t.test('only main admins can end an assignment; existing provider and conversations remain',async()=>{
  await reject(()=>cmd('mexico',false,'unassign',mx,{listingId:second,expectedScope:mx,expectedVendor:vMx,confirmed:true}));
  const cases=(await cmd('root',true,'cases',mx));
  await cmd('root',true,'unassign',mx,{listingId:second,expectedScope:mx,expectedVendor:vMx,confirmed:true});
  assert.deepEqual((await pg.query('select service_public_routes($1::uuid[]) r',[[second]])).rows[0].r,[]);
  assert.deepEqual(await cmd('root',true,'cases',mx),cases);assert.ok((await cmd('mexico',false,'vendors',mx)).some(v=>v.id===vMx));
 });
 await t.test('deleting an offer through existing administrative controls preserves its scoped conversation and private provider',async()=>{
  const before=(await cmd('root',true,'cases',mx)).find(r=>r.listing_id===listing);assert.ok(before);
  await pg.exec('reset role');await pg.query('delete from listings where id=$1',[listing]);await pg.exec('set role service_role');
  assert.equal((await pg.query('select count(*)::int n from service_listings where listing_id=$1',[listing])).rows[0].n,0);
  const after=(await cmd('root',true,'cases',mx)).find(r=>r.id===before.id);assert.equal(after.listing_id,null);assert.ok(after.title);assert.ok((await cmd('mexico',false,'caseMessages',mx,{id:after.id})).length>0);assert.ok((await cmd('mexico',false,'vendors',mx)).some(v=>v.id===vMx));
 });
 await t.test('main admins see the complete audit including cross-country decisions and grants',async()=>{
  const all=await cmd('root',true,'audit');assert.ok(all.some(r=>r.action==='reviewGrant'));assert.ok(all.some(r=>r.action==='reviewDecision'));assert.ok(all.some(r=>r.action==='vendor'));
  await reject(()=>cmd('mexico',false,'audit'));await reject(()=>cmd('reviewer',false,'audit'));
  const scoped=await cmd('mexico',false,'audit',mx);assert.ok(scoped.length>0);assert.equal(scoped.some(r=>r.action==='reviewGrant'||r.action==='reviewDecision'||r.entity_id===vDe),false);
 });
 await t.test('audit contains no provider contact or internal note contents',async()=>{const text=JSON.stringify((await pg.query('select * from service_audit')).rows);for(const secret of ['PRIVATE CASE NOTE','PRIVATE PROVIDER NOTE','private@example.test','12345'])assert.ok(!text.includes(secret));});
 }finally{await pg.close();}
});
