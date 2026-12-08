import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createCountryAdminDb} from './test-support/country-admin-fixture.mjs';

test('country administration uses current sources and explicit, independent grants',async t=>{
 const pg=await createCountryAdminDb();
 const rpc=async(name,args)=> (await pg.query(`select ${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) result`,args)).rows[0].result;
 const denied=(fn,code='42501')=>assert.rejects(fn,e=>e.code===code);
 const grant=(user,country,kind,decide=true,active=true)=>rpc('service_review_grant',['root',true,user,country,kind,active,decide]);
 const source=(actor,kind,id,admin=false)=>rpc('country_admin_source',[actor,admin,kind,id,false]);
 const list=(actor,country,area,admin=false)=>rpc('country_admin_list',[actor,admin,country,area,0,'','all']);
 const work=(actor,kind,id,revision,workRevision,state='in_progress',take=true,note='Internal test note')=>rpc('country_admin_save_work',[actor,false,kind,id,revision,workRevision,state,take,note]);
 try{
  await pg.exec("update profiles set place_country_code='MX' where user_id='actor'; update profiles set place_country_code='DE' where user_id='peer'");
  await grant('mexico','MX','people');await grant('reader','MX','people',false);await grant('old-verifier','MX','profile');
  await t.test('main sees countries and unknown sources; staff sees only allowed area and country',async()=>{
   const overview=await rpc('country_admin_overview',['mexico',false]);assert.ok(overview.counts.length);assert.ok(overview.counts.every(r=>r.country==='MX'&&r.area==='people'));
   assert.equal((await list('mexico','MX','people')).total,1);
   for(const args of [['mexico','DE','people'],['mexico',null,'people'],['mexico','MX','company'],['old-verifier','MX','people']])await denied(()=>list(...args));
   assert.ok((await rpc('country_admin_overview',['root',true])).counts.some(r=>r.country===null));
   await denied(()=>rpc('country_admin_overview',['outsider',false]));await denied(()=>rpc('country_admin_overview',['outsider',null]));
  });
  await t.test('review-only access cannot assign, annotate or decide, and private records never cross borders',async()=>{
   const s=await source('reader','person','actor');assert.equal(s.canDecide,false);
   await denied(()=>work('reader','person','actor',s.item.revision,0));
   await denied(()=>source('mexico','person','peer'));await denied(()=>source('mexico','person','missing'));
  });
  await t.test('source changes and competing edits require reload; reviewing does not grant a badge',async()=>{
   let s=await source('mexico','person','actor');await work('mexico','person','actor',s.item.revision,0,'reviewed');
   assert.equal((await list('mexico','MX','people')).rows[0].pending,false);
   assert.equal((await pg.query("select verified from profiles where user_id='actor'")).rows[0].verified,false);
   await denied(()=>work('mexico','person','actor',s.item.revision,0),'PT409');
   await pg.exec("update profiles set display_name='Changed profile' where user_id='actor'");
   await denied(()=>work('mexico','person','actor',s.item.revision,1),'PT409');
   assert.equal((await list('mexico','MX','people')).rows[0].pending,true);
  });
  await t.test('country change revokes source access and does not transfer private work notes',async()=>{
   await pg.exec("update profiles set place_country_code='DE' where user_id='actor'");await grant('germany','DE','people');
   await denied(()=>source('mexico','person','actor'));const s=await source('germany','person','actor');assert.equal(s.work,null);
   assert.ok(!JSON.stringify(s).includes('Internal test note'));
  });
  await t.test('revocation is checked on a fresh read and final write',async()=>{
   const s=await source('germany','person','actor');await grant('germany','DE','people',true,false);
   await denied(()=>source('germany','person','actor'));await denied(()=>work('germany','person','actor',s.item.revision,0));
  });
  await t.test('support routing survives replies but not a recipient change; service cases remain separate',async()=>{
   await grant('mexico','MX','support');const r=(await pg.query('select * from create_support_conversation($1,$2,$3,$4,$5,$6,$7,$8)',['root','actor','profile','actor','Test profile','/dashboard','Synthetic test only',randomUUID()])).rows[0];
   let s=await source('root','support',r.conversation_id,true);await denied(()=>source('mexico','support',r.conversation_id));
   await denied(()=>rpc('country_admin_assign',['mexico',false,'support',r.conversation_id,s.item.revision,'MX','Assign test conversation']));
   await rpc('country_admin_assign',['root',true,'support',r.conversation_id,s.item.revision,'MX','Assign test conversation']);
   assert.equal((await source('mexico','support',r.conversation_id)).item.country,'MX');
   await pg.query('update conversations set updated_at=clock_timestamp() where id=$1',[r.conversation_id]);
   assert.equal((await source('mexico','support',r.conversation_id)).item.country,'MX');
   await pg.query("update conversations set support_user_id='peer' where id=$1",[r.conversation_id]);await denied(()=>source('mexico','support',r.conversation_id));
  });
  await t.test('reports follow the target, not reporter, and a known target cannot be manually moved',async()=>{
   await grant('germany','DE','report');const id=randomUUID();await pg.query("insert into reports(id,target_type,target_id,reason) values($1,'user','peer','spam')",[id]);
   const s=await source('germany','report',id);assert.equal(s.item.country,'DE');
   await denied(()=>rpc('country_admin_assign',['root',true,'report',id,s.item.revision,'MX','Wrong jurisdiction']),'22023');
  });
  const decide=async(actor,kind,id,action,extra={})=>{const s=await source(actor,kind,id);return rpc('country_admin_decide',[actor,false,kind,id,s.item.revision,action,'Checked synthetic test case',true,extra.patch??{},extra.fields??{},extra.metadata??{}]);};
  await t.test('jobs and creator listings require their own explicit rights',async()=>{
   const id=randomUUID();await pg.query("insert into listings(id,user_id,published,title,type,place_country_code) values($1,'actor',false,'Test job','job','MX')",[id]);
   await grant('mexico','MX','market');await denied(()=>rpc('service_review_source',['mexico',false,'listing',id,false]));
   await grant('mexico','MX','job');assert.ok(await rpc('service_review_source',['mexico',false,'listing',id,true]));
  });
  await t.test('project submission is routed without publishing and approval retains original credits',async()=>{
   await grant('mexico','MX','project');await grant('reader','MX','project',false);
   const d=(await pg.query("insert into project_drafts(user_id,draft_data) values('actor',$1) returning *",[{title:'Synthetic country film',type:'Spielfilm',year:2026,myRole:'Gaffer',crew_entries:[{name:'Private external name',role:'Camera'}]}])).rows[0];
   await rpc('country_admin_submit_project',['actor',d.id,d.updated_at,null,'MX']);
   assert.equal((await list('mexico','MX','project')).rows[0].kind,'project_draft');
   assert.equal((await pg.query('select count(*)::int n from projects')).rows[0].n,0);
   await denied(()=>decide('reader','project_draft',d.id,'approve',{fields:{title:'Synthetic country film',type:'Spielfilm',place_country_code:'MX'}}));
   const result=await decide('mexico','project_draft',d.id,'approve',{fields:{title:'Synthetic country film',type:'Spielfilm',year:2026,place_country_code:'MX'}});
   assert.ok(result.saved);const project=result.projectId;assert.ok(project);
   assert.equal((await pg.query('select user_id from project_credits where project_id=$1 and user_id is not null',[project])).rows[0].user_id,'actor');
   assert.equal((await pg.query('select review_status from project_drafts where id=$1',[d.id])).rows[0].review_status,'approved');
  });
  await t.test('duplicate publication is atomic and does not consume pending submission or audit',async()=>{
   const d=(await pg.query("insert into project_drafts(user_id,draft_data) values('actor',$1) returning *",[{title:'Synthetic country film',type:'Spielfilm',year:2026}])).rows[0];
   await rpc('country_admin_submit_project',['actor',d.id,d.updated_at,null,'MX']);
   const before=(await pg.query('select count(*)::int n from admin_audit_log')).rows[0].n;
   await denied(()=>decide('mexico','project_draft',d.id,'approve',{fields:{title:'Synthetic country film',type:'Spielfilm',year:2026,place_country_code:'MX'}}),'PT409');
   assert.equal((await pg.query('select review_status from project_drafts where id=$1',[d.id])).rows[0].review_status,'pending');
   assert.equal((await pg.query('select count(*)::int n from admin_audit_log')).rows[0].n,before);
  });
  await t.test('project correction leaves author, external names and media unchanged; requests notify atomically',async()=>{
   const d=(await pg.query("insert into project_drafts(user_id,draft_data) values('actor',$1) returning *",[{title:'Incomplete title',type:'Spielfilm',crew_entries:[{name:'Hidden person',role:'Camera'}],poster_url:'unchanged-reference'}])).rows[0];
   await rpc('country_admin_submit_project',['actor',d.id,d.updated_at,null,'MX']);
   await decide('mexico','project_draft',d.id,'edit',{patch:{title:'Complete title',type:'Spielfilm',crew_entries:[],poster_url:'forged'}});
   const fresh=(await pg.query('select * from project_drafts where id=$1',[d.id])).rows[0];
   assert.equal(fresh.draft_data.crew_entries[0].name,'Hidden person');assert.equal(fresh.draft_data.poster_url,'unchanged-reference');
   await decide('mexico','project_draft',d.id,'changes_requested');
   assert.equal((await pg.query('select review_status from project_drafts where id=$1',[d.id])).rows[0].review_status,'changes_requested');
   assert.ok((await pg.query("select * from notifications where user_id='actor' and type='project_review'")).rows.length);
  });
  await t.test('foreign series parts prevent country-level deletion of their parent',async()=>{
   const parent=(await pg.query("insert into projects(title,type,place_country_code) values('Country series','Serie','MX') returning id")).rows[0].id;
   await pg.query("insert into projects(title,type,year,series_parent_id,episode_title,place_country_code) values('Country series','Serie',2026,$1,'Foreign part','DE')",[parent]);
   await denied(()=>decide('mexico','project',parent,'delete'));
   assert.ok((await pg.query('select id from projects where id=$1',[parent])).rows[0]);
  });
  await t.test('news decisions preserve the real parent approval and moderation history',async()=>{
   await grant('mexico','MX','news');
   const org=(await pg.query("insert into organizations(owner_user_id,last_actor_user_id,responsible_user_id,slug,name,place_country_code,moderation_status) values('actor','actor','actor','test-news','Synthetic news organization','MX','submitted') returning id")).rows[0].id;
   const entry=(await pg.query("insert into organization_entries(organization_id,author_user_id,last_actor_user_id,slug,entry_type,title,place_country_code,moderation_status) values($1,'actor','actor','test-entry','news','Synthetic news entry','MX','submitted') returning id",[org])).rows[0].id;
   await denied(()=>decide('mexico','entry',entry,'approved'),'PT409');
   await decide('mexico','organization',org,'approved');await decide('mexico','entry',entry,'approved');
   assert.equal((await pg.query('select publication_authority from organization_entries where id=$1',[entry])).rows[0].publication_authority,'admin');
   assert.ok((await pg.query("select * from organization_moderation_events where entry_id=$1 and action='approved' and actor_user_id='mexico'",[entry])).rows.length);
  });
  await t.test('community posts use their own country; moderation expires rather than deleting replies',async()=>{
   await grant('mexico','MX','community');const id=(await pg.query("insert into community_posts(author_id,kind,title,body,place_country_code) values('peer','question','Synthetic question','Content','MX') returning id")).rows[0].id;
   await pg.query("insert into community_replies(post_id,author_id,body) values($1,'other','Preserved reply')",[id]);
   await decide('mexico','community',id,'hide');assert.equal((await source('mexico','community',id)).item.status,'ended');
   assert.equal((await pg.query('select count(*)::int n from community_replies where post_id=$1',[id])).rows[0].n,1);
  });
  await t.test('country support sends are explicit, retriable and cannot be redirected to another recipient',async()=>{
   await pg.exec("update profiles set place_country_code='MX' where user_id='actor'");await grant('mexico','MX','people');
   const s=await source('mexico','person','actor'),key=randomUUID();
   const target={recipientUserId:'actor',targetType:'profile',targetId:'actor',targetLabel:'Synthetic contact',editUrl:'/dashboard'};
   const contact=t=>rpc('country_admin_contact',['mexico',false,'person','actor',s.item.revision,'MX',t,'Synthetic contact message',key]);
   await denied(()=>contact({...target,recipientUserId:'peer'}));
   const first=await contact(target),again=await contact(target);assert.equal(again.created,false);assert.equal(again.messageId,first.messageId);
   const answerKey=randomUUID();const answer=(actor,content)=>rpc('country_admin_support',[actor,false,first.conversationId,content,answerKey,0]);
   await denied(()=>answer('reader','Forbidden'));assert.equal((await answer('mexico','Synthetic response')).created,true);
   assert.equal((await answer('mexico','Synthetic response')).created,false);await denied(()=>answer('mexico','Changed response'),'PT409');
   assert.equal((await rpc('country_admin_support',['mexico',false,first.conversationId,null,null,0])).length,2);
   await grant('mexico','MX','support',false);await denied(()=>answer('mexico','Synthetic response'));
  });
  await t.test('a news parent cannot change publication of entries in a different country',async()=>{
   const org=(await pg.query("insert into organizations(owner_user_id,last_actor_user_id,responsible_user_id,slug,name,place_country_code,moderation_status) values('actor','actor','actor','cross-country-news','International newsroom','MX','submitted') returning id")).rows[0].id;
   await pg.query("insert into organization_entries(organization_id,author_user_id,last_actor_user_id,slug,entry_type,title,place_country_code,moderation_status) values($1,'actor','actor','foreign-entry','news','Foreign entry','DE','submitted')",[org]);
   await denied(()=>decide('mexico','organization',org,'approved'));
   assert.equal((await pg.query('select moderation_status from organizations where id=$1',[org])).rows[0].moderation_status,'submitted');
  });
  await t.test('unknown queue is reserved for main admins and account support requires independent rights',async()=>{
   await denied(()=>rpc('country_admin_list',['mexico',false,'MX','people',0,'','unassigned']),'22023');
   const queue=await rpc('country_admin_list',['root',true,null,'people',0,'','unassigned']);assert.ok(queue.rows.every(r=>r.country===null&&r.pending));
   const target={recipientUserId:'account-only',targetType:'profile',targetId:'account-only',targetLabel:'Synthetic account',editUrl:'/dashboard'};
   const contact=()=>rpc('country_admin_contact',['mexico',false,'account','account-only',null,'MX',target,'Synthetic message',randomUUID()]);
   await denied(contact);await grant('mexico','MX','support');const sent=await contact();assert.ok(sent.created);
   const attachment=randomUUID();await pg.query("insert into message_attachments(id,message_id,storage_path,mime_type,filename) values($1,$2,'test/private-document.pdf','application/pdf','test.pdf')",[attachment,sent.messageId]);
   assert.equal((await rpc('country_admin_attachment',['mexico',false,attachment])).filename,'test.pdf');
   await denied(()=>rpc('country_admin_attachment',['germany',false,attachment]));
   await grant('mexico','MX','support',true,false);await denied(()=>rpc('country_admin_attachment',['mexico',false,attachment]));
  });
  await t.test('moderation mutations never disclose private external credits or draft fields',async()=>{
   const d=(await pg.query("insert into project_drafts(user_id,draft_data) values('actor',$1) returning *",[{title:'Private draft',type:'Spielfilm',crew_entries:[{name:'SYNTHETIC_PRIVATE_PERSON',role:'Camera'}],private_field:'PRIVATE_FIXTURE'}])).rows[0];
   await rpc('country_admin_submit_project',['actor',d.id,d.updated_at,null,'MX']);
   for(const action of ['edit','changes_requested','delete']){
    const result=await decide('mexico','project_draft',d.id,action,{patch:{title:'Public-safe title',type:'Spielfilm'}});
    assert.deepEqual(result,{saved:true});assert.ok(!JSON.stringify(result).includes('PRIVATE'));
   }
  });
  await t.test('signed deletion cleanup removes personal case metadata before source deletion and preserves shared-company cases',async()=>{
   const owner='erased-owner';
   const draft=(await pg.query("insert into project_drafts(user_id,draft_data) values($1,'{\"title\":\"Personal review draft\",\"type\":\"Spielfilm\"}') returning *",[owner])).rows[0];
   await rpc('country_admin_submit_project',[owner,draft.id,draft.updated_at,null,'MX']);
   const current=await source('mexico','project_draft',draft.id);await work('mexico','project_draft',draft.id,current.item.revision,0,'in_progress',true,'Personal owner review note');
   const personal=(await pg.query("insert into listings(user_id,type,title,place_country_code) values($1,'prop','Personal listing','MX') returning id",[owner])).rows[0].id;
   const company=(await pg.query("insert into companies(owner_user_id,name,place_country_code) values($1,'Shared company','MX') returning id",[owner])).rows[0].id;
   const shared=(await pg.query("insert into listings(user_id,company_id,type,title,place_country_code) values($1,$2,'prop','Shared company listing','MX') returning id",[owner,company])).rows[0].id;
   const community=(await pg.query("insert into community_posts(author_id,kind,title,body,place_country_code) values($1,'question','Own question','Own content','MX') returning id",[owner])).rows[0].id;
   const report=(await pg.query("insert into reports(reporter_id,target_type,target_id,reason) values($1,'listing',$2,'Own report') returning id",[owner,shared])).rows[0].id;
   const reported=(await pg.query("insert into reports(reporter_id,target_type,target_id,reason) values('other','profile',$1,'Reported profile') returning id",[owner])).rows[0].id;
   const targets=[['project_draft',draft.id],['listing',personal],['community',community],['report',report],['report',reported]];
   for(const [kind,id] of [...targets,['company',company],['listing',shared]]){
    await pg.query("insert into country_admin_work(kind,source_id,country,source_revision,state,note,updated_by) values($1,$2,'MX','revision','open','Other reviewer personal note','other-reviewer') on conflict(kind,source_id,country) do nothing",[kind,id]);
    await pg.query("insert into country_admin_routing(kind,source_id,country,source_binding,updated_by) values($1,$2,'MX','binding','other-reviewer')",[kind,id]);
    await pg.query("insert into country_admin_events(country,area,kind,source_id,actor,action,reason) values('MX','project',$1,$2,'other-reviewer','note','Other reviewer personal reason')",[kind,id]);
   }
   await rpc('country_admin_erase_account',[owner]);await rpc('country_admin_erase_account',[owner]);
   for(const [kind,id] of targets)for(const table of ['country_admin_work','country_admin_routing','country_admin_events'])assert.equal((await pg.query(`select count(*)::int n from ${table} where kind=$1 and source_id=$2`,[kind,id])).rows[0].n,0);
   assert.equal((await source('mexico','project_draft',draft.id)).work,null);
   assert.ok((await pg.query('select id from project_drafts where id=$1',[draft.id])).rows.length,'the new metadata cleanup does not claim to erase old source data');
   for(const [kind,id] of [['company',company],['listing',shared]])assert.equal((await pg.query('select note from country_admin_work where kind=$1 and source_id=$2',[kind,id])).rows[0].note,'Other reviewer personal note');
  });
  await t.test('source cleanup removes only its own notes; account erasure detaches authors without deleting shared projects',async()=>{
   await grant('mexico','MX','support');const own=await source('mexico','person','actor');
   await work('mexico','person','actor',own.item.revision,own.work?.revision??0,'in_progress',true,'Own private case note');
   const project=(await pg.query("insert into projects(title,type,place_country_code,created_by) values('Shared surviving project','Spielfilm','MX','actor') returning id")).rows[0].id;
   const p=await source('mexico','project',project);await work('mexico','project',project,p.item.revision,0,'in_progress',true,'Moderator-authored personal details');
   await pg.query("insert into country_admin_events(country,area,kind,source_id,actor,action,reason) values('MX','project','project',$1,'mexico','note','Moderator personal text')",[project]);
   const unrelated=(await pg.query("insert into listings(user_id,type,title,place_country_code) values('other','prop','Unrelated source','MX') returning id")).rows[0].id;
   await pg.query("insert into country_admin_work(kind,source_id,country,source_revision,state,note,updated_by) values('listing',$1,'MX','revision','open','Other author note','other')",[unrelated]);
   await rpc('country_admin_erase_account',['mexico']);await rpc('country_admin_erase_account',['mexico']);
   const kept=(await pg.query("select * from country_admin_work where kind='project' and source_id=$1",[project])).rows[0];assert.equal(kept.assigned_to,null);assert.equal(kept.note,'');assert.equal(kept.updated_by,'deleted-account');
   assert.equal((await pg.query('select count(*)::int n from service_review_grants where user_id=$1',['mexico'])).rows[0].n,0);
   assert.equal((await pg.query('select note from country_admin_work where source_id=$1',[unrelated])).rows[0].note,'Other author note');
   assert.ok((await pg.query('select id from projects where id=$1',[project])).rows.length);
   assert.ok((await pg.query("select reason from country_admin_events where source_id=$1 and actor='deleted-account'",[project])).rows.every(r=>r.reason===''));
   await rpc('country_admin_erase_account',['actor']);assert.equal((await pg.query("select count(*)::int n from country_admin_work where kind='person' and source_id='actor'")).rows[0].n,0);assert.ok((await pg.query('select id from projects where id=$1',[project])).rows.length);
   await pg.query('delete from listings where id=$1',[unrelated]);assert.equal((await pg.query('select count(*)::int n from country_admin_work where source_id=$1',[unrelated])).rows[0].n,0);
  });
  await t.test('schools inherit country organization review, exact revisions and private institutional details',async()=>{
   // Field-level media validation is exercised with the full school migration in organization-api.test.mjs.
   await pg.exec('reset role;alter table organizations add column school_details jsonb');
   await grant('school-mx','MX','news');await grant('school-reader','MX','news',false);
   const details={kind:'academy',subjects:'Original course details',cover:'',images:[],showreel:'',courses:[]};
   const id=(await pg.query("insert into organizations(owner_user_id,last_actor_user_id,responsible_user_id,slug,name,place_country_code,moderation_status,school_details) values('peer','peer','peer','synthetic-school','Synthetic school','MX','submitted',$1) returning id",[details])).rows[0].id;
   const view=await source('school-mx','organization',id);assert.deepEqual(view.record.school_details,details);
   await denied(()=>source('germany','organization',id));await denied(()=>decide('school-reader','organization',id,'approved'));
   await pg.query("update organizations set school_details=$1 where id=$2",[{...details,subjects:'Revised courses'},id]);
   await denied(()=>rpc('country_admin_decide',['school-mx',false,'organization',id,view.item.revision,'approved','Reviewed school',true,{}, {}, {}]),'PT409');
   await decide('school-mx','organization',id,'approved');assert.equal((await source('root','organization',id,true)).item.status,'approved');
   await pg.query("update organizations set place_country_code='DE' where id=$1",[id]);await denied(()=>source('school-mx','organization',id));
   assert.equal((await source('root','organization',id,true)).record.school_details.subjects,'Revised courses');
  });
  await t.test('ordinary database clients cannot invoke internal helpers or read private history',async()=>{
   for(const role of ['anon','authenticated']){await pg.exec('reset role;set role '+role);await denied(()=>rpc('country_admin_overview',['forged',true]));await denied(()=>rpc('country_admin_erase_account',['actor']));await denied(()=>pg.query('select * from country_admin_events'));await denied(()=>pg.query('select * from country_admin_work'));}
  });
 }finally{await pg.close();}
});
