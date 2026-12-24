import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createServiceOffersDb} from './test-support/service-offers-fixture.mjs';
test('service offers: actual SQL, access, private records, stable ownership and media staging',async t=>{
 const h=await createServiceOffersDb(),pg=h.pg;
 const asService=async(fn)=>{await pg.exec('SET ROLE service_role');try{return await fn();}finally{await pg.exec('RESET ROLE');}};
 const command=(actor,admin,action,p={})=>asService(()=>h.value('select service_offer_command($1,$2,$3,$4::jsonb) v',[actor,admin,action,JSON.stringify(p)]));
 const legacy=(actor,admin,action,scope=null,p={})=>asService(()=>h.value('select service_command($1,$2,$3,$4,$5::jsonb) v',[actor,admin,action,scope,JSON.stringify(p)]));
 const reject=(fn,code='42501')=>assert.rejects(fn,e=>e.code===code);
 try{
 const de=(await legacy('root',true,'openScope',null,{country:'DE',service:'location'})).id,mx=(await legacy('root',true,'openScope',null,{country:'MX',service:'location'})).id;
 for(const [actor,scope] of [['actor',de],['peer',de],['mexico',mx]])await legacy('root',true,'member',scope,{userId:actor,active:true});
 const vendor=randomUUID(),otherVendor=randomUUID();
 for(const [scope,id] of [[de,vendor],[mx,otherVendor]])await legacy('root',true,'vendor',scope,{id,revision:0,name:'Private studio operator',contacts:[{name:'SECRET contact',role:'Owner',email:'private@example.test',phone:'123',language:'de'}],links:[{label:'PRIVATE access plan',url:'https://example.test/private'}],mandate:'Synthetic provider instruction',notes:'SECRET notes'});
 const id=randomUUID();let d;
 await t.test('own-account creation belongs to stable service, not its creator; retries preserve same ID',async()=>{
  const p={id,scope:de,vendor,type:'location',title:'Synthetic Berlin studio'};
  d=await command('actor',false,'create',p);assert.equal(d.listing.id,id);assert.equal(d.listing.published,false);assert.equal(d.serviceOwned,true);assert.equal(await h.value('select user_id v from listings where id=$1',[id]),'cinegenius-location-service');
  assert.equal((await command('actor',false,'create',p)).listing.id,id);
  await reject(()=>command('peer',false,'create',p),'PT409');
 });
 await t.test('simple creation creates a private empty provider atomically and replays without duplicates',async()=>{
  const own=randomUUID(),p={id:own,scope:de,vendor:own,type:'location',title:'Easy studio',newVendor:true};
  const first=await command('actor',false,'create',p);assert.deepEqual(first.vendor.contacts,[]);assert.equal(first.vendor.mandate,'');
  assert.equal((await command('actor',false,'create',p)).vendor.id,own);
  await reject(()=>command('actor',false,'submit',{id:own,revision:first.revision}),'22023');
  await reject(()=>legacy('root',true,'assign',mx,{listingId:own,vendorId:otherVendor,expectedScope:de,expectedVendor:own,confirmed:true}),'22023');
  // Isolated fixture cleanup keeps later count assertions meaningful.
  await pg.query('delete from listings where id=$1',[own]);await pg.query('delete from service_vendors where id=$1',[own]);
 });
 await t.test('country scope and vendor association enforced on reads and creation',async()=>{
  await reject(()=>command('mexico',false,'get',{id}));await reject(()=>command('outsider',false,'list'));
  await reject(()=>command('actor',false,'create',{id:randomUUID(),scope:mx,vendor:otherVendor,type:'location',title:'wrong'}));
  await reject(()=>command('actor',false,'create',{id:randomUUID(),scope:de,vendor:otherVendor,type:'location',title:'wrong'}),'22023');
  assert.equal((await command('actor',false,'list')).total,1);assert.equal((await command('mexico',false,'list')).total,0);
  const list=await command('root',true,'list');assert.equal(list.total,1);assert.ok(!JSON.stringify(list).includes('SECRET'));assert.ok(!JSON.stringify(list).includes('/private'));
 });
 await t.test('private contacts and HTTPS links survive edits and never enter public routing',async()=>{
  assert.equal((await command('peer',false,'get',{id})).vendor.links[0].label,'PRIVATE access plan');
  const pub=await h.value('select service_public_routes($1::uuid[]) v',[[id]]);assert.ok(!JSON.stringify(pub).includes('SECRET'));assert.ok(!JSON.stringify(pub).includes('/private'));
  await reject(()=>legacy('mexico',false,'vendors',de));
  await reject(()=>legacy('actor',false,'vendor',de,{id:vendor,revision:1,name:'Bad',contacts:[],links:[{label:'bad',url:'javascript:alert(1)'}]}),'22023');
 });
 const fields={title:'Berlin studio',description:'Public description',category:'Studio',city:'Berlin',price:100,currency:'EUR',images:[],production_details:{truck_access:'yes'},place:{place_country_code:'DE',place_region_id:null,place_city_id:null,place_city_name:'Berlin',place_region_name:null,place_status:'pending'}};
 await t.test('save validates country, retains private metadata separation and enforces revision',async()=>{
  await reject(()=>command('actor',false,'save',{id,revision:d.revision,fields:{...fields,place:{...fields.place,place_country_code:'MX'}}}),'22023');
  const before=d.revision;d=await command('actor',false,'save',{id,revision:d.revision,fields});assert.notEqual(d.revision,before);assert.equal(d.listing.metadata.price_currency,'EUR');assert.equal(d.listing.city,'Berlin');
  await reject(()=>command('actor',false,'save',{id,revision:before,fields}),'PT409');
  await reject(()=>command('actor',false,'save',{id,revision:d.revision,fields:{...fields,images:['/api/media/somebody/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg']}}));
 });
 let upload;
 await t.test('uploads bind immutable actor/session/hash/scope/listing and canonical parent',async()=>{
  const key=randomUUID();upload={id,revision:d.revision,uploadId:key,path:'cinegenius-location-service/'+key.replaceAll('-','')+'.jpg',hash:'a'.repeat(64),session:'b'.repeat(64)};
  assert.equal((await command('actor',false,'uploadBegin',upload)).owner,'cinegenius-location-service');
  await command('actor',false,'uploadBegin',upload);
  await reject(()=>command('peer',false,'uploadBegin',upload),'PT409');await reject(()=>command('actor',false,'uploadBegin',{...upload,hash:'c'.repeat(64)}),'PT409');
  await pg.query("insert into media_assets(storage_path,reference_url,owner_user_id,content_sha256,mime_type) values($1,$2,'cinegenius-location-service',$3,'image/jpeg')",[upload.path,'/api/media/'+upload.path,upload.hash]);
  await command('actor',false,'uploadCommit',upload);await command('actor',false,'uploadCommit',upload);
  assert.equal(await h.value('select source_id v from media_assets where storage_path=$1',[upload.path]),id);
  assert.equal((await command('peer',false,'uploadRead',{id,reference:'/api/media/'+upload.path})).reference,'/api/media/'+upload.path);
  await reject(()=>command('mexico',false,'uploadRead',{id,reference:'/api/media/'+upload.path}));
  d=await command('actor',false,'save',{id,revision:d.revision,fields:{...fields,images:['/api/media/'+upload.path]}});
  assert.equal(d.listing.image_url,'/api/media/'+upload.path);
  assert.deepEqual(d.listing.extra_images,[]);
 });
 await t.test('saving a managed location keeps all 20 photos in the submitted order despite the legacy images column',async()=>{
  const listing=randomUUID();
  await command('actor',false,'create',{id:listing,scope:de,vendor,type:'location',title:'Existing location'});
  const photos=Array.from({length:20},()=>'/api/media/cinegenius-location-service/'+randomUUID().replaceAll('-','')+'.webp');
  await pg.query('update listings set image_url=$2,extra_images=$3,images=NULL where id=$1',[listing,photos[0],photos.slice(1)]);
  const read=()=>command('actor',false,'get',{id:listing});
  const original=await read();
  assert.equal(original.listing.images,null);
  const save=(revision,images)=>command('actor',false,'save',{id:listing,revision,fields:{...fields,images}});
  await save(original.revision,photos);
  const edited=await read();
  assert.equal(edited.listing.image_url,photos[0]);
  assert.deepEqual(edited.listing.extra_images,photos.slice(1));
  assert.equal(edited.listing.images,null);
  const reordered=[photos.at(-1),...photos.slice(0,-1)];
  await save(edited.revision,reordered);
  const moved=await read();
  assert.equal(moved.listing.image_url,reordered[0]);
  assert.deepEqual(moved.listing.extra_images,reordered.slice(1));
  assert.equal(moved.listing.images,null);
  const kept=[photos[2],photos[8]];
  await save(moved.revision,kept);
  const reduced=await read();
  assert.equal(reduced.listing.image_url,kept[0]);
  assert.deepEqual(reduced.listing.extra_images,kept.slice(1));
  await save(reduced.revision,[]);
  const cleared=await read();
  assert.equal(cleared.listing.image_url,null);
  assert.deepEqual(cleared.listing.extra_images,[]);
  assert.equal(cleared.listing.images,null);
 });
 await t.test('revoking access between upload and commit preserves evidence and refuses commit',async()=>{
  const key=randomUUID(),pending={...upload,revision:d.revision,uploadId:key,path:'cinegenius-location-service/'+key.replaceAll('-','')+'.jpg'};
  await command('actor',false,'uploadBegin',pending);await legacy('root',true,'member',de,{userId:'actor',active:false});
  await reject(()=>command('actor',false,'uploadCommit',pending));assert.equal(await h.value('select state v from service_offer_uploads where id=$1',[key]),'pending');
  await legacy('root',true,'member',de,{userId:'actor',active:true});
 });
 await t.test('submit uses existing moderation and cannot self-publish; service identity cannot be orphaned',async()=>{
  d=await command('actor',false,'submit',{id,revision:d.revision});assert.equal(d.listing.moderation_status,'pending');assert.equal(d.listing.published,false);
  await reject(()=>legacy('root',true,'unassign',de,{listingId:id,expectedScope:de,expectedVendor:vendor,confirmed:true}),'22023');
 });
 await t.test('successful deletion with active uploader preserves unresolved journal target',async()=>{
  const key=randomUUID(),listing=randomUUID();const item=await command('peer',false,'create',{id:listing,scope:de,vendor,type:'location',title:'Temporary fixture'});
  const pending={...upload,id:listing,revision:item.revision,uploadId:key,path:'cinegenius-location-service/'+key.replaceAll('-','')+'.jpg'};
  await command('peer',false,'uploadBegin',pending);await pg.query('delete from listings where id=$1',[listing]);
  const row=await h.value('select to_jsonb(u) v from service_offer_uploads u where id=$1',[key]);assert.equal(row.listing_id,null);assert.equal(row.target_id,listing);assert.equal(row.state,'pending');
  await reject(()=>command('peer',false,'uploadCommit',pending));
 });
 await t.test('restored membership does not bypass actor erasure fence on any new read',async()=>{
  await pg.exec("insert into account_erasure_private.requests(owner_id,source) values('actor','self_service')");
  for(const action of ['list','get','uploadRead'])await reject(()=>command('actor',false,action,{id,reference:'/api/media/'+upload.path}));
  await reject(()=>legacy('actor',false,'vendors',de));assert.equal((await command('peer',false,'get',{id})).listing.id,id);
 });
 await t.test('listing removal does not erase an unresolved upload journal',async()=>{
  await reject(()=>pg.query('delete from listings where id=$1',[id]),'PT409');
  assert.ok(await h.value('select id v from listings where id=$1',[id]));
  const journals=await h.rows('select listing_id,target_id,state from service_offer_uploads where target_id=$1',[id]);assert.ok(journals.some(u=>u.state==='pending'));assert.ok(journals.every(u=>u.listing_id===id&&u.target_id===id));
 });

 await t.test('explicit transfer preserves IDs, publication, private legacy media paths and old conversations',async()=>{
  const old=randomUUID();await pg.query("insert into listings(id,user_id,type,title,city,category,place_country_code,responsible_person,last_editor_id) values($1,'legacy-support','location','Legacy offer','Berlin','Studio','DE','{\"userId\":\"legacy-support\"}','legacy-support')",[old]);
  let record=await h.value('select to_jsonb(l) v from listings l where id=$1',[old]);
  await h.value("select offer_review_transition('listing',$1,$2::jsonb,NULL,NULL,'approve','root','SYNTHETIC',NULL) v",[old,JSON.stringify(record)]);
  record=await h.value('select to_jsonb(l) v from listings l where id=$1',[old]);
  const conversations=await h.rows('select * from conversations order by id');
  const path='legacy-support/'+randomUUID().replaceAll('-','')+'.jpg';await pg.query("insert into media_assets(storage_path,reference_url,owner_user_id,source_type,source_id) values($1,$2,'legacy-support','listing',$3)",[path,'/api/media/'+path,old]);
  const media=await h.rows('select * from media_assets where storage_path=$1',[path]);
  await h.value('select service_offer_transfer($1,$2,$3,$4,$5,$6) v',['root',old,'legacy-support',record.content_revision,de,vendor]);
  const after=await h.value('select to_jsonb(l) v from listings l where id=$1',[old]);assert.deepEqual(after,{...record,user_id:'cinegenius-location-service',responsible_person:null});
  assert.deepEqual(await h.rows('select * from media_assets where storage_path=$1',[path]),media);assert.deepEqual(await h.rows('select * from conversations order by id'),conversations);
  assert.equal((await h.value('select _listing_freshness_context($1,NULL,false) v',[old])).eligible,false);
  await reject(()=>h.value('select service_offer_transfer($1,$2,$3,$4,$5,$6) v',['root',old,'legacy-support',record.content_revision,de,vendor]),'PT409');
  const unresolved=randomUUID();await pg.query("insert into listings(id,user_id,type,title,city,category) values($1,'legacy-support','vehicle','Legacy van','Johanniskirchen','van')",[unresolved]);
  const market=(await legacy('root',true,'openScope',null,{country:'DE',service:'market'})).id,operator=randomUUID();
  await legacy('root',true,'vendor',market,{id:operator,revision:0,name:'Legacy van contact',contacts:[],mandate:'Explicit test request'});
  const beforeCountry=await h.value('select to_jsonb(l) v from listings l where id=$1',[unresolved]);
  await reject(()=>h.value('select service_offer_transfer($1,$2,$3,$4,$5,$6) v',['root',unresolved,'legacy-support',beforeCountry.content_revision,market,operator]),'PT409');
  await h.value('select service_offer_transfer($1,$2,$3,$4,$5,$6,$7) v',['root',unresolved,'legacy-support',beforeCountry.content_revision,market,operator,'DE']);
  assert.deepEqual(await h.value('select to_jsonb(l) v from listings l where id=$1',[unresolved]),{...beforeCountry,user_id:'cinegenius-market-service',responsible_person:null,place_country_code:'DE'});

 });
 await t.test('market offers never promote references from the legacy column',async()=>{
  const scope=(await legacy('root',true,'openScope',null,{country:'FR',service:'market'})).id;
  for(const type of ['prop','vehicle','animal']){
   const listing=randomUUID();
   await command('root',true,'create',{id:listing,scope,vendor:listing,newVendor:true,type,title:'Market offer'});
   const [cover,other,retired]=Array.from({length:3},()=>'/api/media/cinegenius-market-service/'+randomUUID().replaceAll('-','')+'.webp');
   await pg.query('update listings set image_url=$2,extra_images=$3,images=$4 where id=$1',[listing,cover,[other],[retired]]);
   const {revision}=await command('root',true,'get',{id:listing});
   const edit={...fields,place:{...fields.place,place_country_code:'FR'},images:[other,cover]};
   const saved=await command('root',true,'save',{id:listing,revision,fields:edit});
   assert.equal(saved.listing.image_url,other);
   assert.deepEqual(saved.listing.extra_images,[cover]);
   assert.deepEqual(saved.listing.images,[retired]);
   await reject(()=>command('root',true,'save',{id:listing,revision:saved.revision,fields:{...edit,images:[retired]}}));
  }
 });
 await t.test('departing employee attribution is scrubbed through real lease while shared content stays published',async()=>{
  await legacy('root',true,'member',de,{userId:'leaving',active:true});
  const leaveId=randomUUID();let item=await command('leaving',false,'create',{id:leaveId,scope:de,vendor,type:'location',title:'Permanent business offer'});
  item=await command('leaving',false,'save',{id:leaveId,revision:item.revision,fields});item=await command('leaving',false,'submit',{id:leaveId,revision:item.revision});
  const record=await h.value('select to_jsonb(l) v from listings l where id=$1',[leaveId]);
  await h.value("select offer_review_transition('listing',$1,$2::jsonb,NULL,NULL,'approve','leaving-reviewer','Synthetic review',NULL) v",[leaveId,JSON.stringify(record)]);
  const before=await h.value('select to_jsonb(l) v from listings l where id=$1',[leaveId]);
  await pg.exec("update account_erasure_private.active_runtime set enabled=true,valid_until=clock_timestamp()+interval '1 hour',evidence='SYNTHETIC service-offer cleanup test only';insert into account_erasure_private.team_review values(account_erasure_private.team_fingerprint());update account_erasure_private.team_runtime set writer_since=clock_timestamp()-interval '1 day',ticket_finish_grace_seconds=0,evidence='SYNTHETIC immutable writer protocol only'");
  await h.approveFixtureSchema('SYNTHETIC whole service-offer fixture; no production approval');
  await h.value("select workspace_team_file_restore_account_ack('leaving',$1) v",['d'.repeat(64)]);
  await pg.exec("insert into account_erasure_private.requests(owner_id,source) values('leaving-reviewer','self_service')");
  const {claim}=await h.requestAndClaim('leaving');
  assert.deepEqual(await h.value('select account_erasure_service_inventory($1,$2) v',[claim.id,claim.token]),{state:'done'});
  const after=await h.value('select to_jsonb(l) v from listings l where id=$1',[leaveId]);assert.deepEqual(after,{...before,last_editor_id:'deleted-account',submitted_by:'deleted-account',reviewed_by:'deleted-account'});
  assert.equal(await h.value("select count(*)::int v from offer_moderation_events where offer_id=$1 and actor_user_id='leaving'",[leaveId]),0);
  assert.equal((await command('peer',false,'get',{id:leaveId})).listing.published,true);
  await reject(()=>command('leaving',false,'get',{id:leaveId}));
 });
 }finally{await h.close();}
});
