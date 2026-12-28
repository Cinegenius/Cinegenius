-- Runs after the migration, using synthetic accounts only. No user content is returned.
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';

create function pg_temp.blog_check(ok boolean,label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'BLOG_CHECK_FAILED %',label; end if;
end $$;
create function pg_temp.blog_deny(actor text,editor boolean,cmd jsonb,expected text) returns void language plpgsql as $$
begin
  begin
    perform public.apply_focus_blog(actor,editor,cmd);
  exception when others then
    if sqlstate=expected then return; end if;
    raise;
  end;
  raise exception 'BLOG_EXPECTED_DENIAL %',expected;
end $$;
create function pg_temp.blog_hidden(viewer text,spot uuid) returns void language plpgsql as $$
begin
  perform public.focus_blog(viewer,spot,'thread');
  raise exception 'BLOG_EXPECTED_HIDDEN';
exception when sqlstate 'PT403' then return;
end $$;

do $verify$
declare
  account_id text;
  account_class text;
  fn record;
  author_id text:='blog_a_'||gen_random_uuid();
  reader_id text:='blog_b_'||gen_random_uuid();
  guest_id text:='blog_c_'||gen_random_uuid();
  editor_id text:='blog_d_'||gen_random_uuid();
  spot uuid:=gen_random_uuid();
  alt uuid:=gen_random_uuid();
  story uuid;
  reply uuid;
  extra uuid;
  material jsonb:='{"kind":"self","title":"Synthetic Spotlight","intro":"Probe","body":"Test presentation."}';
  submission jsonb;
  response jsonb;
  command jsonb;
  result jsonb;
  saw_empty boolean;
begin
  perform pg_temp.blog_check((select relrowsecurity from pg_class where oid='public.focus_blog_entries'::regclass)
    and not exists (select 1 from pg_policy where polrelid='public.focus_blog_entries'::regclass),'RLS');
  foreach account_class in array array['anon','authenticated','service_role'] loop
    perform pg_temp.blog_check(not has_table_privilege(account_class,'public.focus_blog_entries',
      'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES'),'table privileges');
    for fn in select oid,prosecdef,pronamespace from pg_proc where oid in (
      'public.focus_blog(text,uuid,text,integer,uuid,boolean)'::regprocedure,
      'focus_private.focus_blog(text,uuid,text,integer,uuid,boolean)'::regprocedure,
      'public.apply_focus_blog(text,boolean,jsonb)'::regprocedure,
      'focus_private.apply_focus_blog(text,boolean,jsonb)'::regprocedure)
    loop
      perform pg_temp.blog_check(
        has_function_privilege(account_class,fn.oid,'EXECUTE')=(account_class='service_role')
        and fn.prosecdef=(fn.pronamespace='focus_private'::regnamespace),'function role');
    end loop;
  end loop;
  saw_empty:=not exists (select 1 from public.focus_blog_entries);
  foreach account_id in array array[author_id,reader_id,guest_id,editor_id] loop
    insert into public.profiles(user_id,display_name,slug) values
      (account_id,'Blog probe',substr(replace(account_id,'_','-'),1,24));
    insert into public.user_settings(user_id,ghost_mode,profile_visibility) values(account_id,false,'public')
      on conflict(user_id) do update set ghost_mode=false,profile_visibility='public';
  end loop;
  insert into public.focus_submissions(id,owner_id,content,status,approved_content,approved_at,released_by,release_at)
    values (spot,author_id,material,'live',material,now(),editor_id,now()),
      (alt,author_id,material,'planned',material,now(),editor_id,now()+interval '1 day');
  perform set_config('blog_probe.spot',spot::text,true);
  perform pg_temp.blog_hidden(null,alt);
  perform pg_temp.blog_hidden(author_id,gen_random_uuid());
  perform pg_temp.blog_check(public.focus_blog(null,spot,'thread')=
    '{"entries":[],"canPost":false,"canReply":false,"hasMore":false}'::jsonb,'guest');
  perform pg_temp.blog_check(public.focus_blog(author_id,spot,'thread') @> '{"canPost":true,"canReply":true}','owner');
  perform pg_temp.blog_check(public.focus_blog(reader_id,spot,'thread') @> '{"canPost":false,"canReply":true}','reader');
  submission:=jsonb_build_object('action','submit','spotlightId',spot,'kind','screenplay','rights',true,
    'title','Act One','body',E'INT. MORNING\n\n    HELLO.'||repeat('景',540));
  perform pg_temp.blog_deny(reader_id,false,submission,'PT403');
  perform pg_temp.blog_deny(author_id,false,submission||jsonb_build_object('spotlightId',alt),'PT403');
  perform pg_temp.blog_deny(author_id,false,submission-'rights','PT422');
  perform pg_temp.blog_deny(author_id,false,submission||'{"status":"live"}','PT422');
  perform pg_temp.blog_deny(author_id,false,submission||'{"kind":"reply"}','PT422');
  perform pg_temp.blog_deny(author_id,false,submission||'{"title":""}','PT422');
  perform pg_temp.blog_deny(author_id,false,submission||jsonb_build_object('body',repeat('x',60001)),'PT422');
  perform pg_temp.blog_deny(author_id,false,submission||jsonb_build_object('body',E'  \n '),'PT422');
  story:=(public.apply_focus_blog(author_id,false,submission)->>'id')::uuid;
  perform pg_temp.blog_check(public.apply_focus_blog(author_id,false,submission)->>'id'=story::text,'idempotent retry');
  perform pg_temp.blog_check(public.focus_blog(author_id,spot,'thread')#>>'{entries,0,status}'='pending','pending');
  perform pg_temp.blog_check(public.focus_blog(reader_id,spot,'thread')->'entries'='[]','pending privacy');
  if saw_empty then
    perform pg_temp.blog_check(public.focus_blog(editor_id,null,'admin')#>>'{entries,0,id}'=story::text,'moderation queue');
  end if;
  command:=jsonb_build_object('action','approve','id',story);
  perform pg_temp.blog_deny(author_id,true,command,'PT403');
  perform pg_temp.blog_deny(reader_id,false,command,'PT403');
  perform pg_temp.blog_deny(reader_id,false,command||'{"action":"withdraw"}','PT403');
  response:=jsonb_build_object('action','submit','spotlightId',spot,'postId',story,'kind','reply',
    'title','','body','What happens next?','rights',true);
  perform pg_temp.blog_deny(reader_id,false,response,'PT403');
  perform public.apply_focus_blog(editor_id,true,command);
  perform pg_temp.blog_deny(editor_id,true,command,'PT409');
  result:=public.focus_blog(null,spot,'thread',0,story);
  perform pg_temp.blog_check(result#>>'{entries,0,body}'=submission->>'body'
    and result#>>'{entries,0,status}'='live' and result#>>'{entries,0,mine}'='false'
    and not (result#>'{entries,0}') ?| array['owner_id','ownerId','approvedBy','actor_id'],'guest projection');
  perform pg_temp.blog_check(public.focus_blog(null,spot,'thread',0,gen_random_uuid())->'entries'='[]','unknown deep link');
  update public.focus_submissions set release_at=now() where id=alt;
  perform pg_temp.blog_deny(reader_id,false,response||jsonb_build_object('spotlightId',alt),'PT403');
  perform pg_temp.blog_deny(reader_id,false,response||jsonb_build_object('body',repeat('x',2001)),'PT422');
  reply:=(public.apply_focus_blog(reader_id,false,response)->>'id')::uuid;
  perform pg_temp.blog_check(jsonb_array_length(public.focus_blog(author_id,spot,'thread',0,story)->'entries')=1,'private reply');
  perform pg_temp.blog_check(public.focus_blog(reader_id,null,'mine')#>>'{entries,0,id}'=reply::text,'mine');
  insert into public.blocks(blocker_id,blocked_id) values(author_id,reader_id);
  perform pg_temp.blog_hidden(reader_id,spot);
  perform pg_temp.blog_check(public.focus_blog(reader_id,null,'mine')#>>'{entries,0,spotlightTitle}'='','hidden title');
  perform pg_temp.blog_deny(editor_id,true,jsonb_build_object('action','approve','id',reply),'PT403');
  delete from public.blocks where blocker_id=author_id and blocked_id=reader_id;
  perform public.apply_focus_blog(editor_id,true,jsonb_build_object('action','approve','id',reply));
  perform pg_temp.blog_check(public.focus_blog(null,spot,'thread',0,story)#>>'{entries,1,postId}'=story::text,'live reply');
  perform pg_temp.blog_deny(reader_id,false,response||jsonb_build_object('postId',reply),'PT403');
  insert into public.blocks(blocker_id,blocked_id) values(reader_id,guest_id);
  perform pg_temp.blog_check(jsonb_array_length(public.focus_blog(guest_id,spot,'thread',0,story)->'entries')=1,'reader block');
  insert into public.blocks(blocker_id,blocked_id) values(reader_id,author_id);
  perform pg_temp.blog_check(jsonb_array_length(public.focus_blog(null,spot,'thread',0,story)->'entries')=1,'presenter block');
  delete from public.blocks where blocker_id=reader_id and blocked_id in (author_id,guest_id);
  update public.user_settings set ghost_mode=true where user_id=reader_id;
  perform pg_temp.blog_check(public.focus_blog(reader_id,spot,'thread')->>'canReply'='false','ineligible commenter');
  perform pg_temp.blog_check(jsonb_array_length(public.focus_blog(null,spot,'thread',0,story)->'entries')=1,'hidden reply');
  perform pg_temp.blog_deny(reader_id,false,response,'PT403');
  update public.user_settings set ghost_mode=false where user_id=reader_id;
  extra:=(public.apply_focus_blog(author_id,false,submission||'{"kind":"story"}')->>'id')::uuid;
  perform public.apply_focus_blog(editor_id,true,jsonb_build_object('action','reject','id',extra));
  perform pg_temp.blog_check(public.focus_blog(author_id,spot,'thread',0,extra)#>>'{entries,0,status}'='rejected','rejected owner');
  perform pg_temp.blog_check(public.focus_blog(null,spot,'thread',0,extra)->'entries'='[]','rejected guest');
  perform public.apply_focus_blog(author_id,false,jsonb_build_object('action','withdraw','id',extra));
  perform pg_temp.blog_check(public.focus_blog(author_id,spot,'thread',0,extra)->'entries'='[]','withdrawn');
  -- Additional rows belong only to the synthetic owner and check page boundaries.
  insert into public.focus_blog_entries(owner_id,spotlight_id,kind,title,body,status,published_at)
    select author_id,spot,'update','Part '||i,'Test','live',now()-i*interval '1 hour' from generate_series(1,25) i;
  result:=public.focus_blog(null,spot,'thread');
  perform pg_temp.blog_check(result->>'hasMore'='true' and jsonb_array_length(result->'entries')=25
    and char_length(result#>>'{entries,0,body}')=320 and result#>>'{entries,0,id}'=story::text
    and result#>>'{entries,0,replyCount}'='1','25 roots and reply count');
  result:=public.focus_blog(null,spot,'thread',25);
  perform pg_temp.blog_check(result->>'hasMore'='false' and result#>>'{entries,0,title}'='Part 25','last page');
  result:=public.focus_blog(null,spot,'thread',0,null,true);
  perform pg_temp.blog_check(result#>>'{entries,0,title}'='Part 25','oldest first');
  result:=public.focus_blog(author_id,null,'mine');
  perform pg_temp.blog_check(result->>'hasMore'='true' and jsonb_array_length(result->'entries')=10,'desk batches');
  insert into public.focus_blog_entries(owner_id,spotlight_id,post_id,kind,title,body,status,published_at)
    select reader_id,spot,story,'reply','','Comment '||i,'live',now()-i*interval '1 second'
    from generate_series(1,100) i;
  result:=public.focus_blog(null,spot,'thread',0,story);
  perform pg_temp.blog_check(result->>'hasMore'='true' and jsonb_array_length(result->'entries')=101
    and result#>>'{entries,0,replyCount}'='101' and result#>>'{entries,1,body}'='Comment 100','100 replies');
  result:=public.focus_blog(null,spot,'thread',100,story);
  perform pg_temp.blog_check(result->>'hasMore'='false' and jsonb_array_length(result->'entries')=2
    and result#>>'{entries,0,id}'=story::text and result#>>'{entries,1,id}'=reply::text,'last reply page');
  perform public.apply_focus_blog(editor_id,true,jsonb_build_object('action','unpublish','id',story));
  perform pg_temp.blog_check(public.focus_blog(reader_id,spot,'thread',0,story)->'entries'='[]','parent withdrawal');
  update public.user_settings set ghost_mode=true where user_id=author_id;
  perform pg_temp.blog_hidden(null,spot);
  perform public.apply_focus_blog(reader_id,false,jsonb_build_object('action','withdraw','id',reply));
  perform pg_temp.blog_check(not exists(select 1 from public.admin_audit_log where actor_user_id=editor_id
    and metadata ?| array['body','title','author','owner_id']),'minimal audit');
  update public.user_settings set ghost_mode=false where user_id=author_id;
end $verify$;

set local role service_role;
do $readonly$
begin
  if public.focus_blog(null,current_setting('blog_probe.spot')::uuid,'thread')#>>'{entries,0,title}'
      is distinct from 'Part 1' then raise exception 'BLOG_SERVICE_READ'; end if;
end $readonly$;
reset role;
rollback;
