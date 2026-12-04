import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createCountryAdminDb} from './test-support/country-admin-fixture.mjs';

test('country queues distinguish actual work, preserve conversation history and enforce jurisdiction',async t=>{
 const pg=await createCountryAdminDb();
 const rpc=async(name,args)=>(await pg.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args)).rows[0].result;
 const grant=(actor,country,kind,decide=true,active=true)=>rpc('service_review_grant',['root',true,actor,country,kind,active,decide]);
 const source=(id,actor='root',admin=true)=>rpc('country_admin_source',[actor,admin,'support',id,false]);
 const list=(filter='all',actor='root',admin=true,country=null,search='',matches=[],page=0)=>rpc('country_admin_support_list',[actor,admin,country,page,search,filter,matches]);
 const denied=(fn,code='42501')=>assert.rejects(fn,e=>e.code===code);
 const create=async(label='Account',user='actor')=>(await pg.query('select * from create_support_conversation($1,$2,$3,$4,$5,$6,$7,$8)',['root',user,'profile',user,label,'/dashboard','Synthetic outgoing message',randomUUID()])).rows[0];
 const reply=async(id,content='Synthetic incoming reply')=>(await pg.query("insert into messages(conversation_id,sender_id,content,created_at) values($1,'actor',$2,clock_timestamp()+interval '1 minute') returning id",[id,content])).rows[0].id;
 try{
  await grant('mexico','MX','support');await grant('reader','MX','support',false);
  const sent=await create();
  await t.test('outgoing-only conversation is not pending; profile name and preview replace generic subject',async()=>{
   const q=await list(),row=q.rows.find(r=>r.id===sent.conversation_id);
   assert.equal(row.title,'actor');assert.equal(row.status,'support_sent');assert.equal(row.pending,false);
   assert.equal(row.support.subject,'Account');assert.equal(row.support.preview,'Synthetic outgoing message');assert.equal(row.support.fromSupport,true);
   assert.equal((await list('pending')).total,0);assert.equal((await list('reviewed')).total,1);
   assert.equal((await pg.query('select count(*)::int n from messages where conversation_id=$1',[sent.conversation_id])).rows[0].n,1);
  });
  await t.test('incoming reply becomes pending and changes revision without relying on conversation timestamp',async()=>{
   const before=await source(sent.conversation_id);const message=await reply(sent.conversation_id);
   const after=await source(sent.conversation_id);assert.notEqual(after.item.revision,before.item.revision);assert.equal(after.item.pending,true);
   assert.equal((await list('pending')).total,1);assert.equal((await list('unassigned')).total,1);
   await pg.query("insert into message_attachments(message_id,filename,storage_path) values($1,'test.pdf','private/test.pdf')",[message]);
   assert.equal((await list()).rows[0].support.hasAttachments,true);
  });
  await t.test('overview, area count and unknown-country count agree; no automatic country assignment',async()=>{
   const overview=await rpc('country_admin_overview',['root',true]);const support=overview.counts.filter(c=>c.area==='support');
   assert.equal(support.reduce((n,c)=>n+c.pending,0),(await list('pending')).total);
   assert.equal(support.find(c=>c.country===null).pending,1);
   assert.equal((await list('all','mexico',false,'MX')).total,0);
   await denied(()=>rpc('country_admin_support_members',['mexico',false,null]));
  });
  await t.test('explicit routing grants only that conversation; forged name matches cannot bypass scope',async()=>{
   const s=await source(sent.conversation_id);await rpc('country_admin_assign',['root',true,'support',sent.conversation_id,s.item.revision,'MX','Synthetic routing']);
   assert.equal((await list('pending','mexico',false,'MX')).total,1);
   assert.equal((await rpc('country_admin_support_members',['mexico',false,'MX']))[0].user_id,'actor');
   assert.equal((await list('all','mexico',false,'MX','unknown',['peer'])).total,0);
   assert.equal((await list('all','mexico',false,'MX','account')).total,1);
   assert.equal((await list('all','mexico',false,'MX','new account name',['actor'])).total,1);
   await denied(()=>list('all','mexico',false,'DE'));await denied(()=>list('unassigned','mexico',false,'MX'),'22023');
  });
  await t.test('completion is revision bound; next member message reopens, final support reply removes pending',async()=>{
   const id=sent.conversation_id,s=await source(id,'mexico',false);
   await denied(()=>rpc('country_admin_save_work',['reader',false,'support',id,s.item.revision,0,'reviewed',false,'Reviewed fixture']));
   await rpc('country_admin_save_work',['mexico',false,'support',id,s.item.revision,0,'reviewed',false,'Reviewed fixture']);
   assert.equal((await source(id)).item.status,'support_resolved');assert.equal((await list('pending')).total,0);
   await reply(id,'Another question');assert.equal((await list('pending')).total,1);
   await pg.query("insert into messages(conversation_id,sender_id,content,created_at) values($1,'cinegenius-support','Synthetic final reply',clock_timestamp()+interval '2 minutes')",[id]);
   assert.equal((await source(id)).item.status,'support_sent');assert.equal((await list('pending')).total,0);
  });
  await t.test('revoked reader loses both identity search and messages summary immediately',async()=>{
   await grant('reader','MX','support',false,false);
   await denied(()=>rpc('country_admin_support_members',['reader',false,'MX']));await denied(()=>list('all','reader',false,'MX'));
  });
  await t.test('paging never counts separate conversations as separate members; empty threads need no answer',async()=>{
   for(let i=0;i<32;i++)await create('Subject '+i,'peer');
   const a=await list(),b=await list('all','root',true,null,'',[],1);assert.equal(a.total,33);assert.equal(a.rows.length,30);assert.equal(b.rows.length,3);
   assert.equal(new Set([...a.rows,...b.rows].map(r=>r.id)).size,33);
   assert.equal((await rpc('country_admin_support_members',['root',true,null])).length,2);
   const empty=await create('Empty test');await pg.query('delete from messages where conversation_id=$1',[empty.conversation_id]);
   assert.equal((await source(empty.conversation_id)).item.status,'support_empty');assert.equal((await source(empty.conversation_id)).item.pending,false);
  });
  await t.test('private companies are drafts, not submissions; unchecked community is published, not reviewed',async()=>{
   const company=(await pg.query("insert into companies(owner_user_id,name,published,place_country_code) values('actor','Private draft',false,'MX') returning id")).rows[0].id;
   const post=(await pg.query("insert into community_posts(author_id,kind,title,body,place_country_code) values('actor','question','Question','Body','MX') returning id")).rows[0].id;
   const rows=(await pg.query('select * from country_admin_catalog() where id=any($1)',[[company,post]])).rows;
   assert.equal(rows.find(r=>r.kind==='company').status,'draft');assert.equal(rows.find(r=>r.kind==='company').pending,false);
   assert.equal(rows.find(r=>r.kind==='community').status,'published');
  });
  await t.test('report-only reviewers see the exact reported text, never contact data or another country',async()=>{
   await grant('reports','MX','report');await pg.exec("RESET ROLE;alter table reviews add text text,add rating int,add private_note text;SET ROLE service_role;update profiles set place_country_code='MX' where user_id='actor'");
   const review=(await pg.query("insert into reviews(target_type,target_id,text,rating,private_note) values('user','actor','Synthetic reported review',2,'PRIVATE_FORBIDDEN') returning id")).rows[0].id;
   const report=(await pg.query("insert into reports(target_type,target_id,reason) values('review',$1,'spam') returning id",[review])).rows[0].id;
   const context=await rpc('country_admin_report_context',['reports',false,report]);assert.ok(JSON.stringify(context).includes('Synthetic reported review'));assert.ok(!JSON.stringify(context).includes('PRIVATE_FORBIDDEN'));
   const before=await rpc('country_admin_source',['reports',false,'report',report,false]);
   await pg.query('update reviews set text=$1 where id=$2',['Changed reported text',review]);
   assert.notEqual((await rpc('country_admin_source',['reports',false,'report',report,false])).item.revision,before.item.revision);
   await denied(()=>rpc('country_admin_source',['reports',false,'person','actor',false]));
   await pg.exec("update profiles set place_country_code='DE' where user_id='actor'");await denied(()=>rpc('country_admin_report_context',['reports',false,report]));
   await denied(()=>rpc('country_admin_report_context',['reports',false,review]));
   await pg.query('delete from reviews where id=$1',[review]);assert.equal(await rpc('country_admin_report_context',['root',true,report]),null);
  });
  await t.test('new internal functions retain private execute grants and invoker security',async()=>{
   const rows=(await pg.query("select oid::regprocedure::text signature,prosecdef from pg_proc where proname=any($1)",[['country_admin_report_subject','country_admin_report_context','country_admin_support_members','country_admin_support_list']])).rows;
   assert.equal(rows.length,4);
   for(const r of rows){assert.equal(r.prosecdef,false);for(const role of ['anon','authenticated'])assert.equal((await pg.query("select has_function_privilege($1,$2,'EXECUTE') ok",[role,r.signature])).rows[0].ok,false);}
  });
 }finally{await pg.close();}
});
