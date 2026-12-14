import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const read=name=>readFileSync(new URL('../supabase/migrations/'+name,import.meta.url),'utf8');
let pg;
const company='10000000-0000-4000-8000-000000000001', company2='10000000-0000-4000-8000-000000000002';
before(async()=>{
 pg=new PGlite();
 const source=readFileSync(new URL('./community-media-team-db.test.mjs',import.meta.url),'utf8');
 await pg.exec(source.split('await pg.exec(`')[1].split('`);')[0].replaceAll('${company}',company).replaceAll('${company2}',company2));
 await pg.exec(`alter table storage.buckets add name text,add file_size_limit bigint,add allowed_mime_types text[];
 alter table project_drafts add user_id text,add published_project_id uuid;
 alter table user_settings add ghost_mode boolean default false;
 alter table notifications add localization jsonb;
 create table friendships(sender_id text,receiver_id text,status text);
 create table blocks(blocker_id text,blocked_id text);
 create table closed_actors(id text primary key);
 create function workspace_team_file_actor_blocked(actor text) returns boolean language sql stable as $$select exists(select 1 from closed_actors where id=actor)$$;
 create schema account_erasure_private;
 create table account_erasure_private.guarded_tables(schema_name text,table_name text,fields text[],primary key(schema_name,table_name));
 create function account_erasure_private.write_guard() returns trigger language plpgsql as $$declare f text;begin foreach f in array TG_ARGV loop if workspace_team_file_actor_blocked(to_jsonb(NEW)->>f) then raise exception 'erasure_pending';end if;end loop;return NEW;end$$;
 create function account_erasure_private.personal_cleanup(request uuid,token uuid) returns void language plpgsql as $$declare owner text:='owner';begin
 -- Keep peers' conversations, including their attachments. No message cascade.
 return;end$$;
 create view privacy_visible_listings as select l.* from listings l where published and (company_id is not null or not exists(select 1 from user_settings s where s.user_id=l.user_id and s.ghost_mode));`);
 for(const name of ['20261024190000_public_community_media.sql','20261025150000_profile_company_discovery_only.sql','20261025151000_bound_discovery_query.sql','20261027180000_protected_media.sql','20261030170000_project_media_rights.sql'])await pg.exec(read(name));
 const current=read('20261118205822_member_profile_visibility.sql');
 await pg.exec(current.slice(current.indexOf('create or replace function public.readable_media_asset'),current.indexOf('end $$;')+7));
 await pg.exec(read('20261214121258_location_photo_privacy.sql'));
});
after(async()=>{await pg?.close();});
async function tx(fn){await pg.exec('begin');try{await fn();}finally{await pg.exec('rollback');}}
async function fixture(co=null){
 const id=(await pg.query("insert into listings(id,type,title,user_id,company_id,published) values(gen_random_uuid(),'location','Test house','owner',$1,true) returning id",[co])).rows[0].id;
 const refs=[];
 for(let i=0;i<3;i++){const path=`owner/${id.replaceAll('-','').slice(0,31)}${i}.webp`,ref=`/api/media/${path}`;await pg.query("insert into media_assets(storage_path,reference_url,owner_user_id,mime_type) values($1,$2,'owner','image/webp')",[path,ref]);refs.push(ref);}
 await pg.query('update listings set image_url=$2,extra_images=$3 where id=$1',[id,refs[0],refs.slice(1)]);
 await pg.query("update listings set metadata=jsonb_build_object('private_photos',$2::jsonb) where id=$1",[id,JSON.stringify([refs[1]])]);
 return{id,refs};
}
async function state(id,actor=null){return(await pg.query('select location_photo_state($1,$2) data',[id,actor])).rows[0].data;}
async function allowed(ref,actor=null){return(await pg.query('select * from readable_media_asset($1,$2)',[ref.slice('/api/media/'.length),actor])).rows.length>0;}
let count=0;
async function action(id,actor,act,p={}){return(await pg.query('select location_photo_action($1,$2,$3,$4) data',[id,actor,act,{...p,notice:{title:'Test notice',localization:null}}])).rows[0].data;}
async function request(id,actor='other',key){return action(id,actor,'request',{key:key??`20000000-0000-4000-8000-${String(++count).padStart(12,'0')}`,context:'Film project for two days in January'});}
async function decide(id,act='approve',actor='owner'){const r=(await state(id,actor)).requests.find(x=>x.status==='pending'||x.status==='approved');return action(id,actor,act,{id:r.id,revision:r.revision});}
async function deny(fn,code){await pg.exec('savepoint expected');let error;try{await fn();}catch(e){error=e;}await pg.exec('rollback to savepoint expected');assert.ok(error,'expected denial');if(code)assert.equal(error.code,code);}
test('public choice remains public; protected original, thumbnails and foreign mirrors require approval',()=>tx(async()=>{
 const{id,refs}=await fixture();assert.equal(await allowed(refs[0]),true);assert.equal(await allowed(refs[2]),true);
 for(const actor of [null,'other','member'])assert.equal(await allowed(refs[1],actor),false);
 assert.equal(await allowed(refs[1],'owner'),true);
 const s=await state(id);assert.equal(s.photos[1].locked,true);assert.match(s.photos[1].reference,/photos\/preview\?photo=2$/);assert.ok(!JSON.stringify(s).includes(refs[1]));assert.deepEqual(s.requests,[]);
 await pg.query("update profiles set avatar_url=$1 where user_id='other'",[refs[1]]);assert.equal(await allowed(refs[1]),false);
 assert.equal((await pg.query('select * from location_photo_preview($1,2,null)',[id])).rows.length,1);
 assert.equal((await pg.query('select * from location_photo_preview($1,1,null)',[id])).rows.length,0);
}));
test('specific request is not approval; only its requester gains access and revoke removes it immediately',()=>tx(async()=>{
 const{id,refs}=await fixture();await request(id);assert.equal(await allowed(refs[1],'other'),false);
 assert.equal((await state(id,'owner')).requests[0].name,'Other Member');assert.deepEqual((await state(id,'member')).requests,[]);
 await decide(id);assert.equal(await allowed(refs[1],'other'),true);assert.equal(await allowed(refs[1],'member'),false);assert.equal(await allowed(refs[1]),false);
 await decide(id,'revoke');assert.equal(await allowed(refs[1],'other'),false);assert.equal((await state(id,'other')).requests[0].status,'revoked');
 assert.equal((await pg.query('select count(*)::int n from notifications')).rows[0].n,3);
}));
test('lost request response retries without duplicate notifications; changed idempotency payload fails',()=>tx(async()=>{
 const{id}=await fixture(),key='30000000-0000-4000-8000-000000000001';await request(id,'other',key);await request(id,'other',key);await request(id);
 assert.equal((await pg.query('select count(*)::int n from notifications')).rows[0].n,1);
 await deny(()=>action(id,'other','request',{key,context:'A different project request'}),'PT409');
}));
test('requester cannot approve; stale and wrong-listing decisions fail without widening access',()=>tx(async()=>{
 const a=await fixture(),b=await fixture();await request(a.id);const r=(await state(a.id,'owner')).requests[0];
 await deny(()=>action(a.id,'other','approve',{id:r.id,revision:r.revision}),'PT404');
 await deny(()=>action(b.id,'owner','approve',{id:r.id,revision:r.revision}),'PT409');
 await decide(a.id);await deny(()=>action(a.id,'owner','revoke',{id:r.id,revision:r.revision}),'PT409');assert.equal(await allowed(b.refs[1],'other'),false);
}));
test('new protected selection expires previous consent, reordering alone preserves it',()=>tx(async()=>{
 const{id,refs}=await fixture();await request(id);await decide(id);
 await pg.query('update listings set extra_images=$2 where id=$1',[id,[refs[2],refs[1]]]);assert.equal(await allowed(refs[1],'other'),true);
 await pg.query("update listings set metadata=jsonb_build_object('private_photos',$2::jsonb) where id=$1",[id,JSON.stringify(refs.slice(1))]);
 assert.equal(await allowed(refs[1],'other'),false);assert.equal(await allowed(refs[2],'other'),false);assert.equal((await state(id,'other')).requests[0].status,'expired');
}));
test('unpublishing, ghost mode and either block direction suppress grants and previews',()=>tx(async()=>{
 const{id,refs}=await fixture();await request(id);await decide(id);
 await pg.query('update listings set published=false where id=$1',[id]);assert.equal(await allowed(refs[1],'other'),false);assert.equal(await state(id,'other'),null);
 await pg.query('update listings set published=true where id=$1',[id]);await pg.query("insert into user_settings(user_id,ghost_mode) values('owner',true)");assert.equal(await state(id),null);assert.equal(await allowed(refs[1],'other'),false);
 await pg.query("delete from user_settings where user_id='owner'");
 for(const pair of [['owner','other'],['other','owner']]){await pg.query('insert into blocks values($1,$2)',pair);assert.equal(await allowed(refs[1],'other'),false);assert.equal(await state(id,'other'),null);await pg.exec('delete from blocks');}
}));
test('company editors can decide, role removal and company owner transfer revoke old authority',()=>tx(async()=>{
 const{id,refs}=await fixture(company);await request(id);await decide(id,'approve','editor');assert.equal(await allowed(refs[1],'other'),true);
 await pg.query("delete from company_members where user_id='editor'");assert.equal(await allowed(refs[1],'editor'),false);
 await pg.query("update companies set owner_user_id='member' where id=$1",[company]);assert.equal(await allowed(refs[1],'other'),false);assert.equal(await allowed(refs[1],'owner'),false);assert.equal(await allowed(refs[1],'member'),true);
}));
test('main image, foreign images and legacy-public originals cannot be marked protected',()=>tx(async()=>{
 const{id,refs}=await fixture(),other=await fixture();
 const set=photos=>pg.query("update listings set metadata=jsonb_build_object('private_photos',$2::jsonb) where id=$1",[id,JSON.stringify(photos)]);
 await deny(()=>set([refs[0]]),'PT400');await deny(()=>set([other.refs[1]]),'PT400');await deny(()=>set(['https://example.test/a.jpg']),'PT400');
 await pg.query("update media_assets set legacy_reference='https://old.example/image.jpg' where reference_url=$1",[refs[2]]);await deny(()=>set([refs[2]]),'PT400');
 assert.equal(await allowed(refs[1]),false);
}));
test('client metadata cannot forge a consent revision or omit the protected selection',()=>tx(async()=>{
 const{id,refs}=await fixture();const before=(await pg.query('select metadata from listings where id=$1',[id])).rows[0].metadata;
 await pg.query("update listings set metadata='{}' where id=$1",[id]);assert.equal(await allowed(refs[1]),false);
 await pg.query("update listings set metadata=metadata||'{\"private_photos_revision\":999}' where id=$1",[id]);assert.equal((await pg.query('select metadata from listings where id=$1',[id])).rows[0].metadata.private_photos_revision,before.private_photos_revision);
}));
test('rejection requires a cooldown, closed accounts lose access and requests cascade with their account',()=>tx(async()=>{
 const{id,refs}=await fixture();await request(id);await decide(id,'reject');await deny(()=>request(id),'PT429');
 await pg.query("update location_photo_requests set updated_at=now()-interval '2 days' where listing_id=$1",[id]);await request(id);await decide(id);
 await pg.exec("insert into closed_actors values('other')");assert.equal(await allowed(refs[1],'other'),false);await deny(()=>request(id),'PT404');
 await pg.exec("delete from profiles where user_id='other'");assert.equal((await pg.query('select count(*)::int n from location_photo_requests')).rows[0].n,0);
}));
test('anonymous and direct client roles have no access to request tables or privileged functions',()=>tx(async()=>{
 for(const role of ['anon','authenticated']){assert.equal((await pg.query("select has_table_privilege($1,'location_photo_requests','SELECT') ok",[role])).rows[0].ok,false);for(const fn of ['location_photo_state(uuid,text)','location_photo_action(uuid,text,text,jsonb)','location_photo_allowed(uuid,text,text)','location_photo_preview(uuid,integer,text)'])assert.equal((await pg.query('select has_function_privilege($1,$2,\'EXECUTE\') ok',[role,fn])).rows[0].ok,false);}
}));

test('provider cleanup removes only their private requests, preserving unrelated requests and listings',()=>tx(async()=>{
 const a=await fixture(),b=await fixture(company2);await request(a.id);await request(b.id,'member');
 await pg.query('select account_erasure_private.personal_cleanup(gen_random_uuid(),gen_random_uuid())');
 assert.equal((await pg.query('select count(*)::int n from location_photo_requests where listing_id=$1',[a.id])).rows[0].n,0);
 assert.equal((await pg.query('select count(*)::int n from location_photo_requests where listing_id=$1',[b.id])).rows[0].n,1);
 assert.equal((await pg.query('select count(*)::int n from listings where id=any($1)',[[a.id,b.id]])).rows[0].n,2);
}));

test('ordinary existing locations retain exact metadata through editing and publication without opting in',()=>tx(async()=>{
 const id=(await pg.query("insert into listings(id,type,title,user_id,published,metadata) values(gen_random_uuid(),'location','Studio','owner',false,'{\"rooms\":[\"studio\"]}') returning id")).rows[0].id;
 await pg.query('update listings set published=true where id=$1',[id]);
 assert.deepEqual((await pg.query('select metadata from listings where id=$1',[id])).rows[0].metadata,{rooms:['studio']});
 await deny(()=>pg.query("update listings set metadata=metadata||'{\"private_photos_revision\":99}' where id=$1",[id]),'PT400');
}));
